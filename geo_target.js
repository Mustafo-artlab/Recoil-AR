'use strict';

(() => {
    if (window.__recoilCompassV3) return;
    window.__recoilCompassV3 = true;

    const state = {
        active: false,
        hasAbsolute: false,
        compassReady: false,
        heading: null,
        smoothHeading: null,
        watchId: null,
        myPos: null,
        gpsError: '',
        enemyPos: null,
        onPosCb: null,
        checkTimer: null
    };

    const style = document.createElement('style');
    style.id = 'cs-compass-style-v3';
    style.textContent = `
        #cs-compass-hud {
            display: none !important;
            position: fixed;
            top: max(8px, env(safe-area-inset-top));
            left: 50%;
            transform: translateX(-50%);
            z-index: 99998;
            pointer-events: none;
            flex-direction: column;
            align-items: center;
            gap: 3px;
            font-family: system-ui, -apple-system, sans-serif;
        }
        html[data-cs-compass-on="1"]:not([data-cs-selfie-open="1"]):not([data-rl-menu="1"]):not([data-rl-open="1"]) #cs-compass-hud {
            display: flex !important;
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
    (document.head || document.documentElement).appendChild(style);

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

    const gate = document.createElement('div');
    gate.id = 'cs-compass-gate';
    gate.dataset.csOwn = '1';
    gate.innerHTML = `
        <div class="cg-card" data-cs-own="1">
            <div class="cg-title" data-cs-own="1">🧭 Kompas majburiy</div>
            <div class="cg-msg" id="cg-msg" data-cs-own="1">O‘yinni boshlash uchun kompas va lokatsiyaga ruxsat bering.</div>
            <button id="cg-enable-btn" class="cg-btn" type="button" data-cs-own="1">🧭 Kompasni yoqish</button>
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

    function updateInfoText() {
        const info = getTargetInfo();
        const gpsPart = state.myPos
            ? `📡 GPS ±${Math.round(state.myPos.acc || 0)}m`
            : (state.gpsError || '📡 GPS qidirilmoqda...');

        if (state.smoothHeading === null) {
            infoEl.style.color = state.myPos ? '#4eff38' : '#f0b93c';
            infoEl.textContent = `🧭 ... • ${gpsPart}`;
            return;
        }

        const head = state.smoothHeading;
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
            infoEl.textContent = `${degTxt} • ${gpsPart}`;
        }
    }

    function drawCompass() {
        if (!state.active) return;
        updateInfoText();
        if (state.smoothHeading === null) return;

        const ctx = canvas.getContext('2d');
        const w = canvas.width;
        const h = canvas.height;
        const head = state.smoothHeading;
        const pxPerDeg = 2.4;

        ctx.clearRect(0, 0, w, h);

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

        const info = getTargetInfo();
        if (info && info.angleDiff !== null) {
            const ex = Math.max(8, Math.min(w - 8, w / 2 + info.angleDiff * pxPerDeg));
            ctx.fillStyle = '#ff2b2b';
            ctx.beginPath();
            ctx.arc(ex, 6, 4.5, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.fillStyle = '#4eff38';
        ctx.beginPath();
        ctx.moveTo(w / 2, 10);
        ctx.lineTo(w / 2 - 5, 1);
        ctx.lineTo(w / 2 + 5, 1);
        ctx.closePath();
        ctx.fill();
    }

    function applyHeadingValue(deg) {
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
        }
        drawCompass();
    }

    function handleOrientation(e, isAbs) {
        if (!state.active) return;
        const deg = computeHeading(e);
        if (deg === null) return;
        if (isAbs) state.hasAbsolute = true;
        else if (state.hasAbsolute) return;
        applyHeadingValue(deg);
    }

    const onAbs = (e) => handleOrientation(e, true);
    const onRel = (e) => handleOrientation(e, false);

    function startGPS() {
        if (!navigator.geolocation) {
            state.gpsError = '⚠️ GPS yo‘q';
            updateInfoText();
            return;
        }
        if (state.watchId !== null) return;
        state.watchId = navigator.geolocation.watchPosition(
            (pos) => {
                state.gpsError = '';
                state.myPos = { lat: pos.coords.latitude, lng: pos.coords.longitude, acc: pos.coords.accuracy };
                drawCompass();
                if (typeof state.onPosCb === 'function') state.onPosCb(state.myPos);
                window.dispatchEvent(new CustomEvent('recoil:my-pos', { detail: state.myPos }));
            },
            (err) => {
                state.gpsError = err && err.code === 1 ? '⚠️ GPS ruxsat bering' : '⚠️ GPS signal yo‘q';
                updateInfoText();
            },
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

    function isAnyMenuOpen() {
        const html = document.documentElement;
        return html.getAttribute('data-rl-menu') === '1' ||
            html.getAttribute('data-rl-open') === '1' ||
            html.getAttribute('data-cs-selfie-open') === '1';
    }

    function mount() {
        const fs = document.fullscreenElement;
        const root = (fs && fs.tagName !== 'VIDEO' && fs.tagName !== 'CANVAS') ? fs : document.body;
        if (!root) return;
        if (!root.contains(hud)) root.appendChild(hud);
        if (!root.contains(gate)) root.appendChild(gate);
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
                if (!state.compassReady && state.active && !isAnyMenuOpen()) {
                    msg.textContent = '⚠️ Kompas signali kelmadi. Telefonni 8 shaklida aylantirib, qayta bosing (yoki Chrome sensor ruxsatini tekshiring).';
                    gate.classList.add('open');
                }
            }, 2500);
            return true;
        } catch (_) {
            msg.textContent = '👆 Ruxsat so‘rash uchun pastdagi tugmani bosing.';
            gate.classList.add('open');
            return false;
        }
    }

    function startMandatory() {
        mount();
        state.active = true;
        document.documentElement.setAttribute('data-cs-compass-on', '1');
        updateInfoText();
        if (state.compassReady) {
            gate.classList.remove('open');
            drawCompass();
            startGPS();
            return;
        }
        requestCompassPermission();
    }

    function syncHudVisibility() {
        mount();
        const html = document.documentElement;
        const inGame = html.getAttribute('data-cs-in-game') === '1';
        if (inGame && !state.active) {
            startMandatory();
            return;
        }
        if ((inGame || state.active) && !isAnyMenuOpen()) {
            if (html.getAttribute('data-cs-compass-on') !== '1') {
                html.setAttribute('data-cs-compass-on', '1');
            }
        } else if (html.hasAttribute('data-cs-compass-on')) {
            html.removeAttribute('data-cs-compass-on');
        }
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
        document.documentElement.removeAttribute('data-cs-compass-on');
        gate.classList.remove('open');
    }

    gate.querySelector('#cg-enable-btn').addEventListener('click', () => {
        gate.querySelector('#cg-msg').textContent = '⏳ Kompas ulanmoqda...';
        requestCompassPermission();
    });

    window.addEventListener('recoil:start-game', startMandatory);
    document.addEventListener('click', (e) => {
        const btn = e.target && e.target.closest ? e.target.closest('button, [role="button"], div') : null;
        if (!btn || btn.disabled || btn.closest('#cs-compass-gate')) return;
        const txt = (btn.textContent || '').trim();
        if (txt.length > 48) return;
        if (/new\s*game|trening|o[‘'’ʻʼ`]?yinni\s*boshlash|jangni\s*boshlash|^boshlash$|^start$|^play$/i.test(txt)) {
            startMandatory();
        }
    }, true);

    document.addEventListener('fullscreenchange', syncHudVisibility);

    function boot() {
        syncHudVisibility();
        const obs = new MutationObserver(syncHudVisibility);
        obs.observe(document.documentElement, {
            attributes: true,
            attributeFilter: ['data-cs-in-game', 'data-rl-menu', 'data-rl-open', 'data-cs-selfie-open']
        });
        setInterval(syncHudVisibility, 500);
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();

    window.RecoilGeo = {
        start: startMandatory,
        stop,
        setNativeHeading: (deg) => {
            if (typeof deg === 'number' && !Number.isNaN(deg)) {
                state.hasAbsolute = true;
                applyHeadingValue(norm360(deg));
            }
        },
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
