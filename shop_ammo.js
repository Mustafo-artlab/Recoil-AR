'use strict';

(() => {
    if (window.__recoilAmmoShopV2) return;
    window.__recoilAmmoShopV2 = true;

    let overlay = null;
    let isLoadingAd = false;

    function createModal() {
        if (overlay) return overlay;

        overlay = document.createElement('div');
        overlay.id = 'recoil-ammo-shop-modal';
        overlay.style.cssText = [
            'position:fixed',
            'inset:0',
            'z-index:999999',
            'display:none',
            'align-items:center',
            'justify-content:center',
            'background:rgba(0,0,0,0.78)',
            'backdrop-filter:blur(4px)',
            'padding:16px',
            'box-sizing:border-box',
            'font-family:system-ui,-apple-system,sans-serif'
        ].join(';');

        overlay.innerHTML = `
            <div id="ammo-shop-card" style="
                position:relative;
                width:100%;
                max-width:340px;
                background:#141a22;
                border:1px solid rgba(255,255,255,0.18);
                border-radius:16px;
                padding:22px 18px 18px;
                color:#fff;
                text-align:center;
                box-shadow:0 16px 40px rgba(0,0,0,0.6);
            ">
                <button id="ammo-shop-close" type="button" aria-label="Yopish" style="
                    position:absolute;
                    top:10px;
                    right:10px;
                    width:34px;
                    height:34px;
                    border:none;
                    border-radius:50%;
                    background:rgba(255,255,255,0.12);
                    color:#fff;
                    font-size:20px;
                    line-height:1;
                    cursor:pointer;
                ">&times;</button>

                <div style="font-size:18px;font-weight:700;margin-bottom:8px;">
                    O'Q TUGADI!
                </div>
                <div style="font-size:14px;color:#cbd5e1;margin-bottom:18px;">
                    Davom etish uchun qisqa video reklama ko'ring va <b style="color:#4ade80;">+120 ta o'q</b> oling.
                </div>

                <button id="ammo-shop-watch-btn" type="button" style="
                    width:100%;
                    padding:13px 16px;
                    border:none;
                    border-radius:12px;
                    background:linear-gradient(135deg,#22c55e,#16a34a);
                    color:#fff;
                    font-size:15px;
                    font-weight:700;
                    cursor:pointer;
                    margin-bottom:8px;
                ">REKLAMA KO'RISH (+120 O'Q)</button>

                <div id="ammo-shop-status" style="font-size:12px;color:#fbbf24;min-height:16px;"></div>
            </div>
        `;

        document.body.appendChild(overlay);

        const closeBtn = overlay.querySelector('#ammo-shop-close');
        const watchBtn = overlay.querySelector('#ammo-shop-watch-btn');
        const statusEl = overlay.querySelector('#ammo-shop-status');

        function hideModal(e) {
            if (e) {
                e.preventDefault();
                e.stopPropagation();
            }
            isLoadingAd = false;
            overlay.style.display = 'none';
            if (statusEl) statusEl.textContent = '';
        }

        function watchAd(e) {
            if (e) {
                e.preventDefault();
                e.stopPropagation();
            }
            if (isLoadingAd) return;

            if (window.AdManager && typeof window.AdManager.showRewarded === 'function') {
                isLoadingAd = true;
                if (statusEl) statusEl.textContent = "Reklama yuklanmoqda...";
                const started = window.AdManager.showRewarded();
                if (!started) {
                    isLoadingAd = false;
                    if (statusEl) statusEl.textContent = "Reklama faqat o'yin APK ichida ochiladi.";
                }
            } else {
                if (statusEl) statusEl.textContent = "Reklama tizimi ulanmagan (ad-manager.js).";
            }
        }

        closeBtn.addEventListener('click', hideModal);
        watchBtn.addEventListener('click', watchAd);
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) hideModal(e);
        });

        return overlay;
    }

    function open() {
        const m = createModal();
        isLoadingAd = false;
        const statusEl = m.querySelector('#ammo-shop-status');
        if (statusEl) statusEl.textContent = '';
        m.style.display = 'flex';
    }

    function close() {
        isLoadingAd = false;
        if (overlay) overlay.style.display = 'none';
    }

    // Reklama oxirigacha ko'rilganda Android (Java) shuni chaqiradi -> +120 o'q!
    window.onRewardedAdComplete = function () {
        isLoadingAd = false;
        if (typeof window.addRewardedAmmo === 'function') {
            window.addRewardedAmmo();
        }
        close();
    };

    // Ikkala tarmoqda ham reklama topilmasa Android shuni chaqiradi
    window.onRewardedAdFailed = function (msg) {
        isLoadingAd = false;
        if (overlay) {
            const statusEl = overlay.querySelector('#ammo-shop-status');
            if (statusEl) statusEl.textContent = msg || "Reklama topilmadi, birozdan keyin qayta urining.";
        }
    };

    window.RecoilAmmoShop = { open, close };
})();
