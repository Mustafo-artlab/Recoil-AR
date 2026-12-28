'use strict';

(() => {
    if (window.__recoilAmmoSaveV6) return;
    window.__recoilAmmoSaveV6 = true;

    const SAVE_KEY = 'recoil_saved_ammo_v3';
    const MAG_SIZE = 30;
    const START_CUR = 30;
    const START_RES = 90; // Jami boshlang'ich o'q: 30 + 90 = 120 ta (4 ta magazin)
    const START_TOTAL = START_CUR + START_RES;
    const REWARD_AMMO = 120;

    const bootTime = performance.now();

    function normalizeState(raw) {
        let cur = Math.max(0, Math.floor(Number(raw && raw.cur) || 0));
        let res = Math.max(0, Math.floor(Number(raw && raw.res) || 0));

        if (cur > MAG_SIZE) {
            res += (cur - MAG_SIZE);
            cur = MAG_SIZE;
        }

        const left = cur + res;
        const spent = (raw && typeof raw.spent === 'number' && !isNaN(raw.spent))
            ? Math.max(0, Math.floor(raw.spent))
            : Math.max(0, START_TOTAL - left);
        const total = (raw && typeof raw.total === 'number' && !isNaN(raw.total))
            ? Math.max(left + spent, Math.floor(raw.total))
            : Math.max(START_TOTAL, left + spent);

        return { cur, res, spent, total };
    }

    function saveAmmo(state) {
        try {
            localStorage.setItem(SAVE_KEY, JSON.stringify({
                cur: state.cur,
                res: state.res,
                spent: state.spent,
                total: state.total
            }));
        } catch (_) {}
    }

    function loadAmmo() {
        try {
            const raw = localStorage.getItem(SAVE_KEY);
            if (raw) {
                const d = JSON.parse(raw);
                if (typeof d.cur === 'number' && typeof d.res === 'number') {
                    const norm = normalizeState(d);
                    saveAmmo(norm);
                    return norm;
                }
            }
        } catch (_) {}
        const init = { cur: START_CUR, res: START_RES, spent: 0, total: START_TOTAL };
        saveAmmo(init);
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

    function getSnapshot() {
        return {
            cur: ammo.cur,
            res: ammo.res,
            magSize: MAG_SIZE,
            spent: ammo.spent,
            left: ammo.cur + ammo.res,
            total: ammo.total
        };
    }

    function emitChange() {
        try {
            window.dispatchEvent(new CustomEvent('recoil:ammochange', { detail: getSnapshot() }));
        } catch (_) {}
    }

    function applyToHUD() {
        const { curEl, resEl } = getEls();
        if (curEl && curEl.textContent !== String(ammo.cur)) curEl.textContent = String(ammo.cur);
        if (resEl && resEl.textContent !== String(ammo.res)) resEl.textContent = String(ammo.res);
    }

    function isAmmoEmpty() {
        return (ammo.cur + ammo.res) <= 0;
    }

    function openShopOnce() {
        const now = Date.now();
        if (now - lastOpenTime < 750) return;
        lastOpenTime = now;

        if (window.RecoilAmmoShop && typeof window.RecoilAmmoShop.open === 'function') {
            window.RecoilAmmoShop.open();
        } else {
            const msg = document.getElementById('status-msg');
            if (msg) {
                const en = (window.__recoilLang || document.documentElement.lang || '').toLowerCase() === 'en';
                msg.textContent = en ? 'OUT OF AMMO! WATCH AN AD' : "O'Q TUGADI! REKLAMA KO'RING";
                msg.style.opacity = '1';
                setTimeout(() => { msg.style.opacity = '0'; }, 1800);
            }
        }
    }

    function blockIfEmpty(e) {
        if (!isAmmoEmpty()) return;
        const btn = e.target && e.target.closest('#btn-fire, #btn-fire-left, #btn-reload, #btn-test-fire');
        if (!btn) return;
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();

        if (e.type === 'pointerdown' || e.type === 'touchstart' || e.type === 'mousedown') {
            openShopOnce();
        }
    }

    function consume(amount = 1) {
        const want = Math.max(0, Math.floor(Number(amount) || 0));
        const take = Math.min(want, ammo.cur);
        if (take > 0) {
            ammo.cur -= take;
            ammo.spent += take;
            ammo.total = Math.max(ammo.total, ammo.cur + ammo.res + ammo.spent);
            lastCur = ammo.cur;
            lastRes = ammo.res;
            saveAmmo(ammo);
            applyToHUD();
            emitChange();
        }
        return getSnapshot();
    }

    function reloadMag() {
        const need = MAG_SIZE - ammo.cur;
        const take = Math.min(Math.max(0, need), ammo.res);
        if (take > 0) {
            ammo.cur += take;
            ammo.res -= take;
            lastCur = ammo.cur;
            lastRes = ammo.res;
            saveAmmo(ammo);
            applyToHUD();
            emitChange();
        }
        return getSnapshot();
    }

    function resetAmmo() {
        ammo = { cur: START_CUR, res: START_RES, spent: 0, total: START_TOTAL };
        lastCur = ammo.cur;
        lastRes = ammo.res;
        saveAmmo(ammo);
        applyToHUD();
        emitChange();
        return getSnapshot();
    }

    // Faqat index.html dan to'g'ridan-to'g'ri ulanmagan holatlar uchun zaxira sinxronlash
    function syncFromHUD() {
        const { curEl, resEl } = getEls();
        if (!curEl || !resEl) return;

        if (window.__recoilDirectAmmo) {
            applyToHUD();
            return;
        }

        let c = parseInt(curEl.textContent, 10);
        let r = parseInt(resEl.textContent, 10);
        if (isNaN(c) || isNaN(r)) return;

        c = Math.max(0, c);
        r = Math.max(0, r);

        const totalNew = c + r;
        const totalOld = lastCur + lastRes;

        if (totalNew > totalOld && !window.__allowAmmoAdd) {
            applyToHUD();
            return;
        }

        const inGame = document.documentElement.getAttribute('data-cs-in-game') === '1';
        if (!inGame && (totalOld - totalNew) > 5 && (performance.now() - bootTime) < 4000) {
            applyToHUD();
            return;
        }

        if (c > MAG_SIZE) {
            r += (c - MAG_SIZE);
            c = MAG_SIZE;
            curEl.textContent = String(c);
            resEl.textContent = String(r);
        }

        if (c !== lastCur || r !== lastRes) {
            const newTotal = c + r;
            if (newTotal > totalOld && window.__allowAmmoAdd) ammo.total += (newTotal - totalOld);
            else if (newTotal < totalOld) {
                ammo.spent += (totalOld - newTotal);
                ammo.total = Math.max(ammo.total, newTotal + ammo.spent);
            }
            lastCur = c;
            lastRes = r;
            ammo.cur = c;
            ammo.res = r;
            saveAmmo(ammo);
            emitChange();
        }
    }

    window.addRewardedAmmo = function (amount) {
        const add = (typeof amount === 'number' && amount > 0) ? Math.floor(amount) : REWARD_AMMO;
        window.__allowAmmoAdd = true;
        ammo.res += add;
        ammo.total += add;
        lastRes = ammo.res;
        saveAmmo(ammo);
        applyToHUD();
        emitChange();
        setTimeout(() => { window.__allowAmmoAdd = false; }, 200);
        return ammo.cur + ammo.res;
    };

    window.RecoilAmmoSave = {
        get: getSnapshot,
        consume,
        reload: reloadMag,
        reset: resetAmmo,
        reward: window.addRewardedAmmo,
        isEmpty: isAmmoEmpty,
        openShop: openShopOnce
    };

    function start() {
        applyToHUD();
        emitChange();
        setInterval(syncFromHUD, 150);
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
