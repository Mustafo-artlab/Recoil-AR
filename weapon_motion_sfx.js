'use strict';

(() => {
    if (window.__recoilWeaponMotionSfxV3) return;
    window.__recoilWeaponMotionSfxV3 = true;

    const CFG_KEY = 'recoil_motion_sfx_v2';
    const MAIN_PREFS_KEY = 'recoil_cs16_v5';

    const SLOT_URLS = {
        whip: [
            'sounds/ak47_move1.mp3?v=3',
            'sounds/ak47_move1.wav?v=3'
        ],
        reverse: [
            'sounds/ak47_movie2.mp3?v=3',
            'sounds/ak47_move2.mp3?v=3',
            'sounds/ak47_movie2.wav?v=3',
            'sounds/ak47_move2.wav?v=3'
        ],
        jolt: [
            'sounds/ak47_move3.mp3?v=3',
            'sounds/ak47_move3.wav?v=3'
        ]
    };
    const MOVE_FALLBACK_URLS = [
        'sounds/ak47_move.mp3?v=3',
        'sounds/ak47_move.wav?v=3'
    ];
    const RELOAD_FALLBACK_URLS = [
        'sounds/ak47_reload.mp3?v=3',
        'sounds/ak47_reload.wav?v=3'
    ];

    const DEFAULT_CFG = {
        enabled: true,
        vol: 0.95,
        sens: 1.00
    };

    const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
    const getLang = () => ((window.__recoilLang || document.documentElement.lang || '').toLowerCase() === 'en' ? 'en' : 'uz');
    const tr = (uz, en) => (getLang() === 'en' ? en : uz);

    const loadCfg = () => {
        try {
            const raw = JSON.parse(localStorage.getItem(CFG_KEY) || 'null');
            if (raw && typeof raw === 'object') {
                return {
                    enabled: raw.enabled !== false,
                    vol: clamp(Number(raw.vol) || DEFAULT_CFG.vol, 0, 1.5),
                    sens: clamp(Number(raw.sens) || DEFAULT_CFG.sens, 0.5, 1.6)
                };
            }
        } catch (_) {}
        return { ...DEFAULT_CFG };
    };

    const cfg = loadCfg();
    const saveCfg = () => { try { localStorage.setItem(CFG_KEY, JSON.stringify(cfg)); } catch (_) {} };

    const st = {
        ac: null,
        comp: null,
        hpFilter: null,
        slots: { whip: [], reverse: [], jolt: [] },
        allClips: [],
        loadedNames: [],
        sourceState: 'idle', // idle | loading | ready | missing
        loadPromise: null,
        lastClip: null,
        demoTimers: [],
        sensorsBound: false,
        reloading: false,
        reloadFailSafe: null,
        lastPlayTime: 0,
        lastDirTime: 0,
        sYaw: 0, sPitch: 0, sRoll: 0,
        prevDirYaw: 0,
        fastFrames: 0,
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

    function updateStatusUI() {
        const el = document.getElementById('wms-src-info');
        if (!el) return;
        if (st.sourceState === 'ready' && st.allClips.length > 0) {
            el.style.color = '#b7f5a3';
            const names = st.loadedNames.join(', ');
            el.textContent = tr(
                `Real ovoz ✓ (${names} • ${st.allClips.length} ta)`,
                `Real audio ✓ (${names} • ${st.allClips.length} clips)`
            );
        } else if (st.sourceState === 'loading') {
            el.style.color = '#ffe082';
            el.textContent = tr('Real ovoz yuklanmoqda...', 'Loading real audio...');
        } else if (st.sourceState === 'missing') {
            el.style.color = '#ffab91';
            el.textContent = tr(
                'Topilmadi: sounds/ak47_move1.mp3, ak47_movie2.mp3, ak47_move3.mp3',
                'Missing: sounds/ak47_move1.mp3, ak47_movie2.mp3, ak47_move3.mp3'
            );
        } else {
            el.style.color = '#cfd8c8';
            el.textContent = tr('O‘yin boshlanganda yuklanadi...', 'Loads when game starts...');
        }
    }

    function ensureAudio() {
        try {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return null;
            if (!st.ac) {
                st.ac = new AC();
                st.hpFilter = st.ac.createBiquadFilter();
                st.hpFilter.type = 'highpass';
                st.hpFilter.frequency.value = 110;

                st.comp = st.ac.createDynamicsCompressor();
                st.comp.threshold.value = -14;
                st.comp.knee.value = 12;
                st.comp.ratio.value = 5;
                st.comp.attack.value = 0.002;
                st.comp.release.value = 0.08;

                st.hpFilter.connect(st.comp);
                st.comp.connect(st.ac.destination);
            }
            if (st.ac.state === 'suspended') st.ac.resume().catch(() => {});
            if (st.sourceState === 'idle') loadRealSamples();
            return st.ac;
        } catch (_) {
            return null;
        }
    }

    function copyTrimmedBuffer(ac, srcBuf, startIdx, endIdx) {
        const outLen = endIdx - startIdx + 1;
        const chCount = Math.min(2, srcBuf.numberOfChannels);
        const out = ac.createBuffer(chCount, outLen, srcBuf.sampleRate);
        const fadeIn = Math.min(Math.floor(srcBuf.sampleRate * 0.005), Math.floor(outLen * 0.15));
        const fadeOut = Math.min(Math.floor(srcBuf.sampleRate * 0.04), Math.floor(outLen * 0.35));

        for (let c = 0; c < chCount; c++) {
            const src = srcBuf.getChannelData(c);
            const dst = out.getChannelData(c);
            for (let i = 0; i < outLen; i++) {
                let v = src[startIdx + i];
                if (fadeIn > 0 && i < fadeIn) v *= (i / fadeIn);
                else if (fadeOut > 0 && i >= outLen - fadeOut) v *= ((outLen - 1 - i) / fadeOut);
                dst[i] = v;
            }
        }
        return out;
    }

    function extractSlicesFromBuffer(ac, buf, isMoveFile) {
        const sr = buf.sampleRate;
        const ch = buf.getChannelData(0);
        const len = ch.length;
        if (len < sr * 0.05) return [];

        const maxFullDur = isMoveFile ? 1.65 : 1.15;
        if (buf.duration <= maxFullDur) {
            let start = 0, end = len - 1, peak = 0;
            for (let i = 0; i < len; i++) {
                const a = Math.abs(ch[i]);
                if (a > peak) peak = a;
            }
            if (peak < 0.008) return [];
            const thr = peak * 0.06;
            while (start < end && Math.abs(ch[start]) < thr) start++;
            while (end > start && Math.abs(ch[end]) < thr) end--;
            start = Math.max(0, start - Math.floor(sr * 0.008));
            end = Math.min(len - 1, end + Math.floor(sr * 0.035));
            if (end - start < sr * 0.04) return [];
            return [copyTrimmedBuffer(ac, buf, start, end)];
        }

        const maxSlices = isMoveFile ? 4 : 5;
        const sliceSec = isMoveFile ? 0.55 : 0.28;
        const minGapSec = isMoveFile ? 0.45 : 0.28;
        const frame = Math.max(128, Math.floor(sr * 0.015));
        const frames = [];
        let maxRms = 0;
        for (let i = 0; i + frame <= len; i += frame) {
            let sum = 0;
            for (let j = i; j < i + frame; j++) sum += ch[j] * ch[j];
            const rms = Math.sqrt(sum / frame);
            if (rms > maxRms) maxRms = rms;
            frames.push({ idx: i, rms });
        }
        if (maxRms < 0.012) return [];

        const sorted = frames.slice().sort((a, b) => b.rms - a.rms);
        const picked = [];
        const minGap = Math.floor(sr * minGapSec);
        for (let i = 0; i < sorted.length && picked.length < maxSlices; i++) {
            const f = sorted[i];
            if (f.rms < maxRms * 0.28) break;
            if (picked.every((p) => Math.abs(p - f.idx) >= minGap)) picked.push(f.idx);
        }

        const slices = [];
        const prePad = Math.floor(sr * 0.02);
        const clipLen = Math.floor(sr * sliceSec);
        for (let i = 0; i < picked.length; i++) {
            const s = Math.max(0, picked[i] - prePad);
            const e = Math.min(len - 1, s + clipLen);
            if (e - s >= sr * 0.06) slices.push(copyTrimmedBuffer(ac, buf, s, e));
        }
        return slices;
    }

    async function fetchAndDecode(ac, url) {
        const res = await fetch(url);
        if (!res.ok) return null;
        const arr = await res.arrayBuffer();
        return await ac.decodeAudioData(arr);
    }

    async function loadFirstMatch(ac, urls) {
        for (let i = 0; i < urls.length; i++) {
            try {
                const buf = await fetchAndDecode(ac, urls[i]);
                if (buf) return { url: urls[i], buf };
            } catch (_) {}
        }
        return null;
    }

    async function loadRealSamples() {
        const ac = st.ac;
        if (!ac || st.sourceState === 'loading') return st.loadPromise;
        st.sourceState = 'loading';
        updateStatusUI();

        st.loadPromise = (async () => {
            const nextSlots = { whip: [], reverse: [], jolt: [] };
            const nextAll = [];
            const nextNames = [];

            const slotKeys = ['whip', 'reverse', 'jolt'];
            const foundSlots = await Promise.all(
                slotKeys.map((key) => loadFirstMatch(ac, SLOT_URLS[key]))
            );

            for (let i = 0; i < slotKeys.length; i++) {
                const key = slotKeys[i];
                const item = foundSlots[i];
                if (!item) continue;
                const slices = extractSlicesFromBuffer(ac, item.buf, true);
                if (slices.length > 0) {
                    nextSlots[key] = slices;
                    nextAll.push(...slices);
                    nextNames.push(item.url.split('?')[0].replace(/^sounds\//, ''));
                }
            }

            if (nextAll.length === 0) {
                const single = await loadFirstMatch(ac, MOVE_FALLBACK_URLS);
                if (single) {
                    const slices = extractSlicesFromBuffer(ac, single.buf, true);
                    if (slices.length > 0) {
                        nextAll.push(...slices);
                        nextNames.push(single.url.split('?')[0].replace(/^sounds\//, ''));
                    }
                }
            }

            if (nextAll.length === 0) {
                const rel = await loadFirstMatch(ac, RELOAD_FALLBACK_URLS);
                if (rel) {
                    const slices = extractSlicesFromBuffer(ac, rel.buf, false);
                    if (slices.length > 0) {
                        nextAll.push(...slices);
                        nextNames.push('ak47_reload');
                    }
                }
            }

            if (nextAll.length > 0) {
                st.slots = nextSlots;
                st.allClips = nextAll;
                st.loadedNames = nextNames;
                st.sourceState = 'ready';
            } else {
                st.slots = { whip: [], reverse: [], jolt: [] };
                st.allClips = [];
                st.loadedNames = [];
                st.sourceState = 'missing';
            }
            updateStatusUI();
        })();

        return st.loadPromise;
    }
    async function loadLocalFiles(fileList) {
        const ac = ensureAudio();
        if (!ac || !fileList || !fileList.length) return;

        const nextSlots = { whip: [], reverse: [], jolt: [] };
        const nextAll = [];
        const nextNames = [];

        for (let i = 0; i < fileList.length; i++) {
            const file = fileList[i];
            try {
                const arr = await file.arrayBuffer();
                const buf = await ac.decodeAudioData(arr);
                const slices = extractSlicesFromBuffer(ac, buf, true);
                if (slices.length === 0) continue;

                const name = file.name || '';
                if (/move1/i.test(name)) nextSlots.whip.push(...slices);
                else if (/movi?e2/i.test(name)) nextSlots.reverse.push(...slices);
                else if (/move3/i.test(name)) nextSlots.jolt.push(...slices);

                nextAll.push(...slices);
                nextNames.push(name);
            } catch (_) {}
        }

        if (nextAll.length > 0) {
            st.slots = nextSlots;
            st.allClips = nextAll;
            st.loadedNames = nextNames;
            st.sourceState = 'ready';
            st.lastClip = null;
            updateStatusUI();
            playDemo();
        }
    }

    function playRealBurst(intensity, panVal, kind, fromTest) {
        if (!cfg.enabled && !fromTest) return 0;
        const pool = (kind && st.slots[kind] && st.slots[kind].length > 0) ? st.slots[kind] : st.allClips;
        if (!pool || pool.length === 0) return 0;

        const ac = ensureAudio();
        if (!ac || (!fromTest && ac.state !== 'running')) return 0;

        const mp = readMainPrefs();
        const useVol = fromTest ? Math.max(cfg.vol, 0.65) : cfg.vol;
        const vol = clamp(intensity, 0.35, 1.0) * useVol * mp.masterVol * mp.sfxVol * 0.92;
        if (vol <= 0.01) return 0;

        let chosen = pool[Math.floor(Math.random() * pool.length)];
        if (pool.length > 1 && chosen === st.lastClip) {
            chosen = pool[(pool.indexOf(chosen) + 1) % pool.length];
        }
        st.lastClip = chosen;

        const src = ac.createBufferSource();
        src.buffer = chosen;
        const rate = clamp(0.93 + Math.random() * 0.12 + (intensity - 0.5) * 0.08, 0.85, 1.18);
        src.playbackRate.value = rate;

        const gain = ac.createGain();
        gain.gain.value = vol;

        if (typeof ac.createStereoPanner === 'function') {
            const pan = ac.createStereoPanner();
            pan.pan.setValueAtTime(clamp(panVal, -0.88, 0.88), ac.currentTime);
            src.connect(gain).connect(pan).connect(st.hpFilter);
        } else {
            src.connect(gain).connect(st.hpFilter);
        }

        src.start(ac.currentTime);
        return chosen.duration / rate;
    }

    function clearDemoTimers() {
        while (st.demoTimers.length > 0) clearTimeout(st.demoTimers.pop());
    }

    function startDemoPlayback() {
        clearDemoTimers();
        const d1 = playRealBurst(0.85, -0.72, 'whip', true);
        const gap1 = clamp(Math.round((d1 || 0.45) * 1000) + 120, 400, 950);
        st.demoTimers.push(setTimeout(() => {
            const d2 = playRealBurst(0.95, 0.72, 'reverse', true);
            const gap2 = clamp(Math.round((d2 || 0.55) * 1000) + 120, 450, 1200);
            st.demoTimers.push(setTimeout(() => {
                playRealBurst(0.75, 0.12, 'jolt', true);
            }, gap2));
        }, gap1));
    }

    function playDemo() {
        const ac = ensureAudio();
        if (!ac) return;
        const run = () => {
            if (st.allClips.length > 0) {
                startDemoPlayback();
            } else if (st.loadPromise) {
                st.loadPromise.then(() => {
                    if (st.allClips.length > 0) startDemoPlayback();
                    else updateStatusUI();
                });
            } else {
                updateStatusUI();
            }
        };
        if (ac.state === 'suspended') {
            ac.resume().then(run).catch(run);
        } else {
            run();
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
        if (!cfg.enabled || !isInGame() || isBlocked() || st.allClips.length === 0) return;

        const nowMs = performance.now();
        const sensFactor = 1 / clamp(cfg.sens, 0.5, 1.6);
        const mp = readMainPrefs();
        const shoulderPan = mp.rightHand ? 0.18 : -0.18;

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

        const since = nowMs - st.lastPlayTime;

        const rr = e.rotationRate;
        if (rr && (rr.alpha != null || rr.beta != null || rr.gamma != null)) {
            st.hasGyro = true;
            const ax = getOrientationAxes(rr);

            st.sYaw   += (ax.yaw   - st.sYaw)   * 0.42;
            st.sPitch += (ax.pitch - st.sPitch) * 0.42;
            st.sRoll  += (ax.roll  - st.sRoll)  * 0.42;

            const gSpeed = Math.hypot(st.sYaw, st.sPitch, st.sRoll * 0.65);
            const whipThr = 195 * sensFactor;

            if (gSpeed > whipThr) st.fastFrames++;
            else st.fastFrames = 0;

            const dirPan = clamp(
                shoulderPan - clamp(st.sYaw / 190, -0.72, 0.72) - clamp(st.sRoll / 220, -0.22, 0.22),
                -0.86, 0.86
            );

            // U yoqdan bu yoqqa keskin qaytish -> ak47_movie2.mp3
            const reversed = Math.abs(st.prevDirYaw) > (95 * sensFactor) &&
                             Math.abs(st.sYaw) > (115 * sensFactor) &&
                             Math.sign(st.sYaw) !== Math.sign(st.prevDirYaw) &&
                             (nowMs - st.lastDirTime) > 360;

            if (reversed && since >= 520) {
                const power = clamp((Math.abs(st.sYaw - st.prevDirYaw) - 160 * sensFactor) / 240, 0.50, 1.0);
                playRealBurst(power, dirPan, 'reverse', false);
                st.lastPlayTime = nowMs;
                st.lastDirTime = nowMs;
                st.fastFrames = 0;
            } else if (((st.fastFrames >= 2 && gSpeed > whipThr) || gSpeed > 260 * sensFactor) && since >= 600) {
                // Bir tomonga keskin burilish -> ak47_move1.mp3
                const power = clamp((gSpeed - 150 * sensFactor) / 220, 0.45, 1.0);
                playRealBurst(power, dirPan, 'whip', false);
                st.lastPlayTime = nowMs;
                st.fastFrames = 0;
            }

            if (Math.abs(st.sYaw) > 25) st.prevDirYaw += (st.sYaw - st.prevDirYaw) * 0.16;
            else if (Math.abs(st.sYaw) < 15) st.prevDirYaw *= 0.82;
        }

        // Qisqa keskin silkinish -> ak47_move3.mp3
        const linThr = (st.hasGyro ? 8.5 : 5.5) * sensFactor;
        if (linMag > linThr && since >= 650) {
            const power = clamp((linMag - linThr * 0.7) / 6.5, 0.45, 0.95);
            playRealBurst(power, shoulderPan, 'jolt', false);
            st.lastPlayTime = nowMs;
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

    function injectOptionsUI() {
        const pane = document.getElementById('pane-aud');
        if (!pane || document.getElementById('wms-opts')) return;

        const wrap = document.createElement('div');
        wrap.id = 'wms-opts';
        wrap.dataset.lmOwn = '1';
        wrap.style.cssText = 'margin-top:8px;padding-top:7px;border-top:1px solid rgba(255,255,255,0.2);';

        wrap.innerHTML = `
            <label class="o-chk"><input id="wms-enabled" type="checkbox"> <span id="wms-lbl-on"></span></label>
            <div id="wms-src-info" class="info-txt"></div>
            <div class="o-row"><label><span id="wms-lbl-vol"></span> <span id="wms-v-vol"></span></label><input id="wms-vol" type="range" min="0" max="1.5" step="0.05"></div>
            <div class="o-row"><label><span id="wms-lbl-sens"></span> <span id="wms-v-sens"></span></label><input id="wms-sens" type="range" min="0.5" max="1.6" step="0.05"></div>
            <label class="file-lbl" for="wms-file-input" id="wms-lbl-pick"></label>
            <input type="file" id="wms-file-input" class="hidden-input" accept="audio/*" multiple>
            <button type="button" id="wms-btn-test" class="cs-btn" style="width:100%;margin-top:2px;"></button>
        `;
        pane.appendChild(wrap);

        const enEl = wrap.querySelector('#wms-enabled');
        const volEl = wrap.querySelector('#wms-vol');
        const sensEl = wrap.querySelector('#wms-sens');
        const vVol = wrap.querySelector('#wms-v-vol');
        const vSens = wrap.querySelector('#wms-v-sens');
        const fileEl = wrap.querySelector('#wms-file-input');
        const testBtn = wrap.querySelector('#wms-btn-test');

        const syncLabels = () => {
            wrap.querySelector('#wms-lbl-on').textContent = tr('Qurol harakat ovozi (real shiq-shiq)', 'Weapon motion rattle (real)');
            wrap.querySelector('#wms-lbl-vol').textContent = tr('Harakat ovozi balandligi', 'Motion rattle volume');
            wrap.querySelector('#wms-lbl-sens').textContent = tr('Rezkiy burilish sezgirligi', 'Sharp-turn sensitivity');
            wrap.querySelector('#wms-lbl-pick').textContent = tr('Harakat ovozini tanlash (.mp3 / .wav)', 'Pick motion audio (.mp3 / .wav)');
            testBtn.textContent = tr('🔊 Sinab ko‘rish (1 → 2 → 3)', '🔊 Test rattle (1 → 2 → 3)');
            enEl.checked = cfg.enabled;
            volEl.value = String(cfg.vol);
            sensEl.value = String(cfg.sens);
            vVol.textContent = cfg.vol.toFixed(2);
            vSens.textContent = cfg.sens.toFixed(2);
            updateStatusUI();
        };

        enEl.addEventListener('change', () => { cfg.enabled = enEl.checked; saveCfg(); });
        volEl.addEventListener('input', () => { cfg.vol = clamp(parseFloat(volEl.value) || 0, 0, 1.5); vVol.textContent = cfg.vol.toFixed(2); saveCfg(); });
        sensEl.addEventListener('input', () => { cfg.sens = clamp(parseFloat(sensEl.value) || 1, 0.5, 1.6); vSens.textContent = cfg.sens.toFixed(2); saveCfg(); });
        fileEl.addEventListener('change', (e) => {
            if (e.target.files && e.target.files.length) loadLocalFiles(e.target.files);
            e.target.value = '';
        });
        testBtn.addEventListener('click', (e) => { e.stopPropagation(); playDemo(); });

        window.addEventListener('recoil:langchange', syncLabels);
        syncLabels();
    }

    function init() {
        injectOptionsUI();
        window.addEventListener('pointerdown', startSensors, { once: true, passive: true });
        window.addEventListener('touchstart', startSensors, { once: true, passive: true });

        const startBtn = document.getElementById('btn-start');
        if (startBtn) startBtn.addEventListener('click', startSensors);

        const optBtn = document.getElementById('btn-options');
        if (optBtn) optBtn.addEventListener('click', () => {
            ensureAudio();
            setTimeout(injectOptionsUI, 40);
        });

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
    }

    window.WeaponMotionSFX = {
        test: playDemo,
        reloadSamples: loadRealSamples,
        setEnabled: (v) => { cfg.enabled = !!v; saveCfg(); },
        setVolume: (v) => { cfg.vol = clamp(Number(v) || 0, 0, 1.5); saveCfg(); },
        setSensitivity: (v) => { cfg.sens = clamp(Number(v) || 1, 0.5, 1.6); saveCfg(); },
        getConfig: () => ({ ...cfg, clips: st.allClips.length, sources: [...st.loadedNames] })
    };

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
