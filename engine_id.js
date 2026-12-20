'use strict';

window.RecoilID = (() => {
    const FIREBASE_DB_URL = 'https://recoil-ar-default-rtdb.europe-west1.firebasedatabase.app';

    const myId = 'P' + Math.floor(1000 + Math.random() * 9000);
    let myName = "O'yinchi-" + myId.slice(1);
    let mySig = null;

    let roomCode = null;
    let isConnected = false;
    let isConnecting = false;
    let pollTimer = null;
    let lastHitTime = Date.now();
    const peers = {}; // { id: { id, name, sig, ts } }

    let camStream = null;
    let useFrontCam = true;

    const dbBase = FIREBASE_DB_URL.replace(/\/+$/, '');
    const off = document.createElement('canvas');
    off.width = 48;
    off.height = 72;
    const octx = off.getContext('2d', { willReadFrequently: true });

    // --- 0. ANIMATSIYA STILLARI ---
    function injectStyles() {
        if (document.getElementById('recoil-id-styles')) return;
        const style = document.createElement('style');
        style.id = 'recoil-id-styles';
        style.textContent = `
            @keyframes recoilSpin {
                to { transform: rotate(360deg); }
            }
            @keyframes recoilPulse {
                0%, 100% { opacity: 1; }
                50% { opacity: 0.45; }
            }
            .recoil-spinner {
                display: inline-block;
                width: 12px;
                height: 12px;
                border: 2px solid rgba(240, 185, 60, 0.25);
                border-top-color: #f0b93c;
                border-radius: 50%;
                animation: recoilSpin 0.7s linear infinite;
                vertical-align: middle;
                margin-right: 6px;
            }
            .recoil-connecting {
                animation: recoilPulse 1s ease-in-out infinite;
                pointer-events: none;
            }
        `;
        document.head.appendChild(style);
    }

    // --- 1. AI BELGI (HSV + 3 ZONA: BOSH, YELKA, KO'KRAK) ---
    function rgbToHsv(r, g, b) {
        r /= 255; g /= 255; b /= 255;
        const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
        let h = 0;
        if (d > 0.0001) {
            if (max === r) h = ((g - b) / d) % 6;
            else if (max === g) h = (b - r) / d + 2;
            else h = (r - g) / d + 4;
            h *= 60;
            if (h < 0) h += 360;
        }
        return [h, max === 0 ? 0 : d / max, max];
    }

    function extractSignature(videoEl, sx, sy, sw, sh) {
        if (!videoEl || !videoEl.videoWidth || !videoEl.videoHeight) return null;
        const x = Math.max(0, Math.min(videoEl.videoWidth - 1, sx));
        const y = Math.max(0, Math.min(videoEl.videoHeight - 1, sy));
        const w = Math.max(4, Math.min(videoEl.videoWidth - x, sw));
        const h = Math.max(4, Math.min(videoEl.videoHeight - y, sh));

        octx.drawImage(videoEl, x, y, w, h, 0, 0, 48, 72);
        const data = octx.getImageData(0, 0, 48, 72).data;
        const vec = new Float32Array(54);
        const zones = [[0, 22], [22, 44], [44, 72]];

        zones.forEach(([y0, y1], zi) => {
            const base = zi * 18;
            let count = 0;
            for (let py = y0; py < y1; py++) {
                for (let px = 6; px < 42; px++) {
                    const idx = (py * 48 + px) * 4;
                    const [hv, sv, vv] = rgbToHsv(data[idx], data[idx + 1], data[idx + 2]);
                    if (sv > 0.18 && vv > 0.12) {
                        const hBin = Math.min(11, Math.floor(hv / 30));
                        vec[base + hBin] += sv;
                    } else {
                        const vBin = Math.min(5, Math.floor(vv * 6));
                        vec[base + 12 + vBin] += 0.85;
                    }
                    count++;
                }
            }
            if (count > 0) {
                for (let i = 0; i < 18; i++) vec[base + i] = Number((vec[base + i] / count).toFixed(4));
            }
        });
        return Array.from(vec);
    }

    function cosineSim(a, b) {
        if (!a || !b || a.length !== b.length) return 0;
        let dot = 0, na = 0, nb = 0;
        for (let i = 0; i < a.length; i++) {
            dot += a[i] * b[i];
            na += a[i] * a[i];
            nb += b[i] * b[i];
        }
        return (na === 0 || nb === 0) ? 0 : dot / (Math.sqrt(na) * Math.sqrt(nb));
    }

    function matchTarget(videoEl) {
        const list = Object.values(peers);
        if (!list.length || !videoEl || !videoEl.videoWidth) return null;
        const vw = videoEl.videoWidth, vh = videoEl.videoHeight;
        const scales = [
            [0.16, 0.34],
            [0.26, 0.50],
            [0.38, 0.68]
        ];
        let best = null, bestScore = 0;
        for (const [rw, rh] of scales) {
            const cw = vw * rw, ch = vh * rh;
            const sig = extractSignature(videoEl, (vw - cw) / 2, (vh - ch) / 2, cw, ch);
            if (!sig) continue;
            for (const p of list) {
                const sc = cosineSim(sig, p.sig);
                if (sc > bestScore) { bestScore = sc; best = p; }
            }
        }
        return best ? { peer: best, score: bestScore } : null;
    }

    // --- 2. FIREBASE REST API ---
    async function fbPut(path, data) {
        const r = await fetch(`${dbBase}/${path}.json`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return true;
    }

    async function fbPost(path, data) {
        const r = await fetch(`${dbBase}/${path}.json`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        return r.ok;
    }

    async function fbGet(path) {
        const r = await fetch(`${dbBase}/${path}.json`);
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
    }

    // --- 3. HOLAT VA ANIMATSIYA BOSHQARUVI ---
    function showToast(txt) {
        const el = document.getElementById('status-msg');
        if (!el) return;
        el.textContent = txt;
        el.style.opacity = '1';
        clearTimeout(showToast._t);
        showToast._t = setTimeout(() => { el.style.opacity = '0'; }, 1400);
    }

    function setRoomStatus(html, loading = false) {
        const rs = document.getElementById('room-status');
        if (!rs) return;
        rs.innerHTML = loading ? `<span class="recoil-spinner"></span>${html}` : html;
    }

    function setButtonsLoading(loading) {
        isConnecting = loading;
        const bc = document.getElementById('btn-create-room');
        const bj = document.getElementById('btn-join-room');
        [bc, bj].forEach(b => {
            if (!b) return;
            b.classList.toggle('recoil-connecting', loading);
        });
    }

    function getMode() {
        const act = document.querySelector('.cs-mitem.active');
        return act ? act.dataset.mode : 'solo';
    }

    function updateLobbyState() {
        const btnStart = document.getElementById('btn-start');
        const infoEl = document.getElementById('id-lobby-status');
        const mode = getMode();
        const peerList = Object.values(peers);

        if (infoEl) {
            const names = peerList.map(p => p.name).join(', ');
            if (isConnecting) {
                infoEl.innerHTML = `<span class="recoil-spinner"></span>Serverga ulanilmoqda...`;
                infoEl.style.color = '#f0b93c';
            } else {
                infoEl.textContent =
                    (mySig ? '✓ Selfie tayyor' : '✗ Selfie yo‘q') + ' | ' +
                    (isConnected ? 'Ulandi: ' + roomCode : 'Ulanmagan') +
                    (peerList.length ? ' | Sheriklar: ' + names : '');
                infoEl.style.color = (mySig && peerList.length > 0) ? '#7dff66' : '#f0b93c';
            }
        }

        if (!btnStart) return;
        if (mode === 'solo') {
            btnStart.textContent = '► JANGNI BOSHLASH (16:9)';
            btnStart.style.opacity = '1';
            return;
        }
        if (isConnecting) {
            btnStart.innerHTML = `<span class="recoil-spinner"></span>ULANILMOQDA...`;
            btnStart.style.opacity = '0.7';
        } else if (!mySig) {
            btnStart.textContent = '🔒 AVVAL SELFIE SKANER QILING';
            btnStart.style.opacity = '0.6';
        } else if (!isConnected) {
            btnStart.textContent = '🔒 XONA YARATING YOKI ULANING';
            btnStart.style.opacity = '0.6';
        } else if (peerList.length === 0) {
            btnStart.innerHTML = `<span class="recoil-spinner"></span>SHERIK KUTILMOQDA...`;
            btnStart.style.opacity = '0.75';
        } else {
            btnStart.textContent = '► JANGNI BOSHLASH (' + (peerList.length + 1) + ' O‘YINCHI TAYYOR)';
            btnStart.style.opacity = '1';
        }
    }

    async function pushMyProfile() {
        if (!roomCode || !mySig) return;
        await fbPut(`rooms/${roomCode}/players/${myId}`, {
            id: myId, name: myName, sig: mySig, ts: Date.now()
        });
    }

    async function pollRoom() {
        if (!roomCode) return;
        try {
            const data = await fbGet(`rooms/${roomCode}`);
            if (!data) return;

            const pl = data.players || {};
            const now = Date.now();
            Object.values(pl).forEach(p => {
                if (!p || !p.id || p.id === myId || !p.sig) return;
                if (now - (p.ts || 0) > 5 * 60 * 1000) return;
                const isNew = !peers[p.id];
                peers[p.id] = p;
                if (isNew) showToast('✓ ' + p.name + ' ulandi');
            });

            const hits = data.hits || {};
            Object.values(hits).forEach(h => {
                if (!h || !h.ts || h.ts <= lastHitTime) return;
                if (h.targetId === myId && h.fromId !== myId) {
                    lastHitTime = h.ts;
                    const testHit = document.getElementById('btn-test-hit');
                    if (testHit) testHit.click();
                    showToast('💥 ' + (h.fromName || 'Dushman') + ' tegdi!');
                }
            });

            updateLobbyState();
        } catch (_) {}
    }

    async function joinRoom(code) {
        const cleanCode = String(code).trim();
        if (!cleanCode || isConnecting) return;

        setButtonsLoading(true);
        setRoomStatus('Ulanilmoqda (' + cleanCode + ')...', true);
        updateLobbyState();

        try {
            roomCode = cleanCode;
            lastHitTime = Date.now();
            // Serverga ulanishni tekshirish va o'z holatimizni yozish
            await fbPut(`rooms/${roomCode}/ping/${myId}`, Date.now());
            if (mySig) await pushMyProfile();
            await pollRoom();

            isConnected = true;
            setButtonsLoading(false);
            setRoomStatus('✓ KOD: ' + roomCode + ' (Ulandi)', false);

            if (pollTimer) clearInterval(pollTimer);
            pollTimer = setInterval(pollRoom, 650);
            updateLobbyState();
        } catch (err) {
            isConnected = false;
            roomCode = null;
            setButtonsLoading(false);
            setRoomStatus('⚠ Ulanish xatosi: internetni tekshiring', false);
            updateLobbyState();
        }
    }

    async function sendHit(targetPeer, dmg) {
        if (!roomCode || !targetPeer) return;
        try {
            await fbPost(`rooms/${roomCode}/hits`, {
                fromId: myId,
                fromName: myName,
                targetId: targetPeer.id,
                dmg: dmg || 34,
                ts: Date.now()
            });
        } catch (_) {}
    }

    // --- 4. UI VA TUGMALAR ---
    function injectUI() {
        injectStyles();
        const mpPanel = document.getElementById('mp-panel');
        if (!mpPanel || document.getElementById('btn-open-selfie')) return;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.id = 'btn-open-selfie';
        btn.className = 'cs-btn';
        btn.style.cssText = 'width:100%;margin-top:6px;color:#7dff66';
        btn.textContent = '📷 1. SELFIE SKANER (AI TANISH)';
        btn.addEventListener('click', openModal);
        mpPanel.appendChild(btn);

        const st = document.createElement('div');
        st.id = 'id-lobby-status';
        st.style.cssText = 'margin-top:5px;font-size:10px;font-weight:700;color:#f0b93c;line-height:1.35';
        mpPanel.appendChild(st);

        const modal = document.createElement('div');
        modal.id = 'selfie-modal';
        modal.style.cssText = 'position:fixed;inset:0;z-index:95;background:rgba(8,12,8,0.97);display:none;flex-direction:column;align-items:center;justify-content:center;padding:10px;gap:7px';
        modal.innerHTML = `
            <div style="color:#f0b93c;font-weight:900;font-size:12px;text-align:center">TELEFONNI ~1 METR UZOQQA QO‘YING: GAVDANGIZ TO‘LIQ KO‘RINSIN</div>
            <input id="selfie-name" type="text" maxlength="14" value="${myName}" placeholder="Ismingiz"
                style="width:220px;padding:6px;background:#282e22;border:1px solid #8c9684;color:#f0b93c;text-align:center;font-weight:700;font-size:13px">
            <div style="position:relative;width:min(88vw,330px);height:min(58vh,410px);border:2px solid #f0b93c;overflow:hidden;background:#000">
                <video id="selfie-vid" autoplay playsinline muted style="width:100%;height:100%;object-fit:contain;transform:scaleX(-1);background:#000"></video>
                <svg viewBox="0 0 100 150" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;opacity:0.75">
                    <circle cx="50" cy="24" r="12" fill="none" stroke="#4eff38" stroke-width="1.5" stroke-dasharray="3 2"/>
                    <path d="M22 146 L26 68 C26 48, 36 40, 50 40 C64 40, 74 48, 74 68 L78 146" fill="none" stroke="#4eff38" stroke-width="1.5" stroke-dasharray="3 2"/>
                </svg>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:center">
                <button type="button" id="btn-take-selfie" class="cs-btn primary" style="width:auto;padding:8px 16px">✓ SKANERLASH</button>
                <button type="button" id="btn-flip-cam" class="cs-btn" style="padding:8px 12px">🔄 Kamera</button>
                <button type="button" id="btn-close-selfie" class="cs-btn" style="padding:8px 12px">Yopish</button>
            </div>
        `;
        document.body.appendChild(modal);

        document.getElementById('btn-close-selfie').addEventListener('click', closeModal);
        document.getElementById('btn-take-selfie').addEventListener('click', captureSelfie);
        document.getElementById('btn-flip-cam').addEventListener('click', () => {
            useFrontCam = !useFrontCam;
            startSelfieStream();
        });

        const btnCreate = document.getElementById('btn-create-room');
        if (btnCreate) {
            btnCreate.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopImmediatePropagation();
                const code = String(Math.floor(1000 + Math.random() * 9000));
                const inp = document.getElementById('room-input');
                if (inp) inp.value = code;
                joinRoom(code);
            }, true);
        }

        const btnJoin = document.getElementById('btn-join-room');
        if (btnJoin) {
            btnJoin.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopImmediatePropagation();
                const inp = document.getElementById('room-input');
                if (inp && inp.value.trim()) joinRoom(inp.value.trim());
                else setRoomStatus('⚠ 4 xonali kodni kiriting!', false);
            }, true);
        }

        const fireHandler = () => {
            if (!isConnected || getMode() === 'solo') return;
            const videoEl = document.getElementById('camera-feed');
            const res = matchTarget(videoEl);
            if (res) {
                const pct = Math.round(res.score * 100);
                if (res.score >= 0.56) {
                    showToast('🎯 ' + res.peer.name + ' (' + pct + '%)');
                    sendHit(res.peer, 34);
                } else {
                    showToast('AI: ' + res.peer.name + ' ' + pct + '%');
                }
            }
        };
        ['btn-fire', 'btn-fire-left', 'btn-test-fire'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.addEventListener('touchstart', fireHandler, { passive: true });
        });

        document.querySelectorAll('.cs-mitem').forEach(b => {
            b.addEventListener('click', () => setTimeout(updateLobbyState, 30));
        });

        const btnStart = document.getElementById('btn-start');
        if (btnStart) {
            btnStart.addEventListener('click', (e) => {
                if (getMode() === 'solo') return;
                if (!mySig || !isConnected || Object.keys(peers).length === 0) {
                    e.preventDefault();
                    e.stopImmediatePropagation();
                    updateLobbyState();
                }
            }, true);
        }
        updateLobbyState();
    }

    async function startSelfieStream() {
        const vid = document.getElementById('selfie-vid');
        if (camStream) { camStream.getTracks().forEach(t => t.stop()); camStream = null; }
        vid.style.transform = useFrontCam ? 'scaleX(-1)' : 'none';
        try {
            camStream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: useFrontCam ? 'user' : 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
                audio: false
            });
            vid.srcObject = camStream;
            vid.play().catch(() => {});
        } catch (_) {
            alert('Kameraga ruxsat berilmadi');
            closeModal();
        }
    }

    function openModal() {
        document.getElementById('selfie-modal').style.display = 'flex';
        startSelfieStream();
    }

    function closeModal() {
        document.getElementById('selfie-modal').style.display = 'none';
        if (camStream) { camStream.getTracks().forEach(t => t.stop()); camStream = null; }
    }

    function captureSelfie() {
        const vid = document.getElementById('selfie-vid');
        const nameEl = document.getElementById('selfie-name');
        myName = (nameEl.value || myName).trim();
        const vw = vid.videoWidth, vh = vid.videoHeight;
        if (!vw || !vh) return;
        mySig = extractSignature(vid, vw * 0.20, vh * 0.08, vw * 0.60, vh * 0.84);
        const btn = document.getElementById('btn-open-selfie');
        if (btn) btn.textContent = '✓ SKANERLANDI: ' + myName;
        closeModal();
        pushMyProfile().catch(() => {});
        updateLobbyState();
    }

    setInterval(() => {
        if (isConnected && mySig) pushMyProfile().catch(() => {});
    }, 5000);

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', injectUI);
    else injectUI();

    return { myId, peers };
})();
