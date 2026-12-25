'use strict';

(() => {
    if (window.__recoilTacticalUpgradeV1) return;
    window.__recoilTacticalUpgradeV1 = true;

    const MAG_SIZE = 30;
    const LOW_AMMO_AT = 8;
    const SMOKE_COOLDOWN_MS = 9000;

    const st = {
        aimOn: false,
        torchOn: false,
        lastAmmo: MAG_SIZE,
        smokeReadyAt: 0,
        pickupActive: false,
        audioCtx: null,
        hitTimer: null,
        laserTimer: null,
        reloadRaf: null
    };

    // Ovoz effektlari (tashqi mp3 shart emas)
    function playFX(kind) {
        try {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return;
            if (!st.audioCtx) st.audioCtx = new AC();
            if (st.audioCtx.state === 'suspended') st.audioCtx.resume().catch(() => {});
            const ac = st.audioCtx;
            const t = ac.currentTime;

            if (kind === 'hit' || kind === 'crit') {
                const osc = ac.createOscillator();
                const g = ac.createGain();
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(kind === 'crit' ? 1900 : 1350, t);
                osc.frequency.exponentialRampToValueAtTime(620, t + 0.045);
                g.gain.setValueAtTime(0.18, t);
                g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
                osc.connect(g).connect(ac.destination);
                osc.start(t);
                osc.stop(t + 0.055);
            } else if (kind === 'pickup') {
                [660, 990].forEach((freq, idx) => {
                    const osc = ac.createOscillator();
                    const g = ac.createGain();
                    osc.type = 'sine';
                    osc.frequency.setValueAtTime(freq, t + idx * 0.07);
                    g.gain.setValueAtTime(0.16, t + idx * 0.07);
                    g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.07 + 0.12);
                    osc.connect(g).connect(ac.destination);
                    osc.start(t + idx * 0.07);
                    osc.stop(t + idx * 0.07 + 0.13);
                });
            } else if (kind === 'smoke') {
                const len = Math.floor(ac.sampleRate * 0.85);
                const buf = ac.createBuffer(1, len, ac.sampleRate);
                const data = buf.getChannelData(0);
                for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
                const src = ac.createBufferSource();
                src.buffer = buf;
                const flt = ac.createBiquadFilter();
                flt.type = 'bandpass';
                flt.frequency.setValueAtTime(1600, t);
                flt.frequency.exponentialRampToValueAtTime(480, t + 0.85);
                const g = ac.createGain();
                g.gain.setValueAtTime(0.28, t);
                g.gain.exponentialRampToValueAtTime(0.001, t + 0.85);
                src.connect(flt).connect(g).connect(ac.destination);
                src.start(t);
            }
        } catch (_) {}
    }

    // Elementlarni yaratish (barchasi data-cs-own="1" — fix_screen.js tegmaydi)
    function makeEl(tag, id, cls, html) {
        const el = document.createElement(tag);
        if (id) el.id = id;
        el.className = ('tu-ui ' + (cls || '')).trim();
        el.dataset.csOwn = '1';
        if (html) el.innerHTML = html;
        return el;
    }

    const laserLayer = makeEl('div', 'tu-laser-layer', '', '<div id="tu-laser-beam"></div><div id="tu-laser-dot"></div>');
    const adsOverlay = makeEl('div', 'tu-ads-overlay', '', '<div id="tu-ads-frame"><div id="tu-ads-ring"></div><div id="tu-ads-reddot"></div></div>');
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
    const smokeLayer = makeEl('div', 'tu-smoke-layer', '', '');
    const arPickup   = makeEl('button', 'tu-ar-pickup', '', `
        <span style="font-size:18px">🔋</span>
        <span>+1 MAGAZINE</span>
        <span class="tu-pk-dist">1.5M • OLISH</span>
    `);
    arPickup.type = 'button';

    const controls = makeEl('div', 'tu-controls', '', `
        <button type="button" id="tu-btn-aim" class="tu-btn" data-cs-own="1">
            <span class="ico">🎯</span><span>AIM</span>
        </button>
        <button type="button" id="tu-btn-smoke" class="tu-btn" data-cs-own="1">
            <span class="ico">💨</span><span>SMOKE</span>
        </button>
        <button type="button" id="tu-btn-torch" class="tu-btn" data-cs-own="1">
            <span class="ico">🔦</span><span>CHIR.</span>
        </button>
    `);

    const allNodes = [laserLayer, adsOverlay, hitmarker, ammoMeter, ammoAlert, reloadRing, smokeLayer, arPickup, controls];

    function mountAll() {
        const fs = document.fullscreenElement;
        const root = (fs && fs.tagName !== 'VIDEO' && fs.tagName !== 'CANVAS') ? fs : document.body;
        if (!root) return;
        allNodes.forEach(n => { if (!root.contains(n)) root.appendChild(n); });
    }

    // 1. AIM (Kollimator pritsel + kamera yaqinlashishi)
    function setAIM(on) {
        st.aimOn = !!on;
        adsOverlay.classList.toggle('active', st.aimOn);
        const btnAim = controls.querySelector('#tu-btn-aim');
        if (btnAim) btnAim.classList.toggle('active', st.aimOn);

        const vid = document.getElementById('camera-feed');
        if (st.aimOn) {
            document.documentElement.style.setProperty('--cs-zoom', '1.65');
            if (vid) vid.dataset.recoilZoomed = '1';
        } else {
            document.documentElement.style.setProperty('--cs-zoom', '1');
            if (vid) delete vid.dataset.recoilZoomed;
        }
        playFX('hit');
    }

    // 2. Hitmarker va lazer silkinishi
    function triggerShotFeedback(isCrit = false) {
        // Lazer tepishi
        laserLayer.classList.add('kick');
        clearTimeout(st.laserTimer);
        st.laserTimer = setTimeout(() => laserLayer.classList.remove('kick'), 65);

        // Hitmarker (X)
        hitmarker.classList.toggle('crit', isCrit);
        hitmarker.classList.add('show');
        clearTimeout(st.hitTimer);
        st.hitTimer = setTimeout(() => hitmarker.classList.remove('show'), 130);

        playFX(isCrit ? 'crit' : 'hit');
        try { if (navigator.vibrate) navigator.vibrate(16); } catch (_) {}
    }

    // 3. Reload aylanma animatsiyasi (2.2 soniya — AK-47 bilan mos)
    function startReloadAnim(durationMs = 2200) {
        const fg = reloadRing.querySelector('#tu-reload-fg');
        if (!fg) return;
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
                reloadRing.classList.remove('active');
                fg.style.strokeDashoffset = String(circ);
            }
        };
        st.reloadRaf = requestAnimationFrame(step);
    }

    // 4. AR +1 MAGAZINE (O'q kamayganda ekranda paydo bo'ladi)
    function showPickup() {
        if (st.pickupActive) return;
        st.pickupActive = true;
        const leftPct = 30 + Math.floor(Math.random() * 40);
        const topPct  = 58 + Math.floor(Math.random() * 18);
        arPickup.style.left = leftPct + '%';
        arPickup.style.top  = topPct + '%';
        arPickup.classList.add('show');
    }

    function collectPickup() {
        if (!st.pickupActive) return;
        st.pickupActive = false;
        arPickup.classList.remove('show');
        playFX('pickup');
        try { if (navigator.vibrate) navigator.vibrate([25, 30, 40]); } catch (_) {}

        // Reload tugmasini bosib o'qdonni to'ldirish
        const btnR = document.getElementById('btn-reload');
        if (btnR) btnR.click();
    }

    // 5. Granata tutuni
    function throwSmoke() {
        const now = Date.now();
        if (now < st.smokeReadyAt) return;
        st.smokeReadyAt = now + SMOKE_COOLDOWN_MS;
        playFX('smoke');
        try { if (navigator.vibrate) navigator.vibrate(35); } catch (_) {}

        const btnSmoke = controls.querySelector('#tu-btn-smoke');
        if (btnSmoke) {
            btnSmoke.disabled = true;
            setTimeout(() => { btnSmoke.disabled = false; }, SMOKE_COOLDOWN_MS);
        }

        for (let i = 0; i < 9; i++) {
            const puff = document.createElement('div');
            puff.className = 'tu-smoke-puff';
            const size = 140 + Math.random() * 160;
            puff.style.width = size + 'px';
            puff.style.height = size + 'px';
            puff.style.left = (28 + Math.random() * 44) + '%';
            puff.style.top  = (32 + Math.random() * 38) + '%';
            puff.style.animationDelay = (i * 0.08) + 's';
            smokeLayer.appendChild(puff);
            setTimeout(() => puff.remove(), 5200);
        }
    }

    // 6. Chiroq (Fonar) tugmasi
    function toggleTorch() {
        const vid = document.getElementById('camera-feed');
        const track = vid && vid.srcObject && vid.srcObject.getVideoTracks && vid.srcObject.getVideoTracks()[0];
        if (!track) return;
        st.torchOn = !st.torchOn;
        const btnTorch = controls.querySelector('#tu-btn-torch');
        if (btnTorch) btnTorch.classList.toggle('active', st.torchOn);
        try {
            track.applyConstraints({ advanced: [{ torch: st.torchOn }] }).catch(() => {});
        } catch (_) {}
    }

    // 7. #ammo-cur kuzatuvchisi — index.html dagi otish va reload bilan 100% sinxron
    function updateAmmoUI(cur) {
        const fill = ammoMeter.querySelector('#tu-ammo-fill');
        const pct = Math.max(0, Math.min(100, (cur / MAG_SIZE) * 100));
        if (fill) fill.style.height = pct + '%';

        ammoMeter.classList.toggle('low', cur > 0 && cur <= LOW_AMMO_AT);
        ammoMeter.classList.toggle('empty', cur <= 0);

        if (cur <= 0) {
            ammoAlert.textContent = 'NO AMMO';
            ammoAlert.classList.add('show');
            showPickup();
        } else if (cur <= LOW_AMMO_AT) {
            ammoAlert.textContent = 'LOW AMMO';
            ammoAlert.classList.add('show');
            if (cur <= 5) showPickup();
        } else {
            ammoAlert.classList.remove('show');
        }
    }

    function watchGameState() {
        const ammoEl = document.getElementById('ammo-cur');
        if (ammoEl) {
            st.lastAmmo = parseInt(ammoEl.textContent, 10) || MAG_SIZE;
            updateAmmoUI(st.lastAmmo);

            const obs = new MutationObserver(() => {
                const cur = parseInt(ammoEl.textContent, 10);
                if (isNaN(cur)) return;
                if (cur < st.lastAmmo) {
                    // O'q uzildi!
                    const isCrit = Math.random() < 0.22;
                    triggerShotFeedback(isCrit);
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
    }

    // Tugma hodisalari
    controls.querySelector('#tu-btn-aim').addEventListener('click', (e) => {
        e.stopPropagation();
        setAIM(!st.aimOn);
    });
    controls.querySelector('#tu-btn-smoke').addEventListener('click', (e) => {
        e.stopPropagation();
        throwSmoke();
    });
    controls.querySelector('#tu-btn-torch').addEventListener('click', (e) => {
        e.stopPropagation();
        toggleTorch();
    });
    arPickup.addEventListener('click', (e) => {
        e.stopPropagation();
        collectPickup();
    });

    // Ishga tushirish
    function init() {
        mountAll();
        watchGameState();
    }

    document.addEventListener('fullscreenchange', mountAll);
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    // Tashqaridan boshqarish uchun API
    window.RecoilTactical = { setAIM, triggerShotFeedback, throwSmoke, showPickup, toggleTorch };
})();
