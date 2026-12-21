'use strict';

(() => {
    if (window.RecoilGeo) return;

    const state = {
        watchId: null,
        myPos: null,      // { lat, lng, acc }
        enemyPos: null,   // { lat, lng }
        heading: null,    // 0..360 (Shimol = 0)
        onPosCb: null
    };

    const hud = document.createElement('div');
    hud.id = 'cs-geo-hud';
    hud.style.cssText = `
        display: none;
        position: fixed;
        top: 10px; left: 50%;
        transform: translateX(-50%);
        z-index: 99995;
        background: rgba(12, 18, 12, 0.82);
        border: 1.5px solid #f0b93c;
        color: #f0b93c;
        padding: 5px 12px;
        border-radius: 99px;
        font: 800 12px/1.2 system-ui, sans-serif;
        pointer-events: none;
        white-space: nowrap;
        text-shadow: 0 1px 2px #000;
    `;

    const toRad = (d) => d * Math.PI / 180;
    const toDeg = (r) => r * 180 / Math.PI;

    function calcDistance(a, b) {
        const R = 6371000;
        const dLat = toRad(b.lat - a.lat);
        const dLng = toRad(b.lng - a.lng);
        const s = Math.sin(dLat / 2) ** 2 +
            Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
        return R * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
    }

    function calcBearing(a, b) {
        const y = Math.sin(toRad(b.lng - a.lng)) * Math.cos(toRad(b.lat));
        const x = Math.cos(toRad(a.lat)) * Math.sin(toRad(b.lat)) -
            Math.sin(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.cos(toRad(b.lng - a.lng));
        return (toDeg(Math.atan2(y, x)) + 360) % 360;
    }

    function angleDiff(target, current) {
        return ((target - current + 540) % 360) - 180;
    }

    function getScreenAngle() {
        if (screen.orientation && typeof screen.orientation.angle === 'number') {
            return screen.orientation.angle;
        }
        return typeof window.orientation === 'number' ? window.orientation : 0;
    }

    function onOrientation(e) {
        let raw = null;
        if (typeof e.webkitCompassHeading === 'number') {
            raw = e.webkitCompassHeading;
        } else if (typeof e.alpha === 'number') {
            raw = (360 - e.alpha) % 360;
        }
        if (raw === null) return;
        // Telefon gorizontal (landscape) ushlanganda kompas burchagini to'g'rilash
        state.heading = (raw + getScreenAngle() + 360) % 360;
        updateHUD();
    }

    function getTargetInfo() {
        if (!state.myPos || !state.enemyPos) return null;
        const distance = calcDistance(state.myPos, state.enemyPos);
        const bearing = calcBearing(state.myPos, state.enemyPos);
        const diff = state.heading !== null ? angleDiff(bearing, state.heading) : null;
        // Yaqin masofada (6 m dan kam) GPS xatoligi tufayli kengroq burchakka ruxsat beriladi
        const tolerance = distance < 6 ? 65 : 28;
        const aligned = diff !== null ? Math.abs(diff) <= tolerance : true;
        return { distance, bearing, angleDiff: diff, aligned };
    }

    function updateHUD() {
        if (!document.body.contains(hud)) document.body.appendChild(hud);
        if (!state.myPos) return;

        hud.style.display = 'block';
        const info = getTargetInfo();
        if (!info) {
            hud.style.borderColor = '#f0b93c';
            hud.style.color = '#f0b93c';
            hud.textContent = `📡 GPS faol (±${Math.round(state.myPos.acc || 0)} m)`;
            return;
        }

        const dist = `${Math.round(info.distance)} m`;
        if (info.aligned) {
            hud.style.borderColor = '#4eff38';
            hud.style.color = '#4eff38';
            hud.textContent = `🎯 NISHON OLDINDA • ${dist}`;
        } else if (info.angleDiff !== null && info.angleDiff < 0) {
            hud.style.borderColor = '#f0b93c';
            hud.style.color = '#f0b93c';
            hud.textContent = `⬅️ CHAPDA • ${dist}`;
        } else {
            hud.style.borderColor = '#f0b93c';
            hud.style.color = '#f0b93c';
            hud.textContent = `➡️ O‘NGDA • ${dist}`;
        }
    }

    function start() {
        if (!navigator.geolocation) {
            hud.style.display = 'block';
            hud.textContent = '⚠️ GPS qo‘llab-quvvatlanmaydi';
            return;
        }
        if (state.watchId !== null) return;

        window.addEventListener('deviceorientationabsolute', onOrientation, true);
        window.addEventListener('deviceorientation', onOrientation, true);

        state.watchId = navigator.geolocation.watchPosition(
            (pos) => {
                state.myPos = {
                    lat: pos.coords.latitude,
                    lng: pos.coords.longitude,
                    acc: pos.coords.accuracy
                };
                updateHUD();
                if (typeof state.onPosCb === 'function') state.onPosCb(state.myPos);
                window.dispatchEvent(new CustomEvent('recoil:my-pos', { detail: state.myPos }));
            },
            () => {
                hud.style.display = 'block';
                hud.textContent = '⚠️ Lokatsiyaga ruxsat bering';
            },
            { enableHighAccuracy: true, maximumAge: 1000, timeout: 10000 }
        );
    }

    function stop() {
        if (state.watchId !== null) {
            navigator.geolocation.clearWatch(state.watchId);
            state.watchId = null;
        }
        window.removeEventListener('deviceorientationabsolute', onOrientation, true);
        window.removeEventListener('deviceorientation', onOrientation, true);
        hud.style.display = 'none';
    }

    window.RecoilGeo = {
        start,
        stop,
        getMyPos: () => (state.myPos ? { ...state.myPos, heading: state.heading } : null),
        setEnemyPos: (lat, lng) => {
            if (typeof lat !== 'number' || typeof lng !== 'number') return;
            state.enemyPos = { lat, lng };
            updateHUD();
        },
        getTargetInfo,
        isAimingAtEnemy: () => {
            const info = getTargetInfo();
            return info ? info.aligned : true;
        },
        onMyPos: (fn) => { state.onPosCb = fn; }
    };

    // O'yin boshlanganda avtomatik GPS ni yoqish
    window.addEventListener('recoil:start-game', start);
})();
