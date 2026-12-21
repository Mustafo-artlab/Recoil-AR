'use strict';

(() => {
    if (window.__recoilShowBuyBtnV2) return;
    window.__recoilShowBuyBtnV2 = true;

    // Zamonaviy SVG do'kon (savatcha) ikonkasi
    const SHOP_ICON_SVG =
        "data:image/svg+xml," +
        "%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 48' fill='none'%3E" +
        "%3Cpath d='M6 10h6l4 20h20l4-14H15' stroke='%234ade80' stroke-width='3.6' stroke-linecap='round' stroke-linejoin='round'/%3E" +
        "%3Ccircle cx='19' cy='38' r='3.5' fill='%234ade80'/%3E" +
        "%3Ccircle cx='33' cy='38' r='3.5' fill='%234ade80'/%3E" +
        "%3Cpath d='M25 18v8M21 22h8' stroke='%23eab308' stroke-width='3.2' stroke-linecap='round'/%3E" +
        "%3C/svg%3E";

    const style = document.createElement('style');
    style.id = 'recoil-shop-icon-style';
    style.textContent = `
        /* Asl .cs2-buy tugmasidan $300 matnini yashirib, do'kon ikonkasini qo'yish */
        html .cs2-buy {
            display: inline-flex !important;
            visibility: visible !important;
            opacity: 1 !important;
            pointer-events: auto !important;
            position: relative !important;
            font-size: 0 !important;
            line-height: 0 !important;
            color: transparent !important;
            text-shadow: none !important;
            min-width: 44px !important;
            min-height: 44px !important;
            align-items: center !important;
            justify-content: center !important;
        }
        html .cs2-buy > * {
            display: none !important;
        }
        html .cs2-buy::after {
            content: '' !important;
            position: absolute !important;
            inset: 0 !important;
            margin: auto !important;
            width: 68% !important;
            height: 68% !important;
            background: url("${SHOP_ICON_SVG}") center / contain no-repeat !important;
            pointer-events: none !important;
        }

        /* Agar asl tugma topilmasa, pastki o'rtada chiqadigan toza ikonka tugma */
        #cs-buy-fallback {
            position: fixed;
            bottom: max(12px, env(safe-area-inset-bottom));
            left: 50%;
            transform: translateX(-50%);
            z-index: 99990;
            width: 48px;
            height: 48px;
            padding: 0;
            border-radius: 10px;
            border: 1.5px solid rgba(74, 222, 128, 0.85);
            background: rgba(11, 15, 22, 0.88);
            box-shadow: 0 4px 16px rgba(0, 0, 0, 0.6);
            cursor: pointer;
            backdrop-filter: blur(6px);
            -webkit-backdrop-filter: blur(6px);
            display: inline-flex;
            align-items: center;
            justify-content: center;
            visibility: visible !important;
            opacity: 1 !important;
        }
        #cs-buy-fallback::after {
            content: '';
            width: 28px;
            height: 28px;
            background: url("${SHOP_ICON_SVG}") center / contain no-repeat;
            pointer-events: none;
        }
        #cs-buy-fallback:active { transform: translateX(-50%) scale(0.92); }

        html:not([data-cs-in-game="1"]) #cs-buy-fallback,
        html[data-rl-menu="1"] #cs-buy-fallback,
        html[data-rl-open="1"] #cs-buy-fallback,
        html[data-cs-selfie-open="1"] #cs-buy-fallback {
            display: none !important;
        }
    `;
    (document.head || document.documentElement).appendChild(style);

    function ensureShopButton() {
        const inGame = document.documentElement.getAttribute('data-cs-in-game') === '1';
        if (!inGame) return;

        const orig = document.querySelector('.cs2-buy');
        if (orig) {
            delete orig.dataset.hcHide;
            delete orig.dataset.hcHideStat;
            const fb = document.getElementById('cs-buy-fallback');
            if (fb) fb.remove();
            return;
        }

        if (!document.getElementById('cs-buy-fallback') && document.body) {
            const btn = document.createElement('button');
            btn.id = 'cs-buy-fallback';
            btn.type = 'button';
            btn.title = 'Ammo Shop';
            btn.setAttribute('aria-label', 'Ammo Shop');
            btn.dataset.csOwn = '1';
            btn.dataset.rlOwn = '1';
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (window.RecoilAmmoShop && typeof window.RecoilAmmoShop.open === 'function') {
                    window.RecoilAmmoShop.open();
                }
            });
            document.body.appendChild(btn);
        }
    }

    setInterval(ensureShopButton, 500);
    window.addEventListener('recoil:start-game', () => setTimeout(ensureShopButton, 200));
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ensureShopButton);
    else ensureShopButton();
})();
