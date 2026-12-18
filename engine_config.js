'use strict';

/**
 * PulseTag AR - 1-MODUL: Konfiguratsiya, Ballistika, Fizika va Xotira Boshqaruvi
 * Professional 60 FPS mobil optimizatsiyasi (Zero-GC Object Pooling)
 */
window.PulseEngine = window.PulseEngine || {};

// Matematik va fizika yordamchilari
window.PulseEngine.MathUtils = {
    clamp(val, min, max) {
        return Math.max(min, Math.min(max, val));
    },
    lerp(a, b, t) {
        return a + (b - a) * t;
    },
    // Frame-rate dan mustaqil silliq o'tish (60Hz va 120Hz ekranlarda bir xil ishlaydi)
    damp(current, target, lambda, dt) {
        return this.lerp(current, target, 1 - Math.exp(-lambda * dt));
    },
    rand(min, max) {
        return min + Math.random() * (max - min);
    },
    randInt(min, max) {
        return Math.floor(this.rand(min, max + 1));
    }
};

// Xotirani tejaydigan Object Pool (Android telefonlarda qotishni oldini oladi)
window.PulseEngine.ObjectPool = class ObjectPool {
    constructor(factoryFn, maxSize = 150) {
        this.factory = factoryFn;
        this.maxSize = maxSize;
        this.pool = [];
        this.active = [];
        for (let i = 0; i < Math.min(30, maxSize); i++) {
            this.pool.push(this.factory());
        }
    }

    acquire() {
        let obj;
        if (this.pool.length > 0) {
            obj = this.pool.pop();
        } else if (this.active.length < this.maxSize) {
            obj = this.factory();
        } else {
            // Limit to'lsa eng eskisini qayta ishlatamiz (FPS tushmaydi)
            obj = this.active.shift();
        }
        this.active.push(obj);
        return obj;
    }

    releaseAt(index) {
        const obj = this.active[index];
        // Tezkor o'chirish (swap-and-pop)
        const last = this.active.pop();
        if (index < this.active.length) {
            this.active[index] = last;
        }
        this.pool.push(obj);
    }

    clear() {
        while (this.active.length > 0) {
            this.pool.push(this.active.pop());
        }
    }
};

// Professional qurol ballistikasi va parametrlari
window.PulseEngine.WEAPONS = {
    laser: {
        id: 'laser',
        name: 'GLOCK-19 TACTICAL',
        caliber: '9x19mm',
        fireMode: 'semi',       // Bir bosishda 1 ta o'q
        maxAmmo: 15,
        reserveMax: 90,
        damage: 28,
        headshotMult: 2.0,
        fireRateMs: 165,
        reloadMs: 1150,
        recoilKick: 11,         // Kamera silkinishi
        recoilRise: 18,         // Stvol ko'tarilishi
        bloomPerShot: 0.28,     // Nishon kengayishi
        bloomRecovery: 4.5,
        tracerSpeed: 7.2,
        tracerWidth: 7,
        tracerColor: '#ffcf55',
        muzzleScale: 1.0,
        smokeCount: 7,
        sparkCount: 6,
        flashMs: 45,
        vibratePattern: 35,
        shellColor: '#d4a33a'
    },
    plasma: {
        id: 'plasma',
        name: 'M4A1 CARBINE',
        caliber: '5.56mm NATO',
        fireMode: 'auto',       // Bosib tursa uzluksiz otadi!
        maxAmmo: 30,
        reserveMax: 180,
        damage: 22,
        headshotMult: 1.8,
        fireRateMs: 92,
        reloadMs: 1650,
        recoilKick: 8,
        recoilRise: 13,
        bloomPerShot: 0.22,
        bloomRecovery: 3.8,
        tracerSpeed: 8.5,
        tracerWidth: 6,
        tracerColor: '#ffaa2b',
        muzzleScale: 1.25,
        smokeCount: 5,
        sparkCount: 7,
        flashMs: 38,
        vibratePattern: 24,
        shellColor: '#cca033'
    },
    sniper: {
        id: 'sniper',
        name: 'AWM MAGNUM',
        caliber: '.338 Lapua',
        fireMode: 'bolt',       // Og'ir snayper
        maxAmmo: 5,
        reserveMax: 25,
        damage: 95,
        headshotMult: 2.5,
        fireRateMs: 950,
        reloadMs: 2200,
        recoilKick: 28,
        recoilRise: 42,
        bloomPerShot: 0.9,
        bloomRecovery: 2.2,
        tracerSpeed: 12.0,
        tracerWidth: 11,
        tracerColor: '#fff5c2',
        muzzleScale: 1.85,
        smokeCount: 15,
        sparkCount: 14,
        flashMs: 95,
        vibratePattern: [75, 25, 45],
        shellColor: '#e5b84b'
    }
};

// Markaziy o'yin holati (State Manager)
window.PulseEngine.State = {
    running: false,
    paused: false,
    hp: 100,
    maxHp: 100,
    score: 0,
    streak: 0,
    shotsFired: 0,
    shotsHit: 0,

    weaponId: 'laser',
    ammo: {
        laser: 15,
        plasma: 30,
        sniper: 5
    },
    reloading: false,
    isFiring: false,
    lastShotTime: 0,

    // Dinamik kamera va qurol fizikasi
    screenShake: 0,
    recoilOffsetY: 0,
    recoilOffsetZ: 0,
    crosshairBloom: 0,
    flashAlpha: 0,
    muzzleTimer: 0,
    hitmarkerTimer: 0,
    hitmarkerCrit: false,

    // Giroskop tebranishi (qo'l harakati)
    swayX: 0,
    swayY: 0,
    targetSwayX: 0,
    targetSwayY: 0,

    getCurrentWeapon() {
        return window.PulseEngine.WEAPONS[this.weaponId];
    },

    getCurrentAmmo() {
        return this.ammo[this.weaponId];
    },

    setCurrentAmmo(val) {
        const w = this.getCurrentWeapon();
        this.ammo[this.weaponId] = window.PulseEngine.MathUtils.clamp(val, 0, w.maxAmmo);
    },

    reset() {
        this.hp = this.maxHp;
        this.score = 0;
        this.streak = 0;
        this.shotsFired = 0;
        this.shotsHit = 0;
        this.reloading = false;
        this.isFiring = false;
        this.ammo = { laser: 15, plasma: 30, sniper: 5 };
        this.screenShake = 0;
        this.recoilOffsetY = 0;
        this.recoilOffsetZ = 0;
        this.crosshairBloom = 0;
    }
};
