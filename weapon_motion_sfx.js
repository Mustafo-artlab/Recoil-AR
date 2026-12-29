'use strict';

(() => {
    if (window.__recoilWeaponMotionSfxV1) return;
    window.__recoilWeaponMotionSfxV1 = true;

    const CFG_KEY = 'recoil_motion_sfx_v1';
    const MAIN_PREFS_KEY = 'recoil_cs16_v5';

    const DEFAULT_CFG = {
        enabled: true,
        vol: 0.90,
        sens: 1.00
    };

    const loadCfg = () => {
        try {
            const raw = JSON.parse(localStorage.getItem(CFG_KEY) || 'null');
            if (raw && typeof raw === 'object') {
                return {
                    enabled: raw.enabled !== false,
                    vol: clamp(Number(raw.vol) || DEFAULT_CFG.vol, 0, 1.5),
                    sens: clamp(Number(raw.sens) || DEFAULT_CFG.sens, 0.4, 2.0)
                };
            }
        } catch (_) {}
        return { ...DEFAULT_CFG };
    };

    const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
    const saveCfg = () => { try { localStorage.setItem(CFG_KEY, JSON.stringify(cfg)); } catch (_) {} };
    const getLang = () => ((window.__recoilLang || document.documentElement.lang || '').toLowerCase() === 'en' ? 'en' : 'uz');
    const tr = (uz, en) => (getLang() === 'en' ? en : uz);

    const cfg = loadCfg();

    const st = {
        ac: null,
        comp: null,
        noiseBuf: null,
        sensorsBound: false,
        reloading: false,
        reloadFailSafe: null,
        lastBurstTime: 0,
        lastDirTime: 0,
        lastEventTime: 0,
        prevYaw: 0,
        prevPitch: 0,
        prevRoll: 0,
        smoothYaw: 0,
        wasFast: false,
        peakFastSpeed: 0,
        peakFastYaw: 0,
        gx: 0, gy: 0, gz: 0, gInit: false,
        hasGyro: false
    };

    function readMainPrefs() {
        let masterVol = 0.9;
        let sfxVol = 1.0;
        let rightHand = true;
        try {
            const saved = JSON.parse(localStorage.getItem(MAIN_PREFS_KEY) || 'null');
            if (saved) {
                if (typeof saved.masterVol === 'number') masterVol = saved.masterVol;
                if (typeof saved.sfxVol === 'number') sfxVol = saved.sfxVol;
                if (typeof saved.rightHand === 'boolean') rightHand = saved.rightHand;
            }
        } catch (_) {}

        const mEl = document.getElementById('p-masterVol');
        const sEl = document.getElementById('p-sfxVol');
        if (mEl) { const v = parseFloat(mEl.value); if (!isNaN(v)) masterVol = v; }
        if (sEl) { const v = parseFloat(sEl.value); if (!isNaN(v)) sfxVol = v; }

        return { masterVol, sfxVol, rightHand };
    }

    function isInGame() {
        if (document.documentElement.getAttribute('data-cs-in-game') === '1') return true;
        const hud = document.getElementById('hud');
        return !!(hud && !hud.classList.contains('hidden'));
    }

    function isBlocked() {
        if (st.reloading) return true;
        if (document.documentElement.getAttribute('data-cs-round-over') === '1') return true;
        const opt = document.getElementById('options-win');
        if (opt && !opt.classList.contains('hidden')) return true;
        const edit = document.getElementById('edit-bar');
        if (edit && !edit.classList.contains('hidden')) return true;
        const shop = document.getElementById('recoil-ammo-shop-modal');
        if (shop && getComputedStyle(shop).display !== 'none') return true;
        return false;
    }

    function ensureAudio() {
        try {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return null;
            if (!st.ac) {
                st.ac = new AC();
                st.comp = st.ac.createDynamicsCompressor();
                st.comp.threshold.value = -16;
                st.comp.knee.value = 18;
                st.comp.ratio.value = 6;
                st.comp.attack.value = 0.002;
                st.comp.release.value = 0.09;
                st.comp.connect(st.ac.destination);

                const sr = st.ac.sampleRate;
                st.noiseBuf = st.ac.createBuffer(1, sr, sr);
                const ch = st.noiseBuf.getChannelData(0);
                for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
            }
            if (st.ac.state === 'suspended') st.ac.resume().catch(() => {});
            return st.ac;
        } catch (_) {
            return null;
        }
    }

    function createOutput(panVal) {
        const ac = st.ac;
        if (typeof ac.createStereoPanner === 'function') {
            const pan = ac.createStereoPanner();
            pan.pan.setValueAtTime(clamp(panVal, -0.9, 0.9), ac.currentTime);
            pan.connect(st.comp);
            return pan;
        }
        return st.comp;
    }

    function steelClink(out, t0, baseFreq, gainAmt, dur, qVal) {
        const ac = st.ac;
        if (!st.noiseBuf || gainAmt <= 0.001) return;

        // 1. Keskin metall ishqalanish/urilish zarbasi (noise transient)
        const src = ac.createBufferSource();
        src.buffer = st.noiseBuf;
        const bp = ac.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(clamp(baseFreq * (0.94 + Math.random() * 0.14), 400, 12000), t0);
        bp.Q.value = qVal || 7.5;

        const g = ac.createGain();
        g.gain.setValueAtTime(0.0008, t0);
        g.gain.linearRampToValueAtTime(gainAmt, t0 + 0.002);
        g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);

        src.connect(bp).connect(g).connect(out);
        src.start(t0, Math.random() * 0.7, dur + 0.015);

        // 2. Po'lat halqa va skoba rezonansi (inharmonic metallic ring)
        const ratios = [1.0, 1.547 + (Math.random() - 0.5) * 0.08];
        for (let i = 0; i < ratios.length; i++) {
            const osc = ac.createOscillator();
            const og = ac.createGain();
            osc.type = i === 0 ? 'triangle' : 'sine';
            const f = clamp(baseFreq * ratios[i] * (0.96 + Math.random() * 0.08), 500, 11000);
            osc.frequency.setValueAtTime(f, t0);
            osc.frequency.exponentialRampToValueAtTime(Math.max(120, f * 0.94), t0 + dur * 0.95);
            const lv = gainAmt * (i === 0 ? 0.34 : 0.18);
            og.gain.setValueAtTime(0.0008, t0);
            og.gain.linearRampToValueAtTime(lv, t0 + 0.0015);
            og.gain.exponentialRampToValueAtTime(0.0008, t0 + dur * (i === 0 ? 0.9 : 0.65));
            osc.connect(og).connect(out);
            osc.start(t0);
            osc.stop(t0 + dur + 0.02);
        }
    }

    function bodyKnock(out, t0, gainAmt) {
        const ac = st.ac;
        if (!st.noiseBuf || gainAmt <= 0.001) return;

        // Magazin qulfi / metall korpusning pastroq "taq" ovozi
        const src = ac.createBufferSource();
        src.buffer = st.noiseBuf;
        const bp = ac.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(760 + Math.random() * 320, t0);
        bp.Q.value = 2.8;

        const g = ac.createGain();
        g.gain.setValueAtTime(0.0008, t0);
        g.gain.linearRampToValueAtTime(gainAmt, t0 + 0.002);
        g.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.032);
        src.connect(bp).connect(g).connect(out);
        src.start(t0, Math.random() * 0.7, 0.045);

        const osc = ac.createOscillator();
        const og = ac.createGain();
        osc.type = 'triangle';
        const f0 = 260 + Math.random() * 80;
        osc.frequency.setValueAtTime(f0, t0);
        osc.frequency.exponentialRampToValueAtTime(105, t0 + 0.028);
        og.gain.setValueAtTime(0.0008, t0);
        og.gain.linearRampToValueAtTime(gainAmt * 0.62, t0 + 0.002);
        og.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.032);
        osc.connect(og).connect(out);
        osc.start(t0);
        osc.stop(t0 + 0.04);
    }

    function gearRustle(out, t0, gainAmt, dur) {
        const ac = st.ac;
        if (!st.noiseBuf || gainAmt <= 0.001) return;

        const src = ac.createBufferSource();
        src.buffer = st.noiseBuf;
        const bp = ac.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1150 + Math.random() * 420, t0);
        bp.Q.value = 1.2;

        const g = ac.createGain();
        g.gain.setValueAtTime(0.0008, t0);
        g.gain.linearRampToValueAtTime(gainAmt, t0 + dur * 0.25);
        g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
        src.connect(bp).connect(g).connect(out);
        src.start(t0, Math.random() * 0.7, dur + 0.015);
    }
    function playMetallicBurst(intensity, panVal, kind) {
        if (!cfg.enabled) return;
        const ac = ensureAudio();
        if (!ac || ac.state !== 'running') return;

        const mp = readMainPrefs();
        const baseGain = clamp(intensity, 0.14, 1.0) * cfg.vol * mp.masterVol * mp.sfxVol * 0.44;
        if (baseGain <= 0.005) return;

        const out = createOutput(panVal);
        const now = ac.currentTime;

        if (kind === 'reverse') {
            // U yoqdan bu yoqqa keskin qaytganda: qo'shaloq "shiq-taq!"
            gearRustle(out, now, baseGain * 0.22, 0.085);
            bodyKnock(out, now, baseGain * 0.62);
            steelClink(out, now + 0.004, 3100 + Math.random() * 900, baseGain * 0.85, 0.036, 7.2);
            steelClink(out, now + 0.044 + Math.random() * 0.018, 4200 + Math.random() * 1400, baseGain * 0.68, 0.030, 8.8);
            if (intensity > 0.52) {
                steelClink(out, now + 0.098 + Math.random() * 0.025, 5100 + Math.random() * 1200, baseGain * 0.36, 0.022, 10.5);
            }
        } else if (kind === 'whip') {
            // Bir tomonga keskin burilganda: "shiq... shiq"
            gearRustle(out, now, baseGain * 0.26, 0.095);
            steelClink(out, now, 3400 + Math.random() * 1100, baseGain * 0.82, 0.034, 8.0);
            if (intensity > 0.42) {
                bodyKnock(out, now + 0.010, baseGain * 0.48);
                steelClink(out, now + 0.048 + Math.random() * 0.022, 4600 + Math.random() * 1300, baseGain * 0.46, 0.025, 9.5);
            }
            if (intensity > 0.72) {
                steelClink(out, now + 0.092 + Math.random() * 0.028, 2850 + Math.random() * 750, baseGain * 0.30, 0.028, 7.0);
            }
        } else if (kind === 'stop' || kind === 'jolt') {
            // Keskin to'xtash yoki silkinishda: "taq-shiq"
            bodyKnock(out, now, baseGain * 0.65);
            steelClink(out, now + 0.012, 3900 + Math.random() * 1400, baseGain * 0.58, 0.026, 9.0);
            if (intensity > 0.55) {
                steelClink(out, now + 0.056 + Math.random() * 0.022, 5200 + Math.random() * 1000, baseGain * 0.32, 0.020, 10.5);
            }
        } else if (kind === 'tilt') {
            // Yon tomonga qiyshaytirganda: yengil metall qimir
            bodyKnock(out, now, baseGain * 0.36);
            steelClink(out, now + 0.008, 4300 + Math.random() * 1100, baseGain * 0.52, 0.024, 9.2);
            steelClink(out, now + 0.046 + Math.random() * 0.015, 5400 + Math.random() * 1000, baseGain * 0.28, 0.018, 11.0);
        } else {
            // Oddiy tezroq harakat (sway)
            gearRustle(out, now, baseGain * 0.16, 0.068);
            steelClink(out, now, 3800 + Math.random() * 1400, baseGain * 0.48, 0.024, 9.5);
        }
    }

    function getOrientationAxes(rr) {
        const ang = (screen.orientation && typeof screen.orientation.angle === 'number')
            ? screen.orientation.angle
            : (typeof window.orientation === 'number' ? window.orientation : 0);
        const norm = ((ang % 360) + 360) % 360;
        const a = rr.alpha || 0;
        const b = rr.beta || 0;
        const g = rr.gamma || 0;

        // W3C qoidasi: yaw > 0 = chapga burilish (pan < 0)
        if (norm === 90)  return { yaw: b,  pitch: g,  roll: a };
        if (norm === 270) return { yaw: -b, pitch: -g, roll: a };
        if (norm === 180) return { yaw: -g, pitch: -b, roll: a };
        return { yaw: g, pitch: b, roll: a };
    }

    function onMotion(e) {
        if (!cfg.enabled || !isInGame() || isBlocked()) return;

        const nowMs = performance.now();
        const dt = st.lastEventTime ? clamp((nowMs - st.lastEventTime) / 1000, 0.008, 0.08) : 0.016;
        st.lastEventTime = nowMs;

        const sensFactor = 1 / clamp(cfg.sens, 0.4, 2.0);
        const mp = readMainPrefs();
        const shoulderPan = mp.rightHand ? 0.20 : -0.20;

        // 1. Lineer tezlanish (silkinish, qadam, keskin to'xtash)
        let linMag = 0;
        const acc = e.acceleration;
        const accG = e.accelerationIncludingGravity;
        if (acc && acc.x != null && acc.y != null) {
            linMag = Math.hypot(acc.x || 0, acc.y || 0, acc.z || 0);
        } else if (accG && accG.x != null && accG.y != null) {
            const rx = accG.x || 0, ry = accG.y || 0, rz = accG.z || 0;
            if (!st.gInit) {
                st.gx = rx; st.gy = ry; st.gz = rz; st.gInit = true;
            } else {
                st.gx += (rx - st.gx) * 0.14;
                st.gy += (ry - st.gy) * 0.14;
                st.gz += (rz - st.gz) * 0.14;
                linMag = Math.hypot(rx - st.gx, ry - st.gy, rz - st.gz);
            }
        }

        // 2. Giroskop (reskiy chap/o'ng/tepa/past burilish)
        const rr = e.rotationRate;
        if (rr && (rr.alpha != null || rr.beta != null || rr.gamma != null)) {
            st.hasGyro = true;
            const ax = getOrientationAxes(rr);
            const gSpeed = Math.hypot(ax.yaw, ax.pitch, ax.roll * 0.72);
            const yawJerk = Math.abs(ax.yaw - st.prevYaw) / dt;
            const pitchJerk = Math.abs(ax.pitch - st.prevPitch) / dt;
            const rollJerk = Math.abs(ax.roll - st.prevRoll) / dt;
            const totalJerk = Math.hypot(yawJerk, pitchJerk, rollJerk * 0.8);

            const dirPan = clamp(shoulderPan - clamp(ax.yaw / 145, -0.68, 0.68) - clamp(ax.roll / 180, -0.25, 0.25), -0.86, 0.86);

            const reversed = Math.abs(st.smoothYaw) > (38 * sensFactor) &&
                             Math.abs(ax.yaw) > (42 * sensFactor) &&
                             Math.sign(ax.yaw) !== Math.sign(st.smoothYaw) &&
                             (nowMs - st.lastDirTime) > 105;

            const since = nowMs - st.lastBurstTime;

            if (reversed && since >= 110) {
                const power = clamp((Math.abs(ax.yaw - st.smoothYaw) - 55 * sensFactor) / 210, 0.35, 1.0);
                playMetallicBurst(power, dirPan, 'reverse');
                st.lastBurstTime = nowMs;
                st.lastDirTime = nowMs;
                st.wasFast = true;
                st.peakFastSpeed = gSpeed;
                st.peakFastYaw = ax.yaw;
            } else if (gSpeed > (108 * sensFactor) && since >= 145) {
                const power = clamp((gSpeed - 78 * sensFactor) / 215, 0.30, 1.0);
                playMetallicBurst(power, dirPan, 'whip');
                st.lastBurstTime = nowMs;
                st.wasFast = true;
                st.peakFastSpeed = Math.max(st.peakFastSpeed, gSpeed);
                st.peakFastYaw = ax.yaw;
            } else if (Math.abs(ax.roll) > (74 * sensFactor) && since >= 185) {
                const power = clamp((Math.abs(ax.roll) - 52 * sensFactor) / 145, 0.24, 0.78);
                playMetallicBurst(power, dirPan, 'tilt');
                st.lastBurstTime = nowMs;
            } else if (totalJerk > (920 * sensFactor) && since >= 155) {
                const power = clamp((totalJerk - 680 * sensFactor) / 2200, 0.26, 0.86);
                playMetallicBurst(power, dirPan, 'whip');
                st.lastBurstTime = nowMs;
            } else if (st.wasFast && gSpeed < (36 * sensFactor) && since >= 120) {
                // Keskin burilib to'xtagandagi kichik "taq-shiq" aks-sado
                const stopPan = clamp(shoulderPan - clamp(st.peakFastYaw / 170, -0.58, 0.58), -0.82, 0.82);
                const power = clamp((st.peakFastSpeed - 85 * sensFactor) / 280, 0.22, 0.72);
                playMetallicBurst(power, stopPan, 'stop');
                st.lastBurstTime = nowMs;
                st.wasFast = false;
                st.peakFastSpeed = 0;
            } else if (gSpeed > (58 * sensFactor) && since >= 270) {
                const power = clamp((gSpeed - 48 * sensFactor) / 170, 0.16, 0.42);
                playMetallicBurst(power, dirPan, 'sway');
                st.lastBurstTime = nowMs;
            }

            if (gSpeed > 65 * sensFactor) {
                st.peakFastSpeed = Math.max(st.peakFastSpeed, gSpeed);
                st.peakFastYaw = ax.yaw;
                st.wasFast = true;
            } else if (gSpeed < 22 * sensFactor && since > 260) {
                st.wasFast = false;
                st.peakFastSpeed = 0;
            }

            st.smoothYaw += (ax.yaw - st.smoothYaw) * 0.28;
            st.prevYaw = ax.yaw;
            st.prevPitch = ax.pitch;
            st.prevRoll = ax.roll;
        }

        // 3. Keskin sakrash/qadam yoki giroskopsiz telefonlar uchun zaxira
        const linThr = (st.hasGyro ? 3.4 : 2.15) * sensFactor;
        if (linMag > linThr && (nowMs - st.lastBurstTime) >= 195) {
            const power = clamp((linMag - linThr * 0.72) / 6.2, 0.22, 0.85);
            playMetallicBurst(power, shoulderPan, 'jolt');
            st.lastBurstTime = nowMs;
        }
    }

    function startSensors() {
        ensureAudio();
        if (st.sensorsBound) return;
        st.sensorsBound = true;
        if (typeof window.DeviceMotionEvent !== 'undefined' && typeof window.DeviceMotionEvent.requestPermission === 'function') {
            window.DeviceMotionEvent.requestPermission().catch(() => {});
        }
        window.addEventListener('devicemotion', onMotion, { passive: true });
    }

    function playDemo() {
        ensureAudio();
        playMetallicBurst(0.75, -0.68, 'whip');
        setTimeout(() => playMetallicBurst(0.92, 0.72, 'reverse'), 240);
        setTimeout(() => playMetallicBurst(0.48, 0.15, 'stop'), 490);
    }

    function injectOptionsUI() {
        const pane = document.getElementById('pane-aud');
        if (!pane || document.getElementById('wms-opts')) return;

        const wrap = document.createElement('div');
        wrap.id = 'wms-opts';
        wrap.dataset.lmOwn = '1';
        wrap.style.cssText = 'margin-top:8px;padding-top:7px;border-top:1px solid rgba(255,255,255,0.2);';

        wrap.innerHTML = `
            <label class="o-chk"><input id="wms-enabled" type="checkbox"> <span id="wms-lbl-on"></span></label>
            <div class="o-row"><label><span id="wms-lbl-vol"></span> <span id="wms-v-vol"></span></label><input id="wms-vol" type="range" min="0" max="1.5" step="0.05"></div>
            <div class="o-row"><label><span id="wms-lbl-sens"></span> <span id="wms-v-sens"></span></label><input id="wms-sens" type="range" min="0.5" max="1.8" step="0.05"></div>
            <button type="button" id="wms-btn-test" class="cs-btn" style="width:100%;margin-top:2px;"></button>
        `;
        pane.appendChild(wrap);

        const enEl = wrap.querySelector('#wms-enabled');
        const volEl = wrap.querySelector('#wms-vol');
        const sensEl = wrap.querySelector('#wms-sens');
        const vVol = wrap.querySelector('#wms-v-vol');
        const vSens = wrap.querySelector('#wms-v-sens');
        const testBtn = wrap.querySelector('#wms-btn-test');

        const syncLabels = () => {
            wrap.querySelector('#wms-lbl-on').textContent = tr('Qurol harakat ovozi (shiq-shiq)', 'Weapon motion rattle (realistic)');
            wrap.querySelector('#wms-lbl-vol').textContent = tr('Harakat ovozi balandligi', 'Motion rattle volume');
            wrap.querySelector('#wms-lbl-sens').textContent = tr('Burilish sezgirligi', 'Turn sensitivity');
            testBtn.textContent = tr('🔊 Sinab ko‘rish (chap → o‘ng)', '🔊 Test rattle (left → right)');
            enEl.checked = cfg.enabled;
            volEl.value = String(cfg.vol);
            sensEl.value = String(cfg.sens);
            vVol.textContent = cfg.vol.toFixed(2);
            vSens.textContent = cfg.sens.toFixed(2);
        };

        enEl.addEventListener('change', () => { cfg.enabled = enEl.checked; saveCfg(); });
        volEl.addEventListener('input', () => { cfg.vol = clamp(parseFloat(volEl.value) || 0, 0, 1.5); vVol.textContent = cfg.vol.toFixed(2); saveCfg(); });
        sensEl.addEventListener('input', () => { cfg.sens = clamp(parseFloat(sensEl.value) || 1, 0.5, 1.8); vSens.textContent = cfg.sens.toFixed(2); saveCfg(); });
        testBtn.addEventListener('click', (e) => { e.stopPropagation(); playDemo(); });

        window.addEventListener('recoil:langchange', syncLabels);
        syncLabels();
    }

    function init() {
        injectOptionsUI();
        window.addEventListener('pointerdown', startSensors, { once: true, passive: true });
        window.addEventListener('touchstart', startSensors, { once: true, passive: true });

        window.addEventListener('recoil:reload-start', (e) => {
            st.reloading = true;
            clearTimeout(st.reloadFailSafe);
            const dur = (e && e.detail && e.detail.durationMs) || 2200;
            st.reloadFailSafe = setTimeout(() => { st.reloading = false; }, dur + 500);
        });
        window.addEventListener('recoil:reload-end', () => {
            st.reloading = false;
            clearTimeout(st.reloadFailSafe);
        });
        window.addEventListener('recoil:round-restart', () => {
            st.reloading = false;
            clearTimeout(st.reloadFailSafe);
        });

        const optBtn = document.getElementById('btn-options');
        if (optBtn) optBtn.addEventListener('click', () => setTimeout(injectOptionsUI, 40));
    }

    window.WeaponMotionSFX = {
        test: playDemo,
        play: (intensity = 0.7, pan = 0, kind = 'whip') => playMetallicBurst(intensity, pan, kind),
        setEnabled: (v) => { cfg.enabled = !!v; saveCfg(); },
        setVolume: (v) => { cfg.vol = clamp(Number(v) || 0, 0, 1.5); saveCfg(); },
        setSensitivity: (v) => { cfg.sens = clamp(Number(v) || 1, 0.4, 2.0); saveCfg(); },
        getConfig: () => ({ ...cfg })
    };

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
