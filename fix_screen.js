'use strict';

(() => {
    if (window.__recoilAutoFixV6) return;
    window.__recoilAutoFixV6 = true;

    // Kirishda va fullscreen o'zgarganda markazdagi + nishonni 2 marta avtomatik klik qilish
    // Agar o'q soni 30 dan 28 ga tushib qolsa, shuni false qilib qo'ying
    const AUTO_CLICK_CROSSHAIR = true;

    const ZOOMS = [1, 2.2, 4];
    let zoomIdx = 0;
    let audioCtx = null;
    let lastW = 0;
    let lastH = 0;
    let isDispatchingResize = false;
    let lastTapBurst = 0;
    let enteredFull = false;
    let prevSelfieState = null;
    let prevInGameState = null;

    const PROTECTED_SEL = [
        '[role="dialog"]',
        '[id*="modal" i]', '[class*="modal" i]',
        '[id*="popup" i]', '[class*="popup" i]',
        '[id*="selfie" i]', '[class*="selfie" i]',
        '[id*="face-id" i]', '[id*="faceid" i]', '[id*="face_id" i]',
        '[class*="face-id" i]', '[class*="faceid" i]', '[class*="face_id" i]',
        '[id*="face-cam" i]', '[id*="facecam" i]', '[id*="face_cam" i]',
        '[class*="face-cam" i]', '[class*="facecam" i]', '[class*="face_cam" i]',
        '[id*="avatar" i]', '[class*="avatar" i]',
        '[id*="snap" i]', '[class*="snap" i]',
        '[id*="portrait" i]', '[class*="portrait" i]',
        '[id*="photo" i]', '[class*="photo" i]',
        '[id*="enroll" i]', '[class*="enroll" i]',
        '[id*="register" i]', '[class*="register" i]',
        '[id*="login" i]', '[class*="login" i]',
        '[id*="auth" i]', '[class*="auth" i]'
    ].join(', ');

    const SELFIE_MODAL_SEL = [
        '[id*="selfie" i]', '[class*="selfie" i]',
        '[id*="face-id" i]', '[id*="faceid" i]', '[id*="face_id" i]',
        '[class*="face-id" i]', '[class*="faceid" i]', '[class*="face_id" i]',
        '[id*="face-cam" i]', '[id*="facecam" i]', '[id*="face_cam" i]',
        '[class*="face-cam" i]', '[class*="facecam" i]', '[class*="face_cam" i]',
        '[id*="enroll" i]', '[class*="enroll" i]'
    ].join(', ');

    const OVERLAY_SEL = [
        '[role="dialog"]',
        '[id*="modal" i]', '[class*="modal" i]',
        '[id*="popup" i]', '[class*="popup" i]',
        '[id*="settings" i]', '[class*="settings" i]',
        '[id*="options" i]', '[class*="options" i]',
        '[id*="lobby" i]', '[class*="lobby" i]',
        '[id*="setup" i]', '[class*="setup" i]',
        '[id*="menu" i]', '[class*="menu" i]',
        '[id*="pause" i]', '[class*="pause" i]'
    ].join(', ');

    const MENU_BTN_RE = /(new\s*game|duel\s*\(1v1|jamoa\s*\(multiplayer|kod\s+yaratish|xona\s+yaratish|avval\s*selfie|selfie\s*skaner|ai\s*tanish)/i;
    const FIRE_BTN_RE = /\botish\b/i;

    // 1. Kamera kesigi (notch) va chetlarigacha to'liq ochilishi uchun meta viewport
    function ensureViewportMeta() {
        let meta = document.querySelector('meta[name="viewport"]');
        const full = 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover';
        if (!meta) {
            meta = document.createElement('meta');
            meta.name = 'viewport';
            meta.content = full;
            (document.head || document.documentElement).appendChild(meta);
        } else if (!meta.content.includes('viewport-fit=cover')) {
            meta.content += ', viewport-fit=cover';
        }
    }
    ensureViewportMeta();

    // 2. Stylesheet !important qoidalari (zoom tugmasi faqat o'yin ichida ko'rinadi)
    const style = document.createElement('style');
    style.id = 'cs-perfect-style-v6';
    style.textContent = `
        :root {
            --cs-zoom: 1;
            --cs-vw: 100vw;
            --cs-vh: 100vh;
        }

        html:not([data-cs-selfie-open="1"]),
        html:not([data-cs-selfie-open="1"]) body {
            margin: 0 !important;
            padding: 0 !important;
            width: var(--cs-vw, 100vw) !important;
            height: var(--cs-vh, 100vh) !important;
            max-width: none !important;
            max-height: none !important;
            overflow: hidden !important;
            background: #000 !important;
            aspect-ratio: auto !important;
            transform: none !important;
            animation: none !important;
            clip-path: none !important;
            -webkit-clip-path: none !important;
        }

        html[data-cs-selfie-open="1"],
        html[data-cs-selfie-open="1"] body {
            margin: 0;
            padding: 0;
            overflow: auto !important;
            background: #000;
        }

        [data-recoil-stage="1"] {
            position: fixed !important;
            top: 0 !important;
            left: 0 !important;
            right: 0 !important;
            bottom: 0 !important;
            inset: 0 !important;
            width: var(--cs-vw, 100vw) !important;
            height: var(--cs-vh, 100vh) !important;
            min-width: 100% !important;
            min-height: 100% !important;
            max-width: none !important;
            max-height: none !important;
            aspect-ratio: auto !important;
            margin: 0 !important;
            padding: 0 !important;
            transform: none !important;
            animation: none !important;
            clip-path: none !important;
            -webkit-clip-path: none !important;
        }

        video[data-recoil-video="1"] {
            position: fixed !important;
            top: 0 !important;
            left: 0 !important;
            right: 0 !important;
            bottom: 0 !important;
            inset: 0 !important;
            width: var(--cs-vw, 100vw) !important;
            height: var(--cs-vh, 100vh) !important;
            min-width: 100% !important;
            min-height: 100% !important;
            max-width: none !important;
            max-height: none !important;
            aspect-ratio: auto !important;
            margin: 0 !important;
            object-fit: cover !important;
            transform-origin: 50% 50% !important;
            transform: none !important;
            transition: transform 0.12s ease-out !important;
            animation: none !important;
            clip-path: none !important;
            -webkit-clip-path: none !important;
        }

        video[data-recoil-video="1"][data-recoil-zoomed="1"] {
            transform: scale(var(--cs-zoom, 1)) !important;
        }

        [data-cs-hide="1"] {
            display: none !important;
            visibility: hidden !important;
            pointer-events: none !important;
        }

        #cs-scope-overlay {
            display: none;
            position: fixed;
            inset: 0;
            pointer-events: none;
            z-index: 99990;
            background: radial-gradient(circle at 50% 50%, transparent 33%, rgba(0, 0, 0, 0.96) 50%);
        }
        html:not([data-cs-in-game="1"]) #cs-scope-overlay,
        html[data-cs-selfie-open="1"] #cs-scope-overlay,
        html[data-rl-menu="1"] #cs-scope-overlay,
        html[data-rl-open="1"] #cs-scope-overlay {
            display: none !important;
        }
        #cs-scope-overlay::before, #cs-scope-overlay::after {
            content: '';
            position: absolute;
            background: rgba(0, 0, 0, 0.92);
        }
        #cs-scope-overlay::before { left: 50%; top: 0; width: 2px; height: 100%; transform: translateX(-50%); }
        #cs-scope-overlay::after  { top: 50%; left: 0; height: 2px; width: 100%; transform: translateY(-50%); }

        #cs-scope-dot {
            position: absolute;
            top: 50%; left: 50%;
            width: 6px; height: 6px;
            border-radius: 50%;
            background: #ff2424;
            box-shadow: 0 0 6px #ff2424;
            transform: translate(-50%, -50%);
        }
        #cs-scope-tag {
            position: absolute;
            top: 54%; left: 53%;
            font: 900 12px/1 system-ui, sans-serif;
            color: #4eff38;
            text-shadow: 0 1px 3px #000;
            letter-spacing: 0.5px;
        }

        /* Sukut bo'yicha yashirin — faqat o'yin ichida ko'rinadi */
        #cs-zoom-btn {
            display: none !important;
            position: fixed;
            left: max(14px, env(safe-area-inset-left));
            bottom: 146px;
            width: 52px;
            height: 52px;
            border-radius: 10px;
            background: rgba(16, 20, 15, 0.86);
            border: 1.5px solid rgba(240, 185, 60, 0.78);
            color: #f0b93c;
            font: 900 11px/1.15 system-ui, sans-serif;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            z-index: 99999;
            cursor: pointer;
            box-shadow: 0 2px 10px rgba(0, 0, 0, 0.6);
            -webkit-tap-highlight-color: transparent;
            user-select: none;
        }
        html[data-cs-in-game="1"]:not([data-cs-selfie-open="1"]):not([data-rl-menu="1"]):not([data-rl-open="1"]) #cs-zoom-btn {
            display: flex !important;
        }
        #cs-zoom-btn.active {
            background: rgba(78, 255, 56, 0.22);
            border-color: #4eff38;
            color: #4eff38;
        }
        @media (max-height: 430px) {
            #cs-zoom-btn {
                bottom: 132px;
                width: 46px;
                height: 46px;
            }
        }
    `;
    (document.head || document.documentElement).appendChild(style);

    // 3. Yordamchi tekshiruvlar: selfi, menyu, sozlamalar va o'yin holatini aniqlash
    function isInsideProtectedUI(el) {
        if (!el || !el.closest) return false;
        return Boolean(el.closest(PROTECTED_SEL));
    }

    function isVisibleEl(el, minSize = 40) {
        if (!el || !el.getBoundingClientRect) return false;
        const r = el.getBoundingClientRect();
        if (r.width < minSize || r.height < minSize) return false;
        let cur = el;
        for (let i = 0; i < 4 && cur && cur !== document.documentElement; i++, cur = cur.parentElement) {
            const cs = getComputedStyle(cur);
            if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) <= 0.05) {
                return false;
            }
        }
        return true;
    }

    function isSelfieVideo(v) {
        if (!v) return false;
        try {
            const track = v.srcObject && v.srcObject.getVideoTracks && v.srcObject.getVideoTracks()[0];
            if (track) {
                const fm = track.getSettings && track.getSettings().facingMode;
                if (fm === 'user') return true;
                if (/front|user|selfie|facing front/i.test(track.label || '')) return true;
            }
        } catch (_) {}

        const meta = `${v.id || ''} ${typeof v.className === 'string' ? v.className : ''}`.toLowerCase();
        if (/selfie|face|avatar|snap|portrait|preview|enroll|front|id[-_]?video|id[-_]?cam/.test(meta)) return true;

        if (isInsideProtectedUI(v)) return true;

        if (v.dataset.recoilVideo !== '1') {
            try {
                const tf = `${(v.style && v.style.transform) || ''} ${getComputedStyle(v).transform || ''}`;
                if (/scaleX\(\s*-1|matrix\(\s*-1\s*,/i.test(tf)) return true;
            } catch (_) {}
        }
        return false;
    }

    function isMainCameraHint(v) {
        const meta = `${v.id || ''} ${typeof v.className === 'string' ? v.className : ''}`.toLowerCase();
        return /camera-feed|ar-video|rear|back|env/.test(meta);
    }

    function isSelfieModeOpen() {
        const vids = document.querySelectorAll('video');
        for (const v of vids) {
            if (isSelfieVideo(v) && isVisibleEl(v, 40)) return true;
        }
        const boxes = document.querySelectorAll(SELFIE_MODAL_SEL);
        for (const b of boxes) {
            if (b.dataset.csOwn === '1' || b.querySelector('video[data-recoil-video="1"]')) continue;
            if (isVisibleEl(b, 120)) return true;
        }
        return false;
    }

    function syncSelfieFlag() {
        const open = isSelfieModeOpen();
        if (open) {
            if (document.documentElement.getAttribute('data-cs-selfie-open') !== '1') {
                document.documentElement.setAttribute('data-cs-selfie-open', '1');
            }
        } else if (document.documentElement.hasAttribute('data-cs-selfie-open')) {
            document.documentElement.removeAttribute('data-cs-selfie-open');
        }
        return open;
    }

    function isMenuOrOverlayOpen() {
        const html = document.documentElement;
        if (html.getAttribute('data-rl-menu') === '1' || html.getAttribute('data-rl-open') === '1') return true;

        const gate = document.getElementById('cs-compass-gate');
        if (gate && gate.classList.contains('open')) return true;

        const vw = lastW || window.innerWidth || 0;
        const vh = lastH || window.innerHeight || 0;

        // Asosiy menyu / lobby / selfi tugmalari ko'rinib tursa
        const btns = document.querySelectorAll('button, [role="button"]');
        for (let i = 0; i < btns.length; i++) {
            const b = btns[i];
            if (b.dataset && (b.dataset.csOwn === '1' || b.dataset.rlOwn === '1')) continue;
            if (!isVisibleEl(b, 18)) continue;
            const txt = (b.textContent || '').trim();
            if (txt.length > 0 && txt.length < 48 && MENU_BTN_RE.test(txt)) return true;
        }

        // Sozlamalar ichidagi range slayder ko'rinib tursa
        const ranges = document.querySelectorAll('input[type="range"]');
        for (let i = 0; i < ranges.length; i++) {
            if (isVisibleEl(ranges[i], 20)) return true;
        }

        // Katta modal / sozlamalar / dialog oynalar ochiq bo'lsa
        const dialogs = document.querySelectorAll(OVERLAY_SEL);
        for (let i = 0; i < dialogs.length; i++) {
            const el = dialogs[i];
            if (el.dataset && (el.dataset.csOwn === '1' || el.dataset.rlOwn === '1' || el.dataset.recoilStage === '1')) continue;
            if (el.querySelector && el.querySelector('video[data-recoil-video="1"]')) continue;
            if (el.tagName === 'BUTTON' || el.getAttribute('role') === 'button') continue;
            const r = el.getBoundingClientRect();
            if (r.width >= Math.max(180, vw * 0.35) && r.height >= Math.max(110, vh * 0.3) && isVisibleEl(el, 100)) {
                return true;
            }
        }
        return false;
    }

    function isGameplayHUDVisible() {
        const vw = lastW || window.innerWidth || 0;
        const vh = lastH || window.innerHeight || 0;
        if (!vw || !vh) return false;

        // 1. OTISH tugmasi ekranda ko'rinib turishi
        const fireEls = document.querySelectorAll(
            'button, [role="button"], [id*="fire" i], [class*="fire" i], ' +
            '[id*="shoot" i], [class*="shoot" i], [id*="otish" i], [class*="otish" i]'
        );
        for (let i = 0; i < fireEls.length; i++) {
            const el = fireEls[i];
            if (el.dataset && (el.dataset.csOwn === '1' || el.dataset.rlOwn === '1' || el.dataset.csHide === '1')) continue;
            const r = el.getBoundingClientRect();
            if (r.width < 28 || r.height < 28 || r.width > 190 || r.height > 190) continue;
            if (!isVisibleEl(el, 28)) continue;
            const meta = `${el.id || ''} ${typeof el.className === 'string' ? el.className : ''} ${el.getAttribute && el.getAttribute('aria-label') || ''}`.toLowerCase();
            const txt = (el.textContent || '').trim();
            if ((txt.length <= 24 && FIRE_BTN_RE.test(txt)) || /fire[-_]?btn|btn[-_]?fire|shoot[-_]?btn|btn[-_]?shoot|otish/.test(meta)) {
                return true;
            }
        }

        // 2. Zaxira: orqa AR kamera ishlayapti va o'q soni (30 | 90) ko'rinyapti
        const arVideo = document.querySelector('video[data-recoil-video="1"]');
        if (arVideo && arVideo.readyState >= 2 && arVideo.videoWidth > 0 && isVisibleEl(arVideo, 150)) {
            const ammoEls = document.querySelectorAll('#ammo, .ammo, [id*="ammo" i], [class*="ammo" i]');
            for (let i = 0; i < ammoEls.length; i++) {
                const a = ammoEls[i];
                if (isVisibleEl(a, 14) && /\d+\s*[\|\/]\s*\d+/.test((a.textContent || '').trim())) {
                    return true;
                }
            }
        }
        return false;
    }

    function syncGameState() {
        const selfieOpen = syncSelfieFlag();
        const inGame = !selfieOpen && !isMenuOrOverlayOpen() && isGameplayHUDVisible();
        const html = document.documentElement;
        if (inGame) {
            if (html.getAttribute('data-cs-in-game') !== '1') html.setAttribute('data-cs-in-game', '1');
        } else {
            if (html.hasAttribute('data-cs-in-game')) html.removeAttribute('data-cs-in-game');
            if (zoomIdx !== 0) zoomIdx = 0;
        }
        return { selfieOpen, inGame };
    }

    // 4. Aniq viewport o'lchamini (visualViewport) CSS o'zgaruvchilariga yozish
    function applyExactViewport() {
        const vv = window.visualViewport;
        const vw = Math.round((vv && vv.width) || window.innerWidth || document.documentElement.clientWidth || 0);
        const vh = Math.round((vv && vv.height) || window.innerHeight || document.documentElement.clientHeight || 0);
        if (!vw || !vh) return;
        if (vw !== lastW || vh !== lastH) {
            lastW = vw;
            lastH = vh;
            document.documentElement.style.setProperty('--cs-vw', `${vw}px`);
            document.documentElement.style.setProperty('--cs-vh', `${vh}px`);
        }
    }

    // 5. Transform ishlatmasdan Android Chrome compositor'ini qayta chizdirish
    function forceRepaint() {
        if (syncSelfieFlag()) return;
        applyExactViewport();
        try { window.scrollTo(0, 0); } catch (_) {}

        const targets = document.querySelectorAll('video[data-recoil-video="1"], [data-recoil-stage="1"], canvas');
        targets.forEach((el) => {
            if (el.dataset.csHide === '1' || el.dataset.csOwn === '1') return;
            el.style.opacity = '0.999';
        });
        void document.documentElement.offsetHeight;

        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                targets.forEach((el) => {
                    if (el.style.opacity === '0.999') el.style.removeProperty('opacity');
                });
            });
        });

        if (!isDispatchingResize) {
            isDispatchingResize = true;
            try {
                window.dispatchEvent(new Event('resize'));
            } finally {
                isDispatchingResize = false;
            }
        }
    }
    // 6. Markazdagi + nishon belgisini topib, faqat o'yin ichida 1-2 marta klik qilish
    function isUnsafeTarget(el) {
        if (!el || el === document.documentElement) return true;
        if (el.dataset && (el.dataset.csOwn === '1' || el.dataset.rlOwn === '1')) return true;
        if (isInsideProtectedUI(el)) return true;
        if (el.tagName === 'BUTTON' || el.getAttribute('role') === 'button') {
            const meta = `${el.id || ''} ${el.className || ''} ${el.textContent || ''}`.toLowerCase();
            if (/fire|otish|shoot|buy|shop|zoom|set|cfg|gear|reload|snap|capture|photo|selfie|ok|save/.test(meta)) return true;
        }
        return false;
    }

    function findCrosshairTarget() {
        const cx = (lastW || window.innerWidth) * 0.5;
        const cy = (lastH || window.innerHeight) * 0.5;

        const sel = '#crosshair, .crosshair, [id*="cross" i], [id*="reticle" i], [id*="pritsel" i], [id*="nishon" i], [class*="crosshair" i], [class*="reticle" i]';
        const crossEl = document.querySelector(sel);
        if (crossEl && crossEl.dataset.csOwn !== '1' && crossEl.dataset.csHide !== '1' && !isUnsafeTarget(crossEl)) {
            return { el: crossEl, x: cx, y: cy };
        }

        const centerEl = document.elementFromPoint(cx, cy);
        if (centerEl && !isUnsafeTarget(centerEl)) {
            return { el: centerEl, x: cx, y: cy };
        }

        return { el: document.body, x: cx, y: cy };
    }

    function triggerSingleCrosshairClick() {
        if (!AUTO_CLICK_CROSSHAIR || !document.body || !syncGameState().inGame) return;
        const target = findCrosshairTarget();
        if (!target || !target.el) return;
        try {
            target.el.dispatchEvent(new MouseEvent('click', {
                view: window,
                bubbles: true,
                cancelable: true,
                clientX: target.x,
                clientY: target.y
            }));
        } catch (_) {}
    }

    function autoTapCrosshair(times = 2) {
        if (!AUTO_CLICK_CROSSHAIR || !syncGameState().inGame) return;
        const now = performance.now();
        if (now - lastTapBurst < 600) return;
        lastTapBurst = now;

        for (let i = 0; i < times; i++) {
            setTimeout(() => {
                if (!syncGameState().inGame) return;
                triggerSingleCrosshairClick();
                if (i === times - 1) {
                    runAllFixes();
                    forceRepaint();
                }
            }, i * 220);
        }
    }

    // 7. CS 1.6 Zoom UI elementlari
    const scopeEl = document.createElement('div');
    scopeEl.id = 'cs-scope-overlay';
    scopeEl.dataset.csOwn = '1';
    scopeEl.innerHTML = '<div id="cs-scope-dot"></div><div id="cs-scope-tag">2.2x</div>';

    const zoomBtn = document.createElement('button');
    zoomBtn.id = 'cs-zoom-btn';
    zoomBtn.type = 'button';
    zoomBtn.dataset.csOwn = '1';
    zoomBtn.innerHTML = '<span style="font-size:16px">🔍</span><span id="cs-zoom-lbl">1x</span>';

    function playZoomSound() {
        try {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (!Ctx) return;
            if (!audioCtx) audioCtx = new Ctx();
            if (audioCtx.state === 'suspended') audioCtx.resume();
            const osc = audioCtx.createOscillator();
            const g = audioCtx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(zoomIdx === 0 ? 520 : 880, audioCtx.currentTime);
            g.gain.setValueAtTime(0.12, audioCtx.currentTime);
            g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.05);
            osc.connect(g).connect(audioCtx.destination);
            osc.start();
            osc.stop(audioCtx.currentTime + 0.055);
        } catch (_) {}
    }

    function applyZoom() {
        const { selfieOpen, inGame } = syncGameState();
        const scale = ZOOMS[zoomIdx];
        document.documentElement.style.setProperty('--cs-zoom', String(scale));

        document.querySelectorAll('video').forEach((v) => {
            if (isSelfieVideo(v) || v.dataset.recoilVideo !== '1') {
                delete v.dataset.recoilZoomed;
                return;
            }
            if (inGame && !selfieOpen && zoomIdx > 0) v.dataset.recoilZoomed = '1';
            else delete v.dataset.recoilZoomed;
        });

        const lbl = document.getElementById('cs-zoom-lbl');
        const tag = document.getElementById('cs-scope-tag');
        if (inGame && !selfieOpen && zoomIdx > 0) {
            scopeEl.style.display = 'block';
            zoomBtn.classList.add('active');
            if (lbl) lbl.textContent = zoomIdx === 1 ? '2x' : '4x';
            if (tag) tag.textContent = `${scale.toFixed(1)}x`;
        } else {
            scopeEl.style.display = 'none';
            zoomBtn.classList.remove('active');
            if (lbl) lbl.textContent = zoomIdx === 0 ? '1x' : (zoomIdx === 1 ? '2x' : '4x');
        }
    }

    zoomBtn.addEventListener('click', (e) => {
        if (!e.isTrusted) return;
        const { selfieOpen, inGame } = syncGameState();
        if (selfieOpen || !inGame) return;
        e.stopPropagation();
        zoomIdx = (zoomIdx + 1) % ZOOMS.length;
        playZoomSound();
        applyZoom();
    });

    function mountUI() {
        const fs = document.fullscreenElement;
        const root = (fs && fs.tagName !== 'VIDEO' && fs.tagName !== 'CANVAS') ? fs : document.body;
        if (!root) return;
        if (!root.contains(scopeEl)) root.appendChild(scopeEl);
        if (!root.contains(zoomBtn)) root.appendChild(zoomBtn);
    }

    // 8. AR kamera va katta canvaslarni to'liq ekranga qulflash (selfi videosini ozod qoldiradi)
    function lockCameraAndStage() {
        applyExactViewport();
        const vw = lastW || window.innerWidth;
        const vh = lastH || window.innerHeight;
        if (!vw || !vh) return;

        document.querySelectorAll('video').forEach((v) => {
            if (!v.dataset.recoilBound) {
                v.dataset.recoilBound = '1';
                ['loadedmetadata', 'loadeddata', 'canplay', 'playing', 'resize'].forEach((ev) => {
                    v.addEventListener(ev, () => {
                        runAllFixes();
                        if (!isSelfieVideo(v)) forceRepaint();
                    }, { passive: true });
                });
            }

            if (isSelfieVideo(v)) {
                v.dataset.recoilSelfie = '1';
                delete v.dataset.recoilVideo;
                delete v.dataset.recoilZoomed;
                return;
            }

            if (v.srcObject || isMainCameraHint(v)) {
                delete v.dataset.recoilSelfie;
                v.dataset.recoilVideo = '1';
                if (syncGameState().inGame && zoomIdx > 0) v.dataset.recoilZoomed = '1';
                else delete v.dataset.recoilZoomed;

                if (v.style.transform) v.style.removeProperty('transform');
            }
        });

        document.querySelectorAll('[data-recoil-stage="1"]').forEach((el) => {
            if (el.dataset.recoilCanvas === '1') return;
            if (!el.querySelector('video[data-recoil-video="1"]')) {
                delete el.dataset.recoilStage;
            }
        });

        document.querySelectorAll('video[data-recoil-video="1"]').forEach((v) => {
            let p = v.parentElement;
            while (p && p !== document.body && p !== document.documentElement) {
                if (!isInsideProtectedUI(p)) {
                    p.dataset.recoilStage = '1';
                    if (p.style.transform) p.style.removeProperty('transform');
                }
                p = p.parentElement;
            }
        });

        if (syncSelfieFlag()) return;

        document.querySelectorAll('canvas').forEach((c) => {
            if (c.dataset.csOwn === '1' || c.dataset.csHide === '1' || isInsideProtectedUI(c)) return;
            const meta = `${c.id} ${c.className}`.toLowerCase();
            if (/radar|minimap/.test(meta)) return;

            const r = c.getBoundingClientRect();
            const isLarge = c.offsetWidth >= vw * 0.5 || c.offsetHeight >= vh * 0.5 || r.width >= vw * 0.5;
            if (!isLarge) return;

            const cs = getComputedStyle(c);
            if (cs.position !== 'fixed' && cs.position !== 'absolute') return;

            if (
                Math.abs(r.left) > vw * 0.12 ||
                Math.abs(r.top) > vh * 0.12 ||
                cs.aspectRatio !== 'auto' ||
                cs.clipPath !== 'none'
            ) {
                c.dataset.recoilStage = '1';
                c.dataset.recoilCanvas = '1';
                if (c.style.transform) c.style.removeProperty('transform');
            }
        });
    }

    // 9. Keraksiz HUD elementlarini yashirish (faqat o'yin ichida ishlaydi)
    function cleanHUD() {
        const { selfieOpen, inGame } = syncGameState();
        if (selfieOpen || !inGame) return;

        const vw = lastW || window.innerWidth;
        const vh = lastH || window.innerHeight;
        if (!vw || !vh) return;

        document.querySelectorAll('[id*="radar" i], [class*="radar" i], [id*="minimap" i], [class*="minimap" i]').forEach((el) => {
            if (el.dataset.csOwn === '1' || isInsideProtectedUI(el)) return;
            el.dataset.csHide = '1';
        });

        const topRightBtns = [];

        document.querySelectorAll('button, [role="button"], canvas, div').forEach((el) => {
            if (el.dataset.csOwn === '1' || el.dataset.rlOwn === '1' || el.dataset.csHide === '1' || el.dataset.recoilStage === '1') return;
            if (isInsideProtectedUI(el)) return;

            const r = el.getBoundingClientRect();
            if (r.width === 0 || r.height === 0) return;

            if (r.left < vw * 0.34 && r.top < vh * 0.55 && r.width < 190 && r.height < 190) {
                const txt = (el.textContent || '').trim().toUpperCase();
                const cs = getComputedStyle(el);
                const isBtn = el.tagName === 'BUTTON' || el.getAttribute('role') === 'button';
                const isZT = isBtn && (txt === 'Z' || txt === 'T');
                const isCircleRadar = (parseFloat(cs.borderRadius) >= 40 || cs.borderRadius.includes('%')) && r.width >= 55;
                const isRadarCanvas = el.tagName === 'CANVAS' && r.width >= 50 && r.width < 190;
                const isGreenDot = el.children.length === 0 && txt === '' && r.width <= 20 && r.height <= 20 && r.left < 70 && r.top < 70;

                if (isZT || isCircleRadar || isRadarCanvas || isGreenDot) {
                    el.dataset.csHide = '1';
                    return;
                }
            }

            const isTopBtn = el.tagName === 'BUTTON' || el.getAttribute('role') === 'button';
            if (
                isTopBtn &&
                r.right > vw * 0.55 &&
                r.top < 115 &&
                r.width >= 24 && r.width <= 96 &&
                r.height >= 24 && r.height <= 96
            ) {
                topRightBtns.push({ el, left: r.left });
            }
        });

        if (topRightBtns.length >= 2) {
            topRightBtns.sort((a, b) => a.left - b.left);
            let keep = topRightBtns.find(({ el }) => el.dataset.csKeep === '1');
            if (!keep) {
                keep = topRightBtns.find(({ el }) => {
                    const meta = `${el.id} ${el.className} ${el.title} ${el.getAttribute('aria-label') || ''} ${el.textContent}`.toLowerCase();
                    return /set|cfg|gear|opt|sozla|⚙/.test(meta);
                }) || topRightBtns[0];
            }
            keep.el.dataset.csKeep = '1';
            topRightBtns.forEach(({ el }) => {
                if (el !== keep.el) el.dataset.csHide = '1';
            });
        }
    }

    function runAllFixes() {
        mountUI();
        lockCameraAndStage();
        cleanHUD();
        applyZoom();
    }

    function scheduleFixBurst(withClicks = false) {
        [0, 120, 320, 650].forEach((ms) => {
            setTimeout(() => {
                runAllFixes();
                forceRepaint();
            }, ms);
        });
        if (withClicks) {
            setTimeout(() => autoTapCrosshair(2), 180);
        }
    }

    // 10. Haqiqiy birinchi bosishda Fullscreen + Landscape (selfi ochiq paytda kutib turadi)
    function onFirstRealTap(e) {
        if (enteredFull || !e.isTrusted || isSelfieModeOpen()) return;
        enteredFull = true;
        window.removeEventListener('pointerdown', onFirstRealTap, true);

        const el = document.documentElement;
        if (!document.fullscreenElement && el.requestFullscreen) {
            el.requestFullscreen({ navigationUI: 'hide' })
                .then(() => {
                    if (screen.orientation && screen.orientation.lock) {
                        screen.orientation.lock('landscape').catch(() => {});
                    }
                    scheduleFixBurst(true);
                })
                .catch(() => {
                    scheduleFixBurst(true);
                });
        } else {
            if (screen.orientation && screen.orientation.lock) {
                screen.orientation.lock('landscape').catch(() => {});
            }
            scheduleFixBurst(true);
        }
    }
    window.addEventListener('pointerdown', onFirstRealTap, { capture: true, passive: true });

    // 11. Ishga tushish va o'yin/selfi/menyu holati o'zgarishini kuzatib turish
    function boot() {
        const initState = syncGameState();
        prevSelfieState = initState.selfieOpen;
        prevInGameState = initState.inGame;
        runAllFixes();
        if (initState.inGame) scheduleFixBurst(true);

        const end = performance.now() + 5000;
        const tick = () => {
            lockCameraAndStage();
            cleanHUD();
            if (performance.now() < end) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);

        let queued = false;
        const obs = new MutationObserver(() => {
            if (queued) return;
            queued = true;
            requestAnimationFrame(() => {
                queued = false;
                lockCameraAndStage();
                cleanHUD();
                applyZoom();
            });
        });
        if (document.body) obs.observe(document.body, { childList: true, subtree: true });

        setInterval(() => {
            const { selfieOpen, inGame } = syncGameState();
            if (selfieOpen !== prevSelfieState || inGame !== prevInGameState) {
                const closedSelfie = prevSelfieState === true && selfieOpen === false;
                const enteredGame = prevInGameState === false && inGame === true;
                prevSelfieState = selfieOpen;
                prevInGameState = inGame;
                runAllFixes();
                if (closedSelfie || enteredGame) scheduleFixBurst(false);
            }
        }, 300);
    }

    window.addEventListener('resize', () => {
        if (isDispatchingResize) return;
        runAllFixes();
    });
    if (window.visualViewport) {
        window.visualViewport.addEventListener('resize', () => {
            if (isDispatchingResize) return;
            runAllFixes();
        });
    }
    window.addEventListener('orientationchange', () => scheduleFixBurst(syncGameState().inGame));
    document.addEventListener('fullscreenchange', () => scheduleFixBurst(syncGameState().inGame));
    window.addEventListener('load', () => scheduleFixBurst(syncGameState().inGame));

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot);
    } else {
        boot();
    }
})();
