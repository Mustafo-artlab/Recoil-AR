'use strict';

(() => {
    if (window.__recoilTacticalUpgradeV21) return;
    window.__recoilTacticalUpgradeV21 = true;
    window.__recoilTUHandlesReload = true;

    const TOTAL_AMMO = 120;
    const MAG_SIZE = 30;
    const LOW_AMMO_AT = 8;
    const RELOAD_MS = 2200;
    const PISTOL_URL = 'models/animated_pistol.glb?v=21';

    const AK_PRESET_KEY = 'recoil_pistol_3d_v9';
    const AK_PRESET = {
        scale: 1.05,
        x: 0.22,
        y: -0.24,
        z: -0.46,
        ry: 180,
        rx: 2,
        rz: 0
    };

    const st = {
        lastAmmo: MAG_SIZE,
        reloading: false,
        reloadProgress: 0,
        scoped: false,
        pistolLoaded: false,
        camOptimized: false,
        camFps: 30,
        lowFpsStrikes: 0,
        fpsFrames: 0,
        fpsStart: performance.now(),
        audioCtx: null,
        hitTimer: null,
        dotTimer: null,
        reloadRaf: null,
        sensorsStarted: false,
        mixer: null,
        reloadClipAction: null,
        rigScanned: false,
        magNode: null,
        magBasePos: null,
        magBaseRot: null,
        leftHandNode: null,
        leftHandBasePos: null,
        leftHandBaseRot: null
    };

    const phys = {
        px: 0, py: 0, tpx: 0, tpy: 0,
        yaw: 0, pitch: 0, roll: 0,
        tYaw: 0, tPitch: 0, tRoll: 0,
        kickPitch: 0, kickZ: 0,
        reloadLift: 0, reloadPitch: 0, reloadBumpY: 0,
        walkEnergy: 0, walkPhase: 0,
        gx: 0, gy: 0, gz: 0, gInit: false,
        vx: 0, vy: 0, vr: 0,
        tvx: 0, tvy: 0, tvr: 0,
        lastTime: performance.now()
    };

    const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
    const smoothstep = (edge0, edge1, x) => {
        const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
        return t * t * (3 - 2 * t);
    };
    const isEn = () => (window.__recoilLang || document.documentElement.lang || '').toLowerCase() === 'en';
    const tr = (uz, en) => (isEn() ? en : uz);

    async function optimizeCameraFPS() {
        if (st.camOptimized) return;
        const vid = document.getElementById('camera-feed');
        const track = vid && vid.srcObject && vid.srcObject.getVideoTracks && vid.srcObject.getVideoTracks()[0];
        if (!track || typeof track.applyConstraints !== 'function') return;
        st.camOptimized = true;

        const caps = typeof track.getCapabilities === 'function' ? (track.getCapabilities() || {}) : {};
        const maxFps = (caps.frameRate && caps.frameRate.max) ? Math.floor(caps.frameRate.max) : 30;
        const candidates = maxFps >= 55 ? [60, 45, 30] : (maxFps >= 40 ? [maxFps, 30] : [Math.max(24, maxFps)]);

        for (const fps of candidates) {
            try {
                await track.applyConstraints({ frameRate: { ideal: fps, max: fps } });
                st.camFps = fps;
                break;
            } catch (_) {}
        }
    }

    function stepDownCameraFPS() {
        if (st.camFps <= 30) return;
        const vid = document.getElementById('camera-feed');
        const track = vid && vid.srcObject && vid.srcObject.getVideoTracks && vid.srcObject.getVideoTracks()[0];
        if (!track || typeof track.applyConstraints !== 'function') return;
        st.camFps = 30;
        try {
            track.applyConstraints({ frameRate: { ideal: 30, max: 30 } }).catch(() => {});
        } catch (_) {}
    }

    function setupCompassFallback() {
        let compassAlive = false;
        let dismissed = false;

        const onOrient = (e) => {
            if (e && typeof e.alpha === 'number' && !isNaN(e.alpha)) {
                compassAlive = true;
                window.__recoilNoCompass = false;
                const btn = document.getElementById('tu-skip-compass');
                if (btn) btn.remove();
            }
        };

        window.addEventListener('deviceorientationabsolute', onOrient, { passive: true });
        window.addEventListener('deviceorientation', onOrient, { passive: true });

        function getCompassContainers() {
            const found = new Set();
            document.querySelectorAll('div, section').forEach((el) => {
                if (el.id === 'tu-mp-back-btn' || el.id === 'lm-corner-switch') return;
                const txt = (el.textContent || '').toLowerCase();
                const hasWord = txt.includes('kompas') || txt.includes('compass');
                const hasRule = txt.includes('ruxsat') || txt.includes('majburiy') || txt.includes('permission') || txt.includes('required');
                if (hasWord && hasRule) {
                    let cur = el;
                    while (cur && cur !== document.body && cur !== document.documentElement) {
                        const cs = getComputedStyle(cur);
                        if (cs.position === 'fixed' || cs.position === 'absolute') {
                            const rect = cur.getBoundingClientRect();
                            if (rect.width >= window.innerWidth * 0.7 && rect.height >= window.innerHeight * 0.7) {
                                found.add(cur);
                            }
                        }
                        cur = cur.parentElement;
                    }
                    const fallback = el.closest('[style*="fixed"], .modal, .overlay') || el;
                    found.add(fallback);
                }
            });
            return Array.from(found);
        }

        function findCompassModal() {
            const list = getCompassContainers();
            for (let i = 0; i < list.length; i++) {
                if (getComputedStyle(list[i]).display !== 'none') return list[i];
            }
            return null;
        }

        function unlockGame() {
            dismissed = true;
            window.__recoilNoCompass = true;
            getCompassContainers().forEach((el) => {
                el.style.setProperty('display', 'none', 'important');
                el.style.setProperty('visibility', 'hidden', 'important');
                el.style.setProperty('pointer-events', 'none', 'important');
            });
            const startBtn = document.querySelector('#btn-start, #start-btn, [data-start]');
            if (startBtn) startBtn.disabled = false;
        }

        const isIOS = typeof window.DeviceOrientationEvent !== 'undefined' &&
                      typeof window.DeviceOrientationEvent.requestPermission === 'function';

        const checkTimer = setInterval(() => {
            if (compassAlive || dismissed) {
                clearInterval(checkTimer);
                return;
            }
            const modal = findCompassModal();
            if (!modal) return;

            if (!document.getElementById('tu-skip-compass')) {
                const skipBtn = document.createElement('button');
                skipBtn.id = 'tu-skip-compass';
                skipBtn.type = 'button';
                skipBtn.dataset.lmOwn = '1';
                skipBtn.textContent = tr('Kompassiz davom etish', 'Continue without compass');
                skipBtn.style.cssText = 'display:block;margin:12px auto 0;padding:10px 18px;border-radius:10px;border:1px solid rgba(255,255,255,0.35);background:rgba(25,32,25,0.92);color:#eef4e6;font:700 13px/1 system-ui,sans-serif;cursor:pointer;pointer-events:auto;';
                skipBtn.addEventListener('click', unlockGame);
                modal.appendChild(skipBtn);
            }
        }, 600);

        if (!isIOS) {
            setTimeout(() => {
                if (compassAlive || dismissed) return;
                if (findCompassModal()) unlockGame();
            }, 4000);
        }
    }
    function fixMultiplayerLayout() {
        const styleId = 'tu-mp-fix-style';
        if (!document.getElementById(styleId)) {
            const stEl = document.createElement('style');
            stEl.id = styleId;
            stEl.textContent = `
                .tu-mp-scrollable {
                    max-height: 92dvh !important;
                    overflow-y: auto !important;
                    -webkit-overflow-scrolling: touch !important;
                    padding-bottom: 24px !important;
                    box-sizing: border-box !important;
                }
                .tu-mp-scrollable img {
                    max-height: 140px !important;
                    object-fit: cover !important;
                }
                #tu-mp-back-btn {
                    position: fixed !important;
                    top: max(10px, env(safe-area-inset-top)) !important;
                    left: max(10px, env(safe-area-inset-left)) !important;
                    width: 42px !important;
                    height: 42px !important;
                    padding: 0 !important;
                    margin: 0 !important;
                    border-radius: 12px !important;
                    border: 1px solid rgba(255, 255, 255, 0.35) !important;
                    background: rgba(16, 20, 16, 0.90) !important;
                    color: #f3f7ef !important;
                    display: none !important;
                    align-items: center !important;
                    justify-content: center !important;
                    z-index: 2147483640 !important;
                    cursor: pointer !important;
                    pointer-events: auto !important;
                    touch-action: manipulation !important;
                    backdrop-filter: blur(6px) !important;
                    box-shadow: 0 3px 12px rgba(0, 0, 0, 0.45) !important;
                }
                #tu-mp-back-btn.tu-show { display: inline-flex !important; }
                #tu-mp-back-btn svg { width: 22px !important; height: 22px !important; display: block !important; pointer-events: none !important; }
                html[data-cs-in-game="1"] #tu-mp-back-btn {
                    display: none !important;
                    visibility: hidden !important;
                    pointer-events: none !important;
                }
                .tu-mp-start-sticky { position: sticky !important; bottom: 8px !important; z-index: 20 !important; }
            `;
            document.head.appendChild(stEl);
        }

        const backBtn = document.createElement('button');
        backBtn.id = 'tu-mp-back-btn';
        backBtn.type = 'button';
        backBtn.dataset.lmOwn = '1';
        backBtn.setAttribute('aria-label', 'Back');
        backBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5"/><path d="M12 19l-7-7 7-7"/></svg>';

        let currentPanel = null;
        let scheduled = false;

        function mountBackBtn() {
            const fs = document.fullscreenElement;
            const root = (fs && fs.tagName !== 'VIDEO' && fs.tagName !== 'CANVAS') ? fs : document.body;
            if (root && !root.contains(backBtn)) root.appendChild(backBtn);
        }

        const isOwnUI = (el) => !!el.closest('#tu-mp-back-btn, #lm-corner-switch, #lm-settings-row, #tu-lang-switch, #tu-skip-compass, #recoil-ammo-shop-modal, .tu-ui');

        function hasMainScene(el) {
            if (el.querySelector('#camera-feed')) return true;
            const canvases = el.querySelectorAll('canvas');
            for (let i = 0; i < canvases.length; i++) {
                const r = canvases[i].getBoundingClientRect();
                if (r.width >= window.innerWidth * 0.6 && r.height >= window.innerHeight * 0.6) return true;
            }
            return false;
        }

        function isElVisible(el) {
            if (!el || el === document.body || el === document.documentElement) return false;
            const cs = getComputedStyle(el);
            if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) return false;
            const r = el.getBoundingClientRect();
            return r.width > 0 && r.height > 0;
        }

        function isMpActiveContent(el) {
            const txt = (el.textContent || '').toLowerCase();
            const hasDetailWord =
                txt.includes('selfi') || txt.includes('selfie') ||
                txt.includes('xona') || txt.includes('room') ||
                txt.includes('kod') || txt.includes('code') ||
                txt.includes('yaratish') || txt.includes('create') ||
                txt.includes("qo'shilish") || txt.includes('join');
            const hasVisibleInput = Array.from(el.querySelectorAll('input')).some((inp) => {
                const t = (inp.type || '').toLowerCase();
                return t !== 'hidden' && t !== 'range' && isElVisible(inp);
            });
            const hasSelfieImg = Array.from(el.querySelectorAll('img')).some((img) => {
                if (!isElVisible(img)) return false;
                const r = img.getBoundingClientRect();
                const s = (img.getAttribute('src') || '') + ' ' + img.id + ' ' + img.className;
                return r.width > 32 && r.height > 32 && (s.startsWith('data:') || s.startsWith('blob:') || /selfi|avatar|face/i.test(s));
            });
            return hasDetailWord || hasVisibleInput || hasSelfieImg;
        }

        function findMultiplayerPanel() {
            const nodes = document.querySelectorAll('div, section, form');
            let best = null;
            let bestArea = Infinity;
            for (let i = 0; i < nodes.length; i++) {
                const el = nodes[i];
                if (isOwnUI(el) || hasMainScene(el) || !isElVisible(el)) continue;
                const r = el.getBoundingClientRect();
                if (r.width < window.innerWidth * 0.45 || r.height < window.innerHeight * 0.25) continue;
                if (!isMpActiveContent(el)) continue;
                const area = r.width * r.height;
                if (area < bestArea) { bestArea = area; best = el; }
            }
            return best;
        }

        function countVisibleButtons() {
            let cnt = 0;
            document.querySelectorAll('button').forEach((b) => {
                if (isOwnUI(b) || !isElVisible(b)) return;
                const r = b.getBoundingClientRect();
                if (r.width > 24 && r.height > 24) cnt++;
            });
            return cnt;
        }

        function findNativeCloseBtn(panel) {
            const scopes = [panel];
            if (panel.parentElement && panel.parentElement !== document.body && !hasMainScene(panel.parentElement)) {
                scopes.push(panel.parentElement);
            }
            for (let s = 0; s < scopes.length; s++) {
                const btns = scopes[s].querySelectorAll('button');
                for (let i = 0; i < btns.length; i++) {
                    const b = btns[i];
                    if (isOwnUI(b) || !isElVisible(b)) continue;
                    const bt = (b.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
                    const aria = (b.getAttribute('aria-label') || '').toLowerCase();
                    if (
                        bt === '×' || bt === '✕' || bt === 'x' || bt === '←' ||
                        bt.includes('orqaga') || bt.includes('yopish') || bt.includes('bekor') ||
                        bt.includes('back') || bt.includes('close') || bt.includes('cancel') ||
                        aria.includes('back') || aria.includes('close')
                    ) return b;
                }
            }
            return null;
        }

        function findSoloModeTab() {
            const soloItem = document.querySelector('.cs-mitem[data-mode="solo"]');
            if (soloItem && isElVisible(soloItem)) return soloItem;
            return null;
        }

        function handleBack(e) {
            if (e) { e.preventDefault(); e.stopPropagation(); }
            const panel = currentPanel || findMultiplayerPanel();
            if (!panel) { backBtn.classList.remove('tu-show'); return; }

            const nativeClose = findNativeCloseBtn(panel);
            if (nativeClose) { nativeClose.click(); setTimeout(update, 80); return; }

            const soloTab = findSoloModeTab();
            if (soloTab) {
                soloTab.click();
                setTimeout(() => { update(); if (findMultiplayerPanel() === panel) window.location.reload(); }, 120);
                return;
            }

            const prevDisplay = panel.style.display;
            panel.style.display = 'none';
            if (countVisibleButtons() === 0) {
                panel.style.display = prevDisplay;
                window.location.reload();
                return;
            }
            currentPanel = null;
            backBtn.classList.remove('tu-show');
            setTimeout(update, 100);
        }

        backBtn.addEventListener('click', handleBack);

        function update() {
            scheduled = false;
            mountBackBtn();
            if (document.documentElement.getAttribute('data-cs-in-game') === '1') {
                currentPanel = null;
                backBtn.classList.remove('tu-show');
                return;
            }
            const panel = findMultiplayerPanel();
            if (!panel) { currentPanel = null; backBtn.classList.remove('tu-show'); return; }
            currentPanel = panel;
            panel.classList.add('tu-mp-scrollable');
            Array.from(panel.querySelectorAll('button')).forEach((b) => {
                const bt = (b.textContent || '').toLowerCase();
                if ((bt.includes('boshlash') || bt.includes('start')) && !b.classList.contains('tu-mp-start-sticky')) {
                    b.classList.add('tu-mp-start-sticky');
                }
            });
            backBtn.classList.add('tu-show');
        }

        const obs = new MutationObserver(() => {
            if (!scheduled) { scheduled = true; requestAnimationFrame(update); }
        });
        obs.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class'] });
        const rootObs = new MutationObserver(() => update());
        rootObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-cs-in-game'] });
        document.addEventListener('fullscreenchange', mountBackBtn);
        update();
    }
    function hookGLTFLoaderForClips() {
        if (typeof THREE === 'undefined' || !THREE.GLTFLoader || !THREE.GLTFLoader.prototype) {
            setTimeout(hookGLTFLoaderForClips, 180);
            return;
        }
        if (THREE.GLTFLoader.prototype.__tuClipHooked) return;
        THREE.GLTFLoader.prototype.__tuClipHooked = true;

        const origParse = THREE.GLTFLoader.prototype.parse;
        THREE.GLTFLoader.prototype.parse = function (data, path, onLoad, onError) {
            const wrappedLoad = (gltf) => {
                try {
                    if (gltf && gltf.scene && gltf.animations && gltf.animations.length > 0 && THREE.AnimationMixer) {
                        st.mixer = new THREE.AnimationMixer(gltf.scene);
                        const reloadClip = gltf.animations.find(a => /reload|mag|clip|ammo/i.test(a.name || ''));
                        if (reloadClip) {
                            const action = st.mixer.clipAction(reloadClip);
                            action.setLoop(THREE.LoopOnce, 1);
                            action.clampWhenFinished = false;
                            st.reloadClipAction = action;
                        }
                    }
                } catch (_) {}
                if (typeof onLoad === 'function') onLoad(gltf);
            };
            return origParse.call(this, data, path, wrappedLoad, onError);
        };
    }

    async function loadAnimatedPistol() {
        if (st.pistolLoaded) return;
        const inp = document.getElementById('glb-file-input');
        if (!inp) return;
        try {
            const res = await fetch(PISTOL_URL);
            if (!res.ok) return;
            const blob = await res.blob();
            const file = new File([blob], 'animated_pistol.glb', { type: 'model/gltf-binary' });
            const dt = new DataTransfer();
            dt.items.add(file);
            inp.files = dt.files;
            st.pistolLoaded = true;
            st.rigScanned = false;
            inp.dispatchEvent(new Event('change', { bubbles: true }));
            setTimeout(applyPistolPresetOnce, 450);
        } catch (_) {}
    }

    function applyPistolPresetOnce() {
        try { if (localStorage.getItem(AK_PRESET_KEY) === '1') return; } catch (_) {}
        let applied = false;
        Object.keys(AK_PRESET).forEach((k) => {
            const el = document.getElementById('s-' + k);
            if (!el) return;
            el.value = String(AK_PRESET[k]);
            el.dispatchEvent(new Event('input', { bubbles: true }));
            applied = true;
        });
        const autoBtn = document.getElementById('btn-auto-muzzle');
        if (autoBtn) autoBtn.click();
        if (applied) { try { localStorage.setItem(AK_PRESET_KEY, '1'); } catch (_) {} }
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

    function playMagClickFX(isInsert) {
        try {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return;
            if (!st.audioCtx) st.audioCtx = new AC();
            if (st.audioCtx.state === 'suspended') st.audioCtx.resume().catch(() => {});
            const ac = st.audioCtx;
            const t = ac.currentTime;
            const osc = ac.createOscillator();
            const g = ac.createGain();
            osc.type = 'square';
            osc.frequency.setValueAtTime(isInsert ? 520 : 340, t);
            osc.frequency.exponentialRampToValueAtTime(isInsert ? 190 : 120, t + 0.06);
            g.gain.setValueAtTime(0.08, t);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
            osc.connect(g).connect(ac.destination);
            osc.start(t);
            osc.stop(t + 0.07);
        } catch (_) {}
    }

    function injectAmmoStatsStyle() {
        if (document.getElementById('tu-ammo-stats-style')) return;
        const css = document.createElement('style');
        css.id = 'tu-ammo-stats-style';
        css.textContent = `
            #tu-ammo-stats {
                position: fixed;
                right: max(96px, calc(env(safe-area-inset-right) + 96px));
                bottom: max(12px, env(safe-area-inset-bottom));
                z-index: 99992;
                padding: 4px 8px;
                border-radius: 7px;
                background: rgba(10, 14, 10, 0.84);
                border: 1px solid rgba(255, 255, 255, 0.24);
                color: #eef4e6;
                font: 700 10.5px/1.2 system-ui, sans-serif;
                letter-spacing: 0.2px;
                white-space: nowrap;
                pointer-events: none;
                text-align: right;
                box-shadow: 0 2px 8px rgba(0, 0, 0, 0.4);
            }
            #tu-ammo-stats.low { border-color: rgba(255, 193, 7, 0.65); color: #ffe082; }
            #tu-ammo-stats.empty { border-color: rgba(255, 82, 82, 0.75); color: #ff8a80; }
            html:not([data-cs-in-game="1"]) #tu-ammo-stats { display: none !important; }
        `;
        document.head.appendChild(css);
    }

    function makeEl(tag, id, cls, html) {
        const el = document.createElement(tag);
        if (id) el.id = id;
        el.className = ('tu-ui ' + (cls || '')).trim();
        el.dataset.csOwn = '1';
        el.dataset.lmOwn = '1';
        if (html) el.innerHTML = html;
        return el;
    }

    const laserDot   = makeEl('div', 'tu-laser-dot', '', '');
    const hitmarker  = makeEl('div', 'tu-hitmarker', '', '<span></span><span></span><span></span><span></span>');
    const ammoMeter  = makeEl('div', 'tu-ammo-meter', '', '<div id="tu-ammo-fill"></div>');
    const ammoStats  = makeEl('div', 'tu-ammo-stats', '', '');
    const reloadRing = makeEl('div', 'tu-reload-ring', '', `
        <svg viewBox="0 0 68 68">
            <circle id="tu-reload-bg" cx="34" cy="34" r="30"></circle>
            <circle id="tu-reload-fg" cx="34" cy="34" r="30"></circle>
        </svg>
        <div id="tu-reload-lbl">RELOAD</div>
    `);

    function mountAll() {
        const fs = document.fullscreenElement;
        const root = (fs && fs.tagName !== 'VIDEO' && fs.tagName !== 'CANVAS') ? fs : document.body;
        if (!root) return;
        const hud = document.getElementById('hud');
        const aimRoot = (hud && root.contains(hud)) ? hud : root;
        [laserDot, hitmarker].forEach(n => {
            n.style.setProperty('position', 'absolute', 'important');
            n.style.setProperty('z-index', '15', 'important');
            n.style.setProperty('pointer-events', 'none', 'important');
            if (!aimRoot.contains(n)) aimRoot.appendChild(n);
        });
        [ammoMeter, ammoStats, reloadRing].forEach(n => { if (!root.contains(n)) root.appendChild(n); });
    }
    function startSensors() {
        if (st.sensorsStarted) return;
        st.sensorsStarted = true;
        if (typeof window.DeviceMotionEvent !== 'undefined' && typeof window.DeviceMotionEvent.requestPermission === 'function') {
            window.DeviceMotionEvent.requestPermission().catch(() => {});
        }
        const getOrientSign = () => {
            const ang = (screen.orientation && typeof screen.orientation.angle === 'number')
                ? screen.orientation.angle
                : (typeof window.orientation === 'number' ? window.orientation : 90);
            return ang === 270 || ang === -90 ? -1 : 1;
        };
        window.addEventListener('devicemotion', (e) => {
            const sign = getOrientSign();
            const isLand = window.innerWidth >= window.innerHeight;
            const accG = e.accelerationIncludingGravity;
            if (accG && accG.x != null && accG.y != null) {
                const rawX = accG.x || 0, rawY = accG.y || 0, rawZ = accG.z || 0;
                if (!phys.gInit) {
                    phys.gx = rawX; phys.gy = rawY; phys.gz = rawZ; phys.gInit = true;
                } else {
                    phys.gx += (rawX - phys.gx) * 0.14;
                    phys.gy += (rawY - phys.gy) * 0.14;
                    phys.gz += (rawZ - phys.gz) * 0.14;
                    const tiltForce = isLand ? (phys.gy * sign) : -phys.gx;
                    const dead = Math.abs(tiltForce) < 0.75 ? 0 : (tiltForce - Math.sign(tiltForce) * 0.75);
                    phys.tRoll = clamp((dead / 9.0) * 1.15, -0.82, 0.82);
                    const lx = rawX - phys.gx, ly = rawY - phys.gy, lz = rawZ - phys.gz;
                    const mag = Math.sqrt(lx * lx + ly * ly + lz * lz);
                    if (mag > 1.35) phys.walkEnergy = Math.min(1.5, phys.walkEnergy + (mag - 1.35) * 0.12);
                }
            }
            const rr = e.rotationRate;
            if (rr && (rr.alpha != null || rr.beta != null)) {
                const rYaw = rr.alpha || 0, rPitch = (rr.beta || 0) * sign, rRoll = (rr.gamma || 0) * sign;
                if (Math.abs(rYaw) > 8) {
                    phys.tYaw = clamp(phys.tYaw + rYaw * 0.00045, -0.15, 0.15);
                    phys.tpx = clamp(phys.tpx + rYaw * 0.00018, -0.045, 0.045);
                }
                if (Math.abs(rPitch) > 8) {
                    phys.tPitch = clamp(phys.tPitch + rPitch * 0.00035, -0.11, 0.11);
                    phys.tpy = clamp(phys.tpy + rPitch * 0.00014, -0.035, 0.035);
                }
                if (Math.abs(rYaw) > 1.5 && Math.abs(rYaw) < 90) phys.tvx = clamp(phys.tvx - rYaw * 0.055, -8, 8);
                if (Math.abs(rPitch) > 1.5 && Math.abs(rPitch) < 90) phys.tvy = clamp(phys.tvy + rPitch * 0.038, -4.5, 4.5);
                if (Math.abs(rRoll) > 1.5 && Math.abs(rRoll) < 70) phys.tvr = clamp(phys.tvr - rRoll * 0.004, -0.45, 0.45);
            }
        }, { passive: true });
    }

    function scanRigParts(rig) {
        if (!rig) return;
        st.magNode = null;
        st.leftHandNode = null;
        rig.traverse((obj) => {
            const n = (obj.name || '').trim();
            if (!n) return;
            if (!st.magNode && /^r_2(_mesh)?$/i.test(n)) {
                st.magNode = obj;
                st.magBasePos = obj.position.clone();
                st.magBaseRot = obj.rotation.clone();
            }
        });
        rig.traverse((obj) => {
            const n = (obj.name || '').toLowerCase();
            if (!n) return;
            if (!st.magNode && /(^|[^a-z])(mag|magazine|clip|ammo_box)([^a-z]|$)/i.test(n)) {
                st.magNode = obj;
                st.magBasePos = obj.position.clone();
                st.magBaseRot = obj.rotation.clone();
            }
            if (!st.leftHandNode && /(left.*hand|hand.*left|l_hand|hand_l|left.*arm|arm_l|l_arm|left_ik)/i.test(n)) {
                st.leftHandNode = obj;
                st.leftHandBasePos = obj.position.clone();
                st.leftHandBaseRot = obj.rotation.clone();
            }
        });
        st.rigScanned = !!st.magNode || !!st.leftHandNode;
    }

    function applyMagReload(p) {
        let magDrop = 0, handReach = 0, handDrop = 0;
        if (p < 0.16) {
            handReach = smoothstep(0.05, 0.16, p);
        } else if (p < 0.42) {
            handReach = 1;
            const k = smoothstep(0.16, 0.42, p);
            magDrop = k; handDrop = k * 0.85;
        } else if (p < 0.62) {
            handReach = 1 - smoothstep(0.42, 0.52, p) * 0.25;
            magDrop = 1; handDrop = 0.85 + Math.sin(((p - 0.42) / 0.20) * Math.PI) * 0.22;
        } else if (p < 0.84) {
            handReach = 0.75 + smoothstep(0.62, 0.72, p) * 0.25;
            const k = 1 - smoothstep(0.62, 0.84, p);
            magDrop = k; handDrop = k * 0.85;
        } else {
            handReach = 1 - smoothstep(0.84, 1.0, p);
        }

        if (st.magNode && st.magBasePos && st.magBaseRot) {
            st.magNode.position.y = st.magBasePos.y - magDrop * 0.14;
            st.magNode.position.z = st.magBasePos.z + magDrop * 0.03;
            st.magNode.rotation.x = st.magBaseRot.x + magDrop * 0.18;
            st.magNode.rotation.z = st.magBaseRot.z + magDrop * 0.08;
            st.magNode.visible = !(p >= 0.47 && p <= 0.57);
        }

        if (st.leftHandNode && st.leftHandBasePos && st.leftHandBaseRot) {
            st.leftHandNode.position.x = st.leftHandBasePos.x + handReach * 0.06;
            st.leftHandNode.position.y = st.leftHandBasePos.y + handReach * 0.05 - handDrop * 0.12;
            st.leftHandNode.position.z = st.leftHandBasePos.z - handReach * 0.04;
            st.leftHandNode.rotation.z = st.leftHandBaseRot.z + handReach * 0.14;
        }

        phys.reloadBumpY = (p >= 0.80 && p <= 0.88) ? Math.sin(((p - 0.80) / 0.08) * Math.PI) * 0.024 : 0;
    }

    function resetReloadNodes() {
        if (st.magNode && st.magBasePos && st.magBaseRot) {
            st.magNode.position.copy(st.magBasePos);
            st.magNode.rotation.copy(st.magBaseRot);
            st.magNode.visible = true;
        }
        if (st.leftHandNode && st.leftHandBasePos && st.leftHandBaseRot) {
            st.leftHandNode.position.copy(st.leftHandBasePos);
            st.leftHandNode.rotation.copy(st.leftHandBaseRot);
        }
        phys.reloadBumpY = 0;
    }
    function hookThreeJS() {
        if (typeof THREE === 'undefined' || !THREE.Object3D || !THREE.Object3D.prototype) {
            setTimeout(hookThreeJS, 150);
            return;
        }
        if (THREE.Object3D.prototype.__tuHookedV21) return;
        THREE.Object3D.prototype.__tuHookedV21 = true;

        const origUpdate = THREE.Object3D.prototype.updateMatrixWorld;
        let inHook = false, cachedRig = null, cachedMuzzle = null, cachedCamera = null, cachedCrosshair = null, laserGroup = null;
        let lastAimX = -1, lastAimY = -1;
        const pStart = new THREE.Vector3(), pEnd = new THREE.Vector3(0, 0, -25), pMid = new THREE.Vector3();
        const rootStyle = document.documentElement.style;

        if (THREE.WebGLRenderer && THREE.WebGLRenderer.prototype && !THREE.WebGLRenderer.prototype.__tuCamHookedV21) {
            THREE.WebGLRenderer.prototype.__tuCamHookedV21 = true;
            const origRender = THREE.WebGLRenderer.prototype.render;
            THREE.WebGLRenderer.prototype.render = function (sc, cam) {
                if (cam && cam.isCamera) cachedCamera = cam;
                return origRender.call(this, sc, cam);
            };
        }

        function setAimPos(xPct, yPct) {
            if (Math.abs(xPct - lastAimX) < 0.02 && Math.abs(yPct - lastAimY) < 0.02) return;
            lastAimX = xPct;
            lastAimY = yPct;
            const sx = xPct.toFixed(2) + '%';
            const sy = yPct.toFixed(2) + '%';
            laserDot.style.setProperty('left', sx, 'important');
            laserDot.style.setProperty('top', sy, 'important');
            hitmarker.style.setProperty('left', sx, 'important');
            hitmarker.style.setProperty('top', sy, 'important');
            const ch = cachedCrosshair || (cachedCrosshair = document.getElementById('crosshair'));
            if (ch) {
                ch.style.left = sx;
                ch.style.top = sy;
            }
        }

        function ensure3DObjects(scene) {
            if (!cachedRig) {
                for (let i = 0; i < scene.children.length; i++) {
                    const ch = scene.children[i];
                    if (ch && ch.isGroup && ch.children.length >= 2) {
                        const muzzle = ch.children.find(c => c.children && c.children.some(x => x.isPointLight));
                        if (muzzle) { cachedRig = ch; cachedMuzzle = muzzle; scanRigParts(ch); break; }
                    }
                }
            } else if (!st.magNode) {
                scanRigParts(cachedRig);
            }

            if (cachedRig && !laserGroup) {
                laserGroup = new THREE.Group();
                const coreGeo = new THREE.CylinderGeometry(0.0012, 0.0020, 1, 6, 1, true);
                coreGeo.rotateX(Math.PI / 2);
                const laserCore = new THREE.Mesh(coreGeo, new THREE.MeshBasicMaterial({
                    color: 0x7dff66, transparent: true, opacity: 0.92,
                    blending: THREE.AdditiveBlending, depthWrite: false
                }));
                const glowGeo = new THREE.CylinderGeometry(0.0035, 0.0055, 1, 6, 1, true);
                glowGeo.rotateX(Math.PI / 2);
                const laserGlow = new THREE.Mesh(glowGeo, new THREE.MeshBasicMaterial({
                    color: 0x39ff14, transparent: true, opacity: 0.28,
                    blending: THREE.AdditiveBlending, depthWrite: false
                }));
                laserGroup.add(laserCore, laserGlow);
                laserGroup.frustumCulled = false;
                scene.add(laserGroup);
            }
        }
        THREE.Object3D.prototype.updateMatrixWorld = function (force) {
            if (this.isScene && !inHook) {
                inHook = true;
                try {
                    ensure3DObjects(this);
                    const now = performance.now();
                    const dt = Math.min((now - phys.lastTime) / 1000, 0.04);
                    phys.lastTime = now;

                    if (st.mixer) st.mixer.update(dt);
                    const inGame = document.documentElement.getAttribute('data-cs-in-game') === '1';

                    if (cachedRig && inGame) {
                        if (!st.camOptimized) optimizeCameraFPS();
                        st.fpsFrames++;
                        if (now - st.fpsStart >= 2000) {
                            const avgFps = (st.fpsFrames * 1000) / (now - st.fpsStart);
                            st.fpsFrames = 0; st.fpsStart = now;
                            if (st.camFps > 30 && avgFps < 34) {
                                st.lowFpsStrikes++;
                                if (st.lowFpsStrikes >= 2) stepDownCameraFPS();
                            } else st.lowFpsStrikes = 0;
                        }

                        const eisDecay = Math.exp(-8.5 * dt);
                        phys.tvx *= eisDecay; phys.tvy *= eisDecay; phys.tvr *= eisDecay;
                        const eisSmooth = 1 - Math.exp(-16 * dt);
                        phys.vx += (phys.tvx - phys.vx) * eisSmooth;
                        phys.vy += (phys.tvy - phys.vy) * eisSmooth;
                        phys.vr += (phys.tvr - phys.vr) * eisSmooth;

                        rootStyle.setProperty('--tu-vx', phys.vx.toFixed(2) + 'px');
                        rootStyle.setProperty('--tu-vy', phys.vy.toFixed(2) + 'px');
                        rootStyle.setProperty('--tu-vr', phys.vr.toFixed(3) + 'deg');

                        phys.walkEnergy *= Math.exp(-3.2 * dt);
                        const wAmt = phys.walkEnergy;
                        phys.walkPhase += dt * (2.4 + wAmt * 5.2);

                        const bobX = Math.sin(phys.walkPhase) * (0.002 + wAmt * 0.022);
                        const bobY = -Math.abs(Math.sin(phys.walkPhase)) * (0.002 + wAmt * 0.020);
                        const bobRoll = Math.sin(phys.walkPhase) * (wAmt * 0.05);
                        const bobPitch = Math.cos(phys.walkPhase * 2) * (wAmt * 0.025);

                        const decay = Math.exp(-6.5 * dt);
                        phys.tYaw *= decay; phys.tPitch *= decay; phys.tpx *= decay; phys.tpy *= decay;
                        phys.kickPitch *= Math.exp(-15 * dt); phys.kickZ *= Math.exp(-14 * dt);

                        const targetLift = st.reloading ? 0.10 : 0;
                        const targetRPitch = st.reloading ? 0.18 : 0;
                        const rSmooth = 1 - Math.exp(-12 * dt);
                        phys.reloadLift += (targetLift - phys.reloadLift) * rSmooth;
                        phys.reloadPitch += (targetRPitch - phys.reloadPitch) * rSmooth;

                        if (st.reloading && !st.reloadClipAction) applyMagReload(st.reloadProgress);

                        const s = 1 - Math.exp(-9.5 * dt);
                        const targetRoll = st.reloading ? -0.34 : phys.tRoll;
                        phys.px += (phys.tpx - phys.px) * s;
                        phys.py += (phys.tpy - phys.py) * s;
                        phys.yaw += (phys.tYaw - phys.yaw) * s;
                        phys.pitch += (phys.tPitch - phys.pitch) * s;
                        phys.roll += (targetRoll - phys.roll) * (1 - Math.exp(-9.0 * dt));

                        const cantAmt = Math.abs(phys.roll);
                        const cantShiftX = -Math.sign(cachedRig.position.x || 1) * cantAmt * 0.08 - phys.roll * 0.03;
                        const cantShiftY = cantAmt * 0.045;
                        const cantShiftZ = cantAmt * 0.02;

                        cachedRig.position.x += phys.px + bobX + cantShiftX;
                        cachedRig.position.y += phys.py + bobY + cantShiftY + phys.reloadLift + phys.reloadBumpY;
                        cachedRig.position.z += phys.kickZ + cantShiftZ;

                        cachedRig.rotation.x += phys.pitch + phys.kickPitch + bobPitch + phys.reloadPitch;
                        cachedRig.rotation.y += phys.yaw - phys.roll * 0.10;
                        cachedRig.rotation.z += phys.roll + bobRoll;

                        origUpdate.call(this, force);

                        const reloadSettled = !st.reloading && Math.abs(phys.reloadLift) < 0.025 && Math.abs(phys.reloadPitch) < 0.04;
                        const showLaser = !st.scoped && reloadSettled;
                        if (laserGroup && cachedMuzzle) {
                            laserGroup.visible = showLaser;
                            if (showLaser) {
                                const aimYaw = clamp(phys.yaw, -0.15, 0.15);
                                const aimPitch = clamp(phys.pitch, -0.11, 0.11);
                                const cosP = Math.cos(aimPitch);
                                pEnd.set(
                                    -Math.sin(aimYaw) * cosP * 25,
                                    Math.sin(aimPitch) * 25,
                                    -Math.cos(aimYaw) * cosP * 25
                                );

                                cachedMuzzle.getWorldPosition(pStart);
                                const dist = pStart.distanceTo(pEnd);
                                pMid.copy(pStart).add(pEnd).multiplyScalar(0.5);
                                laserGroup.position.copy(pMid);
                                laserGroup.lookAt(pEnd);
                                laserGroup.scale.set(1, 1, dist);
                                origUpdate.call(laserGroup, true);

                                const fovDeg = (cachedCamera && cachedCamera.fov) ? cachedCamera.fov : 68;
                                const aspect = (cachedCamera && cachedCamera.aspect) ? cachedCamera.aspect : (16 / 9);
                                const halfTan = Math.tan((fovDeg * Math.PI) / 360);
                                const negZ = Math.max(0.01, -pEnd.z);
                                setAimPos(
                                    clamp(50 + (pEnd.x / (negZ * halfTan * aspect)) * 50, 36, 64),
                                    clamp(50 - (pEnd.y / (negZ * halfTan)) * 50, 36, 64)
                                );
                            } else {
                                setAimPos(50, 50);
                            }
                        }
                        laserDot.classList.toggle('off', !showLaser);
                        inHook = false;
                        return;
                    } else if (laserGroup) {
                        laserGroup.visible = false;
                        laserDot.classList.add('off');
                        setAimPos(50, 50);
                    }
                } catch (_) {}
                inHook = false;
            }
            return origUpdate.call(this, force);
        };
    }

    function triggerShotKick() {
        phys.kickPitch = Math.min(0.12, phys.kickPitch + 0.048);
        phys.kickZ = Math.min(0.065, phys.kickZ + 0.028);
        laserDot.classList.add('kick');
        clearTimeout(st.dotTimer);
        st.dotTimer = setTimeout(() => laserDot.classList.remove('kick'), 60);
        try { if (navigator.vibrate) navigator.vibrate(14); } catch (_) {}
    }

    function triggerHitmarker(isCrit = false) {
        hitmarker.classList.toggle('crit', !!isCrit);
        hitmarker.classList.add('show');
        clearTimeout(st.hitTimer);
        st.hitTimer = setTimeout(() => hitmarker.classList.remove('show'), 120);
        playHitFX(!!isCrit);
    }

    function getAmmoSnap() {
        if (window.RecoilAmmoSave && typeof window.RecoilAmmoSave.get === 'function') {
            return window.RecoilAmmoSave.get();
        }
        const curEl = document.getElementById('ammo-cur');
        const resEl = document.getElementById('ammo-res');
        const cur = Math.max(0, parseInt(curEl ? curEl.textContent : '30', 10) || 0);
        const res = Math.max(0, parseInt(resEl ? resEl.textContent : '90', 10) || 0);
        const left = cur + res;
        return { cur, res, magSize: MAG_SIZE, spent: Math.max(0, TOTAL_AMMO - left), left, total: Math.max(TOTAL_AMMO, left) };
    }

    function positionAmmoStats() {
        const ammoEl = document.getElementById('ammo-cur');
        if (!ammoEl || !ammoStats) return;
        const p = ammoEl.parentElement;
        const box = (p && p !== document.body && p.getBoundingClientRect().width < window.innerWidth * 0.5) ? p : ammoEl;
        const r = box.getBoundingClientRect();
        if (r.width > 0 && r.height > 0 && r.bottom <= window.innerHeight + 6 && r.right <= window.innerWidth + 6) {
            ammoStats.style.right = Math.max(10, Math.round(window.innerWidth - r.left + 8)) + 'px';
            ammoStats.style.bottom = Math.max(10, Math.round(window.innerHeight - r.bottom + Math.max(0, (r.height - 22) / 2))) + 'px';
        }
    }

    function updateAmmoUI(cur) {
        const fill = ammoMeter.querySelector('#tu-ammo-fill');
        const pct = Math.max(0, Math.min(100, (cur / MAG_SIZE) * 100));
        if (fill) fill.style.height = pct + '%';
        ammoMeter.classList.toggle('low', cur > 0 && cur <= LOW_AMMO_AT);
        ammoMeter.classList.toggle('empty', cur <= 0);
    }

    function updateAmmoStats(snap) {
        if (!ammoStats) return;
        const d = snap || getAmmoSnap();
        ammoStats.textContent = tr(
            `Sarf: ${d.spent} • Qoldi: ${d.left}/${d.total}`,
            `Used: ${d.spent} • Left: ${d.left}/${d.total}`
        );
        ammoStats.classList.toggle('low', d.left > 0 && d.left <= MAG_SIZE);
        ammoStats.classList.toggle('empty', d.left <= 0);
        positionAmmoStats();
    }

    function stopReloadAnim() {
        cancelAnimationFrame(st.reloadRaf);
        st.reloading = false;
        st.reloadProgress = 0;
        resetReloadNodes();
        reloadRing.classList.remove('active');
        const fg = reloadRing.querySelector('#tu-reload-fg');
        if (fg) fg.style.strokeDashoffset = '188.5';
    }

    function startReloadAnim(durationMs = RELOAD_MS) {
        const snap = getAmmoSnap();
        if (snap.res <= 0 || snap.cur >= MAG_SIZE) { stopReloadAnim(); return; }
        const fg = reloadRing.querySelector('#tu-reload-fg');
        if (!fg) return;
        st.reloading = true;
        st.reloadProgress = 0;
        let outSoundPlayed = false, inSoundPlayed = false;

        if (st.reloadClipAction) {
            try {
                st.reloadClipAction.reset();
                const clipDur = st.reloadClipAction.getClip().duration || 2.2;
                st.reloadClipAction.timeScale = clipDur / (durationMs / 1000);
                st.reloadClipAction.play();
            } catch (_) {}
        }

        cancelAnimationFrame(st.reloadRaf);
        reloadRing.classList.add('active');
        const t0 = performance.now();
        const circ = 188.5;

        const step = (now) => {
            const p = Math.min(1, (now - t0) / durationMs);
            st.reloadProgress = p;
            fg.style.strokeDashoffset = String(circ * (1 - p));

            if (!outSoundPlayed && p >= 0.22) { outSoundPlayed = true; playMagClickFX(false); }
            if (!inSoundPlayed && p >= 0.80) { inSoundPlayed = true; playMagClickFX(true); }

            if (p < 1 && st.reloading) {
                st.reloadRaf = requestAnimationFrame(step);
            } else {
                stopReloadAnim();
            }
        };
        st.reloadRaf = requestAnimationFrame(step);
    }

    function watchGameState() {
        const initSnap = getAmmoSnap();
        st.lastAmmo = initSnap.cur;
        updateAmmoUI(initSnap.cur);
        updateAmmoStats(initSnap);

        window.addEventListener('recoil:ammochange', (e) => {
            const snap = e.detail || getAmmoSnap();
            st.lastAmmo = snap.cur;
            updateAmmoUI(snap.cur);
            updateAmmoStats(snap);
        });
        window.addEventListener('recoil:shot', () => triggerShotKick());
        window.addEventListener('recoil:hit-confirm', (e) => triggerHitmarker(e && e.detail && e.detail.crit));
        window.addEventListener('recoil:reload-start', (e) => {
            const dur = (e && e.detail && e.detail.durationMs) || RELOAD_MS;
            startReloadAnim(dur);
        });
        window.addEventListener('recoil:reload-end', () => stopReloadAnim());
        window.addEventListener('recoil:round-restart', () => stopReloadAnim());
        window.addEventListener('recoil:langchange', () => updateAmmoStats(getAmmoSnap()));
        window.addEventListener('resize', positionAmmoStats, { passive: true });

        const scopeEl = document.getElementById('cs-scope-overlay');
        if (scopeEl) {
            const sObs = new MutationObserver(() => { st.scoped = scopeEl.style.display === 'block'; });
            sObs.observe(scopeEl, { attributes: true, attributeFilter: ['style'] });
        }

        const vid = document.getElementById('camera-feed');
        if (vid) vid.addEventListener('playing', optimizeCameraFPS, { passive: true });
    }

    function init() {
        injectAmmoStatsStyle();
        mountAll();
        watchGameState();
        hookGLTFLoaderForClips();
        hookThreeJS();
        setupCompassFallback();
        fixMultiplayerLayout();
        setTimeout(loadAnimatedPistol, 500);
        window.addEventListener('pointerdown', startSensors, { once: true, passive: true });
        startSensors();
    }

    document.addEventListener('fullscreenchange', () => { mountAll(); positionAmmoStats(); });
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
