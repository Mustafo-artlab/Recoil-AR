'use strict';

(() => {
    const SAVE_KEY = 'recoil_saved_ammo';
    const START_AMMO = 200; // Birinchi marta kirganda jami o'q

    // Xotiradan o'qni olish (agar birinchi kirish bo'lsa 200 beradi)
    function getSavedAmmo() {
        const raw = localStorage.getItem(SAVE_KEY);
        if (raw === null) {
            localStorage.setItem(SAVE_KEY, String(START_AMMO));
            return START_AMMO;
        }
        const n = parseInt(raw, 10);
        return isNaN(n) || n < 0 ? 0 : n;
    }

    // Qolgan o'qni xotiraga saqlash
    function setSavedAmmo(val) {
        const safe = Math.max(0, Math.floor(Number(val) || 0));
        localStorage.setItem(SAVE_KEY, String(safe));
        return safe;
    }

    // Reklama ko'rilganda +120 qo'shib saqlash
    window.addRewardedAmmo = function (amount = 120) {
        const updated = setSavedAmmo(getSavedAmmo() + amount);
        return updated;
    };

    window.RecoilAmmoSave = {
        get: getSavedAmmo,
        set: setSavedAmmo,
        spend: function (count = 1) {
            return setSavedAmmo(getSavedAmmo() - count);
        },
        START_AMMO
    };
})();
