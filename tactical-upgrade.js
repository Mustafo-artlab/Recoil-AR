'use strict';

(() => {
    if (window.__recoilTacticalUpgradeV2) return;
    window.__recoilTacticalUpgradeV2 = true;

    const MAG_SIZE = 30;
    const LOW_AMMO_AT = 8;

    // AK-47 stvol uchining ekrandagi koordinatasi (%)
    // Agar biroz siljitish kerak bo'lsa, shu 2 ta sonni o'zgartirish kifoya
    const MUZZLE_X = 63.6;
    const MUZZLE_Y = 58.6;

    const st = {
        lastAmmo: MAG_SIZE,
        reloading: false,
        audioCtx: null,
        hitTimer: null,
        laserTimer: null,
        reloadRaf: null
    };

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
            <line id="tu-laser-glow" x1="${MUZZLE_X}" y1="${MUZZLE_Y}" x2="50" y2="50"></line>
            <line id="tu-laser-core" x1="${MUZZLE_X}" y1="${MUZZLE_Y}" x2="50" y2="50"></line>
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

    function setLaserCoords(x1, y1, x2, y2) {
        const glow = laserLayer.querySelector('#tu-laser-glow');
        const core = laserLayer.querySelector('#tu-laser-core');
        if (glow) {
            glow.setAttribute('x1', x1);
            glow.setAttribute('y1', y1);
            glow.setAttribute('x2', x2);
            glow.setAttribute('y2', y2);
        }
        if (core) {
            core.setAttribute('x1', x1);
            core.setAttribute('y1', y1);
            core.setAttribute('x2', x2);
            core.setAttribute('y2', y2);
        }
    }

    // Otishda lazer stvoldan tepadi va hitmarker yonadi
    function triggerShotFeedback(isCrit = false) {
        laserLayer.classList.add('kick');
        setLaserCoords(MUZZLE_X, MUZZLE_Y - 2.2, 50, 48.2);
        clearTimeout(st.laserTimer);
        st.laserTimer = setTimeout(() => {
            laserLayer.classList.remove('kick');
            setLaserCoords(MUZZLE_X, MUZZLE_Y, 50, 50);
        }, 65);

        hitmarker.classList.toggle('crit', isCrit);
        hitmarker.classList.add('show');
        clearTimeout(st.hitTimer);
        st.hitTimer = setTimeout(() => hitmarker.classList.remove('show'), 130);

        playHitFX(isCrit);
        try { if (navigator.vibrate) navigator.vibrate(15); } catch (_) {}
    }

    // Reload paytida lazer vaqtincha o'chib, aylanma indikator ishlaydi
    function startReloadAnim(durationMs = 2200) {
        const fg = reloadRing.querySelector('#tu-reload-fg');
        if (!fg) return;
        st.reloading = true;
        laserLayer.classList.add('off');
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

        // 1X -> 2X/4X pritsel (scope) ochilganda lazerni yashirish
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
    }

    document.addEventListener('fullscreenchange', mountAll);
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
