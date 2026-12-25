'use strict';

(() => {
    if (window.__recoilTacticalUpgradeV4) return;
    window.__recoilTacticalUpgradeV4 = true;

    const MAG_SIZE = 30;
    const LOW_AMMO_AT = 8;

    // Yangi markazlashgan va kattaroq AK-47 uchun bazaviy stvol uchi (%)
    const BASE_MUZZLE_X = 56.5;
    const BASE_MUZZLE_Y = 55.2;

    // Qurolni kattaroq va markazga yaqinroq qilib qo'yish (Light Wars AR uslubida)
    const AK_PRESET_KEY = 'recoil_ak_center_v4';
    const AK_PRESET = {
        scale: 1.42,
        x: 0.17,
        y: -0.23,
        z: -0.42,
        ry: 176,
        rx: 3,
        rz: 0
    };

    const st = {
        lastAmmo: MAG_SIZE,
        reloading: false,
        audioCtx: null,
        hitTimer: null,
        laserTimer: null,
        reloadRaf: null,
        sensorsStarted: false
    };

    // Prujina-inersiya fizikasi (Spring-Mass-Damper)
    const phys = {
        x: 0, y: 0, roll: 0,
        vx: 0, vy: 0, vRoll: 0,
        tx: 0, ty: 0, tRoll: 0,
        kickY: 0, kickScale: 0,
        walkEnergy: 0, walkPhase: 0,
        lastAlpha: null, lastBeta: null, lastGamma: null
    };

    const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

    function applyCenteredAKOnce() {
        try {
            if (localStorage.getItem(AK_PRESET_KEY) === '1') return;
        } catch (_) {}

        let applied = false;
        Object.keys(AK_PRESET).forEach((k) => {
            const el = document.getElementById('s-' + k);
            if (!el) return;
            el.value = String(AK_PRESET[k]);
            el.dispatchEvent(new Event('input', { bubbles: true }));
            applied = true;
        });

        if (applied) {
            try { localStorage.setItem(AK_PRESET_KEY, '1'); } catch (_) {}
        }
    }

    function playHitFX(isCrit) {
        try {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return;
            if (!st.audioCtx) st.audioCtx = new AC();
            if (st.audioCtx.state === 'suspended') st.audioCtx.resume().catch(() => {});
            const ac = st.audioCtx;
            const t = ac.currentTime;

            const osc = ac.createOscillator();
            const g = ac.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(isCrit ? 1900 : 1350, t);
            osc.frequency.exponentialRampToValueAtTime(620, t + 0.045);
            g.gain.setValueAtTime(0.16, t);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
            osc.connect(g).connect(ac.destination);
            osc.start(t);
            osc.stop(t + 0.055);
        } catch (_) {}
    }

    function makeEl(tag, id, cls, html) {
        const el = document.createElement(tag);
        if (id) el.id = id;
        el.className = ('tu-ui ' + (cls || '')).trim();
        el.dataset.csOwn = '1';
        if (html) el.innerHTML = html;
        return el;
    }

    const laserLayer = makeEl('div', 'tu-laser-layer', '', `
        <svg id="tu-laser-svg" viewBox="0 0 100 100" preserveAspectRatio="none">
            <line id="tu-laser-glow" x1="${BASE_MUZZLE_X}" y1="${BASE_MUZZLE_Y}" x2="50" y2="50"></line>
            <line id="tu-laser-core" x1="${BASE_MUZZLE_X}" y1="${BASE_MUZZLE_Y}" x2="50" y2="50"></line>
        </svg>
        <div id="tu-laser-dot"></div>
    `);
    const hitmarker  = makeEl('div', 'tu-hitmarker', '', '<span></span><span></span><span></span><span></span>');
    const ammoMeter  = makeEl('div', 'tu-ammo-meter', '', '<div id="tu-ammo-fill"></div>');
    const ammoAlert  = makeEl('div', 'tu-ammo-alert', '', 'LOW AMMO');
    const reloadRing = makeEl('div', 'tu-reload-ring', '', `
        <svg viewBox="0 0 68 68">
            <circle id="tu-reload-bg" cx="34" cy="34" r="30"></circle>
            <circle id="tu-reload-fg" cx="34" cy="34" r="30"></circle>
        </svg>
        <div id="tu-reload-lbl">RELOAD</div>
    `);

    const allNodes = [laserLayer, hitmarker, ammoMeter, ammoAlert, reloadRing];

    function mountAll() {
        const fs = document.fullscreenElement;
        const root = (fs && fs.tagName !== 'VIDEO' && fs.tagName !== 'CANVAS') ? fs : document.body;
        if (!root) return;
        allNodes.forEach(n => { if (!root.contains(n)) root.appendChild(n); });
    }

    // Sensorlar: Giroskop (burish va yonbosh og'ish) + Akselerometr (yurish va silkinish)
    function startSensors() {
        if (st.sensorsStarted) return;
        st.sensorsStarted = true;

        const reqPerm = (Evt) => {
            if (typeof Evt !== 'undefined' && typeof Evt.requestPermission === 'function') {
                Evt.requestPermission().catch(() => {});
            }
        };
        reqPerm(window.DeviceOrientationEvent);
        reqPerm(window.DeviceMotionEvent);

        const getOrientSign = () => {
            const ang = (screen.orientation && typeof screen.orientation.angle === 'number')
                ? screen.orientation.angle
                : (typeof window.orientation === 'number' ? window.orientation : 90);
            return ang === 270 || ang === -90 ? -1 : 1;
        };

        // 1. Giroskop: telefonni yonga og'dirganda qurol og'ishi + burish inersiyasi
        window.addEventListener('deviceorientation', (e) => {
            if (e.beta == null || e.gamma == null) return;
            const sign = getOrientSign();
            const isLand = window.innerWidth >= window.innerHeight;

            // Telefonni chapga/o'ngga og'dirish burchagi (roll)
            const tiltDeg = isLand ? (e.beta * sign) : e.gamma;
            phys.tRoll = clamp(tiltDeg * 0.42, -14, 14);

            // Burish tezligidan inersiya (lag) hisoblash
            if (phys.lastAlpha !== null && e.alpha !== null) {
                let dA = e.alpha - phys.lastAlpha;
                if (dA > 180) dA -= 360;
                if (dA < -180) dA += 360;
                const dPitch = (isLand ? e.gamma : e.beta) - (isLand ? phys.lastGamma : phys.lastBeta);

                if (Math.abs(dA) < 30 && Math.abs(dPitch) < 30) {
                    phys.vx += clamp(dA * 22, -160, 160);
                    phys.vy += clamp(dPitch * 16 * sign, -120, 120);
                }
            }
            phys.lastAlpha = e.alpha;
            phys.lastBeta = e.beta;
            phys.lastGamma = e.gamma;
        }, { passive: true });

        // 2. Akselerometr + RotationRate: yurish tebranishi va silkinish zarbalari
        window.addEventListener('devicemotion', (e) => {
            const sign = getOrientSign();
            const rr = e.rotationRate;
            if (rr && (rr.alpha != null || rr.beta != null)) {
                // Tez burilganda qurol qarshi tomonga inersiya bilan og'adi
                phys.vx += clamp((rr.alpha || 0) * 0.9, -90, 90);
                phys.vy += clamp((rr.beta || 0) * 0.7 * sign, -70, 70);
                phys.vRoll += clamp((rr.gamma || 0) * 0.12, -25, 25);
            }

            const acc = e.acceleration;
            if (acc && (acc.x != null || acc.y != null || acc.z != null)) {
                const ax = acc.x || 0;
                const ay = acc.y || 0;
                const az = acc.z || 0;
                const mag = Math.sqrt(ax * ax + ay * ay + az * az);

                // Silkinish impulsi
                if (mag > 0.6) {
                    phys.vx += clamp(-ay * 14 * sign, -110, 110);
                    phys.vy += clamp(ax * 14 * sign, -110, 110);
                    phys.walkEnergy = Math.min(1.6, phys.walkEnergy + mag * 0.14);
                }
            }
        }, { passive: true });
    }

    // 60 FPS fizika sikli (qurol + lazer sinxron)
    let lastT = performance.now();
    const glowLine = laserLayer.querySelector('#tu-laser-glow');
    const coreLine = laserLayer.querySelector('#tu-laser-core');

    function physicsLoop(now) {
        requestAnimationFrame(physicsLoop);
        const dt = Math.min((now - lastT) / 1000, 0.04);
        lastT = now;

        if (document.documentElement.getAttribute('data-cs-in-game') !== '1') return;

        // Yurish tebranishi (figure-8 walk bobbing)
        phys.walkEnergy *= Math.exp(-3.2 * dt);
        phys.walkPhase += dt * (2.6 + phys.walkEnergy * 5.2);
        const bobX = Math.sin(phys.walkPhase) * (2.5 + phys.walkEnergy * 11);
        const bobY = Math.abs(Math.cos(phys.walkPhase)) * (2.0 + phys.walkEnergy * 9);

        // Nafas olish (idle breathing)
        const breathY = Math.sin(now * 0.0024) * 3.0;
        const breathX = Math.cos(now * 0.0014) * 1.8;

        // Otilganda orqaga tepish qaytishi
        phys.kickY *= Math.exp(-16 * dt);
        phys.kickScale *= Math.exp(-14 * dt);

        // Prujina fizikasi: F = -k*(x - target) - d*v
        const k = 42, d = 8.5;
        phys.vx += (-k * (phys.x - phys.tx) - d * phys.vx) * dt;
        phys.vy += (-k * (phys.y - phys.ty) - d * phys.vy) * dt;
        phys.vRoll += (-36 * (phys.roll - phys.tRoll) - 7.5 * phys.vRoll) * dt;

        phys.x = clamp(phys.x + phys.vx * dt, -34, 34);
        phys.y = clamp(phys.y + phys.vy * dt, -22, 24);
        phys.roll = clamp(phys.roll + phys.vRoll * dt, -16, 16);

        const finalX = phys.x + bobX + breathX;
        const finalY = phys.y + bobY + breathY + phys.kickY;
        const finalRoll = phys.roll + (phys.x * 0.14);
        const finalScale = 1.18 + phys.kickScale;

        const rootStyle = document.documentElement.style;
        rootStyle.setProperty('--tu-gx', finalX.toFixed(2) + 'px');
        rootStyle.setProperty('--tu-gy', finalY.toFixed(2) + 'px');
        rootStyle.setProperty('--tu-roll', finalRoll.toFixed(2) + 'deg');
        rootStyle.setProperty('--tu-gscale', finalScale.toFixed(3));

        // Lazer boshini qurol harakati bilan sinxron siljitish
        const vw = Math.max(1, window.innerWidth);
        const vh = Math.max(1, window.innerHeight);
        const mx = BASE_MUZZLE_X + (finalX / vw) * 100 - finalRoll * 0.12;
        const my = BASE_MUZZLE_Y + (finalY / vh) * 100 - phys.kickY * 0.08;
        const tx = 50 + (phys.x / vw) * 18;
        const ty = 50 + (phys.y / vh) * 18 - phys.kickY * 0.12;

        if (glowLine && coreLine) {
            glowLine.setAttribute('x1', mx.toFixed(2));
            glowLine.setAttribute('y1', my.toFixed(2));
            glowLine.setAttribute('x2', tx.toFixed(2));
            glowLine.setAttribute('y2', ty.toFixed(2));
            coreLine.setAttribute('x1', mx.toFixed(2));
            coreLine.setAttribute('y1', my.toFixed(2));
            coreLine.setAttribute('x2', tx.toFixed(2));
            coreLine.setAttribute('y2', ty.toFixed(2));
        }
    }

    function triggerShotFeedback(isCrit = false) {
        // Recoil impulsi
        phys.kickY = Math.min(18, phys.kickY + 9);
        phys.kickScale = Math.min(0.06, phys.kickScale + 0.032);
        phys.vRoll += (Math.random() - 0.5) * 28;
        phys.vy -= 45;

        laserLayer.classList.add('kick');
        clearTimeout(st.laserTimer);
        st.laserTimer = setTimeout(() => laserLayer.classList.remove('kick'), 65);

        hitmarker.classList.toggle('crit', isCrit);
        hitmarker.classList.add('show');
        clearTimeout(st.hitTimer);
        st.hitTimer = setTimeout(() => hitmarker.classList.remove('show'), 130);

        playHitFX(isCrit);
        try { if (navigator.vibrate) navigator.vibrate(15); } catch (_) {}
    }

    function startReloadAnim(durationMs = 2200) {
        const fg = reloadRing.querySelector('#tu-reload-fg');
        if (!fg) return;
        st.reloading = true;
        laserLayer.classList.add('off');
        phys.tRoll = -14;
        phys.ty = 18;
        cancelAnimationFrame(st.reloadRaf);
        reloadRing.classList.add('active');
        const t0 = performance.now();
        const circ = 188.5;

        const step = (now) => {
            const p = Math.min(1, (now - t0) / durationMs);
            fg.style.strokeDashoffset = String(circ * (1 - p));
            if (p < 1) {
                st.reloadRaf = requestAnimationFrame(step);
            } else {
                st.reloading = false;
                phys.ty = 0;
                reloadRing.classList.remove('active');
                fg.style.strokeDashoffset = String(circ);
                laserLayer.classList.remove('off');
            }
        };
        st.reloadRaf = requestAnimationFrame(step);
    }

    function updateAmmoUI(cur) {
        const fill = ammoMeter.querySelector('#tu-ammo-fill');
        const pct = Math.max(0, Math.min(100, (cur / MAG_SIZE) * 100));
        if (fill) fill.style.height = pct + '%';

        ammoMeter.classList.toggle('low', cur > 0 && cur <= LOW_AMMO_AT);
        ammoMeter.classList.toggle('empty', cur <= 0);

        if (cur <= 0) {
            ammoAlert.textContent = 'NO AMMO';
            ammoAlert.classList.add('show');
        } else if (cur <= LOW_AMMO_AT) {
            ammoAlert.textContent = 'LOW AMMO';
            ammoAlert.classList.add('show');
        } else {
            ammoAlert.classList.remove('show');
        }
    }

    function watchGameState() {
        const ammoEl = document.getElementById('ammo-cur');
        if (ammoEl) {
            st.lastAmmo = parseInt(ammoEl.textContent, 10) || 0;
            updateAmmoUI(st.lastAmmo);

            const obs = new MutationObserver(() => {
                const cur = parseInt(ammoEl.textContent, 10);
                if (isNaN(cur)) return;
                if (cur < st.lastAmmo) {
                    triggerShotFeedback(Math.random() < 0.22);
                }
                st.lastAmmo = cur;
                updateAmmoUI(cur);
            });
            obs.observe(ammoEl, { childList: true, characterData: true, subtree: true });
        }

        const btnReload = document.getElementById('btn-reload');
        if (btnReload) {
            btnReload.addEventListener('click', () => {
                if (st.lastAmmo < MAG_SIZE) startReloadAnim(2200);
            });
        }

        const scopeEl = document.getElementById('cs-scope-overlay');
        if (scopeEl) {
            const sObs = new MutationObserver(() => {
                const scoped = scopeEl.style.display === 'block';
                laserLayer.classList.toggle('off', scoped || st.reloading);
            });
            sObs.observe(scopeEl, { attributes: true, attributeFilter: ['style'] });
        }
    }

    function init() {
        mountAll();
        watchGameState();
        setTimeout(applyCenteredAKOnce, 500);
        window.addEventListener('pointerdown', startSensors, { once: true, passive: true });
        startSensors();
        requestAnimationFrame(physicsLoop);
    }

    document.addEventListener('fullscreenchange', mountAll);
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
