'use strict';

(() => {
    if (window.__recoilAmmoShopV3) return;
    window.__recoilAmmoShopV3 = true;

    const REWARD_AMMO = 120;

    const TEXT = {
        uz: {
            closeAria: 'Yopish',
            title: "O'Q TUGADI!",
            desc: `Davom etish uchun qisqa video reklama ko'ring va <b style="color:#4ade80;">+${REWARD_AMMO} ta o'q</b> oling.`,
            watchBtn: `REKLAMA KO'RISH (+${REWARD_AMMO} O'Q)`,
            loading: 'Reklama yuklanmoqda...',
            apkOnly: "Reklama faqat o'yin APK ichida ochiladi.",
            noAdManager: 'Reklama tizimi ulanmagan (ad-manager.js).',
            adFailed: 'Reklama topilmadi, birozdan keyin qayta urining.',
            adError: 'Reklamani ochishda xatolik yuz berdi.'
        },
        en: {
            closeAria: 'Close',
            title: 'OUT OF AMMO!',
            desc: `Watch a short video ad to continue and get <b style="color:#4ade80;">+${REWARD_AMMO} ammo</b>.`,
            watchBtn: `WATCH AD (+${REWARD_AMMO} AMMO)`,
            loading: 'Loading ad...',
            apkOnly: 'Ads are only available inside the game APK.',
            noAdManager: 'Ad system is not connected (ad-manager.js).',
            adFailed: 'No ad available, please try again shortly.',
            adError: 'Could not open the ad.'
        }
    };

    const getLang = () => ((window.__recoilLang || document.documentElement.lang || '').toLowerCase() === 'en' ? 'en' : 'uz');

    let overlay = null;
    let isLoadingAd = false;
    let callbackFired = false;
    let statusKey = '';
    let customStatus = '';

    function renderStatus() {
        if (!overlay) return;
        const statusEl = overlay.querySelector('#ammo-shop-status');
        if (!statusEl) return;
        const t = TEXT[getLang()];
        statusEl.textContent = customStatus || (statusKey && t[statusKey] ? t[statusKey] : '');
    }

    function applyLang() {
        if (!overlay) return;
        const t = TEXT[getLang()];
        const closeBtn = overlay.querySelector('#ammo-shop-close');
        const titleEl = overlay.querySelector('#ammo-shop-title');
        const descEl = overlay.querySelector('#ammo-shop-desc');
        const watchBtn = overlay.querySelector('#ammo-shop-watch-btn');

        if (closeBtn) closeBtn.setAttribute('aria-label', t.closeAria);
        if (titleEl) titleEl.textContent = t.title;
        if (descEl) descEl.innerHTML = t.desc;
        if (watchBtn) watchBtn.textContent = t.watchBtn;
        renderStatus();
    }

    function createModal() {
        if (overlay) return overlay;

        overlay = document.createElement('div');
        overlay.id = 'recoil-ammo-shop-modal';
        overlay.dataset.lmOwn = '1';
        overlay.style.cssText = [
            'position:fixed',
            'inset:0',
            'z-index:2147483647',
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

                <div id="ammo-shop-title" style="font-size:18px;font-weight:700;margin-bottom:8px;"></div>
                <div id="ammo-shop-desc" style="font-size:14px;color:#cbd5e1;margin-bottom:18px;"></div>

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
                "></button>

                <div id="ammo-shop-status" style="font-size:12px;color:#fbbf24;min-height:16px;"></div>
            </div>
        `;

        document.body.appendChild(overlay);
        applyLang();

        const closeBtn = overlay.querySelector('#ammo-shop-close');
        const watchBtn = overlay.querySelector('#ammo-shop-watch-btn');

        function hideModal(e) {
            if (e) {
                e.preventDefault();
                e.stopPropagation();
            }
            isLoadingAd = false;
            callbackFired = false;
            statusKey = '';
            customStatus = '';
            overlay.style.display = 'none';
            renderStatus();
        }

        function watchAd(e) {
            if (e) {
                e.preventDefault();
                e.stopPropagation();
            }
            if (isLoadingAd) return;

            if (window.AdManager && typeof window.AdManager.showRewarded === 'function') {
                isLoadingAd = true;
                callbackFired = false;
                statusKey = 'loading';
                customStatus = '';
                renderStatus();

                let started = false;
                try {
                    started = !!window.AdManager.showRewarded();
                } catch (_) {
                    isLoadingAd = false;
                    statusKey = 'adError';
                    customStatus = '';
                    renderStatus();
                    return;
                }

                if (!started && !callbackFired) {
                    isLoadingAd = false;
                    statusKey = 'apkOnly';
                    customStatus = '';
                    renderStatus();
                }
            } else {
                statusKey = 'noAdManager';
                customStatus = '';
                renderStatus();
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
        callbackFired = false;
        statusKey = '';
        customStatus = '';
        applyLang();
        m.style.display = 'flex';
    }

    function close() {
        isLoadingAd = false;
        callbackFired = false;
        statusKey = '';
        customStatus = '';
        if (overlay) {
            overlay.style.display = 'none';
            renderStatus();
        }
    }

    // Reklama oxirigacha ko'rilganda Android (Java) shuni chaqiradi -> +120 o'q
    window.onRewardedAdComplete = function () {
        callbackFired = true;
        isLoadingAd = false;
        if (typeof window.addRewardedAmmo === 'function') {
            try {
                window.addRewardedAmmo(REWARD_AMMO);
            } catch (_) {}
        }
        close();
    };

    // Ikkala tarmoqda ham reklama topilmasa Android shuni chaqiradi
    window.onRewardedAdFailed = function (msg) {
        callbackFired = true;
        isLoadingAd = false;
        if (overlay) {
            if (msg) {
                statusKey = '';
                customStatus = String(msg);
            } else {
                statusKey = 'adFailed';
                customStatus = '';
            }
            renderStatus();
        }
    };

    window.addEventListener('recoil:langchange', applyLang);
    window.RecoilAmmoShop = { open, close };
})();
