'use strict';

(() => {
    if (window.__recoilCS2ThemeV1) return;
    window.__recoilCS2ThemeV1 = true;

    const SCOPE_SVG =
        '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
        'stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="7"/>' +
        '<line x1="12" y1="2" x2="12" y2="6.5"/><line x1="12" y1="17.5" x2="12" y2="22"/>' +
        '<line x1="2" y1="12" x2="6.5" y2="12"/><line x1="17.5" y1="12" x2="22" y2="12"/>' +
        '<circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/></svg>';

    const CART_URI =
        "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' " +
        "stroke='%234ade80' stroke-width='2.1' stroke-linecap='round' stroke-linejoin='round'%3E" +
        "%3Ccircle cx='9' cy='20' r='1.5'/%3E%3Ccircle cx='18' cy='20' r='1.5'/%3E" +
        "%3Cpath d='M2 3h3l2.2 11a2 2 0 0 0 2 1.6h8.7a2 2 0 0 0 2-1.5L21 7H6'/%3E%3C/svg%3E";

    const style = document.createElement('style');
    style.id = 'cs2-modern-theme-style';
    style.textContent = `
        :root {
            --cs2-glass: rgba(11, 15, 22, 0.62);
            --cs2-white: #f4f7fb;
            --cs2-cyan: #38bdf8;
            --cs2-green: #4ade80;
            --cs2-fire: #ff5e2b;
            --cs2-gold: #eab308;
            --cs2-font: 'DIN Condensed', 'Roboto Condensed', 'Arial Narrow', system-ui, -apple-system, sans-serif;
        }

        /* Umumiy CS2 taktik shisha va burchak chiziqlari */
        .cs2-btn, #cs-zoom-btn {
            --cs2-acc: rgba(244, 247, 251, 0.78);
            background-color: var(--cs2-glass) !important;
            background-image:
                linear-gradient(var(--cs2-acc), var(--cs2-acc)),
                linear-gradient(var(--cs2-acc), var(--cs2-acc)),
                linear-gradient(var(--cs2-acc), var(--cs2-acc)),
                linear-gradient(var(--cs2-acc), var(--cs2-acc)),
                linear-gradient(var(--cs2-acc), var(--cs2-acc)),
                linear-gradient(var(--cs2-acc), var(--cs2-acc)),
                linear-gradient(var(--cs2-acc), var(--cs2-acc)),
                linear-gradient(var(--cs2-acc), var(--cs2-acc)),
                linear-gradient(180deg, rgba(255,255,255,0.11) 0%, rgba(255,255,255,0.02) 48%, rgba(0,0,0,0.28) 100%) !important;
            background-repeat: no-repeat !important;
            background-size:
                8px 1.6px, 1.6px 8px,
                8px 1.6px, 1.6px 8px,
                8px 1.6px, 1.6px 8px,
                8px 1.6px, 1.6px 8px,
                100% 100% !important;
            background-position:
                0 0, 0 0,
                100% 0, 100% 0,
                0 100%, 0 100%,
                100% 100%, 100% 100%,
                0 0 !important;
            border: 1px solid rgba(255, 255, 255, 0.16) !important;
            border-radius: 4px !important;
            backdrop-filter: blur(10px) saturate(135%) !important;
            -webkit-backdrop-filter: blur(10px) saturate(135%) !important;
            box-shadow: 0 6px 20px rgba(0, 0, 0, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.12) !important;
            color: var(--cs2-white) !important;
            font-family: var(--cs2-font) !important;
            text-shadow: 0 1px 4px rgba(0, 0, 0, 0.85) !important;
            transition: transform 0.08s ease, box-shadow 0.12s ease, background-color 0.12s ease !important;
        }
        .cs2-btn:active, #cs-zoom-btn:active {
            transform: scale(0.92) !important;
            background-color: rgba(255, 255, 255, 0.18) !important;
        }

        /* Zoom (1x / 2x / 4x) */
        #cs-zoom-btn {
            --cs2-acc: rgba(226, 236, 248, 0.72);
            gap: 2px !important;
            letter-spacing: 0.06em !important;
            text-transform: uppercase !important;
            font-size: 10.5px !important;
            font-weight: 800 !important;
        }
        #cs-zoom-btn.active {
            --cs2-acc: var(--cs2-cyan) !important;
            background-color: rgba(14, 38, 56, 0.72) !important;
            border-color: rgba(56, 189, 248, 0.55) !important;
            color: #7dd3fc !important;
            box-shadow: 0 0 18px rgba(56, 189, 248, 0.35), inset 0 0 14px rgba(56, 189, 248, 0.18) !important;
        }

        /* OTISH tugmasi — CS2 olovrang-qizil taktik trigger */
        .cs2-btn.cs2-fire {
            --cs2-acc: var(--cs2-fire) !important;
            background-color: rgba(22, 13, 12, 0.56) !important;
            border-color: rgba(255, 94, 43, 0.45) !important;
            box-shadow:
                0 0 22px rgba(255, 94, 43, 0.22),
                0 8px 24px rgba(0, 0, 0, 0.48),
                inset 0 0 22px rgba(255, 94, 43, 0.16) !important;
            font-weight: 900 !important;
            letter-spacing: 0.12em !important;
            text-transform: uppercase !important;
        }
        .cs2-btn.cs2-fire:active {
            background-color: rgba(255, 94, 43, 0.32) !important;
            box-shadow:
                0 0 28px rgba(255, 94, 43, 0.55),
                inset 0 0 20px rgba(255, 190, 120, 0.32) !important;
        }

        /* Qayta o'qlash (R) */
        .cs2-btn.cs2-reload {
            --cs2-acc: rgba(244, 247, 251, 0.85) !important;
            font-weight: 800 !important;
            letter-spacing: 0.08em !important;
        }

        /* Chapdagi maxsus/yulduzcha tugmasi */
        .cs2-btn.cs2-action {
            --cs2-acc: var(--cs2-gold) !important;
            border-color: rgba(234, 179, 8, 0.32) !important;
            box-shadow:
                0 6px 20px rgba(0, 0, 0, 0.42),
                inset 0 -2px 0 rgba(234, 179, 8, 0.55) !important;
        }

        /* Do'kon / Buy ($300) */
        .cs2-btn.cs2-buy {
            --cs2-acc: var(--cs2-green) !important;
            border-color: rgba(74, 222, 128, 0.36) !important;
            color: var(--cs2-green) !important;
            font-size: 14px !important;
            font-weight: 900 !important;
            font-variant-numeric: tabular-nums !important;
            letter-spacing: 0.05em !important;
            padding: 7px 14px !important;
            display: inline-flex !important;
            align-items: center !important;
            justify-content: center !important;
            gap: 6px !important;
            box-shadow:
                0 0 16px rgba(74, 222, 128, 0.14),
                0 6px 20px rgba(0, 0, 0, 0.46),
                inset 0 -2px 0 rgba(74, 222, 128, 0.65) !important;
        }
        .cs2-btn.cs2-buy::before {
            content: '';
            width: 15px;
            height: 15px;
            flex-shrink: 0;
            background: url("${CART_URI}") center / contain no-repeat;
        }

        /* Sozlamalar (tepa o'ng) */
        .cs2-btn.cs2-settings {
            --cs2-acc: rgba(203, 213, 225, 0.72) !important;
            border-radius: 3px !important;
        }

        /* Pastki HUD ko'rsatkichlari (+100, zirh 100, $16000, 30 | 90) */
        .cs2-hud-stat {
            font-family: var(--cs2-font) !important;
            font-variant-numeric: tabular-nums !important;
            letter-spacing: 0.03em !important;
            text-shadow: 0 2px 8px rgba(0, 0, 0, 0.9) !important;
            border-radius: 3px !important;
        }
        .cs2-hud-hp {
            color: var(--cs2-white) !important;
            background: linear-gradient(90deg, rgba(10, 14, 20, 0.72), rgba(10, 14, 20, 0.25)) !important;
            border-left: 2.5px solid #ff5a52 !important;
            padding: 3px 9px 3px 7px !important;
        }
        .cs2-hud-armor {
            color: #bae6fd !important;
            background: linear-gradient(90deg, rgba(10, 14, 20, 0.62), rgba(10, 14, 20, 0.18)) !important;
            border-left: 2.5px solid var(--cs2-cyan) !important;
            padding: 3px 9px 3px 7px !important;
        }
        .cs2-hud-cash {
            color: var(--cs2-green) !important;
            background: linear-gradient(270deg, rgba(10, 14, 20, 0.7), rgba(10, 14, 20, 0.1)) !important;
            border-right: 2.5px solid var(--cs2-green) !important;
            padding: 2px 8px !important;
        }
        .cs2-hud-ammo {
            color: var(--cs2-white) !important;
            background: linear-gradient(270deg, rgba(10, 14, 20, 0.78), rgba(10, 14, 20, 0.16)) !important;
            border-right: 2.5px solid var(--cs2-gold) !important;
            padding: 3px 9px 3px 12px !important;
        }

        /* Qo'shimcha modullar (health_round.js, surface_fx.js, geo_target.js) */
        #cs-hp-panel, #cs-mat-chip, #cs-mat-clear, #cs-compass-strip, #cs-compass-info {
            background: var(--cs2-glass) !important;
            border: 1px solid rgba(255, 255, 255, 0.18) !important;
            border-radius: 3px !important;
            backdrop-filter: blur(10px) saturate(135%) !important;
            -webkit-backdrop-filter: blur(10px) saturate(135%) !important;
            box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4) !important;
            font-family: var(--cs2-font) !important;
            color: var(--cs2-white) !important;
        }
        #cs-hp-panel { border-left: 2.5px solid var(--cs2-fire) !important; }
        #cs-hp-track { height: 4px !important; border-radius: 1px !important; background: rgba(255,255,255,0.14) !important; }
        #cs-hit-test-btn {
            border-radius: 3px !important;
            background: rgba(153, 27, 27, 0.72) !important;
            border: 1px solid rgba(248, 113, 113, 0.55) !important;
            font-family: var(--cs2-font) !important;
        }
        #cs-mat-chip { border-bottom: 2px solid var(--cs2-cyan) !important; letter-spacing: 0.04em !important; }
        #cs-compass-info { border-bottom: 1.5px solid var(--cs2-gold) !important; letter-spacing: 0.06em !important; }
    `;
    (document.head || document.documentElement).appendChild(style);

    function isIgnored(el) {
        if (!el || el.nodeType !== 1) return true;
        if (el.dataset && (el.dataset.csOwn === '1' || el.dataset.rlOwn === '1' || el.dataset.csHide === '1')) return true;
        return Boolean(el.closest && el.closest('[data-cs-own="1"], [data-rl-own="1"], .rl-overlay, .rl-own, #rl-guide-box, #cs-round-end, #cs-compass-gate'));
    }

    function addOnce(el, cls) {
        if (el && !el.classList.contains(cls)) el.classList.add(cls);
    }

    function upgradeZoomBtn() {
        const zb = document.getElementById('cs-zoom-btn');
        if (!zb) return;
        const iconSpan = zb.querySelector('span:not(#cs-zoom-lbl)');
        if (iconSpan && iconSpan.dataset.cs2Svg !== '1') {
            iconSpan.dataset.cs2Svg = '1';
            iconSpan.innerHTML = SCOPE_SVG;
        }
    }

    function cleanBuyEmoji(btn) {
        btn.querySelectorAll('span, i, b').forEach((ch) => {
            const t = (ch.textContent || '').trim();
            if (ch.children.length === 0 && /^[\u{1F6D2}\u{1F6CD}\uFE0F]+$/u.test(t) && ch.style.display !== 'none') {
                ch.style.display = 'none';
            }
        });
        const walker = document.createTreeWalker(btn, NodeFilter.SHOW_TEXT);
        let node;
        while ((node = walker.nextNode())) {
            if (/[\u{1F6D2}\u{1F6CD}\uFE0F]/u.test(node.nodeValue || '')) {
                node.nodeValue = node.nodeValue.replace(/[\u{1F6D2}\u{1F6CD}\uFE0F]/gu, '').replace(/^\s+/, '');
            }
        }
    }

    function applyCS2Theme() {
        upgradeZoomBtn();
        const html = document.documentElement;
        if (html.getAttribute('data-cs-in-game') !== '1') return;
        if (html.getAttribute('data-rl-menu') === '1' || html.getAttribute('data-rl-open') === '1' || html.getAttribute('data-cs-selfie-open') === '1') return;

        const vw = window.innerWidth || 0;
        const vh = window.innerHeight || 0;
        if (!vw || !vh) return;

        const btns = document.querySelectorAll('button, [role="button"]');
        btns.forEach((b) => {
            if (isIgnored(b)) return;
            const r = b.getBoundingClientRect();
            if (r.width < 22 || r.height < 22 || r.width > 195 || r.height > 195) return;

            const txt = (b.textContent || '').trim();
            const meta = `${b.id || ''} ${typeof b.className === 'string' ? b.className : ''}`.toLowerCase();

            // OTISH tugmasi
            if (r.right > vw * 0.68 && r.top > vh * 0.25 && ((txt.length <= 24 && /\botish\b/i.test(txt)) || /fire|shoot|otish/.test(meta))) {
                addOnce(b, 'cs2-btn');
                addOnce(b, 'cs2-fire');
                return;
            }
            // Do'kon ($300)
            if (r.left > vw * 0.25 && r.right < vw * 0.75 && r.bottom > vh * 0.72 && /\$\s*\d+/.test(txt)) {
                addOnce(b, 'cs2-btn');
                addOnce(b, 'cs2-buy');
                cleanBuyEmoji(b);
                return;
            }
            // Sozlamalar (tepa o'ng)
            if (r.right > vw * 0.78 && r.top < 115 && r.width <= 92 && r.height <= 92) {
                addOnce(b, 'cs2-btn');
                addOnce(b, 'cs2-settings');
                return;
            }
            // Qayta o'qlash (R)
            if (r.left < vw * 0.34 && r.top > vh * 0.45 && r.bottom < vh * 0.90 && /^R$/i.test(txt)) {
                addOnce(b, 'cs2-btn');
                addOnce(b, 'cs2-reload');
                return;
            }
            // Chapdagi maxsus/yulduzcha tugmasi
            if (r.left < vw * 0.25 && r.top > vh * 0.45 && r.bottom < vh * 0.90 && r.width >= 34 && r.width <= 115 && r.height >= 34 && r.height <= 115) {
                addOnce(b, 'cs2-btn');
                addOnce(b, 'cs2-action');
            }
        });

        // Agar OTISH tugmasi button emas, div sifatida yozilgan bo'lsa
        document.querySelectorAll('div').forEach((d) => {
            if (isIgnored(d) || d.classList.contains('cs2-fire')) return;
            const r = d.getBoundingClientRect();
            if (r.right <= vw * 0.68 || r.top <= vh * 0.25 || r.width < 46 || r.width > 170 || r.height < 46 || r.height > 170) return;
            const txt = (d.textContent || '').trim();
            if (txt.length <= 20 && /\botish\b/i.test(txt) && !d.querySelector('button, [role="button"]')) {
                addOnce(d, 'cs2-btn');
                addOnce(d, 'cs2-fire');
            }
        });

        // HUD raqamlari (+100, zirh 100, $16000, 30 | 90)
        document.querySelectorAll('div, span').forEach((el) => {
            if (isIgnored(el) || el.closest('button, [role="button"]')) return;
            const r = el.getBoundingClientRect();
            if (r.width === 0 || r.height === 0 || r.width > 220 || r.height > 64) return;
            const txt = (el.textContent || '').trim();

            if (r.left < vw * 0.36 && r.bottom > vh * 0.75) {
                if (/^\+\s*\d{1,3}$/.test(txt) && !el.parentElement.classList.contains('cs2-hud-hp')) {
                    addOnce(el, 'cs2-hud-stat');
                    addOnce(el, 'cs2-hud-hp');
                } else if (/^[\u{1F6E1}\u26E8]?\s*\d{1,3}$/u.test(txt) && el.children.length <= 1 && !el.parentElement.classList.contains('cs2-hud-armor') && el.previousElementSibling) {
                    const prevTxt = (el.previousElementSibling.textContent || '').trim();
                    if (/\+\s*\d{1,3}/.test(prevTxt)) {
                        addOnce(el, 'cs2-hud-stat');
                        addOnce(el, 'cs2-hud-armor');
                    }
                }
            } else if (r.right > vw * 0.72 && r.bottom > vh * 0.62) {
                if (/^\$\s*\d+$/.test(txt) && !el.parentElement.classList.contains('cs2-hud-cash')) {
                    addOnce(el, 'cs2-hud-stat');
                    addOnce(el, 'cs2-hud-cash');
                } else if (r.bottom > vh * 0.78 && /^\D{0,3}\d+\s*[\|\/]\s*\d+$/.test(txt) && !el.parentElement.classList.contains('cs2-hud-ammo')) {
                    addOnce(el, 'cs2-hud-stat');
                    addOnce(el, 'cs2-hud-ammo');
                }
            }
        });
    }

    let queued = false;
    function schedule() {
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => {
            queued = false;
            applyCS2Theme();
        });
    }

    function boot() {
        applyCS2Theme();
        const obs = new MutationObserver(schedule);
        if (document.body) obs.observe(document.body, { childList: true, subtree: true });
        setInterval(applyCS2Theme, 650);
    }

    window.addEventListener('resize', schedule);
    window.addEventListener('recoil:start-game', () => setTimeout(applyCS2Theme, 200));
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();

    window.RecoilCS2Theme = { refresh: applyCS2Theme };
})();
