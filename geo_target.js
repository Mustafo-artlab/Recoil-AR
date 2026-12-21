'use strict';

(() => {
    if (window.__recoilCompassV2) return;
    window.__recoilCompassV2 = true;

    const state = {
        active: false,
        hasAbsolute: false,
        compassReady: false,
        heading: null,
        smoothHeading: null,
        watchId: null,
        myPos: null,
        enemyPos: null,
        onPosCb: null,
        checkTimer: null
    };

    const style = document.createElement('style');
    style.textContent = `
        html[data-rl-open="1"] #cs-compass-hud,
        html[data-cs-selfie-open="1"] #cs-compass-hud { display: none !important; }

        #cs-compass-hud {
            display: none;
            position: fixed;
            top: max(8px, env(safe-area-inset-top));
            left: 50%;
            transform: translateX(-50%);
            z-index: 99996;
            pointer-events: none;
            flex-direction: column;
            align-items: center;
            gap: 3px;
            font-family: system-ui, -apple-system, sans-serif;
        }
        #cs-compass-strip {
            width: 240px;
            height: 30px;
            background: rgba(10, 15, 10, 0.8);
            border: 1.5px solid rgba(240, 185, 60, 0.8);
            border-radius: 8px;
            box-shadow: 0 2px 10px rgba(0, 0, 0, 0.6);
            display: block;
        }
        #cs-compass-info {
            background: rgba(10, 15, 10, 0.82);
            border: 1px solid rgba(78, 255, 56, 0.55);
            color: #4eff38;
            font-size: 11px;
            font-weight: 900;
            padding: 2px 10px;
            border-radius: 99px;
            white-space: nowrap;
            text-shadow: 0 1px 2px #000;
        }

        #cs-compass-gate {
            display: none;
            position: fixed;
            inset: 0;
            z-index: 100005;
            background: rgba(6, 10, 8, 0.96);
            align-items: center;
            justify-content: center;
            padding: 16px;
            font-family: system-ui, -apple-system, sans-serif;
            color: #eef4e6;
        }
        #cs-compass-gate.open { display: flex; }
        .cg-card {
            width: 100%;
            max-width: 340px;
            background: #131912;
            border: 2px solid #f0b93c;
            border-radius: 16px;
            padding: 18px;
            text-align: center;
            display: flex;
            flex-direction: column;
            gap: 12px;
        }
        .cg-title { font-size: 18px; font-weight: 900; color: #f0b93c; }
        .cg-msg { font-size: 13px; color: #cfd8c8; line-height: 1.4; }
        .cg-btn {
            width: 100%;
            padding: 13px;
            border: 2px solid #4eff38;
            border-radius: 10px;
            background: #4eff38;
            color: #091307;
            font-size: 15px;
            font-weight: 900;
            cursor: pointer;
        }
    `;
    document.head.appendChild(style);

    // Yuqoridagi taktik kompas HUD
    const hud = document.createElement('div');
    hud.id = 'cs-compass-hud';
    hud.dataset.csOwn = '1';

    const canvas = document.createElement('canvas');
    canvas.id = 'cs-compass-strip';
    canvas.width = 240;
    canvas.height = 30;
    canvas.dataset.csOwn = '1';

    const infoEl = document.createElement('div');
    infoEl.id = 'cs-compass-info';
    infoEl.dataset.csOwn = '1';
    infoEl.textContent = '🧭 Kompas ulanmoqda...';

    hud.appendChild(canvas);
    hud.appendChild(infoEl);

    // Majburiy yoqish oynasi
    const gate = document.createElement('div');
    gate.id = 'cs-compass-gate';
    gate.dataset.csOwn = '1';
    gate.innerHTML = `
        <div class="cg-card" data-cs-own="1">
            <div class="cg-title">🧭 Kompas majburiy</div>
            <div class="cg-msg" id="cg-msg">O‘yinni boshlash uchun kompas va lokatsiyaga ruxsat bering.</div>
            <button id="cg-enable-btn" class="cg-btn" type="button">🧭 Kompasni yoqish</button>
        </div>
    `;

    const toRad = (d) => d * Math.PI / 180;
    const toDeg = (r) => r * 180 / Math.PI;
    const norm360 = (d) => ((d % 360) + 360) % 360;
    const angleDiff = (target, cur) => ((target - cur + 540) % 360) - 180;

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
        return norm360(toDeg(Math.atan2(y, x)));
    }

    function getScreenAngle() {
        if (screen.orientation && typeof screen.orientation.angle === 'number') {
            return screen.orientation.angle;
        }
        return typeof window.orientation === 'number' ? window.orientation : 0;
    }

    // Orqa kamera (-Z) qarayotgan haqiqiy kompas burchagi (portrait va landscape uchun)
    function computeHeading(e) {
        if (typeof e.webkitCompassHeading === 'number' && !Number.isNaN(e.webkitCompassHeading)) {
            return norm360(e.webkitCompassHeading + getScreenAngle());
        }
        if (typeof e.alpha !== 'number' || Number.isNaN(e.alpha)) return null;

        const a = toRad(e.alpha);
        const b = toRad(typeof e.beta === 'number' ? e.beta : 0);
        const g = toRad(typeof e.gamma === 'number' ? e.gamma : 0);

        const vx = -Math.cos(a) * Math.sin(g) - Math.sin(a) * Math.sin(b) * Math.cos(g);
        const vy = -Math.sin(a) * Math.sin(g) + Math.cos(a) * Math.sin(b) * Math.cos(g);

        if (vx * vx + vy * vy > 0.06) {
            return norm360(toDeg(Math.atan2(vx, vy)));
        }
        return norm360(360 - e.alpha + getScreenAngle());
    }

    function cardinalName(deg) {
        const dirs = ['SH', 'SH-SHQ', 'SHQ', 'J-SHQ', 'J', 'J-G‘', 'G‘', 'SH-G‘'];
        return dirs[Math.round(deg / 45) % 8];
    }

    function getTargetInfo() {
        if (!state.myPos || !state.enemyPos) return null;
        const distance = calcDistance(state.myPos, state.enemyPos);
        const bearing = calcBearing(state.myPos, state.enemyPos);
        const h = state.smoothHeading;
        const diff = h !== null ? angleDiff(bearing, h) : null;
        const tol = distance < 6 ? 65 : 28;
        return { distance, bearing, angleDiff: diff, aligned: diff !== null ? Math.abs(diff) <= tol : true };
    }

    function drawCompass() {
        if (!state.active || state.smoothHeading === null) return;
        const ctx = canvas.getContext('2d');
        const w = canvas.width;
        const h = canvas.height;
        const head = state.smoothHeading;
        const pxPerDeg = 2.4;

        ctx.clearRect(0, 0, w, h);

        // Shkala chiziqlari va tomonlar
        const labels = { 0: 'SH', 45: 'NE', 90: 'SHQ', 135: 'SE', 180: 'J', 225: 'SW', 270: 'G‘', 315: 'NW' };
        const startDeg = Math.floor((head - 60) / 5) * 5;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';

        for (let d = startDeg; d <= head + 60; d += 5) {
            const x = w / 2 + (d - head) * pxPerDeg;
            if (x < -10 || x > w + 10) continue;
            const nd = norm360(d);
            const isMajor = nd % 45 === 0;
            const isMid = nd % 15 === 0;

            ctx.fillStyle = nd === 0 ? '#ff4444' : (isMajor ? '#f0b93c' : 'rgba(230,240,220,0.45)');
            ctx.fillRect(x, isMajor ? 2 : 6, isMajor ? 2 : 1, isMajor ? 8 : (isMid ? 6 : 4));

            if (labels[nd]) {
                ctx.font = nd % 90 === 0 ? '900 11px system-ui' : '700 9px system-ui';
                ctx.fillText(labels[nd], x, 13);
            }
        }

        // Raqib yo'nalishi (qizil nuqta)
        const info = getTargetInfo();
        if (info && info.angleDiff !== null) {
            const ex = Math.max(8, Math.min(w - 8, w / 2 + info.angleDiff * pxPerDeg));
            ctx.fillStyle = '#ff2b2b';
            ctx.beginPath();
            ctx.arc(ex, 6, 4.5, 0, Math.PI * 2);
            ctx.fill();
        }

        // Markaziy ko'rsatkich (yashil uchburchak)
        ctx.fillStyle = '#4eff38';
        ctx.beginPath();
        ctx.moveTo(w / 2, 10);
        ctx.lineTo(w / 2 - 5, 1);
        ctx.lineTo(w / 2 + 5, 1);
        ctx.closePath();
        ctx.fill();

        const degTxt = `${String(Math.round(head)).padStart(3, '0')}° ${cardinalName(head)}`;
        if (info) {
            const dist = `${Math.round(info.distance)} m`;
            if (info.aligned) {
                infoEl.style.color = '#4eff38';
                infoEl.textContent = `${degTxt} • 🎯 NISHON (${dist})`;
            } else {
                infoEl.style.color = '#f0b93c';
                infoEl.textContent = `${degTxt} • ${info.angleDiff < 0 ? '⬅️' : '➡️'} ${dist}`;
            }
        } else {
            infoEl.style.color = '#4eff38';
            infoEl.textContent = state.myPos
                ? `${degTxt} • 📡 GPS ±${Math.round(state.myPos.acc || 0)}m`
                : degTxt;
        }
    }

    function handleOrientation(e, isAbs) {
        if (!state.active) return;
        if (isAbs) state.hasAbsolute = true;
        else if (state.hasAbsolute) return;

        const deg = computeHeading(e);
        if (deg === null) return;

        state.heading = deg;
        if (state.smoothHeading === null) {
            state.smoothHeading = deg;
        } else {
            const diff = angleDiff(deg, state.smoothHeading);
            state.smoothHeading = norm360(state.smoothHeading + diff * 0.25);
        }

        if (!state.compassReady) {
            state.compassReady = true;
            clearTimeout(state.checkTimer);
            gate.classList.remove('open');
            hud.style.display = 'flex';
        }
        drawCompass();
    }

    const onAbs = (e) => handleOrientation(e, true);
    const onRel = (e) => handleOrientation(e, false);

    function startGPS() {
        if (!navigator.geolocation || state.watchId !== null) return;
        state.watchId = navigator.geolocation.watchPosition(
            (pos) => {
                state.myPos = { lat: pos.coords.latitude, lng: pos.coords.longitude, acc: pos.coords.accuracy };
                drawCompass();
                if (typeof state.onPosCb === 'function') state.onPosCb(state.myPos);
                window.dispatchEvent(new CustomEvent('recoil:my-pos', { detail: state.myPos }));
            },
            () => {},
            { enableHighAccuracy: true, maximumAge: 1000, timeout: 10000 }
        );
    }

    function attachSensors() {
        window.removeEventListener('deviceorientationabsolute', onAbs, true);
        window.removeEventListener('deviceorientation', onRel, true);
        window.addEventListener('deviceorientationabsolute', onAbs, true);
        window.addEventListener('deviceorientation', onRel, true);
        startGPS();
    }

    async function requestCompassPermission() {
        const msg = gate.querySelector('#cg-msg');
        try {
            if (typeof DeviceOrientationEvent !== 'undefined' &&
                typeof DeviceOrientationEvent.requestPermission === 'function') {
                const res = await DeviceOrientationEvent.requestPermission();
                if (res !== 'granted') {
                    msg.textContent = '❌ Ruxsat rad etildi. Kompas yoqilmasa o‘yin boshlanmaydi — qayta bosing.';
                    gate.classList.add('open');
                    return false;
                }
            }
            attachSensors();
            clearTimeout(state.checkTimer);
            state.checkTimer = setTimeout(() => {
                if (!state.compassReady && state.active) {
                    msg.textContent = '⚠️ Kompas signali kelmadi. Telefonni 8 shaklida aylantirib, qayta bosing (yoki Chrome sensor ruxsatini tekshiring).';
                    gate.classList.add('open');
                }
            }, 1500);
            return true;
        } catch (_) {
            msg.textContent = '👆 Ruxsat so‘rash uchun pastdagi tugmani bosing.';
            gate.classList.add('open');
            return false;
        }
    }

    function mount() {
        const fs = document.fullscreenElement;
        const root = (fs && fs.tagName !== 'VIDEO' && fs.tagName !== 'CANVAS') ? fs : document.body;
        if (!root) return;
        if (!root.contains(hud)) root.appendChild(hud);
        if (!root.contains(gate)) root.appendChild(gate);
    }

    function startMandatory() {
        mount();
        state.active = true;
        if (state.compassReady) {
            gate.classList.remove('open');
            hud.style.display = 'flex';
            drawCompass();
            startGPS();
            return;
        }
        requestCompassPermission();
    }

    function stop() {
        state.active = false;
        clearTimeout(state.checkTimer);
        window.removeEventListener('deviceorientationabsolute', onAbs, true);
        window.removeEventListener('deviceorientation', onRel, true);
        if (state.watchId !== null) {
            navigator.geolocation.clearWatch(state.watchId);
            state.watchId = null;
        }
        hud.style.display = 'none';
        gate.classList.remove('open');
    }

    gate.querySelector('#cg-enable-btn').addEventListener('click', () => {
        gate.querySelector('#cg-msg').textContent = '⏳ Kompas ulanmoqda...';
        requestCompassPermission();
    });

    // O'yin boshlanishi bilan majburiy yoqish (Trening, 1v1 va boshqa start tugmalari)
    window.addEventListener('recoil:start-game', startMandatory);
    document.addEventListener('click', (e) => {
        const btn = e.target && e.target.closest ? e.target.closest('button, [role="button"], div') : null;
        if (!btn || btn.disabled || btn.closest('#cs-compass-gate')) return;
        const txt = (btn.textContent || '').trim();
        if (txt.length > 45) return;
        if (/new\s*game|trening|o[‘'’]yinni\s*boshlash|^boshlash$|^start$/i.test(txt)) {
            startMandatory();
        }
    }, true);

    document.addEventListener('fullscreenchange', mount);

    window.RecoilGeo = {
        start: startMandatory,
        stop,
        getHeading: () => state.smoothHeading,
        getMyPos: () => (state.myPos ? { ...state.myPos, heading: state.smoothHeading } : null),
        setEnemyPos: (lat, lng) => {
            if (typeof lat !== 'number' || typeof lng !== 'number') return;
            state.enemyPos = { lat, lng };
            drawCompass();
        },
        getTargetInfo,
        isAimingAtEnemy: () => {
            const info = getTargetInfo();
            return info ? info.aligned : true;
        },
        onMyPos: (fn) => { state.onPosCb = fn; }
    };
})();
