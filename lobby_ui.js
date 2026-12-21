'use strict';

(() => {
    if (window.__recoilSimpleLobby) return;
    window.__recoilSimpleLobby = true;

    const STEPS = [
        { key: 'front', label: '1/3: Oldindan qarang' },
        { key: 'left',  label: '2/3: Chap yondan qarang' },
        { key: 'right', label: '3/3: O‘ng yondan qarang' }
    ];

    const state = {
        photos: { front: null, left: null, right: null },
        stepIdx: 0,
        stream: null,
        roomCode: '',
        players: [],
        onPhotosReady: null,
        onStartGame: null
    };

    const style = document.createElement('style');
    style.textContent = `
        .rl-overlay {
            display: none;
            position: fixed;
            inset: 0;
            z-index: 100000;
            background: rgba(6, 10, 8, 0.94);
            align-items: center;
            justify-content: center;
            padding: 14px;
            font-family: system-ui, -apple-system, sans-serif;
            color: #eef4e6;
        }
        .rl-overlay.open { display: flex; }

        .rl-card {
            width: 100%;
            max-width: 360px;
            max-height: 92vh;
            overflow-y: auto;
            background: #131912;
            border: 2px solid #f0b93c;
            border-radius: 16px;
            padding: 16px;
            display: flex;
            flex-direction: column;
            gap: 10px;
            text-align: center;
            box-shadow: 0 10px 30px rgba(0, 0, 0, 0.65);
        }
        .rl-title { font-size: 18px; font-weight: 900; color: #f0b93c; }
        .rl-sub { font-size: 13px; color: #cfd8c8; line-height: 1.35; }

        .rl-cam-box {
            position: relative;
            width: 100%;
            aspect-ratio: 4 / 3;
            background: #000;
            border-radius: 12px;
            overflow: hidden;
            border: 1.5px solid rgba(255, 255, 255, 0.25);
        }
        .rl-cam-box video {
            width: 100% !important;
            height: 100% !important;
            object-fit: cover !important;
            transform: scaleX(-1) !important;
            position: static !important;
        }
        .rl-step-badge {
            position: absolute;
            top: 8px; left: 50%;
            transform: translateX(-50%);
            background: rgba(0, 0, 0, 0.72);
            color: #4eff38;
            font-size: 12px;
            font-weight: 800;
            padding: 4px 10px;
            border-radius: 99px;
            white-space: nowrap;
        }

        .rl-thumbs {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 8px;
        }
        .rl-thumb {
            aspect-ratio: 1;
            border-radius: 8px;
            border: 1.5px dashed rgba(255, 255, 255, 0.3);
            background: #0b0f0a;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 11px;
            color: #9aa695;
            overflow: hidden;
            cursor: pointer;
        }
        .rl-thumb.active { border-color: #f0b93c; border-style: solid; }
        .rl-thumb.done { border-color: #4eff38; border-style: solid; }
        .rl-thumb img { width: 100%; height: 100%; object-fit: cover; }

        .rl-code-box {
            background: #0c120b;
            border: 2px dashed #4eff38;
            border-radius: 12px;
            padding: 12px;
            font-size: 32px;
            font-weight: 900;
            letter-spacing: 6px;
            color: #4eff38;
        }
        .rl-status {
            background: rgba(255, 255, 255, 0.06);
            border-radius: 10px;
            padding: 10px;
            font-size: 13px;
            color: #f0b93c;
            font-weight: 700;
        }
        .rl-players {
            display: flex;
            flex-direction: column;
            gap: 6px;
            font-size: 13px;
            text-align: left;
        }
        .rl-player-item {
            background: #1b2419;
            border-left: 3px solid #4eff38;
            padding: 6px 10px;
            border-radius: 6px;
        }
        .rl-input {
            width: 100%;
            padding: 11px;
            border-radius: 10px;
            border: 1.5px solid #4eff38;
            background: #0c120b;
            color: #fff;
            font-size: 18px;
            font-weight: 800;
            text-align: center;
            letter-spacing: 4px;
            outline: none;
        }

        .rl-row { display: flex; gap: 8px; }
        .rl-btn {
            width: 100%;
            padding: 12px;
            border-radius: 10px;
            border: none;
            font-size: 14px;
            font-weight: 900;
            cursor: pointer;
        }
        .rl-btn-gold { background: #f0b93c; color: #111; }
        .rl-btn-green { background: #4eff38; color: #0a1408; }
        .rl-btn-dark { background: #262f24; color: #eef4e6; border: 1px solid #445042; }
        .rl-btn:disabled { opacity: 0.45; cursor: not-allowed; }
    `;
    document.head.appendChild(style);

    // --- 1-OYNA: 1 ga 1 uchun 3 ta rasm (Oldindan + 2 yondan) ---
    const selfieModal = document.createElement('div');
    selfieModal.id = 'rl-selfie-modal';
    selfieModal.className = 'rl-overlay';
    selfieModal.innerHTML = `
        <div class="rl-card">
            <div class="rl-title">1 ga 1 — 3 ta rasm oling</div>
            <div class="rl-sub">Oldindan va ikki yondan bittadan rasmga tushing</div>
            <div class="rl-cam-box">
                <video id="rl-selfie-video" autoplay playsinline muted></video>
                <div class="rl-step-badge" id="rl-step-badge">1/3: Oldindan qarang</div>
            </div>
            <div class="rl-thumbs">
                <div class="rl-thumb active" data-key="front">Oldindan</div>
                <div class="rl-thumb" data-key="left">Chap yon</div>
                <div class="rl-thumb" data-key="right">O‘ng yon</div>
            </div>
            <button id="rl-capture-btn" class="rl-btn rl-btn-gold" type="button">📸 Rasmga olish</button>
            <div class="rl-row">
                <button id="rl-selfie-close" class="rl-btn rl-btn-dark" type="button">Yopish</button>
                <button id="rl-selfie-next" class="rl-btn rl-btn-green" type="button" disabled>Davom etish →</button>
            </div>
        </div>
    `;

    // --- 2-OYNA: Kod yaratish (Xona yaratish o'rniga) va ulanishni kutish ---
    const codeModal = document.createElement('div');
    codeModal.id = 'rl-code-modal';
    codeModal.className = 'rl-overlay';
    codeModal.innerHTML = `
        <div class="rl-card">
            <div class="rl-title">Kod yaratish</div>
            <div class="rl-sub">Boshqa qurilmalarga ayting</div>
            <div class="rl-code-box" id="rl-room-code">----</div>
            <div class="rl-row">
                <button id="rl-copy-code" class="rl-btn rl-btn-dark" type="button">📋 Nusxalash</button>
                <button id="rl-new-code" class="rl-btn rl-btn-dark" type="button">↻ Yangi kod</button>
            </div>
            <div class="rl-status" id="rl-wait-status">⏳ Ulanish kutilmoqda...</div>
            <div class="rl-players" id="rl-player-list"></div>
            <button id="rl-start-game" class="rl-btn rl-btn-green" type="button" style="display:none;">▶ O‘yinni boshlash</button>

            <hr style="border:none;border-top:1px solid #2c3629;margin:4px 0;">
            <div class="rl-sub" style="font-size:12px;">Boshqa telefondan ulanish:</div>
            <div class="rl-row">
                <input id="rl-join-input" class="rl-input" type="text" maxlength="6" placeholder="KOD">
                <button id="rl-join-btn" class="rl-btn rl-btn-gold" type="button" style="width:120px;">Ulanish</button>
            </div>
            <button id="rl-code-close" class="rl-btn rl-btn-dark" type="button">Yopish</button>
        </div>
    `;

    function makeCode() {
        return String(Math.floor(1000 + Math.random() * 9000));
    }

    async function startSelfieCam() {
        const video = selfieModal.querySelector('#rl-selfie-video');
        try {
            stopSelfieCam();
            state.stream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: { ideal: 'user' }, width: { ideal: 640 }, height: { ideal: 480 } },
                audio: false
            });
            video.srcObject = state.stream;
        } catch (_) {
            selfieModal.querySelector('#rl-step-badge').textContent = 'Kamera ruxsati berilmadi';
        }
    }

    function stopSelfieCam() {
        if (state.stream) {
            state.stream.getTracks().forEach((t) => t.stop());
            state.stream = null;
        }
    }

    function updateSelfieUI() {
        const badge = selfieModal.querySelector('#rl-step-badge');
        const nextBtn = selfieModal.querySelector('#rl-selfie-next');
        const doneCount = STEPS.filter((s) => Boolean(state.photos[s.key])).length;

        badge.textContent = doneCount === 3
            ? '✅ 3 ta rasm tayyor!'
            : STEPS[state.stepIdx].label;

        selfieModal.querySelectorAll('.rl-thumb').forEach((el, i) => {
            const key = el.dataset.key;
            el.classList.toggle('active', i === state.stepIdx);
            el.classList.toggle('done', Boolean(state.photos[key]));
            if (state.photos[key]) {
                el.innerHTML = `<img src="${state.photos[key]}" alt="${key}">`;
            }
        });

        nextBtn.disabled = doneCount < 3;
    }

    function capturePhoto() {
        const video = selfieModal.querySelector('#rl-selfie-video');
        if (!video.videoWidth || !video.videoHeight) return;

        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext('2d');
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

        const key = STEPS[state.stepIdx].key;
        state.photos[key] = canvas.toDataURL('image/jpeg', 0.8);

        const nextEmpty = STEPS.findIndex((s) => !state.photos[s.key]);
        if (nextEmpty !== -1) state.stepIdx = nextEmpty;

        updateSelfieUI();
    }

    function updateRoomUI() {
        const list = codeModal.querySelector('#rl-player-list');
        const status = codeModal.querySelector('#rl-wait-status');
        const startBtn = codeModal.querySelector('#rl-start-game');

        codeModal.querySelector('#rl-room-code').textContent = state.roomCode || '----';
        list.innerHTML = state.players
            .map((name, i) => `<div class="rl-player-item">📱 ${i + 1}-o‘yinchi: ${name}</div>`)
            .join('');

        if (state.players.length > 0) {
            status.textContent = `✅ Ulandi: ${state.players.length} ta qurilma`;
            status.style.color = '#4eff38';
            startBtn.style.display = 'block';
        } else {
            status.textContent = '⏳ Ulanish kutilmoqda...';
            status.style.color = '#f0b93c';
            startBtn.style.display = 'none';
        }
    }

    function openSelfieWindow() {
        codeModal.classList.remove('open');
        selfieModal.classList.add('open');
        updateSelfieUI();
        startSelfieCam();
    }

    function openCodeWindow(existingCode) {
        stopSelfieCam();
        selfieModal.classList.remove('open');
        state.roomCode = existingCode || state.roomCode || makeCode();
        codeModal.classList.add('open');
        updateRoomUI();
    }

    function closeAll() {
        stopSelfieCam();
        selfieModal.classList.remove('open');
        codeModal.classList.remove('open');
    }

    // Hodisalarni ulash
    selfieModal.querySelector('#rl-capture-btn').addEventListener('click', capturePhoto);
    selfieModal.querySelector('#rl-selfie-close').addEventListener('click', closeAll);
    selfieModal.querySelector('#rl-selfie-next').addEventListener('click', () => {
        stopSelfieCam();
        selfieModal.classList.remove('open');
        if (typeof state.onPhotosReady === 'function') state.onPhotosReady(state.photos);
        openCodeWindow();
    });
    selfieModal.querySelectorAll('.rl-thumb').forEach((el, i) => {
        el.addEventListener('click', () => {
            state.stepIdx = i;
            updateSelfieUI();
        });
    });

    codeModal.querySelector('#rl-copy-code').addEventListener('click', () => {
        navigator.clipboard?.writeText(state.roomCode).catch(() => {});
        const btn = codeModal.querySelector('#rl-copy-code');
        btn.textContent = '✅ Nusxalandi';
        setTimeout(() => { btn.textContent = '📋 Nusxalash'; }, 1200);
    });
    codeModal.querySelector('#rl-new-code').addEventListener('click', () => {
        state.roomCode = makeCode();
        state.players = [];
        updateRoomUI();
    });
    codeModal.querySelector('#rl-code-close').addEventListener('click', closeAll);
    codeModal.querySelector('#rl-start-game').addEventListener('click', () => {
        closeAll();
        if (typeof state.onStartGame === 'function') {
            state.onStartGame({ code: state.roomCode, players: state.players, photos: state.photos });
        }
    });
    codeModal.querySelector('#rl-join-btn').addEventListener('click', () => {
        const val = codeModal.querySelector('#rl-join-input').value.trim();
        if (!val) return;
        window.dispatchEvent(new CustomEvent('recoil:join-code', { detail: { code: val } }));
        codeModal.querySelector('#rl-wait-status').textContent = `🔄 ${val} kodiga ulanilmoqda...`;
    });

    // Mavjud "Xona yaratish" tugmasini "Kod yaratish" ga almashtirish
    function renameRoomButtons() {
        document.querySelectorAll('button, [role="button"]').forEach((btn) => {
            if (btn.closest('.rl-overlay')) return;
            const txt = (btn.textContent || '').trim();
            if (/xona\s+yaratish/i.test(txt)) {
                btn.textContent = 'Kod yaratish';
            }
        });
    }

    // Ommaviy API (boshqa skriptlardan boshqarish uchun)
    window.RecoilLobby = {
        open1v1: openSelfieWindow,
        openCode: openCodeWindow,
        close: closeAll,
        getCode: () => state.roomCode,
        getPhotos: () => ({ ...state.photos }),
        setPlayers: (list) => { state.players = Array.isArray(list) ? list : []; updateRoomUI(); },
        onPlayerConnected: (name) => {
            state.players.push(name || `Telefon ${state.players.length + 1}`);
            updateRoomUI();
        },
        onPhotosReady: (fn) => { state.onPhotosReady = fn; },
        onStartGame: (fn) => { state.onStartGame = fn; }
    };

    function mount() {
        if (!document.getElementById('rl-selfie-modal')) document.body.appendChild(selfieModal);
        if (!document.getElementById('rl-code-modal')) document.body.appendChild(codeModal);
        renameRoomButtons();
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
    else mount();
})();
