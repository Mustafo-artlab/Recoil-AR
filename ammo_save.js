'use strict';

(() => {
    if (window.__recoilAmmoSaveV2) return;
    window.__recoilAmmoSaveV2 = true;

    const SAVE_KEY = 'recoil_saved_ammo_v2';
    const START_CUR = 30;
    const START_RES = 120; // Jami boshlang'ich o'q: 30 + 120 = 150 ta
    const REWARD_AMMO = 120; // Reklama ko'rganda beriladigan qat'iy o'q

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

    function syncFromHUD() {
        const { curEl, resEl } = getEls();
        if (!curEl || !resEl) return;

        const c = parseInt(curEl.textContent, 10);
        const r = parseInt(resEl.textContent, 10);
        if (isNaN(c) || isNaN(r)) return;

        // Reklamasiz har qanday o'q ko'payishini (solo auto-refill yoki qayta tirilish) qat'iy bloklash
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

    // Faqat reklama ko'rilganda qat'iy +120 o'q qo'shish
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
        reward: window.addRewardedAmmo,
        resetTo150: () => {
            window.__allowAmmoAdd = true;
            ammo = { cur: START_CUR, res: START_RES };
            lastCur = START_CUR;
            lastRes = START_RES;
            saveAmmo(ammo.cur, ammo.res);
            applyToHUD();
            setTimeout(() => { window.__allowAmmoAdd = false; }, 200);
        }
    };

    function start() {
        applyToHUD();
        setInterval(syncFromHUD, 100);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', start);
    } else {
        start();
    }
})();
