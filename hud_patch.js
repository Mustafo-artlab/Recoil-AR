'use strict';

(() => {
    if (window.__recoilHudPatchV2) return;
    window.__recoilHudPatchV2 = true;

    // CS2 uslubidagi qayta o'qlash ikonkasi (egri magazin + oltin o'q + 2 ta aylanma o'q)
    const CS2_RELOAD_SVG =
        "data:image/svg+xml," +
        "%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 48' fill='none'%3E" +
        "%3Cpath d='M8.55 19.86A16 16 0 0 1 34.3 11.7' stroke='%23f4f7fb' stroke-width='3.2' stroke-linecap='round'/%3E" +
        "%3Cpolygon points='38.1,14.9 35.5,7.2 30.1,13.6' fill='%23f4f7fb'/%3E" +
        "%3Cpath d='M39.45 28.14A16 16 0 0 1 13.7 36.3' stroke='%23f4f7fb' stroke-width='3.2' stroke-linecap='round'/%3E" +
        "%3Cpolygon points='9.9,33.1 12.5,40.8 17.9,34.4' fill='%23f4f7fb'/%3E" +
        "%3Cg transform='translate(-1.3 0)'%3E" +
        "%3Crect x='20.2' y='13.8' width='6.6' height='2.6' rx='1.1' fill='%23eab308'/%3E" +
        "%3Cpath d='M19.5 17.2H27.5C27.8 23.2 29.0 28.4 31.2 33.0L23.5 34.4C21.2 29.4 19.9 23.6 19.5 17.2Z' fill='%23f4f7fb'/%3E" +
        "%3Cline x1='20.9' y1='21.8' x2='27.3' y2='21.5' stroke='%230b0f16' stroke-width='1.5' stroke-linecap='round'/%3E" +
        "%3Cline x1='21.9' y1='26.0' x2='28.4' y2='25.4' stroke='%230b0f16' stroke-width='1.5' stroke-linecap='round'/%3E" +
        "%3Cline x1='23.3' y1='30.1' x2='29.7' y2='29.2' stroke='%230b0f16' stroke-width='1.5' stroke-linecap='round'/%3E" +
        "%3C/g%3E%3C/svg%3E";

    const STAT_ONLY_RE = /^[\s+\u271A\u2795\u{1F6E1}\u26E8\u2764\u2665\uFE0F\d]*$/u;
    const STAT_VALUE_RE = /^[\s+\u271A\u2795\u{1F6E1}\u26E8\u2764\u2665\uFE0F]*\d{1,3}$/u;

    const style = document.createElement('style');
    style.id = 'hc-hud-patch-style-v2';
    style.textContent = `
        /* 1. ⚡ -1 tugmasini butunlay yashirish */
        html #cs-hit-test-btn,
        html [data-hc-hide="1"] {
            display: none !important;
            visibility: hidden !important;
            pointer-events: none !important;
        }

        /* 2. O'ng pastki $16000 pul yozuvini yashirish ($300 buy tugmasiga tegmaydi) */
        html .cs2-hud-cash {
            display: none !important;
            visibility: hidden !important;
            pointer-events: none !important;
        }

        /* 3. 1X tagidagi maxsus (yulduzchali) tugmani yashirish */
        html .cs2-btn.cs2-action {
            display: none !important;
            visibility: hidden !important;
            pointer-events: none !important;
        }

        /* 4. Reload tugmasidan R harfi va eski ikonkani yashirib, CS2 ikonkasini qo'yish */
        html [data-hc-reload="1"],
        html .cs2-btn.cs2-reload {
            font-size: 0 !important;
            line-height: 0 !important;
            color: transparent !important;
            text-shadow: none !important;
        }
        html [data-hc-reload="1"].hc-rel,
        html .cs2-btn.cs2-reload.hc-rel {
            position: relative !important;
        }
        html [data-hc-reload="1"] > *,
        html .cs2-btn.cs2-reload > * {
            display: none !important;
            visibility: hidden !important;
        }
        html [data-hc-reload="1"]::before,
        html .cs2-btn.cs2-reload::before {
            content: none !important;
            display: none !important;
        }
        html [data-hc-reload="1"]::after,
        html .cs2-btn.cs2-reload::after {
            content: '' !important;
            position: absolute !important;
            inset: 0 !important;
            margin: auto !important;
            width: 68% !important;
            height: 68% !important;
            background: url("${CS2_RELOAD_SVG}") center / contain no-repeat !important;
            pointer-events: none !important;
            transition: transform 0.14s ease !important;
        }
        html [data-hc-reload="1"]:active::after,
        html .cs2-btn.cs2-reload:active::after {
            transform: rotate(35deg) scale(0.92) !important;
        }

        /* 5. Pastki chapdagi + 100 (jon) va 100 (qalqon) ni vizual yashirish
              (DOM'da qoladi, shunda health_round.js jon o'zgarishini kuzatishda davom etadi) */
        html .cs2-hud-hp,
        html .cs2-hud-armor,
        html [data-hc-hide-stat="1"] {
            visibility: hidden !important;
            opacity: 0 !important;
            pointer-events: none !important;
        }
    `;
    (document.head || document.documentElement).appendChild(style);

    function markHidden(el) {
        if (el && el.dataset && el.dataset.hcHide !== '1') {
            el.dataset.hcHide = '1';
        }
    }

    function markStatHidden(el) {
        if (el && el.dataset && el.dataset.hcHideStat !== '1') {
            el.dataset.hcHideStat = '1';
        }
    }

    function isOwnProtected(el) {
        if (!el || el.nodeType !== 1) return true;
        if (el.id === 'cs-zoom-btn' || el.id === 'cs-hp-panel' || el.id === 'cs-compass-hud') return true;
        if (el.dataset && (el.dataset.csOwn === '1' || el.dataset.rlOwn === '1')) {
            return el.id !== 'cs-hit-test-btn';
        }
        return Boolean(el.closest && el.closest('#cs-round-end, #cs-compass-gate, .rl-overlay, #rl-guide-box, #cs-hp-panel, #cs-compass-hud, #cs-zoom-btn'));
    }

    function isReloadButton(el, vw, vh) {
        if (el.classList.contains('cs2-reload') || el.dataset.hcReload === '1') return true;
        const r = el.getBoundingClientRect();
        if (r.width < 22 || r.height < 22 || r.width > 125 || r.height > 125) return false;
        if (r.left >= vw * 0.36 || r.top <= vh * 0.40 || r.bottom >= vh * 0.92) return false;
        const txt = (el.textContent || '').trim();
        const meta = `${el.id || ''} ${typeof el.className === 'string' ? el.className : ''} ${el.getAttribute && el.getAttribute('aria-label') || ''}`.toLowerCase();
        return /^R$/i.test(txt) || /reload|qayta/i.test(meta);
    }

    function findSafeStatContainer(el, vw, vh) {
        let target = el;
        let parent = el.parentElement;
        for (let depth = 0; depth < 3 && parent && parent !== document.body && parent !== document.documentElement; depth++) {
            if (isOwnProtected(parent)) break;
            if (parent.dataset && parent.dataset.recoilStage === '1') break;
            if (parent.querySelector('button, [role="button"], video, canvas, input, #cs-zoom-btn, .cs2-buy, .cs2-reload, .cs2-action, .cs2-fire, .cs2-settings, [data-hc-reload="1"], [data-cs-own="1"], [data-rl-own="1"], #cs-hp-panel, #cs-compass-hud')) {
                break;
            }
            const pr = parent.getBoundingClientRect();
            if (pr.width === 0 || pr.height === 0) break;
            if (pr.width > vw * 0.42 || pr.height > vh * 0.16) break;
            if (pr.left > vw * 0.36 || pr.top < vh * 0.76) break;
            const pTxt = (parent.textContent || '').trim();
            if (!STAT_ONLY_RE.test(pTxt) || !/\d/.test(pTxt)) break;
            target = parent;
            parent = parent.parentElement;
        }
        return target;
    }

    function hideBottomLeftStats(vw, vh) {
        const nodes = document.querySelectorAll('div, span, p, b, strong');
        for (let i = 0; i < nodes.length; i++) {
            const el = nodes[i];
            if (isOwnProtected(el)) continue;
            if (el.dataset.hcHideStat === '1' || el.dataset.hcHide === '1') continue;
            if (el.closest('button, [role="button"], .cs2-buy, .cs2-reload, [data-hc-reload="1"]')) continue;

            if (el.classList.contains('cs2-hud-hp') || el.classList.contains('cs2-hud-armor')) {
                markStatHidden(findSafeStatContainer(el, vw, vh));
                continue;
            }

            if (el.children.length > 1) continue;
            if (el.querySelector && el.querySelector('button, [role="button"], video, canvas, input, [data-cs-own="1"], [data-rl-own="1"]')) continue;

            const txt = (el.textContent || '').trim();
            if (!STAT_VALUE_RE.test(txt)) continue;

            const r = el.getBoundingClientRect();
            if (r.width === 0 || r.height === 0) continue;
            if (r.left < vw * 0.36 && r.right < vw * 0.42 && r.top >= vh * 0.78 && r.bottom >= vh * 0.86) {
                markStatHidden(findSafeStatContainer(el, vw, vh));
            }
        }
    }

    function applyPatch() {
        const testBtn = document.getElementById('cs-hit-test-btn');
        if (testBtn) markHidden(testBtn);

        const html = document.documentElement;
        const inGame = html.getAttribute('data-cs-in-game') === '1';
        const menuOpen = html.getAttribute('data-rl-menu') === '1' ||
            html.getAttribute('data-rl-open') === '1' ||
            html.getAttribute('data-cs-selfie-open') === '1';

        const vw = window.innerWidth || 0;
        const vh = window.innerHeight || 0;
        if (!vw || !vh) return;

        if (inGame && !menuOpen) {
            // O'ng pastki $16000 pul yozuvini aniqlash ($300 tugmasini chetlab o'tish)
            const stats = document.querySelectorAll('div, span, p, b, strong');
            for (let i = 0; i < stats.length; i++) {
                const el = stats[i];
                if (isOwnProtected(el)) continue;
                if (el.closest('button, [role="button"], .cs2-buy')) continue;
                if (el.classList.contains('cs2-hud-cash')) {
                    markHidden(el);
                    continue;
                }
                if (el.children.length > 1) continue;
                const txt = (el.textContent || '').trim();
                if (!/^\$\s*\d[\d\s,]*$/.test(txt)) continue;
                const r = el.getBoundingClientRect();
                if (r.width === 0 || r.height === 0) continue;
                if (r.right > vw * 0.65 && r.bottom > vh * 0.55) {
                    markHidden(el);
                }
            }

            // Chap pastki + 100 (jon) va 100 (qalqon) ni yashirish
            hideBottomLeftStats(vw, vh);
        }

        // Chap tarafdagi tugmalar: Reload'ni yangilash va 1X tagidagi tugmani yashirish
        const zoomBtn = document.getElementById('cs-zoom-btn');
        const zoomRect = zoomBtn ? zoomBtn.getBoundingClientRect() : null;
        const btns = document.querySelectorAll('button, [role="button"]');
        let reloadRect = null;

        for (let i = 0; i < btns.length; i++) {
            const b = btns[i];
            if (isOwnProtected(b)) continue;
            if (b.dataset.hcHide === '1') continue;

            if (isReloadButton(b, vw, vh)) {
                if (b.dataset.hcReload !== '1') b.dataset.hcReload = '1';
                if (getComputedStyle(b).position === 'static') b.classList.add('hc-rel');
                reloadRect = b.getBoundingClientRect();
                continue;
            }

            if (inGame && !menuOpen && b.classList.contains('cs2-action')) {
                markHidden(b);
            }
        }

        // Agar 1X tagidagi tugmaga hali .cs2-action qo'yilmagan bo'lsa, joylashuvidan aniqlash
        if (inGame && !menuOpen && zoomRect && zoomRect.width > 0) {
            for (let i = 0; i < btns.length; i++) {
                const b = btns[i];
                if (isOwnProtected(b) || b.dataset.hcHide === '1' || b.dataset.hcReload === '1') continue;
                if (b.classList.contains('cs2-fire') || b.classList.contains('cs2-buy') || b.classList.contains('cs2-settings')) continue;
                const txt = (b.textContent || '').trim();
                if (/otish|\$|1x|2x|4x|^R$/i.test(txt)) continue;

                const r = b.getBoundingClientRect();
                if (r.width < 28 || r.height < 28 || r.width > 120 || r.height > 120) continue;
                const underZoom = r.top >= zoomRect.bottom - 6 && r.left < vw * 0.22 && r.bottom < vh * 0.92;
                const leftOfReload = !reloadRect || r.left < reloadRect.left;
                if (underZoom && leftOfReload) {
                    markHidden(b);
                }
            }
        }
    }

    let queued = false;
    function schedule() {
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => {
            queued = false;
            applyPatch();
        });
    }

    function boot() {
        applyPatch();
        const obs = new MutationObserver(schedule);
        if (document.body) obs.observe(document.body, { childList: true, subtree: true });
        setInterval(applyPatch, 500);
    }

    window.addEventListener('resize', schedule);
    window.addEventListener('recoil:start-game', () => setTimeout(applyPatch, 180));
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();

    window.RecoilHudPatch = { refresh: applyPatch };
})();
