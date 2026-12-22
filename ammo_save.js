'use strict';

(() => {
    if (window.__recoilAmmoSaveV4) return;
    window.__recoilAmmoSaveV4 = true;

    const SAVE_KEY = 'recoil_saved_ammo_v2';
    const START_CUR = 30;
    const START_RES = 120; // Jami boshlang'ich o'q: 30 + 120 = 150 ta
    const REWARD_AMMO = 120; // Reklama ko'rilganda qat'iy +120 o'q

    function saveAmmo(cur, res) {
        try {
            localStorage.setItem(SAVE_KEY, JSON.stringify({
                cur: Math.max(0, Math.floor(Number(cur) || 0)),
                res: Math.max(0, Math.floor(Number(res) || 0))
            }));
        } catch (_) {}
    }

    function loadAmmo() {
        try {
            const raw = localStorage.getItem(SAVE_KEY);
            if (raw) {
                const d = JSON.parse(raw);
                if (typeof d.cur === 'number' && typeof d.res === 'number') {
                    return {
                        cur: Math.max(0, Math.floor(d.cur)),
                        res: Math.max(0, Math.floor(d.res))
                    };
                }
            }
        } catch (_) {}
        const init = { cur: START_CUR, res: START_RES };
        saveAmmo(init.cur, init.res);
        return init;
    }

    let ammo = loadAmmo();
    let lastCur = ammo.cur;
    let lastRes = ammo.res;
    let lastOpenTime = 0;

    function getEls() {
        return {
            curEl: document.getElementById('ammo-cur'),
            resEl: document.getElementById('ammo-res')
        };
    }

    function applyToHUD() {
        const { curEl, resEl } = getEls();
        if (curEl) curEl.textContent = String(ammo.cur);
        if (resEl) resEl.textContent = String(ammo.res);
    }

    function isAmmoEmpty() {
        return (ammo.cur + ammo.res) <= 0;
    }

    function openShopOnce() {
        const now = Date.now();
        // 800ms ichida qayta-qayta ochilib-yopilishini bloklash
        if (now - lastOpenTime < 800) return;
        lastOpenTime = now;

        if (window.RecoilAmmoShop && typeof window.RecoilAmmoShop.open === 'function') {
            window.RecoilAmmoShop.open();
        } else {
            const msg = document.getElementById('status-msg');
            if (msg) {
                msg.textContent = "O'Q TUGADI! REKLAMA KO'RING";
                msg.style.opacity = '1';
                setTimeout(() => { msg.style.opacity = '0'; }, 1800);
            }
        }
    }

    // O'q 0 bo'lganda otish va reload tugmalarini o'yinga yetmasdan to'xtatish
    function blockIfEmpty(e) {
        if (!isAmmoEmpty()) return;
        const btn = e.target && e.target.closest('#btn-fire, #btn-fire-left, #btn-reload, #btn-test-fire');
        if (!btn) return;
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();

        // Faqat bitta bosishda (touchstart/mousedown/pointerdown) ochadi,
        // qo'yib yuborish (touchend/click) oynani yopib yubormaydi
        if (e.type === 'pointerdown' || e.type === 'touchstart' || e.type === 'mousedown') {
            openShopOnce();
        }
    }

    function syncFromHUD() {
        const { curEl, resEl } = getEls();
        if (!curEl || !resEl) return;

        const c = parseInt(curEl.textContent, 10);
        const r = parseInt(resEl.textContent, 10);
        if (isNaN(c) || isNaN(r)) return;

        const totalNew = c + r;
        const totalOld = lastCur + lastRes;

        if (totalNew > totalOld && !window.__allowAmmoAdd) {
            curEl.textContent = String(lastCur);
            resEl.textContent = String(lastRes);
            return;
        }

        if (c !== lastCur || r !== lastRes) {
            lastCur = Math.max(0, c);
            lastRes = Math.max(0, r);
            ammo.cur = lastCur;
            ammo.res = lastRes;
            saveAmmo(ammo.cur, ammo.res);
        }
    }

    window.addRewardedAmmo = function () {
        window.__allowAmmoAdd = true;
        ammo.res += REWARD_AMMO;
        lastRes = ammo.res;
        saveAmmo(ammo.cur, ammo.res);
        applyToHUD();
        setTimeout(() => { window.__allowAmmoAdd = false; }, 200);
        return ammo.cur + ammo.res;
    };

    window.RecoilAmmoSave = {
        get: () => ({ ...ammo }),
        reward: window.addRewardedAmmo
    };

    function start() {
        applyToHUD();
        setInterval(syncFromHUD, 80);
        document.addEventListener('touchstart', blockIfEmpty, { capture: true, passive: false });
        document.addEventListener('mousedown', blockIfEmpty, true);
        document.addEventListener('pointerdown', blockIfEmpty, true);
        document.addEventListener('click', blockIfEmpty, true);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', start);
    } else {
        start();
    }
})();
