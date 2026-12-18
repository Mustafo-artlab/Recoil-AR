'use strict';

/**
 * PulseTag AR - 4-MODUL: Asosiy 60 FPS Dvigatel, Boshqaruv va Modul Integratsiyasi
 */
(() => {
    const Engine = window.PulseEngine;
    const { MathUtils, WEAPONS, State, Vision, FX } = Engine;

    const videoEl = document.getElementById('camera-feed');
    const canvasEl = document.getElementById('fx-canvas');
    const startScreen = document.getElementById('start-screen');
    const hudEl = document.getElementById('hud');
    const btnStart = document.getElementById('btn-start');
    const btnFire = document.getElementById('btn-fire');
    const btnReload = document.getElementById('btn-reload');
    const weaponBtns = document.querySelectorAll('.weapon-btn');

    const crosshair = document.getElementById('crosshair');
    const damageOverlay = document.getElementById('damage-overlay');
    const statusMsg = document.getElementById('status-msg');
    const hpFill = document.getElementById('hp-fill');
    const hpText = document.getElementById('hp-text');
    const ammoText = document.getElementById('ammo-text');
    const ammoMax = document.querySelector('.ammo-max');
    const scoreText = document.getElementById('score-text');

    let lastFrameTime = performance.now();
    let rafId = null;
    let statusTimer = null;
    let reloadTimer = null;

    function showStatus(text, durationMs = 950) {
        if (!statusMsg) return;
        statusMsg.textContent = text;
        statusMsg.style.opacity = '1';
        clearTimeout(statusTimer);
        statusTimer = setTimeout(() => {
            statusMsg.style.opacity = '0';
        }, durationMs);
    }

    function syncHUD() {
        const w = State.getCurrentWeapon();
        const curAmmo = State.getCurrentAmmo();

        if (ammoText) ammoText.textContent = String(curAmmo);
        if (ammoMax) ammoMax.textContent = '/' + w.maxAmmo;
        if (hpText) hpText.textContent = String(Math.round(State.hp));
        if (hpFill) hpFill.style.width = `${MathUtils.clamp((State.hp / State.maxHp) * 100, 0, 100)}%`;
        if (scoreText) scoreText.textContent = String(State.score);
    }

    function selectWeapon(weaponId) {
        if (!WEAPONS[weaponId] || State.reloading) return;
        State.weaponId = weaponId;
        State.isFiring = false;

        weaponBtns.forEach(btn => {
            btn.classList.toggle('active', btn.dataset.weapon === weaponId);
        });

        syncHUD();
        showStatus(WEAPONS[weaponId].name, 750);
    }

    function triggerReload() {
        if (!State.running || State.reloading) return;
        const w = State.getCurrentWeapon();
        if (State.getCurrentAmmo() >= w.maxAmmo) return;

        State.reloading = true;
        State.isFiring = false;
        showStatus('QAYTA O\'QLANMOQDA...', w.reloadMs);

        if (window.soundFX && typeof window.soundFX.playReload === 'function') {
            window.soundFX.playReload();
        }

        clearTimeout(reloadTimer);
        reloadTimer = setTimeout(() => {
            State.setCurrentAmmo(w.maxAmmo);
            State.reloading = false;
            syncHUD();
            showStatus('TAYYOR!', 550);
        }, w.reloadMs);
    }

    function attemptFire(nowMs) {
        if (!State.running || State.paused || State.reloading) return;

        const w = State.getCurrentWeapon();
        if (nowMs - State.lastShotTime < w.fireRateMs) return;

        const curAmmo = State.getCurrentAmmo();
        if (curAmmo <= 0) {
            State.isFiring = false;
            if (window.soundFX && typeof window.soundFX.playEmpty === 'function') {
                window.soundFX.playEmpty();
            }
            Vision.vibrate(30);
            showStatus('O\'Q TUGADI! ↻', 800);
            return;
        }

        State.lastShotTime = nowMs;
        State.setCurrentAmmo(curAmmo - 1);
        State.shotsFired++;

        // Vision Hit Detection (markaziy nishon tahlili)
        const targetCheck = Vision.analyzeTargetAtCenter();
        if (targetCheck.hit) {
            State.shotsHit++;
            State.streak++;
            const bonus = targetCheck.crit
                ? Math.round(w.damage * w.headshotMult)
                : w.damage;
            State.score += bonus;
            State.hitmarkerTimer = 0.24;
            State.hitmarkerCrit = targetCheck.crit;
            showStatus(targetCheck.crit ? `HEADSHOT +${bonus}` : `HIT +${bonus}`, 480);
        } else {
            State.streak = 0;
            State.score += 5;
        }

        syncHUD();

        // Ovoz, vibratsiya va fonar (spichka)
        if (window.soundFX && typeof window.soundFX.playShot === 'function') {
            window.soundFX.playShot(w.id);
        }
        Vision.vibrate(w.vibratePattern);
        Vision.flashTorch(w.flashMs);

        // Recoil, bloom va muzzle flash
        State.screenShake = Math.max(State.screenShake, w.recoilKick);
        State.recoilOffsetY = Math.min(46, State.recoilOffsetY + w.recoilRise);
        State.crosshairBloom = Math.min(2.6, State.crosshairBloom + w.bloomPerShot);
        State.flashAlpha = Math.min(0.55, State.flashAlpha + 0.34);
        State.muzzleTimer = 0.075;

        if (videoEl) {
            videoEl.classList.add('recoil');
            setTimeout(() => videoEl.classList.remove('recoil'), 65);
        }
        if (crosshair) {
            crosshair.classList.add('shoot');
            setTimeout(() => crosshair.classList.remove('shoot'), 65);
        }

        // 60 FPS effektlarni chiqarish
        FX.spawnShotFX(w, State);

        // Oxirgi o'q otilganda avtomatik reload taklifi
        if (State.getCurrentAmmo() === 0) {
            showStatus('MAGAZIN BO\'SH', 850);
        }
    }

    // Multiplayer yoki bot zarbasi uchun tashqi API
    window.PulseTagTakeDamage = function(damage = 25) {
        if (!State.running) return;
        State.hp = MathUtils.clamp(State.hp - damage, 0, State.maxHp);
        State.streak = 0;
        syncHUD();

        if (damageOverlay) {
            damageOverlay.classList.add('active');
            setTimeout(() => damageOverlay.classList.remove('active'), 220);
        }

        Vision.vibrate([130, 45, 130]);
        Vision.flashHitPattern();

        if (State.hp <= 0) {
            State.isFiring = false;
            showStatus('YUTQAZDINGIZ! QAYTA TIKLANMOQDA...', 1800);
            setTimeout(() => {
                State.hp = State.maxHp;
                syncHUD();
            }, 1800);
        }
    };

    function updatePhysics(dt, nowMs) {
        const w = State.getCurrentWeapon();

        // Avtomat rejimda bosib turilsa uzluksiz otish
        if (State.isFiring && (w.fireMode === 'auto' || w.id === 'plasma')) {
            attemptFire(nowMs);
        }

        State.screenShake = MathUtils.damp(State.screenShake, 0, 14, dt);
        State.recoilOffsetY = MathUtils.damp(State.recoilOffsetY, 0, 16, dt);
        State.crosshairBloom = MathUtils.damp(State.crosshairBloom, 0, w.bloomRecovery, dt);
        State.flashAlpha = MathUtils.damp(State.flashAlpha, 0, 18, dt);

        State.swayX = MathUtils.damp(State.swayX, State.targetSwayX, 8, dt);
        State.swayY = MathUtils.damp(State.swayY, State.targetSwayY, 8, dt);
        State.targetSwayX = MathUtils.damp(State.targetSwayX, 0, 3.5, dt);
        State.targetSwayY = MathUtils.damp(State.targetSwayY, 0, 3.5, dt);

        if (State.muzzleTimer > 0) {
            State.muzzleTimer = Math.max(0, State.muzzleTimer - dt);
        }
        if (State.hitmarkerTimer > 0) {
            State.hitmarkerTimer = Math.max(0, State.hitmarkerTimer - dt);
        }

        if (crosshair) {
            const scale = 1 + State.crosshairBloom * 0.22;
            crosshair.style.transform = `translate(-50%, -50%) scale(${scale.toFixed(3)})`;
        }
    }

    function mainLoop(nowMs) {
        const dt = Math.min((nowMs - lastFrameTime) / 1000, 0.05);
        lastFrameTime = nowMs;

        updatePhysics(dt, nowMs);
        FX.render(dt, State);

        rafId = requestAnimationFrame(mainLoop);
    }

    function bindEvents() {
        window.addEventListener('resize', () => FX.resize());

        document.addEventListener('visibilitychange', () => {
            State.paused = document.hidden;
            if (document.hidden) State.isFiring = false;
        });

        if (btnStart) {
            btnStart.addEventListener('click', async () => {
                if (window.soundFX && typeof window.soundFX.init === 'function') {
                    window.soundFX.init();
                }

                // iOS/Android giroskop ruxsati (agar talab qilinsa)
                if (
                    typeof DeviceOrientationEvent !== 'undefined' &&
                    typeof DeviceOrientationEvent.requestPermission === 'function'
                ) {
                    try {
                        await DeviceOrientationEvent.requestPermission();
                    } catch (_) {}
                }

                const cam = await Vision.startCamera();
                if (!cam.ok) {
                    showStatus(cam.error || 'KAMERA XATOSI', 1800);
                } else if (!cam.torch) {
                    showStatus('FONAR BU QURILMADA CHEKLANGAN', 1200);
                }

                State.reset();
                syncHUD();

                if (startScreen) startScreen.classList.add('hidden');
                if (hudEl) hudEl.classList.remove('hidden');
                State.running = true;

                lastFrameTime = performance.now();
                if (!rafId) rafId = requestAnimationFrame(mainLoop);
            });
        }

        weaponBtns.forEach(btn => {
            btn.addEventListener('click', () => selectWeapon(btn.dataset.weapon));
        });

        const startFire = (e) => {
            e.preventDefault();
            State.isFiring = true;
            attemptFire(performance.now());
        };
        const stopFire = () => {
            State.isFiring = false;
        };

        if (btnFire) {
            btnFire.addEventListener('touchstart', startFire, { passive: false });
            btnFire.addEventListener('touchend', stopFire);
            btnFire.addEventListener('touchcancel', stopFire);
            btnFire.addEventListener('mousedown', startFire);
            window.addEventListener('mouseup', stopFire);
        }

        if (btnReload) {
            btnReload.addEventListener('click', triggerReload);
        }
    }

    // Ishga tushirish
    Vision.init(videoEl);
    FX.init(canvasEl);
    bindEvents();
    syncHUD();
})();
      
