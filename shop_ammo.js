'use strict';

(() => {
    if (window.__recoilAmmoShopV2) return;
    window.__recoilAmmoShopV2 = true;

    // Android APK ichida haqiqiy reklama (AdMob / Yandex) ulanganda shuni false qilasiz
    const TEST_MODE_IN_BROWSER = true;

    const STORAGE_KEY = 'recoil_extra_ammo';
    const REWARD_AMMO = 120;
    const TEST_AD_SECONDS = 3;

    const I18N = {
        uz: {
            title: 'O‘Q-DORI OLISH',
            subEmpty: 'O‘qingiz tugadi! Qisqa reklama ko‘rib bepul o‘q oling:',
            subOpen: 'Zaxira o‘q-dorini bepul to‘ldiring:',
            adBtn: '🎬 Reklama ko‘rish (+120 o‘q)',
            adSub: 'Bepul • 1 ta qisqa video',
            adPlaying: '⏳ Reklama ko‘rsatilmoqda: {s}s...',
            adDone: '✅ +120 ta o‘q qo‘shildi!',
            noNative: '⚠️ Reklama ilova (APK) ichida ishlaydi',
            close: 'Yopish'
        },
        ru: {
            title: 'ПОЛУЧИТЬ ПАТРОНЫ',
            subEmpty: 'Патроны закончились! Посмотрите рекламу бесплатно:',
            subOpen: 'Пополните запас патронов бесплатно:',
            adBtn: '🎬 Смотреть рекламу (+120)',
            adSub: 'Бесплатно • 1 короткое видео',
            adPlaying: '⏳ Идёт реклама: {s}с...',
            adDone: '✅ Добавлено +120 патронов!',
            noNative: '⚠️ Реклама работает в приложении (APK)',
            close: 'Закрыть'
        },
        en: {
            title: 'GET FREE AMMO',
            subEmpty: 'Out of ammo! Watch a short ad for free refill:',
            subOpen: 'Refill your reserve ammo for free:',
            adBtn: '🎬 Watch Ad (+120 Ammo)',
            adSub: 'Free • 1 short video',
            adPlaying: '⏳ Playing ad: {s}s...',
            adDone: '✅ +120 ammo added!',
            noNative: '⚠️ Ads work inside the Android APK',
            close: 'Close'
        }
    };

    const getLang = () => {
        const l = (window.RecoilLang && window.RecoilLang.get && window.RecoilLang.get()) ||
            document.documentElement.getAttribute('data-i18n-lang') || 'uz';
        return I18N[l] ? l : 'uz';
    };

    let extraAmmo = 0;
    try { extraAmmo = Math.max(0, parseInt(localStorage.getItem(STORAGE_KEY) || '0', 10) || 0); } catch (_) {}

    let isOpen = false;
    let isBusy = false;
    let ammoEl = null;
    let lastAutoOpenAt = 0;
    let timerId = null;

    const style = document.createElement('style');
    style.id = 'recoil-ammo-shop-style-v2';
    style.textContent = `
        #cs-ammo-modal {
            display: none;
            position: fixed;
            inset: 0;
            z-index: 100020;
            background: rgba(5, 8, 13, 0.84);
            backdrop-filter: blur(8px);
            -webkit-backdrop-filter: blur(8px);
            align-items: center;
            justify-content: center;
            padding: 14px;
            font-family: system-ui, -apple-system, sans-serif;
            color: #f4f7fb;
        }
        #cs-ammo-modal.open { display: flex; }
        #cs-am-card {
            width: 100%;
            max-width: 330px;
            background: rgba(13, 18, 26, 0.96);
            border: 1.5px solid rgba(74, 222, 128, 0.65);
            border-radius: 12px;
            padding: 16px;
            box-shadow: 0 16px 42px rgba(0, 0, 0, 0.78);
            display: flex;
            flex-direction: column;
            gap: 12px;
        }
        #cs-am-head {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
        }
        #cs-am-title {
            font-size: 16px;
            font-weight: 900;
            letter-spacing: 0.05em;
            color: #4ade80;
        }
        #cs-am-x {
            border: 1px solid rgba(255, 255, 255, 0.22);
            background: rgba(255, 255, 255, 0.07);
            color: #f4f7fb;
            width: 30px;
            height: 30px;
            border-radius: 6px;
            font-size: 15px;
            font-weight: 800;
            cursor: pointer;
        }
        #cs-am-sub { font-size: 13px; color: #cbd5e1; line-height: 1.38; text-align: center; }
        #cs-am-ad-btn {
            width: 100%;
            padding: 14px 12px;
            border-radius: 10px;
            border: 2px solid #4ade80;
            background: linear-gradient(180deg, rgba(34, 197, 94, 0.28), rgba(20, 83, 45, 0.55));
            color: #f4f7fb;
            cursor: pointer;
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 3px;
            box-shadow: 0 6px 20px rgba(34, 197, 94, 0.25);
        }
        #cs-am-ad-btn:active { transform: scale(0.96); }
        #cs-am-ad-btn strong { font-size: 15px; font-weight: 900; color: #4ade80; }
        #cs-am-ad-btn span { font-size: 11.5px; color: #bbf7d0; }
        #cs-am-ad-btn:disabled { opacity: 0.55; cursor: default; transform: none; }
        #cs-am-status {
            min-height: 18px;
            text-align: center;
            font-size: 12.5px;
            font-weight: 800;
            color: #eab308;
        }
    `;
    (document.head || document.documentElement).appendChild(style);

    const modal = document.createElement('div');
    modal.id = 'cs-ammo-modal';
    modal.dataset.csOwn = '1';
    modal.dataset.rlOwn = '1';
    modal.dataset.i18nOwn = '1';
    modal.innerHTML = `
        <div id="cs-am-card" data-cs-own="1" data-i18n-own="1">
            <div id="cs-am-head" data-i18n-own="1">
                <div id="cs-am-title" data-i18n-own="1"></div>
                <button id="cs-am-x" type="button" data-i18n-own="1">✕</button>
            </div>
            <div id="cs-am-sub" data-i18n-own="1"></div>
            <button id="cs-am-ad-btn" type="button" data-i18n-own="1">
                <strong id="cs-am-ad-main" data-i18n-own="1"></strong>
                <span id="cs-am-ad-sub" data-i18n-own="1"></span>
            </button>
            <div id="cs-am-status" data-i18n-own="1"></div>
        </div>
    `;

    const titleEl = modal.querySelector('#cs-am-title');
    const subEl = modal.querySelector('#cs-am-sub');
    const closeBtn = modal.querySelector('#cs-am-x');
    const adBtn = modal.querySelector('#cs-am-ad-btn');
    const adMain = modal.querySelector('#cs-am-ad-main');
    const adSub = modal.querySelector('#cs-am-ad-sub');
    const statusEl = modal.querySelector('#cs-am-status');

    function renderTexts(emptyReason) {
        const t = I18N[getLang()];
        titleEl.textContent = t.title;
        subEl.textContent = emptyReason ? t.subEmpty : t.subOpen;
        adMain.textContent = t.adBtn;
        adSub.textContent = t.adSub;
        closeBtn.title = t.close;
    }

    function openShop(emptyReason = false) {
        mount();
        renderTexts(emptyReason);
        statusEl.textContent = '';
        adBtn.disabled = false;
        isOpen = true;
        modal.classList.add('open');
    }

    function closeShop() {
        if (isBusy) return;
        isOpen = false;
        modal.classList.remove('open');
    }

    function findAmmoEl() {
        if (ammoEl && document.body.contains(ammoEl)) return ammoEl;
        const vw = window.innerWidth || 0;
        const vh = window.innerHeight || 0;
        const els = document.querySelectorAll('.cs2-hud-ammo, #ammo, .ammo, [id*="ammo" i], [class*="ammo" i], div, span');
        for (let i = 0; i < els.length; i++) {
            const el = els[i];
            if (el.closest && el.closest('[data-cs-own="1"], [data-rl-own="1"]')) continue;
            if (el.children.length > 2) continue;
            const txt = (el.textContent || '').trim();
            if (!/\d+\s*[\|\/]\s*\d+/.test(txt)) continue;
            const r = el.getBoundingClientRect();
            if (r.width === 0 || r.height === 0) continue;
            if (r.right > vw * 0.68 && r.bottom > vh * 0.72) {
                ammoEl = el;
                return el;
            }
        }
        return null;
    }

    function addAmmo(amount) {
        const add = Math.max(0, Number(amount) || 0);
        if (!add) return;
        extraAmmo += add;
        try { localStorage.setItem(STORAGE_KEY, String(extraAmmo)); } catch (_) {}

        try {
            if (typeof window.reserveAmmo === 'number') window.reserveAmmo += add;
            if (typeof window.totalAmmo === 'number') window.totalAmmo += add;
            if (window.gameState && typeof window.gameState.reserveAmmo === 'number') {
                window.gameState.reserveAmmo += add;
            }
        } catch (_) {}

        const el = findAmmoEl();
        if (el) {
            const txt = el.textContent || '';
            const m = txt.match(/(\d+)(\s*[\|\/]\s*)(\d+)/);
            if (m) {
                const nextReserve = parseInt(m[3], 10) + add;
                el.textContent = txt.replace(m[0], `${m[1]}${m[2]}${nextReserve}`);
            }
        }

        window.dispatchEvent(new CustomEvent('recoil:ammo-added', {
            detail: { added: add, extraTotal: extraAmmo }
        }));
    }

    function grantAdReward() {
        const t = I18N[getLang()];
        clearInterval(timerId);
        timerId = null;
        isBusy = false;
        adBtn.disabled = false;
        addAmmo(REWARD_AMMO);
        statusEl.style.color = '#4ade80';
        statusEl.textContent = t.adDone;
        setTimeout(() => {
            if (isOpen) {
                isOpen = false;
                modal.classList.remove('open');
            }
        }, 1000);
    }

    function watchRewardedAd() {
        if (isBusy) return;
        const t = I18N[getLang()];
        isBusy = true;
        adBtn.disabled = true;
        statusEl.style.color = '#eab308';

        // 1. Haqiqiy Android APK ko'prigi
        if (window.AndroidAds && typeof window.AndroidAds.showRewarded === 'function') {
            statusEl.textContent = t.adPlaying.replace('{s}', '...');
            window.AndroidAds.showRewarded('ammo');
            return;
        }

        // 2. Brauzerda test rejimi (3 soniya)
        if (TEST_MODE_IN_BROWSER) {
            let left = TEST_AD_SECONDS;
            statusEl.textContent = t.adPlaying.replace('{s}', String(left));
            timerId = setInterval(() => {
                left -= 1;
                if (left <= 0) {
                    grantAdReward();
                } else {
                    statusEl.textContent = t.adPlaying.replace('{s}', String(left));
                }
            }, 1000);
            return;
        }

        isBusy = false;
        adBtn.disabled = false;
        statusEl.textContent = t.noNative;
    }

    window.onAdRewarded = (type) => {
        if (!type || type === 'ammo') grantAdReward();
    };
    window.onAdFailed = (msg) => {
        clearInterval(timerId);
        timerId = null;
        isBusy = false;
        adBtn.disabled = false;
        statusEl.textContent = msg || '⚠️ Reklama yuklanmadi';
    };

    document.addEventListener('click', (e) => {
        const b = e.target && e.target.closest ? e.target.closest('button, [role="button"], .cs2-buy') : null;
        if (!b || (b.closest && b.closest('#cs-ammo-modal'))) return;
        const txt = (b.textContent || '').trim();
        if (b.classList.contains('cs2-buy') || /^\$\s*\d+/.test(txt)) {
            openShop(false);
        }
    }, true);

    function checkOutOfAmmo() {
        if (isOpen) return;
        if (document.documentElement.getAttribute('data-cs-in-game') !== '1') return;
        const el = findAmmoEl();
        if (!el) return;
        const m = (el.textContent || '').match(/(\d+)\s*[\|\/]\s*(\d+)/);
        if (!m) return;
        if (parseInt(m[1], 10) === 0 && parseInt(m[2], 10) === 0) {
            const now = Date.now();
            if (now - lastAutoOpenAt > 4000) {
                lastAutoOpenAt = now;
                openShop(true);
            }
        }
    }

    closeBtn.addEventListener('click', closeShop);
    adBtn.addEventListener('click', watchRewardedAd);
    modal.addEventListener('click', (e) => {
        if (e.target === modal) closeShop();
    });

    function mount() {
        const fs = document.fullscreenElement;
        const root = (fs && fs.tagName !== 'VIDEO' && fs.tagName !== 'CANVAS') ? fs : document.body;
        if (root && !root.contains(modal)) root.appendChild(modal);
    }

    document.addEventListener('fullscreenchange', mount);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
    else mount();

    setInterval(checkOutOfAmmo, 700);

    window.RecoilAmmoShop = {
        open: () => openShop(false),
        close: closeShop,
        addAmmo,
        getExtraAmmo: () => extraAmmo
    };
})();
