'use strict';

(() => {
    if (window.__recoilRealLobbyV4) return;
    window.__recoilRealLobbyV4 = true;

    let lastSig = '';
    let lastCode = '';
    let queued = false;

    const style = document.createElement('style');
    style.textContent = `
        @keyframes rlPulse {
            0%   { box-shadow: 0 0 0 0 rgba(78, 255, 56, 0.85), 0 0 10px rgba(240, 185, 60, 0.6); transform: scale(1); }
            50%  { box-shadow: 0 0 0 8px rgba(78, 255, 56, 0), 0 0 18px rgba(78, 255, 56, 0.92); transform: scale(1.025); }
            100% { box-shadow: 0 0 0 0 rgba(78, 255, 56, 0), 0 0 10px rgba(240, 185, 60, 0.6); transform: scale(1); }
        }
        .rl-pulse {
            animation: rlPulse 1.15s infinite ease-in-out !important;
            border-color: #4eff38 !important;
            position: relative;
            z-index: 2;
        }
        /* Menyu ochiq paytda zoom tugmasi pastki yozuv ustiga chiqib ketmasin */
        html[data-rl-menu="1"] #cs-zoom-btn {
            display: none !important;
        }
        #rl-guide-box {
            margin: 0 0 10px 0;
            padding: 10px 12px;
            border-radius: 10px;
            background: rgba(14, 24, 14, 0.94);
            border: 1.5px solid #4eff38;
            color: #eef4e6;
            font-family: system-ui, -apple-system, sans-serif;
            text-align: center;
            display: flex;
            flex-direction: column;
            gap: 6px;
            box-sizing: border-box;
        }
        #rl-guide-pill {
            display: inline-block;
            align-self: center;
            background: #f0b93c;
            color: #111;
            font-size: 11px;
            font-weight: 900;
            padding: 2px 9px;
            border-radius: 99px;
            letter-spacing: 0.3px;
        }
        #rl-guide-title {
            font-size: 13px;
            font-weight: 800;
            color: #bfffb8;
            line-height: 1.3;
        }
        #rl-guide-sub {
            font-size: 11.5px;
            color: #cfd8c8;
            line-height: 1.3;
        }
        #rl-copy-btn {
            width: 100%;
            padding: 9px 10px;
            border-radius: 8px;
            border: 1px solid #4eff38;
            background: #1d2c1b;
            color: #4eff38;
            font-size: 12.5px;
            font-weight: 800;
            cursor: pointer;
        }
    `;
    (document.head || document.documentElement).appendChild(style);

    const guideBox = document.createElement('div');
    guideBox.id = 'rl-guide-box';
    guideBox.className = 'rl-own';
    guideBox.dataset.rlOwn = '1';
    guideBox.innerHTML = `
        <span id="rl-guide-pill" data-rl-own="1">1-qadam / 2</span>
        <div id="rl-guide-title" data-rl-own="1"></div>
        <div id="rl-guide-sub" data-rl-own="1"></div>
        <button id="rl-copy-btn" type="button" data-rl-own="1" style="display:none;"></button>
    `;

    const pillEl  = guideBox.querySelector('#rl-guide-pill');
    const titleEl = guideBox.querySelector('#rl-guide-title');
    const subEl   = guideBox.querySelector('#rl-guide-sub');
    const copyBtn = guideBox.querySelector('#rl-copy-btn');

    function isVisible(el) {
        if (!el || !el.getBoundingClientRect) return false;
        const r = el.getBoundingClientRect();
        if (r.width < 10 || r.height < 10) return false;
        const cs = getComputedStyle(el);
        return cs.display !== 'none' && cs.visibility !== 'hidden' && parseFloat(cs.opacity) > 0.05;
    }

    function getRawPanelText(node) {
        if (!node) return '';
        if (node.nodeType === 3) return node.nodeValue || '';
        if (node.nodeType !== 1) return '';
        if (node.dataset && node.dataset.rlOwn === '1') return '';
        const cs = getComputedStyle(node);
        if (cs.display === 'none' || cs.visibility === 'hidden') return '';
        let out = '';
        for (let i = 0; i < node.childNodes.length; i++) {
            out += ' ' + getRawPanelText(node.childNodes[i]);
        }
        return out;
    }

    function fallbackCopy(text, onDone) {
        try {
            const ta = document.createElement('textarea');
            ta.value = text;
            ta.style.cssText = 'position:fixed;left:-9999px;top:0;';
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            ta.remove();
            onDone();
        } catch (_) {}
    }

    function copyRoomCode(code) {
        if (!code) return;
        const onDone = () => {
            copyBtn.textContent = '✅ Nusxalandi: ' + code;
            copyBtn.classList.remove('rl-pulse');
            setTimeout(() => {
                if (lastCode) copyBtn.textContent = '📋 Kodni nusxalash (' + lastCode + ')';
            }, 1400);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(code).then(onDone).catch(() => fallbackCopy(code, onDone));
        } else {
            fallbackCopy(code, onDone);
        }
    }

    copyBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        copyRoomCode(lastCode);
    });

    function clearAllPulses() {
        document.querySelectorAll('.rl-pulse').forEach((el) => {
            el.classList.remove('rl-pulse');
        });
    }

    function findCommonPanel(a, b) {
        if (!a && !b) return null;
        if (!a) return b.parentElement;
        if (!b) return a.parentElement;
        let cur = a.parentElement;
        while (cur && cur !== document.body && cur !== document.documentElement) {
            if (cur.contains(b)) return cur;
            cur = cur.parentElement;
        }
        return a.parentElement;
    }

    function findRealElements() {
        const allBtns = Array.prototype.slice.call(
            document.querySelectorAll('button, [role="button"]')
        ).filter((b) => !(b.dataset && b.dataset.rlOwn === '1') && !(b.closest && b.closest('.rl-own')));

        const duelBtn = allBtns.find((b) => /duel\s*\(1v1/i.test((b.textContent || '').trim()));
        const createBtn = allBtns.find((b) => /^(kod|xona)\s+yaratish$/i.test((b.textContent || '').trim()));
        const joinBtn = allBtns.find((b) => /^ulanish$/i.test((b.textContent || '').trim()));
        const selfieBtn = allBtns.find((b) => /selfie\s*skaner|ai\s*tanish/i.test((b.textContent || '').trim()));

        if (createBtn && /xona\s+yaratish/i.test(createBtn.textContent || '')) {
            createBtn.textContent = 'Kod yaratish';
        }

        const panel = findCommonPanel(selfieBtn, createBtn);
        let startBtn = null;
        if (panel) {
            const pBtns = Array.prototype.slice.call(panel.querySelectorAll('button, [role="button"]'))
                .filter((b) => b !== createBtn && b !== joinBtn && b !== selfieBtn && !(b.dataset && b.dataset.rlOwn === '1'));
            startBtn = pBtns.find((b) => /avval\s*selfie|o[‘'’]?yinni\s*boshlash|boshlash|start|ready|tayyor/i.test(b.textContent || ''))
                || pBtns[pBtns.length - 1]
                || null;
        }

        return { duelBtn, createBtn, joinBtn, selfieBtn, startBtn, panel };
    }

    function setPulse(target) {
        clearAllPulses();
        if (target && !target.disabled) target.classList.add('rl-pulse');
    }

    function update() {
        const { duelBtn, createBtn, selfieBtn, startBtn, panel } = findRealElements();

        // Duel tugmasida animatsiya bo'lmasin; bosilganda panelga olib borsin
        if (duelBtn) {
            duelBtn.classList.remove('rl-pulse');
            if (!duelBtn.dataset.rlHooked) {
                duelBtn.dataset.rlHooked = '1';
                duelBtn.addEventListener('click', () => {
                    setTimeout(() => {
                        const found = findRealElements();
                        if (found.panel && isVisible(found.panel)) {
                            found.panel.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        }
                        update();
                    }, 120);
                });
            }
        }

        const panelVisible = Boolean(panel && isVisible(panel));
        if (panelVisible) document.documentElement.setAttribute('data-rl-menu', '1');
        else document.documentElement.removeAttribute('data-rl-menu');

        if (!panelVisible) {
            lastSig = '';
            clearAllPulses();
            return;
        }

        if (!panel.contains(guideBox)) {
            panel.insertBefore(guideBox, panel.firstChild);
        }

        const text = getRawPanelText(panel);
        const codeMatch = text.match(/KOD:\s*(\d{4,6})/i);
        const roomCode = codeMatch ? codeMatch[1] : '';
        lastCode = roomCode;

        const hasNoSelfie = /selfie\s*yo['‘’`]?q|no\s*selfie/i.test(text);
        const lockedForSelfie = Boolean(startBtn && /avval\s*selfie/i.test(startBtn.textContent || ''));
        const selfieDone = !hasNoSelfie && !lockedForSelfie;

        const isConnected = /\bulandi\b/i.test(text) && !/ulanmagan|kutilmoqda/i.test(text);
        const startReady = Boolean(startBtn && !startBtn.disabled && !lockedForSelfie);

        let step = 'selfie';
        if (!selfieDone) step = 'selfie';
        else if (!roomCode && !isConnected) step = 'code';
        else if (startReady) step = 'start';
        else step = 'wait';

        const sig = [step, roomCode, Boolean(selfieBtn), Boolean(createBtn), Boolean(startBtn), startReady].join('|');
        if (sig === lastSig) return;
        lastSig = sig;

        if (roomCode) {
            copyBtn.style.display = 'block';
            copyBtn.textContent = '📋 Kodni nusxalash (' + roomCode + ')';
        } else {
            copyBtn.style.display = 'none';
        }

        if (step === 'selfie') {
            pillEl.textContent = '1-qadam / 2';
            titleEl.textContent = '👆 Iltimos, «1. SELFIE SKANER» tugmasini bosing';
            subEl.textContent = 'Yuzingizni avval oldindan, so‘ng chap va o‘ng yondan ko‘rsating.';
            setPulse(selfieBtn);
        } else if (step === 'code') {
            pillEl.textContent = '2-qadam / 2';
            titleEl.textContent = '👆 «Kod yaratish» tugmasini bosing';
            subEl.textContent = 'Kodni boshqa qurilmalarga ayting (yoki berilgan kodni kiritib «Ulanish» bosing).';
            setPulse(createBtn);
        } else if (step === 'wait') {
            pillEl.textContent = '2-qadam / 2';
            titleEl.textContent = '⏳ KOD: ' + roomCode + ' — ulanish kutilmoqda...';
            subEl.textContent = 'Kodni nusxalab boshqa qurilmalarga ayting.';
            setPulse(copyBtn);
        } else {
            pillEl.textContent = 'Tayyor!';
            titleEl.textContent = roomCode
                ? '✅ Ulandi (KOD: ' + roomCode + ') — o‘yinni boshlang!'
                : '✅ Tayyor — o‘yinni boshlang!';
            subEl.textContent = 'Pastdagi yonib turgan tugmani bosing.';
            setPulse(startBtn);
        }
    }

    function scheduleUpdate() {
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => {
            queued = false;
            update();
        });
    }

    function boot() {
        update();
        const obs = new MutationObserver((muts) => {
            for (let i = 0; i < muts.length; i++) {
                const t = muts[i].target;
                if (t && t.nodeType === 1 && (t.dataset && t.dataset.rlOwn === '1' || (t.closest && t.closest('.rl-own')))) {
                    continue;
                }
                scheduleUpdate();
                break;
            }
        });
        if (document.body) {
            obs.observe(document.body, {
                childList: true,
                subtree: true,
                characterData: true,
                attributes: true,
                attributeFilter: ['disabled', 'class', 'style']
            });
        }
        setInterval(update, 600);
    }

    window.RecoilLobby = {
        refresh: update,
        getCode: () => lastCode
    };

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
})();
