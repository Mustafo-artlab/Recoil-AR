'use strict';

(() => {
    if (window.__recoilHealthRoundV1) return;
    window.__recoilHealthRoundV1 = true;

    const MAX_HITS = 20;
    const MAX_HP = 100;
    const DMG_PER_HIT = MAX_HP / MAX_HITS; // 5 HP
    const AUTO_RESTART_SEC = 5;

    // 1v1 real zarba almashishga ulangach shuni false qilib qo'ying
    const SHOW_TEST_HIT_BTN = true;

    const state = {
        hp: MAX_HP,
        hits: 0,
        roundOver: false,
        score: { win: 0, loss: 0 },
        countdown: 0,
        timerId: null,
        audioCtx: null,
        isWritingHp: false,
        realHpEl: null,
        realHpPrefix: '+ '
    };

    const style = document.createElement('style');
    style.textContent = `
        html:not([data-cs-in-game="1"]) #cs-hp-hud,
        html[data-cs-selfie-open="1"] #cs-hp-hud,
        html[data-rl-menu="1"] #cs-hp-hud,
        html[data-rl-open="1"] #cs-hp-hud { display: none !important; }

        #cs-hp-hud {
            position: fixed;
            left: max(12px, env(safe-area-inset-left));
            top: max(10px, env(safe-area-inset-top));
            z-index: 99996;
            display: flex;
            align-items: center;
            gap: 6px;
            font-family: system-ui, -apple-system, sans-serif;
            user-select: none;
            -webkit-tap-highlight-color: transparent;
        }
        #cs-hp-panel {
            background: rgba(10, 15, 10, 0.84);
            border: 1.5px solid rgba(240, 185, 60, 0.78);
            border-radius: 10px;
            padding: 5px 9px;
            display: flex;
            flex-direction: column;
            gap: 4px;
            min-width: 118px;
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.55);
            pointer-events: none;
        }
        #cs-hp-panel.shake {
            animation: csHpShake 0.2s linear;
            border-color: #ff4444;
        }
        @keyframes csHpShake {
            0%, 100% { transform: translateX(0); }
            25% { transform: translateX(-4px); }
            75% { transform: translateX(4px); }
        }
        #cs-hp-text {
            font-size: 11.5px;
            font-weight: 900;
            color: #eef4e6;
            white-space: nowrap;
            text-shadow: 0 1px 2px #000;
        }
        #cs-hp-track {
            width: 100%;
            height: 6px;
            border-radius: 99px;
            background: rgba(255, 255, 255, 0.16);
            overflow: hidden;
        }
        #cs-hp-fill {
            width: 100%;
            height: 100%;
            background: #4eff38;
            transition: width 0.14s ease-out, background 0.2s ease;
        }
        #cs-hit-test-btn {
            background: rgba(120, 22, 22, 0.86);
            border: 1.5px solid rgba(255, 100, 100, 0.82);
            color: #fff;
            font: 900 11px/1 system-ui, sans-serif;
            padding: 8px 9px;
            border-radius: 9px;
            cursor: pointer;
            white-space: nowrap;
        }

        #cs-hit-vignette {
            position: fixed;
            inset: 0;
            z-index: 99985;
            pointer-events: none;
            opacity: 0;
            background: radial-gradient(circle at 50% 50%, transparent 46%, rgba(220, 24, 24, 0.72) 100%);
            transition: opacity 0.24s ease-out;
        }
        #cs-hit-vignette.show {
            opacity: 1;
            transition: none;
        }

        #cs-round-end {
            display: none;
            position: fixed;
            inset: 0;
            z-index: 100002;
            background: rgba(6, 8, 6, 0.86);
            align-items: center;
            justify-content: center;
            padding: 14px;
            font-family: system-ui, -apple-system, sans-serif;
            color: #eef4e6;
        }
        #cs-round-end.open { display: flex; }
        #cs-re-card {
            width: 100%;
            max-width: 340px;
            background: #131912;
            border: 2px solid #f0b93c;
            border-radius: 16px;
            padding: 16px;
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 8px;
            text-align: center;
            box-shadow: 0 12px 34px rgba(0, 0, 0, 0.75);
        }
        #cs-re-title { font-size: 20px; font-weight: 900; letter-spacing: 0.3px; }
        #cs-re-title.loss { color: #ff4c4c; }
        #cs-re-title.win { color: #4eff38; }
        #cs-re-sub { font-size: 13px; color: #cfd8c8; }
        #cs-re-score {
            background: rgba(255, 255, 255, 0.07);
            border-radius: 99px;
            padding: 4px 12px;
            font-size: 12px;
            font-weight: 800;
            color: #f0b93c;
        }
        #cs-re-timer { font-size: 12.5px; color: #bfffb8; font-weight: 700; }
        #cs-re-restart {
            width: 100%;
            padding: 11px;
            border: none;
            border-radius: 10px;
            background: #4eff38;
            color: #091307;
            font-size: 14px;
            font-weight: 900;
            cursor: pointer;
            margin-top: 2px;
        }
    `;
    (document.head || document.documentElement).appendChild(style);

    // UI elementlari (barchasi data-cs-own="1" bilan — fix_screen.js tegmaydi)
    const hud = document.createElement('div');
    hud.id = 'cs-hp-hud';
    hud.dataset.csOwn = '1';
    hud.innerHTML = `
        <div id="cs-hp-panel" data-cs-own="1">
            <div id="cs-hp-text" data-cs-own="1">❤️ 100 • 0/${MAX_HITS} o‘q</div>
            <div id="cs-hp-track" data-cs-own="1"><div id="cs-hp-fill" data-cs-own="1"></div></div>
        </div>
        ${SHOW_TEST_HIT_BTN ? '<button id="cs-hit-test-btn" type="button" data-cs-own="1">⚡ -1</button>' : ''}
    `;

    const vignette = document.createElement('div');
    vignette.id = 'cs-hit-vignette';
    vignette.dataset.csOwn = '1';

    const endBox = document.createElement('div');
    endBox.id = 'cs-round-end';
    endBox.dataset.csOwn = '1';
    endBox.innerHTML = `
        <div id="cs-re-card" data-cs-own="1">
            <div id="cs-re-title" data-cs-own="1"></div>
            <div id="cs-re-sub" data-cs-own="1"></div>
            <div id="cs-re-score" data-cs-own="1"></div>
            <div id="cs-re-timer" data-cs-own="1"></div>
            <button id="cs-re-restart" type="button" data-cs-own="1">🔄 Qayta boshlash</button>
        </div>
    `;

    const panelEl = hud.querySelector('#cs-hp-panel');
    const hpTextEl = hud.querySelector('#cs-hp-text');
    const hpFillEl = hud.querySelector('#cs-hp-fill');
    const testBtn = hud.querySelector('#cs-hit-test-btn');
    const reTitle = endBox.querySelector('#cs-re-title');
    const reSub = endBox.querySelector('#cs-re-sub');
    const reScore = endBox.querySelector('#cs-re-score');
    const reTimer = endBox.querySelector('#cs-re-timer');
    const reRestartBtn = endBox.querySelector('#cs-re-restart');

    function playTone(kind) {
        try {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (!Ctx) return;
            if (!state.audioCtx) state.audioCtx = new Ctx();
            const ac = state.audioCtx;
            if (ac.state === 'suspended') ac.resume();
            const t = ac.currentTime;

            const beep = (f1, f2, dur, start = 0, type = 'triangle', vol = 0.16) => {
                const osc = ac.createOscillator();
                const g = ac.createGain();
                osc.type = type;
                osc.frequency.setValueAtTime(f1, t + start);
                if (f2 !== f1) osc.frequency.exponentialRampToValueAtTime(f2, t + start + dur);
                g.gain.setValueAtTime(vol, t + start);
                g.gain.exponentialRampToValueAtTime(0.001, t + start + dur);
                osc.connect(g).connect(ac.destination);
                osc.start(t + start);
                osc.stop(t + start + dur + 0.01);
            };

            if (kind === 'hit') {
                beep(175, 58, 0.09, 0, 'sawtooth', 0.18);
            } else if (kind === 'loss') {
                beep(320, 210, 0.24, 0, 'sawtooth', 0.16);
                beep(210, 110, 0.36, 0.22, 'sawtooth', 0.18);
            } else if (kind === 'win') {
                beep(520, 520, 0.12, 0, 'triangle', 0.15);
                beep(660, 660, 0.12, 0.13, 'triangle', 0.15);
                beep(880, 880, 0.26, 0.26, 'triangle', 0.17);
            }
        } catch (_) {}
    }

    // Pastki chapdagi asl "+ 100" jon yozuvini topish
    function findRealHpElement() {
        if (state.realHpEl && document.body.contains(state.realHpEl)) return state.realHpEl;
        const vw = window.innerWidth || 0;
        const vh = window.innerHeight || 0;
        if (!vw || !vh) return null;

        const candidates = [];
        const all = document.querySelectorAll('span, div, b, strong, p');
        for (let i = 0; i < all.length; i++) {
            const el = all[i];
            if (el.children.length > 0) continue;
            if (el.closest && el.closest('[data-cs-own="1"], [data-rl-own="1"]')) continue;
            const txt = (el.textContent || '').trim();
            if (!/^\+?\s*\d{1,3}$/.test(txt)) continue;
            const r = el.getBoundingClientRect();
            if (r.width === 0 || r.height === 0) continue;
            if (r.left < vw * 0.35 && r.bottom > vh * 0.72) {
                const meta = `${el.id || ''} ${typeof el.className === 'string' ? el.className : ''}`.toLowerCase();
                candidates.push({
                    el,
                    left: r.left,
                    hasPlus: txt.includes('+'),
                    isHpNamed: /hp|health|jon/.test(meta)
                });
            }
        }
        if (!candidates.length) return null;
        candidates.sort((a, b) => {
            if (a.isHpNamed !== b.isHpNamed) return a.isHpNamed ? -1 : 1;
            if (a.hasPlus !== b.hasPlus) return a.hasPlus ? -1 : 1;
            return a.left - b.left;
        });
        const chosen = candidates[0];
        state.realHpEl = chosen.el;
        state.realHpPrefix = chosen.hasPlus ? '+ ' : '';
        return chosen.el;
    }

    function syncRealHpText() {
        const el = findRealHpElement();
        if (!el) return;
        const target = `${state.realHpPrefix}${Math.round(state.hp)}`;
        if ((el.textContent || '').trim() === target.trim()) return;
        state.isWritingHp = true;
        try {
            el.textContent = target;
        } finally {
            setTimeout(() => { state.isWritingHp = false; }, 30);
        }
    }

    function renderHUD() {
        const pct = Math.max(0, Math.min(100, (state.hp / MAX_HP) * 100));
        hpTextEl.textContent = `❤️ ${Math.round(state.hp)} • ${state.hits}/${MAX_HITS} o‘q`;
        hpFillEl.style.width = `${pct}%`;
        hpFillEl.style.background = pct > 50 ? '#4eff38' : (pct > 25 ? '#f0b93c' : '#ff4444');
        syncRealHpText();
    }

    function flashDamage() {
        vignette.classList.add('show');
        requestAnimationFrame(() => {
            setTimeout(() => vignette.classList.remove('show'), 45);
        });
        panelEl.classList.remove('shake');
        void panelEl.offsetWidth;
        panelEl.classList.add('shake');
    }

    function emitHp() {
        window.dispatchEvent(new CustomEvent('recoil:hp-change', {
            detail: { hp: state.hp, maxHp: MAX_HP, hits: state.hits, maxHits: MAX_HITS }
        }));
    }

    function endRound(result) {
        if (state.roundOver) return;
        state.roundOver = true;
        document.documentElement.setAttribute('data-cs-round-over', '1');

        if (result === 'loss') {
            state.score.loss += 1;
            reTitle.textContent = '💀 SIZ YUTQAZDINGIZ!';
            reTitle.className = 'loss';
            reSub.textContent = `${state.hits}/${MAX_HITS} o‘q tegdi • Jon tugadi`;
            try { navigator.vibrate?.([150, 70, 260]); } catch (_) {}
            playTone('loss');
        } else {
            state.score.win += 1;
            reTitle.textContent = '🏆 SIZ YUTDINGIZ!';
            reTitle.className = 'win';
            reSub.textContent = 'Raqibning joni tugadi!';
            try { navigator.vibrate?.([80, 50, 80, 50, 180]); } catch (_) {}
            playTone('win');
        }

        reScore.textContent = `Hisob: Siz ${state.score.win} — ${state.score.loss} Raqib`;
        endBox.classList.add('open');

        window.dispatchEvent(new CustomEvent('recoil:round-over', {
            detail: { result, hp: state.hp, hits: state.hits, score: { ...state.score } }
        }));

        if (state.timerId) clearInterval(state.timerId);
        state.countdown = AUTO_RESTART_SEC;
        reTimer.textContent = `O‘yin ${state.countdown} soniyadan so‘ng qayta boshlanadi...`;

        state.timerId = setInterval(() => {
            state.countdown -= 1;
            if (state.countdown <= 0) {
                restartRound();
            } else {
                reTimer.textContent = `O‘yin ${state.countdown} soniyadan so‘ng qayta boshlanadi...`;
            }
        }, 1000);
    }

    function tryReloadMagazine() {
        const vw = window.innerWidth || 0;
        const vh = window.innerHeight || 0;
        const btns = document.querySelectorAll('button, [role="button"]');
        for (let i = 0; i < btns.length; i++) {
            const b = btns[i];
            if (b.closest && b.closest('[data-cs-own="1"], [data-rl-own="1"]')) continue;
            const txt = (b.textContent || '').trim();
            if (txt !== 'R') continue;
            const r = b.getBoundingClientRect();
            if (r.width > 0 && r.left < vw * 0.35 && r.bottom > vh * 0.55) {
                b.click();
                return;
            }
        }
    }

    function restartRound() {
        if (state.timerId) {
            clearInterval(state.timerId);
            state.timerId = null;
        }
        state.roundOver = false;
        state.hp = MAX_HP;
        state.hits = 0;
        document.documentElement.removeAttribute('data-cs-round-over');
        endBox.classList.remove('open');
        renderHUD();
        emitHp();

        if (window.RecoilSurfaceFX && typeof window.RecoilSurfaceFX.clear === 'function') {
            window.RecoilSurfaceFX.clear();
        }
        tryReloadMagazine();

        window.dispatchEvent(new CustomEvent('recoil:round-restart', {
            detail: { hp: MAX_HP, maxHp: MAX_HP, hits: 0, maxHits: MAX_HITS, score: { ...state.score } }
        }));
    }

    function takeHit(count = 1, opts = {}) {
        if (state.roundOver) return;
        const inGame = document.documentElement.getAttribute('data-cs-in-game') === '1';
        if (!inGame && !opts.force) return;

        const add = Math.max(1, Number(count) || 1);
        state.hits = Math.min(MAX_HITS, state.hits + add);
        state.hp = Math.max(0, MAX_HP - state.hits * DMG_PER_HIT);

        renderHUD();
        flashDamage();
        playTone('hit');
        try { navigator.vibrate?.(65); } catch (_) {}
        emitHp();

        if (state.hp <= 0) {
            endRound('loss');
        }
    }

    function watchRealHp() {
        const obs = new MutationObserver(() => {
            if (state.isWritingHp || state.roundOver) return;
            const el = state.realHpEl;
            if (!el) return;
            const m = (el.textContent || '').trim().match(/(\d{1,3})/);
            if (!m) return;
            const extHp = Number(m[1]);
            // Faqat o'yinning o'zi jonni kamaytirganda moslash (tasodifiy 100 qayta chizishda emas)
            if (extHp < state.hp) {
                state.hp = Math.max(0, extHp);
                state.hits = Math.min(MAX_HITS, Math.round((MAX_HP - state.hp) / DMG_PER_HIT));
                renderHUD();
                flashDamage();
                playTone('hit');
                emitHp();
                if (state.hp <= 0) endRound('loss');
            }
        });
        if (document.body) {
            obs.observe(document.body, { childList: true, subtree: true, characterData: true });
        }
    }

    if (testBtn) {
        testBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            takeHit(1, { force: true });
        });
    }
    reRestartBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        restartRound();
    });

    window.addEventListener('recoil:hit', (e) => {
        const d = (e && e.detail) || {};
        if (typeof d.damage === 'number' && d.damage > 0) {
            takeHit(Math.max(1, Math.round(d.damage / DMG_PER_HIT)), { force: Boolean(d.force) });
        } else {
            takeHit(d.hits || 1, { force: Boolean(d.force) });
        }
    });
    window.addEventListener('recoil:enemy-defeated', () => endRound('win'));
    window.addEventListener('recoil:start-game', () => {
        state.hp = MAX_HP;
        state.hits = 0;
        state.roundOver = false;
        endBox.classList.remove('open');
        document.documentElement.removeAttribute('data-cs-round-over');
        setTimeout(renderHUD, 250);
    });

    function mount() {
        const fs = document.fullscreenElement;
        const root = (fs && fs.tagName !== 'VIDEO' && fs.tagName !== 'CANVAS') ? fs : document.body;
        if (!root) return;
        if (!root.contains(vignette)) root.appendChild(vignette);
        if (!root.contains(hud)) root.appendChild(hud);
        if (!root.contains(endBox)) root.appendChild(endBox);
        renderHUD();
    }

    document.addEventListener('fullscreenchange', mount);
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => { mount(); watchRealHp(); });
    } else {
        mount();
        watchRealHp();
    }

    window.RecoilHealth = {
        takeHit,
        winRound: () => endRound('win'),
        restartRound,
        resetScore: () => { state.score = { win: 0, loss: 0 }; },
        getState: () => ({
            hp: state.hp,
            maxHp: MAX_HP,
            hits: state.hits,
            maxHits: MAX_HITS,
            roundOver: state.roundOver,
            score: { ...state.score }
        })
    };
})();
