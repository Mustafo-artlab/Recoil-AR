'use strict';

(() => {
    if (window.__recoilGuidedLobbyV2) return;
    window.__recoilGuidedLobbyV2 = true;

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
        codeCreated: false,
        players: [],
        onPhotosReady: null,
        onStartGame: null
    };

    const style = document.createElement('style');
    style.textContent = `
        @keyframes rlPulse {
            0%   { box-shadow: 0 0 0 0 rgba(78, 255, 56, 0.85), 0 0 12px rgba(240, 185, 60, 0.7); transform: scale(1); }
            50%  { box-shadow: 0 0 0 10px rgba(78, 255, 56, 0), 0 0 22px rgba(78, 255, 56, 0.95); transform: scale(1.035); }
            100% { box-shadow: 0 0 0 0 rgba(78, 255, 56, 0), 0 0 12px rgba(240, 185, 60, 0.7); transform: scale(1); }
        }
        .rl-pulse {
            animation: rlPulse 1.15s infinite ease-in-out !important;
            border: 2px solid #4eff38 !important;
            position: relative;
        }
        html[data-rl-open="1"] #cs-zoom-btn { display: none !important; }

        .rl-overlay {
            display: none;
            position: fixed;
            inset: 0;
            z-index: 100000;
            background: rgba(6, 10, 8, 0.95);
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
            box-shadow: 0 12px 32px rgba(0, 0, 0, 0.7);
        }
        .rl-title { font-size: 18px; font-weight: 900; color: #f0b93c; }
        .rl-guide {
            background: rgba(78, 255, 56, 0.14);
            border: 1px solid #4eff38;
            color: #bfffb8;
            border-radius: 10px;
            padding: 8px 10px;
            font-size: 13px;
            font-weight: 800;
            line-height: 1.3;
        }
        .rl-sub { font-size: 12px; color: #cfd8c8; }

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
            background: rgba(0, 0, 0, 0.78);
            color: #4eff38;
            font-size: 12px;
            font-weight: 800;
            padding: 4px 12px;
            border-radius: 99px;
            white-space: nowrap;
        }

        .rl-thumbs { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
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
        .rl-thumb.active { border-color: #f0b93c; border-style: solid; color: #f0b93c; }
        .rl-thumb.done { border-color: #4eff38; border-style: solid; }
        .rl-thumb img { width: 100%; height: 100%; object-fit: cover; }

        .rl-code-box {
            background: #0c120b;
            border: 2px dashed #4eff38;
            border-radius: 12px;
            padding: 10px;
            font-size: 30px;
            font-weight: 900;
            letter-spacing: 6px;
            color: #4eff38;
        }
        .rl-status {
            background: rgba(255, 255, 255, 0.06);
            border-radius: 10px;
            padding: 9px;
            font-size: 13px;
            color: #f0b93c;
            font-weight: 700;
        }
        .rl-players { display: flex; flex-direction: column; gap: 6px; font-size: 13px; text-align: left; }
        .rl-player-item { background: #1b2419; border-left: 3px solid #4eff38; padding: 6px 10px; border-radius: 6px; }
        .rl-input {
            width: 100%;
            padding: 11px;
            border-radius: 10px;
            border: 1.5px solid #4eff38;
            background: #0c120b;
            color: #fff;
            font-size: 17px;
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
            border: 1px solid transparent;
            font-size: 14px;
            font-weight: 900;
            cursor: pointer;
            transition: transform 0.15s;
        }
        .rl-btn-gold { background: #f0b93c; color: #111; }
        .rl-btn-green { background: #4eff38; color: #0a1408; }
        .rl-btn-dark { background: #262f24; color: #eef4e6; border-color: #445042; }
        .rl-btn:disabled { opacity: 0.4; cursor: not-allowed; animation: none !important; }
    `;
    document.head.appendChild(style);

    // --- 1-OYNA: Selfi (Oldindan, Chap yondan, O'ng yondan) ---
    const selfieModal = document.createElement('div');
    selfieModal.id = 'rl-selfie-modal';
    selfieModal.className = 'rl-overlay';
    selfieModal.innerHTML = `
        <div class="rl-card">
            <div class="rl-title">1-qadam: Iltimos, rasmga tushing</div>
            <div class="rl-guide" id="rl-selfie-guide">👆 Oldindan qarang va «Rasmga olish» tugmasini bosing</div>
            <div class="rl-cam-box">
                <video id="rl-selfie-video" autoplay playsinline muted></video>
                <div class="rl-step-badge" id="rl-step-badge">1/3: Oldindan qarang</div>
            </div>
            <div class="rl-thumbs">
                <div class="rl-thumb active" data-key="front">Oldindan</div>
                <div class="rl-thumb" data-key="left">Chap yon</div>
                <div class="rl-thumb" data-key="right">O‘ng yon</div>
            </div>
            <button id="rl-capture-btn" class="rl-btn rl-btn-gold rl-pulse" type="button">📸 Rasmga olish</button>
            <div class="rl-row">
                <button id="rl-selfie-close" class="rl-btn rl-btn-dark" type="button">Yopish</button>
                <button id="rl-selfie-next" class="rl-btn rl-btn-green" type="button" disabled>Davom etish →</button>
            </div>
        </div>
    `;

    // --- 2-OYNA: Kod yaratish va ulanishni kutish ---
    const codeModal = document.createElement('div');
    codeModal.id = 'rl-code-modal';
    codeModal.className = 'rl-overlay';
    codeModal.innerHTML = `
        <div class="rl-card">
            <div class="rl-title">2-qadam: Kod yaratish</div>
            <div class="rl-guide" id="rl-code-guide">👆 Avval «Kod yaratish» tugmasini bosing</div>
            <button id="rl-create-code" class="rl-btn rl-btn-gold rl-pulse" type="button">🔑 Kod yaratish</button>

            <div id="rl-code-area" style="display:none;flex-direction:column;gap:8px;">
                <div class="rl-sub">Kodni boshqa qurilmalarga ayting:</div>
                <div class="rl-code-box" id="rl-room-code">----</div>
                <button id="rl-copy-code" class="rl-btn rl-btn-dark" type="button">📋 Kodni nusxalash</button>
                <div class="rl-status" id="rl-wait-status">⏳ Ulanish kutilmoqda...</div>
                <div class="rl-players" id="rl-player-list"></div>
                <button id="rl-start-game" class="rl-btn rl-btn-green" type="button" style="display:none;">▶ O‘yinni boshlash</button>
            </div>

            <hr style="border:none;border-top:1px solid #2c3629;margin:2px 0;">
            <div class="rl-sub">Yoki boshqa telefon bergan kodni kiriting:</div>
            <div class="rl-row">
                <input id="rl-join-input" class="rl-input" type="text" maxlength="6" placeholder="KOD">
                <button id="rl-join-btn" class="rl-btn rl-btn-dark" type="button" style="width:120px;">Ulanish</button>
            </div>
            <button id="rl-code-close" class="rl-btn rl-btn-dark" type="button">Yopish</button>
        </div>
    `;

    function setOpenFlag(isOpen) {
        if (isOpen) document.documentElement.setAttribute('data-rl-open', '1');
        else document.documentElement.removeAttribute('data-rl-open');
    }

    function makeCode() {
        return String(Math.floor(1000 + Math.random() * 9000));
    }

    // Orqadagi asl menyudan tugma va kodni topish
    function findMenuButton(regex) {
        return [...document.querySelectorAll('button, [role="button"], div')].find((el) => {
            if (el.closest('.rl-overlay')) return false;
            const txt = (el.textContent || '').trim();
            return txt.length < 45 && regex.test(txt);
        });
    }

    function readRealRoomCode() {
        const m = (document.body.innerText || '').match(/KOD:\s*(\d{4,6})/i);
        return m ? m[1] : '';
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
        const guide = selfieModal.querySelector('#rl-selfie-guide');
        const capBtn = selfieModal.querySelector('#rl-capture-btn');
        const nextBtn = selfieModal.querySelector('#rl-selfie-next');
        const doneCount = STEPS.filter((s) => Boolean(state.photos[s.key])).length;

        selfieModal.querySelectorAll('.rl-thumb').forEach((el, i) => {
            const key = el.dataset.key;
            el.classList.toggle('active', i === state.stepIdx);
            el.classList.toggle('done', Boolean(state.photos[key]));
            if (state.photos[key]) el.innerHTML = `<img src="${state.photos[key]}" alt="${key}">`;
        });

        if (doneCount < 3) {
            const cur = STEPS[state.stepIdx];
            badge.textContent = cur.label;
            guide.textContent = `👆 ${cur.label} va «Rasmga olish» tugmasini bosing`;
            capBtn.classList.add('rl-pulse');
            nextBtn.classList.remove('rl-pulse');
            nextBtn.disabled = true;
        } else {
            badge.textContent = '✅ 3 ta rasm tayyor!';
            guide.textContent = '✅ Ajoyib! Endi «Davom etish» tugmasini bosing 👇';
            capBtn.classList.remove('rl-pulse');
            nextBtn.disabled = false;
            nextBtn.classList.add('rl-pulse');
        }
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

        state.photos[STEPS[state.stepIdx].key] = canvas.toDataURL('image/jpeg', 0.8);
        const nextEmpty = STEPS.findIndex((s) => !state.photos[s.key]);
        if (nextEmpty !== -1) state.stepIdx = nextEmpty;
        updateSelfieUI();
    }

    function updateCodeUI() {
        const guide = codeModal.querySelector('#rl-code-guide');
        const createBtn = codeModal.querySelector('#rl-create-code');
        const codeArea = codeModal.querySelector('#rl-code-area');
        const copyBtn = codeModal.querySelector('#rl-copy-code');
        const status = codeModal.querySelector('#rl-wait-status');
        const list = codeModal.querySelector('#rl-player-list');
        const startBtn = codeModal.querySelector('#rl-start-game');

        createBtn.classList.remove('rl-pulse');
        copyBtn.classList.remove('rl-pulse');
        startBtn.classList.remove('rl-pulse');

        if (!state.codeCreated) {
            codeArea.style.display = 'none';
            guide.textContent = '👆 Avval «Kod yaratish» tugmasini bosing';
            createBtn.classList.add('rl-pulse');
            return;
        }

        codeArea.style.display = 'flex';
        codeModal.querySelector('#rl-room-code').textContent = state.roomCode || '----';
        list.innerHTML = state.players
            .map((name, i) => `<div class="rl-player-item">📱 ${i + 1}-o‘yinchi: ${name}</div>`)
            .join('');

        if (state.players.length > 0) {
            guide.textContent = '✅ Boshqa telefon ulandi! Endi «O‘yinni boshlash» tugmasini bosing 👇';
            status.textContent = `✅ Ulandi: ${state.players.length} ta qurilma`;
            status.style.color = '#4eff38';
            startBtn.style.display = 'block';
            startBtn.classList.add('rl-pulse');
        } else {
            guide.textContent = '👆 Kodni nusxalab boshqa qurilmalarga ayting';
            status.textContent = '⏳ Boshqa qurilmalar ulanishi kutilmoqda...';
            status.style.color = '#f0b93c';
            copyBtn.classList.add('rl-pulse');
            startBtn.style.display = 'none';
        }
    }

    function openSelfieWindow() {
        codeModal.classList.remove('open');
        selfieModal.classList.add('open');
        setOpenFlag(true);
        updateSelfieUI();
        startSelfieCam();
    }

    function openCodeWindow() {
        stopSelfieCam();
        selfieModal.classList.remove('open');
        codeModal.classList.add('open');
        setOpenFlag(true);
        updateCodeUI();
    }

    function closeAll() {
        stopSelfieCam();
        selfieModal.classList.remove('open');
        codeModal.classList.remove('open');
        setOpenFlag(false);
    }

    // 1-oyna hodisalari
    selfieModal.querySelector('#rl-capture-btn').addEventListener('click', capturePhoto);
    selfieModal.querySelector('#rl-selfie-close').addEventListener('click', closeAll);
    selfieModal.querySelector('#rl-selfie-next').addEventListener('click', () => {
        stopSelfieCam();
        selfieModal.classList.remove('open');
        if (typeof state.onPhotosReady === 'function') state.onPhotosReady({ ...state.photos });
        window.dispatchEvent(new CustomEvent('recoil:photos-ready', { detail: { photos: { ...state.photos } } }));
        openCodeWindow();
    });
    selfieModal.querySelectorAll('.rl-thumb').forEach((el, i) => {
        el.addEventListener('click', () => { state.stepIdx = i; updateSelfieUI(); });
    });

    // 2-oyna hodisalari
    codeModal.querySelector('#rl-create-code').addEventListener('click', () => {
        const realCreate = findMenuButton(/^(kod|xona)\s+yaratish$/i);
        if (realCreate) realCreate.click();

        setTimeout(() => {
            state.roomCode = readRealRoomCode() || makeCode();
            state.codeCreated = true;
            updateCodeUI();
        }, 180);
    });

    codeModal.querySelector('#rl-copy-code').addEventListener('click', () => {
        navigator.clipboard?.writeText(state.roomCode).catch(() => {});
        const btn = codeModal.querySelector('#rl-copy-code');
        btn.textContent = '✅ Nusxalandi';
        btn.classList.remove('rl-pulse');
        setTimeout(() => { btn.textContent = '📋 Kodni nusxalash'; }, 1400);
    });

    codeModal.querySelector('#rl-join-btn').addEventListener('click', () => {
        const val = codeModal.querySelector('#rl-join-input').value.trim();
        if (!val) return;
        const realInput = document.querySelector('input[placeholder*="KOD" i]:not(#rl-join-input)');
        const realJoin = findMenuButton(/^ulanish$/i);
        if (realInput) {
            realInput.value = val;
            realInput.dispatchEvent(new Event('input', { bubbles: true }));
        }
        if (realJoin) realJoin.click();
        state.roomCode = val;
        state.codeCreated = true;
        state.players = ['Xona egasi'];
        updateCodeUI();
    });

    codeModal.querySelector('#rl-start-game').addEventListener('click', () => {
        closeAll();
        if (typeof state.onStartGame === 'function') {
            state.onStartGame({ code: state.roomCode, players: state.players, photos: state.photos });
        }
        window.dispatchEvent(new CustomEvent('recoil:start-game', { detail: { code: state.roomCode, photos: state.photos } }));
    });
    codeModal.querySelector('#rl-code-close').addEventListener('click', closeAll);

    // Asosiy menyudagi "Duel (1v1 Internet)" tugmasini ulash va yonib-o'chadigan qilish
    function hookMainMenu() {
        const duelBtn = findMenuButton(/duel\s*\(1v1/i);
        if (duelBtn && !duelBtn.dataset.rlHooked) {
            duelBtn.dataset.rlHooked = '1';
            duelBtn.classList.add('rl-pulse');
            duelBtn.addEventListener('click', () => {
                duelBtn.classList.remove('rl-pulse');
                setTimeout(openSelfieWindow, 120);
            });
        }
        const oldRoomBtn = findMenuButton(/xona\s+yaratish/i);
        if (oldRoomBtn) oldRoomBtn.textContent = 'Kod yaratish';
    }

    window.RecoilLobby = {
        open1v1: openSelfieWindow,
        openCode: openCodeWindow,
        close: closeAll,
        getCode: () => state.roomCode,
        getPhotos: () => ({ ...state.photos }),
        onPlayerConnected: (name) => {
            state.codeCreated = true;
            state.players.push(name || `Telefon ${state.players.length + 1}`);
            updateCodeUI();
        },
        onPhotosReady: (fn) => { state.onPhotosReady = fn; },
        onStartGame: (fn) => { state.onStartGame = fn; }
    };

    function mount() {
        if (!document.getElementById('rl-selfie-modal')) document.body.appendChild(selfieModal);
        if (!document.getElementById('rl-code-modal')) document.body.appendChild(codeModal);
        hookMainMenu();
        setTimeout(hookMainMenu, 600);
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
    else mount();
})();
