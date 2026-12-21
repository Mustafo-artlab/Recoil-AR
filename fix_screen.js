'use strict';

(() => {
    if (window.__recoilPerfectFix) return;
    window.__recoilPerfectFix = true;

    const ZOOMS = [1, 2.2, 4];
    let zoomIdx = 0;
    let audioCtx = null;

    // 1. Kamera kesigi (notch) va chekkalarigacha ochilishi uchun meta viewport
    function ensureViewport() {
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
    ensureViewport();

    // 2. Stylesheet !important qoidalari (o'yinning inline recoil transform'i buni buza olmaydi)
    const style = document.createElement('style');
    style.id = 'cs-perfect-style';
    style.textContent = `
        :root { --cs-zoom: 1; }

        html, body {
            margin: 0 !important;
            padding: 0 !important;
            width: 100vw !important;
            height: 100vh !important;
            width: 100dvw !important;
            height: 100dvh !important;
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

        /* Asosiy sahna va kamera ota konteynerlari — 16:9 va 50% siljishni yo'q qiladi */
        [data-recoil-stage="1"] {
            position: fixed !important;
            top: 0 !important;
            left: 0 !important;
            right: 0 !important;
            bottom: 0 !important;
            inset: 0 !important;
            width: 100vw !important;
            height: 100vh !important;
            width: 100dvw !important;
            height: 100dvh !important;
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

        /* Kamera oqimi — 1x da transform: none, zoomda scale(var(--cs-zoom)) */
        video, [data-recoil-video="1"] {
            position: fixed !important;
            top: 0 !important;
            left: 0 !important;
            right: 0 !important;
            bottom: 0 !important;
            inset: 0 !important;
            width: 100vw !important;
            height: 100vh !important;
            width: 100dvw !important;
            height: 100dvh !important;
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

        video[data-recoil-zoomed="1"] {
            transform: scale(var(--cs-zoom, 1)) !important;
        }

        /* Yashirilgan ortiqcha tugmalar */
        [data-cs-hide="1"] {
            display: none !important;
            visibility: hidden !important;
            pointer-events: none !important;
        }

        /* CS 1.6 Snayper Scope qatlami */
        #cs-scope-overlay {
            display: none;
            position: fixed;
            inset: 0;
            pointer-events: none;
            z-index: 99990;
            background: radial-gradient(circle at 50% 50%, transparent 33%, rgba(0, 0, 0, 0.96) 50%);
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

        /* Chap pastki CS 1.6 Zoom tugmasi */
        #cs-zoom-btn {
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
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            z-index: 99999;
            cursor: pointer;
            box-shadow: 0 2px 10px rgba(0, 0, 0, 0.6);
            -webkit-tap-highlight-color: transparent;
            user-select: none;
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

    // 3. CS 1.6 Zoom UI elementlari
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
        const scale = ZOOMS[zoomIdx];
        document.documentElement.style.setProperty('--cs-zoom', String(scale));

        document.querySelectorAll('video').forEach((v) => {
            v.dataset.recoilVideo = '1';
            if (zoomIdx > 0) v.dataset.recoilZoomed = '1';
            else delete v.dataset.recoilZoomed;
        });

        const lbl = document.getElementById('cs-zoom-lbl');
        const tag = document.getElementById('cs-scope-tag');
        if (zoomIdx > 0) {
            scopeEl.style.display = 'block';
            zoomBtn.classList.add('active');
            if (lbl) lbl.textContent = zoomIdx === 1 ? '2x' : '4x';
            if (tag) tag.textContent = `${scale.toFixed(1)}x`;
        } else {
            scopeEl.style.display = 'none';
            zoomBtn.classList.remove('active');
            if (lbl) lbl.textContent = '1x';
        }
    }

    zoomBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        zoomIdx = (zoomIdx + 1) % ZOOMS.length;
        playZoomSound();
        applyZoom();
    });

    function mountUI() {
        const root = document.fullscreenElement || document.body;
        if (!root) return;
        if (!root.contains(scopeEl)) root.appendChild(scopeEl);
        if (!root.contains(zoomBtn)) root.appendChild(zoomBtn);
    }

    // 4. Birinchi bosishda Fullscreen + Landscape (Chrome qoidasiga mos)
    function goFullLandscape() {
        const el = document.documentElement;
        if (!document.fullscreenElement && el.requestFullscreen) {
            el.requestFullscreen({ navigationUI: 'hide' })
                .then(() => {
                    if (screen.orientation && screen.orientation.lock) {
                        screen.orientation.lock('landscape').catch(() => {});
                    }
                    setTimeout(runAllFixes, 120);
                })
                .catch(() => {});
        } else if (screen.orientation && screen.orientation.lock) {
            screen.orientation.lock('landscape').catch(() => {});
        }
    }
    window.addEventListener('pointerdown', goFullLandscape, { once: true, passive: true });

    // 5. Kamera, sahna va katta canvaslarni to'liq ekranga qulflash
    function isInsideDialog(el) {
        const p = el.parentElement;
        if (!p) return false;
        return Boolean(p.closest('[role="dialog"], [id*="modal" i], [class*="modal" i], [id*="popup" i], [class*="popup" i]'));
    }

    function lockCameraAndStage() {
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        if (!vw || !vh) return;

        document.querySelectorAll('video').forEach((v) => {
            v.dataset.recoilVideo = '1';
            if (zoomIdx > 0) v.dataset.recoilZoomed = '1';
            else delete v.dataset.recoilZoomed;

            if (v.style.transform) v.style.removeProperty('transform');

            if (!v.dataset.recoilBound) {
                v.dataset.recoilBound = '1';
                ['loadedmetadata', 'loadeddata', 'canplay', 'playing', 'resize'].forEach((ev) => {
                    v.addEventListener(ev, runAllFixes, { passive: true });
                });
            }

            // Video ichida turgan barcha ota konteynerlarni (16:9 ramka / shake stage) to'liq ekranga ochish
            let p = v.parentElement;
            while (p && p !== document.body && p !== document.documentElement) {
                p.dataset.recoilStage = '1';
                if (p.style.transform) p.style.removeProperty('transform');
                p = p.parentElement;
            }
        });

        // Katta qurol / effekt canvaslari siljib qolsa, joyiga qulflash
        document.querySelectorAll('canvas').forEach((c) => {
            if (c.dataset.csOwn === '1' || c.dataset.csHide === '1') return;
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
                if (c.style.transform) c.style.removeProperty('transform');
            }
        });
    }

    // 6. Keraksiz HUD elementlarini yashirish (chap tepa radar + Z/T, o'ng tepada Sozlamalar yonidagi 2 ta tugma)
    function cleanHUD() {
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        if (!vw || !vh) return;

        // Radar / minimap nomli elementlar
        document.querySelectorAll('[id*="radar" i], [class*="radar" i], [id*="minimap" i], [class*="minimap" i]').forEach((el) => {
            if (el.dataset.csOwn === '1' || isInsideDialog(el)) return;
            el.dataset.csHide = '1';
        });

        const topRightBtns = [];

        document.querySelectorAll('button, [role="button"], canvas, div').forEach((el) => {
            if (el.dataset.csOwn === '1' || el.dataset.csHide === '1' || el.dataset.recoilStage === '1') return;
            if (isInsideDialog(el)) return;

            const r = el.getBoundingClientRect();
            if (r.width === 0 || r.height === 0) return;

            // Chap tepa: radar doirasi, yashil nuqta, Z va T tugmalari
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

            // O'ng tepa: Sozlamalar qatoridagi tugmalarni yig'ish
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

        // O'ng tepada faqat Sozlamalar (⚙️) qolsin, yonidagi 2 ta tugma yashirilsin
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

    // Sahifa ochilganda dastlabki 5 soniya davomida avtomatik tekshirish
    function boot() {
        runAllFixes();
        const end = performance.now() + 5000;
        const tick = () => {
            lockCameraAndStage();
            cleanHUD();
            if (performance.now() < end) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);

        // Yangi DOM elementlari (video/HUD) kechroq qo'shilsa darhol ushlash
        let queued = false;
        const obs = new MutationObserver(() => {
            if (queued) return;
            queued = true;
            requestAnimationFrame(() => {
                queued = false;
                lockCameraAndStage();
                cleanHUD();
            });
        });
        if (document.body) obs.observe(document.body, { childList: true, subtree: true });
    }

    window.addEventListener('resize', runAllFixes);
    window.addEventListener('orientationchange', () => setTimeout(runAllFixes, 180));
    document.addEventListener('fullscreenchange', () => setTimeout(runAllFixes, 120));
    window.addEventListener('load', runAllFixes);

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot);
    } else {
        boot();
    }
})();
