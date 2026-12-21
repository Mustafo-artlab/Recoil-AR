'use strict';

(() => {
    if (window.__recoilFullFixLoaded) return;
    window.__recoilFullFixLoaded = true;

    // 1. To'liq ekran uchun viewport-fit=cover
    function ensureViewportMeta() {
        let meta = document.querySelector('meta[name="viewport"]');
        const desired = 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover';
        if (!meta) {
            meta = document.createElement('meta');
            meta.name = 'viewport';
            meta.content = desired;
            (document.head || document.documentElement).appendChild(meta);
        } else if (!meta.content.includes('viewport-fit=cover')) {
            meta.content += ', viewport-fit=cover';
        }
    }
    ensureViewportMeta();

    // 2. 16:9 ramkasiz to'liq ekran + to'liq kamera CSS
    const style = document.createElement('style');
    style.textContent = `
        html, body {
            margin: 0 !important;
            padding: 0 !important;
            width: 100% !important;
            height: 100% !important;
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
        video {
            position: fixed !important;
            inset: 0 !important;
            width: 100% !important;
            height: 100% !important;
            min-width: 100% !important;
            min-height: 100% !important;
            max-width: none !important;
            max-height: none !important;
            margin: 0 !important;
            object-fit: cover !important;
            aspect-ratio: auto !important;
            transform-origin: 50% 50% !important;
            clip-path: none !important;
            -webkit-clip-path: none !important;
            will-change: auto !important;
        }
    `;
    (document.head || document.documentElement).appendChild(style);

    // 3. Birinchi bosishda Fullscreen + Landscape
    function goFullLandscape() {
        const el = document.documentElement;
        if (!document.fullscreenElement && el.requestFullscreen) {
            el.requestFullscreen({ navigationUI: 'hide' })
                .then(() => {
                    if (screen.orientation && screen.orientation.lock) {
                        screen.orientation.lock('landscape').catch(() => {});
                    }
                    setTimeout(fixAll, 120);
                })
                .catch(() => {});
        } else if (screen.orientation && screen.orientation.lock) {
            screen.orientation.lock('landscape').catch(() => {});
        }
    }
    window.addEventListener('pointerdown', goFullLandscape, { once: true, passive: true });

    function getScale(str) {
        if (!str || str === 'none') return 1;
        const mScale = str.match(/scale\(\s*([0-9.]+)/);
        if (mScale) return parseFloat(mScale[1]) || 1;
        const mMat = str.match(/matrix\(\s*([0-9.-]+)/);
        if (mMat) {
            const a = Math.abs(parseFloat(mMat[1]));
            if (a > 0.2) return a;
        }
        return 1;
    }

    function lockFull(el, keepZoom) {
        el.style.setProperty('position', 'fixed', 'important');
        el.style.setProperty('inset', '0', 'important');
        el.style.setProperty('width', '100%', 'important');
        el.style.setProperty('height', '100%', 'important');
        el.style.setProperty('max-width', 'none', 'important');
        el.style.setProperty('max-height', 'none', 'important');
        el.style.setProperty('aspect-ratio', 'auto', 'important');
        el.style.setProperty('margin', '0', 'important');
        el.style.setProperty('clip-path', 'none', 'important');
        el.style.setProperty('-webkit-clip-path', 'none', 'important');
        el.style.setProperty('transform-origin', '50% 50%', 'important');
        el.style.setProperty('animation', 'none', 'important');

        if (keepZoom) {
            const s = getScale(el.style.transform);
            if (s > 1.15) {
                el.style.setProperty('transform', `scale(${s})`, 'important');
                return;
            }
        }
        el.style.setProperty('transform', 'none', 'important');
    }

    function fixAll() {
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        if (!vw || !vh) return;

        document.querySelectorAll('video').forEach((v) => {
            const cs = getComputedStyle(v);
            const r = v.getBoundingClientRect();
            const csScale = getScale(cs.transform);
            const idealLeft = vw * (1 - csScale) / 2;
            const idealTop = vh * (1 - csScale) / 2;

            if (
                Math.abs(r.left - idealLeft) > 15 ||
                Math.abs(r.top - idealTop) > 15 ||
                cs.aspectRatio !== 'auto' ||
                cs.animationName !== 'none' ||
                cs.clipPath !== 'none'
            ) {
                lockFull(v, true);
            }

            let p = v.parentElement;
            while (p && p !== document.body && p !== document.documentElement) {
                const pcs = getComputedStyle(p);
                const pr = p.getBoundingClientRect();
                if (
                    pcs.aspectRatio !== 'auto' ||
                    pcs.maxWidth !== 'none' ||
                    pcs.transform !== 'none' ||
                    pcs.animationName !== 'none' ||
                    pcs.clipPath !== 'none' ||
                    pr.left > 15 || pr.top > 15 ||
                    pr.width < vw * 0.9 || pr.height < vh * 0.9
                ) {
                    lockFull(p, false);
                }
                p = p.parentElement;
            }
        });

        document.querySelectorAll('canvas').forEach((c) => {
            if (c.offsetWidth < vw * 0.6 || c.offsetHeight < vh * 0.6) return;
            const cs = getComputedStyle(c);
            if (cs.position !== 'fixed' && cs.position !== 'absolute') return;
            const r = c.getBoundingClientRect();
            if (
                Math.abs(r.left) > vw * 0.2 ||
                Math.abs(r.top) > vh * 0.2 ||
                cs.aspectRatio !== 'auto' ||
                cs.clipPath !== 'none' ||
                cs.animationName !== 'none'
            ) {
                lockFull(c, false);
            }
        });

        document.querySelectorAll('div, main, section').forEach((d) => {
            if (d.offsetWidth < vw * 0.65 || d.offsetHeight < vh * 0.65) return;
            const cs = getComputedStyle(d);
            if (cs.position !== 'fixed' && cs.position !== 'absolute') return;
            const r = d.getBoundingClientRect();
            if (
                Math.abs(r.left) > vw * 0.2 ||
                Math.abs(r.top) > vh * 0.2 ||
                cs.aspectRatio !== 'auto' ||
                cs.clipPath !== 'none'
            ) {
                lockFull(d, false);
            }
        });
    }

    let watchUntil = 0;
    let watching = false;
    function triggerWatch() {
        watchUntil = performance.now() + 500;
        if (watching) return;
        watching = true;
        const step = () => {
            fixAll();
            if (performance.now() < watchUntil) requestAnimationFrame(step);
            else watching = false;
        };
        requestAnimationFrame(step);
    }

    ['touchstart', 'pointerdown', 'mousedown', 'click'].forEach((ev) => {
        window.addEventListener(ev, triggerWatch, { capture: true, passive: true });
    });
    window.addEventListener('resize', fixAll);
    window.addEventListener('orientationchange', () => setTimeout(fixAll, 150));
    document.addEventListener('fullscreenchange', () => setTimeout(fixAll, 120));

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            fixAll();
            setTimeout(fixAll, 300);
        });
    } else {
        fixAll();
        setTimeout(fixAll, 300);
    }
})();
