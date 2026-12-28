'use strict';

(() => {
    if (window.__recoilLangManagerV2) return;
    window.__recoilLangManagerV2 = true;

    const LANG_KEY = 'recoil_lang';

    const detectLang = () => {
        try {
            const saved = localStorage.getItem(LANG_KEY);
            if (saved === 'uz' || saved === 'en') return saved;
        } catch (_) {}
        const nav = (navigator.language || navigator.userLanguage || '').toLowerCase();
        return nav.startsWith('uz') ? 'uz' : 'en';
    };

    const st = {
        lang: detectLang(),
        isTranslating: false,
        scanScheduled: false,
        settingsScheduled: false
    };

    window.__recoilLang = st.lang;
    const tr = (uz, en) => (st.lang === 'en' ? en : uz);

    const UZ_TO_EN = {
        'otish': 'Fire',
        'boshlash': 'Start',
        "o'yinni boshlash": 'Start Game',
        "o'yin boshlash": 'Start Game',
        'davom etish': 'Continue',
        'orqaga': 'Back',
        'orqaga qaytish': 'Go Back',
        'yopish': 'Close',
        'bekor qilish': 'Cancel',
        'bekor': 'Cancel',
        'saqlash': 'Save',
        'chiqish': 'Exit',
        'tasdiqlash': 'Confirm',
        'tushunarli': 'Got it',
        'qayta boshlash': 'Restart',
        'qayta urinish': 'Retry',
        "qayta o'qlash": 'Reload',
        "o'qlash": 'Reload',
        'zaryadlash': 'Reloading',
        'tiklash': 'Reset',
        'nusxalash': 'Copy',
        'nusxalandi': 'Copied',
        'bosh menyu': 'Main Menu',
        'sozlamalar': 'Settings',
        'qurol sozlamalari': 'Weapon Settings',
        "do'kon": 'Shop',
        'til': 'Language',
        'yuklanmoqda...': 'Loading...',
        'yuklanmoqda': 'Loading',
        'ruxsat berish': 'Allow',
        'ruxsat bering': 'Allow',
        'ruxsat': 'Permission',
        'majburiy': 'Required',
        'kompas': 'Compass',
        'kompas majburiy': 'Compass required',
        'kompas ruxsati majburiy': 'Compass permission required',
        'kompas topilmadi': 'Compass not found',
        'kompasga ruxsat bering': 'Allow compass access',
        'kompassiz davom etish': 'Continue without compass',
        'kameraga ruxsat bering': 'Allow camera access',
        'kamera ruxsati majburiy': 'Camera permission required',
        'kamera ochilmadi': 'Camera failed to start',
        'lokatsiyaga ruxsat bering': 'Allow location access',
        "gps signal yo'q": 'No GPS signal',
        "signal yo'q": 'No signal',
        "yakka o'yin": 'Singleplayer',
        'yakka tartib': 'Singleplayer',
        'yakka': 'Solo',
        "botlarga qarshi": 'vs Bots',
        "botlar bilan": 'With Bots',
        "do'stlar bilan": 'With Friends',
        "ko'p o'yinchili": 'Multiplayer',
        'multiplayer': 'Multiplayer',
        "o'yinchilar": 'Players',
        "o'yinchi": 'Player',
        'xona yaratish': 'Create Room',
        "xonaga qo'shilish": 'Join Room',
        "qo'shilish": 'Join',
        'xona kodi': 'Room Code',
        'kod': 'Code',
        'kodni kiriting': 'Enter code',
        'selfi': 'Selfie',
        'selfi olish': 'Take Selfie',
        'selfi yuklash': 'Upload Selfie',
        'selfi joylash': 'Add Selfie',
        'rasm yuklash': 'Upload Photo',
        'rasm tanlash': 'Choose Photo',
        'rasm olish': 'Take Photo',
        'galereyadan': 'From Gallery',
        'kamera orqali': 'From Camera',
        'ismingiz': 'Your name',
        'ismingizni kiriting': 'Enter your name',
        'rejim': 'Mode',
        'jamoa': 'Team',
        'jon': 'HP',
        'ochko': 'Score',
        'ball': 'Score',
        'rekord': 'Best',
        'daraja': 'Level',
        'bosqich': 'Stage',
        "o'ldirish": 'Kills',
        'vaqt': 'Time',
        'masofa': 'Distance',
        'nishon': 'Target',
        'nishonlar': 'Targets',
        'qurol': 'Weapon',
        'qurollar': 'Weapons',
        'miltiq': 'Rifle',
        "to'pponcha": 'Pistol',
        'model yuklash': 'Load Model',
        'ovoz': 'Sound',
        'ovozi': 'Sound',
        'grafika': 'Graphics',
        'sifat': 'Quality',
        'sezgirlik': 'Sensitivity',
        'masshtab': 'Scale',
        "o'lcham": 'Size',
        'joylashuv': 'Position',
        'balandlik': 'Height',
        'burish': 'Rotation',
        'aylantirish': 'Rotate',
        'stvol uchi': 'Muzzle',
        'avto stvol': 'Auto Muzzle',
        'yoqish': 'On',
        "o'chirish": 'Off',
        'tayyor': 'Ready',
        'kutmoqda...': 'Waiting...',
        'kutmoqda': 'Waiting',
        "g'alaba": 'Victory',
        "mag'lubiyat": 'Defeat',
        "o'yin tugadi": 'Game Over',
        'yangi': 'New',
        'narx': 'Price',
        'sotib olish': 'Buy',
        'tanlash': 'Select',
        'tanlangan': 'Selected',
        'xato': 'Error',
        'sh': 'N',
        'shq': 'E',
        'j': 'S',
        "g'": 'W'
    };

    const UZ_REGEX_RULES = [
        [/(\d+\s*\/\s*\d+)\s*o'q\b/gi, '$1 ammo'],
        [/gps\s+signal\s+yo'q/gi, 'No GPS signal'],
        [/signal\s+yo'q/gi, 'No signal'],
        [/kompas\s+ruxsati?\s+majburiy/gi, 'Compass permission required'],
        [/kompas\s+majburiy/gi, 'Compass required'],
        [/kompas\s+topilmadi/gi, 'Compass not found'],
        [/kompasga\s+ruxsat\s+bering/gi, 'Allow compass access'],
        [/kompassiz\s+davom\s+etish/gi, 'Continue without compass'],
        [/kameraga\s+ruxsat\s+bering/gi, 'Allow camera access'],
        [/kamera\s+ruxsati?\s+majburiy/gi, 'Camera permission required'],
        [/kamera\s+ochilmadi/gi, 'Camera failed to start'],
        [/lokatsiyaga\s+ruxsat\s+bering/gi, 'Allow location access'],
        [/o'yinni\s+boshlash/gi, 'Start Game'],
        [/o'yin\s+boshlash/gi, 'Start Game'],
        [/qayta\s+o'qlash/gi, 'Reload'],
        [/qayta\s+boshlash/gi, 'Restart'],
        [/qayta\s+urinish/gi, 'Retry'],
        [/davom\s+etish/gi, 'Continue'],
        [/bekor\s+qilish/gi, 'Cancel'],
        [/orqaga\s+qaytish/gi, 'Go back'],
        [/qurol\s+sozlamalari/gi, 'Weapon Settings'],
        [/bosh\s+menyu/gi, 'Main Menu'],
        [/yakka\s+o'yin/gi, 'Singleplayer'],
        [/ko'p\s+o'yinchili/gi, 'Multiplayer'],
        [/botlarga\s+qarshi/gi, 'vs Bots'],
        [/do'stlar\s+bilan/gi, 'With Friends'],
        [/xona\s+yaratish/gi, 'Create Room'],
        [/xonaga\s+qo'shilish/gi, 'Join Room'],
        [/xona\s+kodi/gi, 'Room Code'],
        [/kodni\s+kiriting/gi, 'Enter code'],
        [/selfi\s+yuklash/gi, 'Upload Selfie'],
        [/selfi\s+olish/gi, 'Take Selfie'],
        [/selfi\s+joylash/gi, 'Add Selfie'],
        [/rasm\s+yuklash/gi, 'Upload Photo'],
        [/rasm\s+tanlash/gi, 'Choose Photo'],
        [/rasm\s+olish/gi, 'Take Photo'],
        [/ismingizni\s+kiriting/gi, 'Enter your name'],
        [/ruxsat\s+beri(sh|ng)/gi, 'Allow'],
        [/sotib\s+olish/gi, 'Buy'],
        [/model\s+yuklash/gi, 'Load Model'],
        [/stvol\s+uchi/gi, 'Muzzle'],
        [/(\d+°\s*)SHQ\b/g, '$1E'],
        [/(\d+°\s*)SH\b/g, '$1N'],
        [/(\d+°\s*)J\b/g, '$1S'],
        [/(\d+°\s*)G'/g, '$1W'],
        [/(\d+)\s*soniya\b/gi, '$1 s'],
        [/(\d+)\s*daqiqa\b/gi, '$1 min'],
        [/(\d+)\s*metr\b/gi, '$1 m'],
        [/(^|[^a-zA-Z'])o'q(?=$|[^a-zA-Z'])/gi, '$1ammo']
    ];

    const normalizeUz = (s) => s.replace(/[\u2018\u2019\u02BB\u02BC\u00B4\u02B9\u2032`]/g, "'").replace(/\s+/g, ' ').trim();
    const matchCase = (orig, out) => {
        const t = orig.trim();
        return (t.length >= 2 && t === t.toUpperCase() && t !== t.toLowerCase()) ? out.toUpperCase() : out;
    };

    function splitDecor(raw) {
        const leadWs = (raw.match(/^\s*/) || [''])[0];
        const trailWs = (raw.match(/\s*$/) || [''])[0];
        const mid = raw.trim();
        if (!mid) return { lead: raw, core: '', trail: '' };

        const leadSym = (mid.match(/^[^A-Za-z0-9\u00C0-\u024F\u0400-\u04FF]+/) || [''])[0];
        const rest = mid.slice(leadSym.length);
        const trailSym = (rest.match(/[^A-Za-z0-9\u00C0-\u024F\u0400-\u04FF'\u2018\u2019\u02BB\u02BC`.!?…]+$/) || [''])[0];
        const core = trailSym ? rest.slice(0, rest.length - trailSym.length) : rest;
        return { lead: leadWs + leadSym, core, trail: trailSym + trailWs };
    }

    const origTextMap = new WeakMap();
    const lastTransMap = new WeakMap();
    const origAttrMap = new WeakMap();
    const lastAttrMap = new WeakMap();
    const origValMap = new WeakMap();
    const lastValMap = new WeakMap();
    const ATTRS = ['placeholder', 'title', 'aria-label'];
    const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'CODE', 'PRE', 'SVG', 'PATH', 'CIRCLE']);
    const dirtyNodes = new Set();

    function translateText(raw) {
        if (!raw || !raw.trim()) return raw;
        const parts = splitDecor(raw);
        if (!parts.core) return raw;

        const norm = normalizeUz(parts.core);
        const lo = norm.toLowerCase();

        if (Object.prototype.hasOwnProperty.call(UZ_TO_EN, lo)) {
            return parts.lead + matchCase(parts.core, UZ_TO_EN[lo]) + parts.trail;
        }

        let out = norm;
        for (let i = 0; i < UZ_REGEX_RULES.length; i++) {
            out = out.replace(UZ_REGEX_RULES[i][0], UZ_REGEX_RULES[i][1]);
        }
        return out !== norm ? (parts.lead + out + parts.trail) : raw;
    }

    function shouldSkip(el) {
        if (!el || el.nodeType !== 1) return true;
        if (SKIP_TAGS.has(el.tagName)) return true;
        return !!el.closest('[data-lm-own="1"], [data-tu-own-i18n="1"], #lm-corner-switch, #lm-settings-row, #tu-mp-back-btn, #tu-reload-lbl');
    }

    function processTextNode(node) {
        if (!node || node.nodeType !== 3 || shouldSkip(node.parentElement)) return;
        if (st.lang === 'uz') {
            if (origTextMap.has(node)) {
                const orig = origTextMap.get(node);
                if (node.nodeValue !== orig) node.nodeValue = orig;
                lastTransMap.delete(node);
            }
            return;
        }
        const cur = node.nodeValue;
        if (!cur || !cur.trim() || lastTransMap.get(node) === cur) return;
        origTextMap.set(node, cur);
        const next = translateText(cur);
        if (next !== cur) {
            lastTransMap.set(node, next);
            node.nodeValue = next;
        }
    }

    function processElement(el) {
        if (shouldSkip(el)) return;

        if (el.tagName === 'INPUT' && (el.type === 'button' || el.type === 'submit')) {
            if (st.lang === 'uz') {
                if (origValMap.has(el)) {
                    const orig = origValMap.get(el);
                    if (el.value !== orig) el.value = orig;
                    lastValMap.delete(el);
                }
            } else {
                const cur = el.value || '';
                if (cur.trim() && lastValMap.get(el) !== cur) {
                    origValMap.set(el, cur);
                    const next = translateText(cur);
                    if (next !== cur) {
                        lastValMap.set(el, next);
                        el.value = next;
                    }
                }
            }
        }

        let origObj = origAttrMap.get(el);
        let lastObj = lastAttrMap.get(el);
        for (let i = 0; i < ATTRS.length; i++) {
            const a = ATTRS[i];
            if (!el.hasAttribute(a)) continue;
            if (st.lang === 'uz') {
                if (origObj && Object.prototype.hasOwnProperty.call(origObj, a)) {
                    if (el.getAttribute(a) !== origObj[a]) el.setAttribute(a, origObj[a]);
                    if (lastObj) delete lastObj[a];
                }
                continue;
            }
            const cur = el.getAttribute(a) || '';
            if (!cur.trim() || (lastObj && lastObj[a] === cur)) continue;
            if (!origObj) { origObj = {}; origAttrMap.set(el, origObj); }
            if (!lastObj) { lastObj = {}; lastAttrMap.set(el, lastObj); }
            origObj[a] = cur;
            const next = translateText(cur);
            if (next !== cur) {
                lastObj[a] = next;
                el.setAttribute(a, next);
            }
        }
    }

    function scanSubtree(root) {
        if (!root || !root.isConnected) return;
        if (root.nodeType === 3) { processTextNode(root); return; }
        if (root.nodeType !== 1 || shouldSkip(root)) return;
        processElement(root);
        const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, null, false);
        let n;
        while ((n = w.nextNode())) {
            if (n.nodeType === 3) processTextNode(n);
            else if (n.nodeType === 1) processElement(n);
        }
    }
    function injectStyles() {
        if (document.getElementById('lm-lang-style')) return;
        const css = document.createElement('style');
        css.id = 'lm-lang-style';
        css.textContent = `
            #tu-lang-switch { display: none !important; }
            #lm-corner-switch {
                position: fixed !important;
                top: max(10px, env(safe-area-inset-top)) !important;
                right: max(10px, env(safe-area-inset-right)) !important;
                z-index: 2147483645 !important;
                display: inline-flex !important;
                align-items: center !important;
                gap: 2px !important;
                padding: 3px !important;
                border-radius: 999px !important;
                background: rgba(14, 18, 14, 0.90) !important;
                border: 1px solid rgba(255, 255, 255, 0.30) !important;
                backdrop-filter: blur(6px) !important;
                box-shadow: 0 2px 10px rgba(0, 0, 0, 0.45) !important;
                pointer-events: auto !important;
            }
            html[data-cs-in-game="1"] #lm-corner-switch {
                display: none !important;
                visibility: hidden !important;
                pointer-events: none !important;
            }
            #lm-corner-switch button, #lm-settings-row button {
                border: 0 !important;
                background: transparent !important;
                color: rgba(238, 244, 230, 0.80) !important;
                font: 700 12px/1 system-ui, sans-serif !important;
                letter-spacing: 0.4px !important;
                padding: 7px 11px !important;
                border-radius: 999px !important;
                cursor: pointer !important;
                pointer-events: auto !important;
                touch-action: manipulation !important;
            }
            #lm-corner-switch button.active, #lm-settings-row button.active {
                background: #7dff66 !important;
                color: #0b1409 !important;
            }
            #lm-settings-row {
                display: flex !important;
                align-items: center !important;
                justify-content: space-between !important;
                gap: 10px !important;
                width: 100% !important;
                flex-shrink: 0 !important;
                position: relative !important;
                z-index: 5 !important;
                box-sizing: border-box !important;
                margin: 8px 0 10px !important;
                padding: 9px 12px !important;
                border-radius: 10px !important;
                background: rgba(18, 24, 18, 0.94) !important;
                border: 1px solid rgba(125, 255, 102, 0.40) !important;
                pointer-events: auto !important;
            }
            #lm-settings-row .lm-lbl {
                color: #eef4e6 !important;
                font: 700 13px/1.2 system-ui, sans-serif !important;
            }
            #lm-settings-row .lm-btns {
                display: inline-flex !important;
                gap: 2px !important;
                padding: 2px !important;
                border-radius: 999px !important;
                background: rgba(0, 0, 0, 0.45) !important;
                border: 1px solid rgba(255, 255, 255, 0.22) !important;
            }
        `;
        document.head.appendChild(css);
    }

    function createSwitchButtons(container) {
        container.innerHTML = '<button type="button" data-lang="uz">UZ</button><button type="button" data-lang="en">EN</button>';
        container.querySelectorAll('button').forEach((btn) => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                applyLanguage(btn.dataset.lang);
            });
        });
    }

    const cornerSwitch = document.createElement('div');
    cornerSwitch.id = 'lm-corner-switch';
    cornerSwitch.dataset.lmOwn = '1';
    createSwitchButtons(cornerSwitch);

    const settingsRow = document.createElement('div');
    settingsRow.id = 'lm-settings-row';
    settingsRow.dataset.lmOwn = '1';
    settingsRow.innerHTML = '<span class="lm-lbl">Til / Language</span><div class="lm-btns"></div>';
    createSwitchButtons(settingsRow.querySelector('.lm-btns'));

    function syncActiveButtons() {
        [cornerSwitch, settingsRow].forEach((wrap) => {
            wrap.querySelectorAll('button').forEach((btn) => {
                btn.classList.toggle('active', btn.dataset.lang === st.lang);
            });
        });
    }

    function mountCornerSwitch() {
        const fs = document.fullscreenElement;
        const root = (fs && fs.tagName !== 'VIDEO' && fs.tagName !== 'CANVAS') ? fs : document.body;
        if (root && !root.contains(cornerSwitch)) root.appendChild(cornerSwitch);
    }

    function hasCameraRoot(el) {
        if (el.querySelector('#camera-feed')) return true;
        const cs = el.querySelectorAll('canvas');
        for (let i = 0; i < cs.length; i++) {
            const r = cs[i].getBoundingClientRect();
            if (r.width >= window.innerWidth * 0.6 && r.height >= window.innerHeight * 0.6) return true;
        }
        return false;
    }

    function findSettingsPanel() {
        const direct = document.querySelector('#settings-modal, #settings-panel, #cs-settings, #settings, .settings-modal, .settings-panel');
        if (direct && !hasCameraRoot(direct)) return direct;

        const anchor = document.querySelector('#s-scale, #btn-auto-muzzle, #glb-file-input');
        if (anchor) {
            let cur = anchor.parentElement;
            let best = cur;
            while (cur && cur !== document.body && cur !== document.documentElement) {
                if (hasCameraRoot(cur)) break;
                best = cur;
                const cs = getComputedStyle(cur);
                if (cs.position === 'fixed' || cs.position === 'absolute') break;
                cur = cur.parentElement;
            }
            if (best && best !== document.body) return best;
        }

        const nodes = document.querySelectorAll('div, section, form');
        for (let i = 0; i < nodes.length; i++) {
            const el = nodes[i];
            if (shouldSkip(el) || hasCameraRoot(el)) continue;
            const cs = getComputedStyle(el);
            if (cs.display === 'none' || cs.visibility === 'hidden') continue;
            const txt = (el.textContent || '').toLowerCase();
            const isSet = txt.includes('sozlama') || txt.includes('settings') || txt.includes('masshtab') || txt.includes('stvol');
            if (isSet && el.querySelector('input, select') && (cs.position === 'fixed' || cs.position === 'absolute')) {
                return el;
            }
        }
        return null;
    }

    function ensureSettingsRow() {
        st.settingsScheduled = false;
        const panel = findSettingsPanel();
        if (!panel || panel.contains(settingsRow)) return;
        const header = panel.querySelector(':scope > h1, :scope > h2, :scope > h3, :scope > h4, :scope > .header, :scope > .title');
        if (header && header.nextSibling) panel.insertBefore(settingsRow, header.nextSibling);
        else panel.insertBefore(settingsRow, panel.firstChild);
        syncActiveButtons();
    }

    function scheduleSettingsCheck() {
        if (st.settingsScheduled) return;
        st.settingsScheduled = true;
        requestAnimationFrame(ensureSettingsRow);
    }

    function applyLanguage(lang) {
        st.lang = lang === 'en' ? 'en' : 'uz';
        window.__recoilLang = st.lang;
        document.documentElement.lang = st.lang;
        try { localStorage.setItem(LANG_KEY, st.lang); } catch (_) {}

        syncActiveButtons();

        const skipBtn = document.getElementById('tu-skip-compass');
        if (skipBtn) skipBtn.textContent = tr('Kompassiz davom etish', 'Continue without compass');

        try {
            window.dispatchEvent(new CustomEvent('recoil:langchange', { detail: { lang: st.lang } }));
        } catch (_) {}

        if (st.isTranslating) return;
        st.isTranslating = true;
        try {
            scanSubtree(document.body);
        } finally {
            st.isTranslating = false;
        }
    }

    function flushDirty() {
        st.scanScheduled = false;
        if (st.lang !== 'en' || st.isTranslating) {
            dirtyNodes.clear();
            return;
        }
        st.isTranslating = true;
        try {
            dirtyNodes.forEach((n) => scanSubtree(n));
        } finally {
            dirtyNodes.clear();
            st.isTranslating = false;
        }
    }

    function init() {
        injectStyles();
        const oldSwitch = document.getElementById('tu-lang-switch');
        if (oldSwitch) oldSwitch.remove();

        mountCornerSwitch();
        ensureSettingsRow();
        applyLanguage(st.lang);

        document.addEventListener('fullscreenchange', () => {
            mountCornerSwitch();
            scheduleSettingsCheck();
        });

        document.addEventListener('click', () => {
            setTimeout(ensureSettingsRow, 60);
            setTimeout(ensureSettingsRow, 220);
            setTimeout(ensureSettingsRow, 600);
        }, { passive: true });

        const obs = new MutationObserver((mutations) => {
            let needSettings = false;
            for (let i = 0; i < mutations.length; i++) {
                const m = mutations[i];
                if (m.type === 'characterData') {
                    if (st.lang === 'en' && !st.isTranslating) dirtyNodes.add(m.target);
                } else if (m.type === 'childList') {
                    if (m.addedNodes.length > 0) needSettings = true;
                    if (st.lang === 'en' && !st.isTranslating) {
                        for (let j = 0; j < m.addedNodes.length; j++) {
                            dirtyNodes.add(m.addedNodes[j]);
                        }
                    }
                } else if (m.type === 'attributes') {
                    needSettings = true;
                }
            }
            if (needSettings) scheduleSettingsCheck();
            if (dirtyNodes.size > 0 && !st.scanScheduled) {
                st.scanScheduled = true;
                requestAnimationFrame(flushDirty);
            }
        });
        obs.observe(document.body, {
            childList: true,
            subtree: true,
            characterData: true,
            attributes: true,
            attributeFilter: ['style', 'class']
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
