'use strict';

/**
 * PulseTag AR - 4-MODUL: Asosiy 60 FPS Dvigatel (Yangilangan)
 * Xususiyati: O'q uzganda fonar YONMAYDI. Faqat o'q yegan odamning
 * fonari (spichkasi), vibratsiyasi va zarba ovozi ishlaydi.
 */
(() => {
    const Engine = window.PulseEngine;
    const { MathUtils, WEAPONS, State, Vision, FX } = Engine;

    // UI elementlari
    const videoEl = document.getElementById('camera-feed');
    const canvasEl = document.getElementById('fx-canvas');
    const startScreen = document.getElementById('start-screen');
    const pauseScreen = document.getElementById('pause-screen');
    const hudEl = document.getElementById('hud');

    const btnStart = document.getElementById('btn-start');
    const btnFire = document.getElementById('btn-fire');
    const btnReload = document.getElementById('btn-reload');
    const btnPause = document.getElementById('btn-pause');
    const btnResume = document.getElementById('btn-resume');
    const btnRestart = document.getElementById('btn-restart');
    const btnMute = document.getElementById('btn-mute');
    const btnTorchToggle = document.getElementById('btn-torch-toggle');
    const btnTestHit = document.getElementById('btn-test-hit');

    const modeChips = document.querySelectorAll('.mode-chip');
    const weaponBtns = document.querySelectorAll('.weapon-btn');

    const crosshair = document.getElementById('crosshair');
    const damageOverlay = document.getElementById('damage-overlay');
    const statusMsg = document.getElementById('status-msg');
    const hpFill = document.getElementById('hp-fill');
    const hpText = document.getElementById('hp-text');
    const ammoText = document.getElementById('ammo-text');
    const ammoMax = document.querySelector('.ammo-max');
    const scoreText = document.getElementById('score-text');
    const streakBadge = document.getElementById('streak-badge');
    const streakText = document.getElementById('streak-text');
    const fpsBadge = document.getElementById('fps-badge');

    const statFired = document.getElementById('stat-fired');
    const statHit = document.getElementById('stat-hit');
    const statAcc = document.getElementById('stat-acc');
    const reloadProgress = document.getElementById('reload-progress');
    const reloadBar = document.getElementById('reload-bar');

    let lastFrameTime = performance.now();
    let rafId = null;
    let statusTimer = null;
    let reloadTimer = null;
    let reloadAnimFrame = null;

    // FPS hisoblagich
    let fpsFrames = 0;
    let fpsLastTime = performance.now();

    function showStatus(text, durationMs = 950) {
        if (!statusMsg) return;
        statusMsg.textContent = text;
        statusMsg.style.opacity = '1';
        clearTimeout(statusTimer);
        statusTimer = setTimeout(() => {
            statusMsg.style.opacity = '0';
        }, durationMs);
    }

    // O'q tekkandek og'ir zarba ovozi (audio.js ga qo'shimcha shart emas, o'zi ishlaydi)
    function playHitImpactSound() {
        const sfx = window.soundFX;
        if (!sfx || sfx.muted) return;
        if (typeof sfx.init === 'function') sfx.init();
        const ctx = sfx.ctx;
        if (!ctx) return;

        const now = ctx.currentTime;

        // 1. Og'ir tana zarbasi (bass thud)
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(160, now);
        osc.frequency.exponentialRampToValueAtTime(38, now + 0.18);

        gain.gain.setValueAtTime(0.95, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.2);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.22);

        // 2. Qisqa keskin qarsillash (impact crack)
        if (typeof sfx.getNoiseBuffer === 'function') {
            const noise = ctx.createBufferSource();
            noise.buffer = sfx.getNoiseBuffer(0.14);

            const filter = ctx.createBiquadFilter();
            filter.type = 'bandpass';
            filter.frequency.setValueAtTime(900, now);
            filter.Q.setValueAtTime(1.2, now);

            const nGain = ctx.createGain();
            nGain.gain.setValueAtTime(0.85, now);
            nGain.gain.exponentialRampToValueAtTime(0.01, now + 0.14);

            noise.connect(filter);
            filter.connect(nGain);
            nGain.connect(ctx.destination);
            noise.start(now);
        }
    }

    function syncHUD() {
        const w = State.getCurrentWeapon();
        const curAmmo = State.getCurrentAmmo();

        if (ammoText) ammoText.textContent = String(curAmmo);
        if (ammoMax) ammoMax.textContent = '/' + w.maxAmmo;
        if (hpText) hpText.textContent = String(Math.round(State.hp));
        if (hpFill) hpFill.style.width = `${MathUtils.clamp((State.hp / State.maxHp) * 100, 0, 100)}%`;
        if (scoreText) scoreText.textContent = String(State.score);

        if (streakBadge && streakText) {
            if (State.streak >= 2) {
                streakBadge.classList.remove('hidden');
                streakText.textContent = String(State.streak);
            } else {
                streakBadge.classList.add('hidden');
            }
        }
    }

    function updatePauseStats() {
        if (statFired) statFired.textContent = String(State.shotsFired);
        if (statHit) statHit.textContent = String(State.shotsHit);
        if (statAcc) {
            const acc = State.shotsFired > 0
                ? Math.round((State.shotsHit / State.shotsFired) * 100)
                : 0;
            statAcc.textContent = acc + '%';
        }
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
        if (!State.running || State.paused || State.reloading) return;
        const w = State.getCurrentWeapon();
        if (State.getCurrentAmmo() >= w.maxAmmo) return;

        State.reloading = true;
        State.isFiring = false;
        showStatus('QAYTA O\'QLANMOQDA...', w.reloadMs);

        if (window.soundFX && typeof window.soundFX.playReload === 'function') {
            window.soundFX.playReload();
        }

        // Reload chizig'ini silliq to'ldirish
        const reloadStart = performance.now();
        if (reloadProgress && reloadBar) {
            reloadProgress.classList.remove('hidden');
            const animateBar = (now) => {
                if (!State.reloading) {
                    reloadProgress.classList.add('hidden');
                    reloadBar.style.width = '0%';
                    return;
                }
                const pct = Math.min(100, ((now - reloadStart) / w.reloadMs) * 100);
                reloadBar.style.width = pct.toFixed(1) + '%';
                if (pct < 100) {
                    reloadAnimFrame = requestAnimationFrame(animateBar);
                }
            };
            reloadAnimFrame = requestAnimationFrame(animateBar);
        }

        clearTimeout(reloadTimer);
        reloadTimer = setTimeout(() => {
            State.setCurrentAmmo(w.maxAmmo);
            State.reloading = false;
            if (reloadProgress && reloadBar) {
                reloadProgress.classList.add('hidden');
                reloadBar.style.width = '0%';
            }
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
            showStatus('O\'Q TUGADI! ↻', 800);
            return;
        }

        State.lastShotTime = nowMs;
        State.setCurrentAmmo(curAmmo - 1);
        State.shotsFired++;

        // Nishon markazini tahlil qilish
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

            // Internet orqali narigi telefonga zarba yuborish
            if (Engine.Multiplayer && Engine.Multiplayer.connected) {
                Engine.Multiplayer.sendHit(bonus, targetCheck.crit);
            }
        } else {
            State.streak = 0;
            State.score += 5;
        }

        syncHUD();

        // Faqat o'q uzish ovozi (O'Q UZGANDA FONAR VA VIBRATSIYA ISHLAMAYDI!)
        if (window.soundFX && typeof window.soundFX.playShot === 'function') {
            window.soundFX.playShot(w.id);
        }

        // Recoil, bloom va muzzle flash (ekrandagi effekt)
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

        // 60 FPS grafik effektlarni chiqarish
        FX.spawnShotFX(w, State);

        if (State.getCurrentAmmo() === 0) {
            showStatus('MAGAZIN BO\'SH', 850);
        }
    }

    /**
     * O'Q YEGAN ODAMDA ISHLAYDIGAN FUNKSIYA:
     * 1. Telefon fonari (spichkasi) 2 marta chaqnab o'chadi
     * 2. Kuchli vibratsiya beradi
     * 3. O'q tekkandek zarba ovozi chiqadi
     * 4. Ekran qizarib, HP kamayadi
     */
    window.PulseTagTakeDamage = function(damage = 25) {
        if (!State.running) return;
        State.hp = MathUtils.clamp(State.hp - damage, 0, State.maxHp);
        State.streak = 0;
        syncHUD();

        // 1. O'q tegish ovozi
        playHitImpactSound();

        // 2. Kuchli vibratsiya
        Vision.vibrate([160, 50, 160]);

        // 3. Fonar (spichka) chaqnashi
        Vision.flashHitPattern();

        // 4. Qizil ekran effekti
        if (damageOverlay) {
            damageOverlay.classList.add('active');
            setTimeout(() => damageOverlay.classList.remove('active'), 260);
        }

        showStatus(`-${damage} HP`, 600);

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

        // Avtomat (M4A1) da bosib turilsa uzluksiz otish
        if (State.isFiring && !State.paused && (w.fireMode === 'auto' || w.id === 'plasma')) {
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

        // FPS ko'rsatkichini yangilash
        fpsFrames++;
        if (nowMs - fpsLastTime >= 500) {
            const fps = Math.round((fpsFrames * 1000) / (nowMs - fpsLastTime));
            if (fpsBadge) fpsBadge.textContent = fps + ' FPS';
            fpsFrames = 0;
            fpsLastTime = nowMs;
        }

        if (!State.paused) {
            updatePhysics(dt, nowMs);
            FX.render(dt, State);
        }

        rafId = requestAnimationFrame(mainLoop);
    }

    function bindEvents() {
        window.addEventListener('resize', () => FX.resize());

        document.addEventListener('visibilitychange', () => {
            State.paused = document.hidden;
            if (document.hidden) State.isFiring = false;
        });

        // Rejim tanlash (TRENING / DUEL / JAMOA)
        modeChips.forEach(chip => {
            chip.addEventListener('click', () => {
                modeChips.forEach(c => c.classList.remove('active'));
                chip.classList.add('active');
                State.mode = chip.dataset.mode;

                if (State.mode === 'party') {
                    showStatus('JAMOA REJIMI', 900);
                } else if (State.mode === 'duel') {
                    showStatus('DUEL REJIMI', 900);
                } else {
                    showStatus('TRENING REJIMI', 900);
                }
            });
        });

        // O'yinni boshlash
        if (btnStart) {
            btnStart.addEventListener('click', async () => {
                if (window.soundFX && typeof window.soundFX.init === 'function') {
                    window.soundFX.init();
                }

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
                }

                State.reset();
                syncHUD();

                if (startScreen) startScreen.classList.add('hidden');
                if (hudEl) hudEl.classList.remove('hidden');
                State.running = true;
                State.paused = false;

                lastFrameTime = performance.now();
                if (!rafId) rafId = requestAnimationFrame(mainLoop);
            });
        }

        // Qurol almashtirish
        weaponBtns.forEach(btn => {
            btn.addEventListener('click', () => selectWeapon(btn.dataset.weapon));
        });

        // Otish tugmasi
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

        // Qayta o'qlash
        if (btnReload) {
            btnReload.addEventListener('click', triggerReload);
        }

        // Pauza / Davom etish / Qayta boshlash
        if (btnPause) {
            btnPause.addEventListener('click', () => {
                State.paused = true;
                State.isFiring = false;
                updatePauseStats();
                if (pauseScreen) pauseScreen.classList.remove('hidden');
            });
        }
        if (btnResume) {
            btnResume.addEventListener('click', () => {
                State.paused = false;
                if (pauseScreen) pauseScreen.classList.add('hidden');
            });
        }
        if (btnRestart) {
            btnRestart.addEventListener('click', () => {
                State.reset();
                State.paused = false;
                syncHUD();
                if (pauseScreen) pauseScreen.classList.add('hidden');
                showStatus('QAYTA BOSHLANDI', 800);
            });
        }

        // Ovozni o'chirish/yoqish
        if (btnMute) {
            btnMute.addEventListener('click', () => {
                if (!window.soundFX || typeof window.soundFX.toggleMute !== 'function') return;
                const isMuted = window.soundFX.toggleMute();
                btnMute.textContent = isMuted ? '🔇' : '🔊';
                showStatus(isMuted ? 'OVOZ O\'CHIRILDI' : 'OVOZ YOQILDI', 700);
            });
        }

        // Fonar testi (o'q yegandagi kabi chaqnaydi)
        if (btnTorchToggle) {
            btnTorchToggle.addEventListener('click', () => {
                Vision.flashHitPattern();
            });
        }

        // Zarba testi tugmasi (o'q yegandagi fonar, vibratsiya va ovozni tekshirish uchun)
        if (btnTestHit) {
            btnTestHit.addEventListener('click', () => {
                window.PulseTagTakeDamage(20);
            });
        }
    }

    // Ishga tushirish
    Vision.init(videoEl);
    FX.init(canvasEl);
    bindEvents();
    syncHUD();
})();
                
