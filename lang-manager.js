'use strict';

(() => {
    if (window.__recoilLangManagerV3) return;
    window.__recoilLangManagerV3 = true;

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
        'o\'t ochish': 'Fire',
        'boshlash': 'Start',
        "o'yinni boshlash": 'Start Game',
        "o'yin boshlash": 'Start Game',
        'yangi o\'yin': 'New Game',
        'davom etish': 'Continue',
        'o\'yinni davom ettirish': 'Resume Game',
        'tanaffus': 'Pause',
        'orqaga': 'Back',
        'orqaga qaytish': 'Go Back',
        'yopish': 'Close',
        'bekor qilish': 'Cancel',
        'bekor': 'Cancel',
        'saqlash': 'Save',
        'chiqish': 'Exit',
        'o\'yindan chiqish': 'Exit Game',
        'tasdiqlash': 'Confirm',
        'tushunarli': 'Got it',
        'ha': 'Yes',
        'yo\'q': 'No',
        'qayta boshlash': 'Restart',
        'qayta urinish': 'Retry',
        'qayta yuklash': 'Reload',
        "qayta o'qlash": 'Reload',
        "o'qlash": 'Reload',
        'zaryadlash': 'Reloading',
        'zaryadlanmoqda': 'Reloading',
        'o\'qlar tugadi': 'Out of ammo',
        'tiklash': 'Reset',
        'tozalash': 'Clear',
        'nusxalash': 'Copy',
        'nusxalandi': 'Copied',
        'ulashish': 'Share',
        'yuborish': 'Send',
        'bosh menyu': 'Main Menu',
        'menyu': 'Menu',
        'sozlamalar': 'Settings',
        'qurol sozlamalari': 'Weapon Settings',
        'o\'yin sozlamalari': 'Game Settings',
        "do'kon": 'Shop',
        'til': 'Language',
        'yordam': 'Help',
        'qoidalar': 'Rules',
        'haqida': 'About',
        'yuklanmoqda...': 'Loading...',
        'yuklanmoqda': 'Loading',
        'ulanmoqda...': 'Connecting...',
        'ulanmoqda': 'Connecting',
        'ulandi': 'Connected',
        'uzildi': 'Disconnected',
        'ruxsat berish': 'Allow',
        'ruxsat bering': 'Allow',
        'ruxsat berilmadi': 'Permission denied',
        'ruxsat berilmagan': 'Permission denied',
        'ruxsat': 'Permission',
        'majburiy': 'Required',
        'diqqat': 'Notice',
        'ogohlantirish': 'Warning',
        'kompas': 'Compass',
        'kompas majburiy': 'Compass required',
        'kompas ruxsati majburiy': 'Compass permission required',
        'kompas topilmadi': 'Compass not found',
        'kompasga ruxsat bering': 'Allow compass access',
        'kompassiz davom etish': 'Continue without compass',
        'kamera': 'Camera',
        'kameraga ruxsat bering': 'Allow camera access',
        'kamera ruxsati majburiy': 'Camera permission required',
        'kamera ochilmadi': 'Camera failed to start',
        'lokatsiya': 'Location',
        'joylashuv': 'Location',
        'lokatsiyaga ruxsat bering': 'Allow location access',
        'joylashuv aniqlanmoqda...': 'Getting location...',
        'joylashuv aniqlanmoqda': 'Getting location',
        "gps signal yo'q": 'No GPS signal',
        "signal yo'q": 'No signal',
        'internet yo\'q': 'No internet',
        'internetga ulanmagan': 'No internet connection',
        "yakka o'yin": 'Singleplayer',
        'yakka tartib': 'Singleplayer',
        'yakka': 'Solo',
        "botlarga qarshi": 'vs Bots',
        "botlar bilan": 'With Bots',
        "do'stlar bilan": 'With Friends',
        "ko'p o'yinchili": 'Multiplayer',
        'multiplayer': 'Multiplayer',
        'o\'yin rejimi': 'Game Mode',
        'rejimni tanlang': 'Select Mode',
        "o'yinchilar": 'Players',
        "o'yinchi": 'Player',
        'dushmanlar': 'Enemies',
        'dushman': 'Enemy',
        'xona yaratish': 'Create Room',
        "xonaga qo'shilish": 'Join Room',
        'xona topilmadi': 'Room not found',
        'xona yaratildi': 'Room created',
        "qo'shilish": 'Join',
        'xona kodi': 'Room Code',
        'xona': 'Room',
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
        'o\'yinchi nomi': 'Player Name',
        'rejim': 'Mode',
        'jamoa': 'Team',
        'jon': 'HP',
        'salomatlik': 'Health',
        'ochko': 'Score',
        'ball': 'Score',
        'rekord': 'Best',
        'daraja': 'Level',
        'bosqich': 'Stage',
        "o'ldirish": 'Kills',
        'vaqt': 'Time',
        'masofa': 'Distance',
        'tezlik': 'Speed',
        'aniqlik': 'Accuracy',
        'nishon': 'Target',
        'nishonlar': 'Targets',
        'o\'q': 'Ammo',
        'jami': 'Total',
        'qolgan': 'Left',
        'sarflangan': 'Used',
        'magazin': 'Magazine',
        'qurol': 'Weapon',
        'qurollar': 'Weapons',
        'qurol almashtirish': 'Switch Weapon',
        'miltiq': 'Rifle',
        "to'pponcha": 'Pistol',
        'model yuklash': 'Load Model',
        'ovoz': 'Sound',
        'ovozi': 'Sound',
        'ovoz effektlari': 'Sound Effects',
        'musiqa': 'Music',
        'tebranish': 'Vibration',
        'grafika': 'Graphics',
        'grafika sifati': 'Graphics Quality',
        'sifat': 'Quality',
        'past': 'Low',
        'o\'rta': 'Medium',
        'yuqori': 'High',
        'sezgirlik': 'Sensitivity',
        'masshtab': 'Scale',
        "o'lcham": 'Size',
        'balandlik': 'Height',
        'burish': 'Rotation',
        'aylantirish': 'Rotate',
        'stvol uchi': 'Muzzle',
        'avto stvol': 'Auto Muzzle',
        'avto': 'Auto',
        'to\'liq ekran': 'Fullscreen',
        'yoqish': 'On',
        'yoqilgan': 'On',
        "o'chirish": 'Off',
        'o\'chirilgan': 'Off',
        'tayyor': 'Ready',
        'kutmoqda...': 'Waiting...',
        'kutmoqda': 'Waiting',
        'kuting...': 'Please wait...',
        'kuting': 'Wait',
        "g'alaba": 'Victory',
        'yutdingiz': 'You Win',
        "mag'lubiyat": 'Defeat',
        'yutqazdingiz': 'You Lose',
        "o'yin tugadi": 'Game Over',
        'yangi': 'New',
        'bepul': 'Free',
        'narx': 'Price',
        'pul': 'Money',
        'tanga': 'Coins',
        'sotib olish': 'Buy',
        'sotib olindi': 'Purchased',
        'jihozlash': 'Equip',
        'jihozlangan': 'Equipped',
        'tanlash': 'Select',
        'tanlang': 'Select',
        'tanlangan': 'Selected',
        'qulflangan': 'Locked',
        'reklama': 'Ad',
        'reklama ko\'rish': 'Watch Ad',
        'xato': 'Error',
        'muvaffaqiyatli': 'Success',
        'sh': 'N',
        'shq': 'E',
        'j': 'S',
        "g'": 'W',
        'sh-shq': 'NE',
        "sh-g'": 'NW',
        'shg\'': 'NW',
        'j-shq': 'SE',
        'jsh': 'SE',
        "j-g'": 'SW',
        'jg\'': 'SW',
        'shimol': 'North',
        'janub': 'South',
        'sharq': 'East',
        "g'arb": 'West',
        'shimoli-sharq': 'NE',
        "shimoli-g'arb": 'NW',
        'janubi-sharq': 'SE',
        "janubi-g'arb": 'SW'
    };
    const UZ_REGEX_RULES = [
        [/(\d+\s*\/\s*\d+)\s*o'?q(?=$|[^a-zA-Z'])/gi, '$1 ammo'],
        [/gps\s+signal\s+yo'q/gi, 'No GPS signal'],
        [/signal\s+yo'q/gi, 'No signal'],
        [/internetga\s+ulanmagan/gi, 'No internet connection'],
        [/internet\s+yo'q/gi, 'No internet'],
        [/kompas\s+ruxsati?\s+majburiy/gi, 'Compass permission required'],
        [/kompas\s+majburiy/gi, 'Compass required'],
        [/kompas\s+topilmadi/gi, 'Compass not found'],
        [/kompasga\s+ruxsat\s+berin?g/gi, 'Allow compass access'],
        [/kompassiz\s+davom\s+etish/gi, 'Continue without compass'],
        [/kameraga\s+ruxsat\s+berin?g/gi, 'Allow camera access'],
        [/kamera\s+ruxsati?\s+majburiy/gi, 'Camera permission required'],
        [/kamera\s+ochilmadi/gi, 'Camera failed to start'],
        [/lokatsiyaga\s+ruxsat\s+berin?g/gi, 'Allow location access'],
        [/joylashuv\s+aniqlanmoqda/gi, 'Getting location'],
        [/ruxsat\s+berilma(gan|di)/gi, 'Permission denied'],
        [/o'yinni\s+boshlash\s+uchun\s+bosing/gi, 'Tap to start game'],
        [/o'yinni\s+davom\s+ettirish/gi, 'Resume Game'],
        [/o'yinni\s+boshlash/gi, 'Start Game'],
        [/o'yin\s+boshlash/gi, 'Start Game'],
        [/o'yindan\s+chiqish/gi, 'Exit Game'],
        [/yangi\s+o'yin/gi, 'New Game'],
        [/o'yin\s+tugadi/gi, 'Game Over'],
        [/o'yin\s+rejimi/gi, 'Game Mode'],
        [/o'qlar\s+tugadi/gi, 'Out of ammo'],
        [/qayta\s+o'qlash/gi, 'Reload'],
        [/qayta\s+yuklash/gi, 'Reload'],
        [/qayta\s+boshlash/gi, 'Restart'],
        [/qayta\s+urinish/gi, 'Retry'],
        [/davom\s+etish/gi, 'Continue'],
        [/bekor\s+qilish/gi, 'Cancel'],
        [/orqaga\s+qaytish/gi, 'Go back'],
        [/qurol\s+sozlamalari/gi, 'Weapon Settings'],
        [/qurol\s+almashtirish/gi, 'Switch Weapon'],
        [/bosh\s+menyu/gi, 'Main Menu'],
        [/yakka\s+o'yin/gi, 'Singleplayer'],
        [/ko'p\s+o'yinchili/gi, 'Multiplayer'],
        [/botlarga\s+qarshi/gi, 'vs Bots'],
        [/do'stlar\s+bilan/gi, 'With Friends'],
        [/xona\s+yaratildi/gi, 'Room created'],
        [/xona\s+topilmadi/gi, 'Room not found'],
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
        [/o'yinchi\s+nomi/gi, 'Player Name'],
        [/ruxsat\s+beri(sh|ng)/gi, 'Allow'],
        [/sotib\s+olish/gi, 'Buy'],
        [/sotib\s+olindi/gi, 'Purchased'],
        [/reklama\s+ko'ri(sh|ng)/gi, 'Watch Ad'],
        [/model\s+yuklash/gi, 'Load Model'],
        [/to'liq\s+ekran/gi, 'Fullscreen'],
        [/stvol\s+uchi/gi, 'Muzzle'],
        [/ovoz\s+effektlari/gi, 'Sound Effects'],
        [/grafika\s+sifati/gi, 'Graphics Quality'],
        [/tugmani\s+bosing/gi, 'tap the button'],
        [/mavjud\s+emas/gi, 'unavailable'],
        [/(\d+°\s*)SH-SHQ\b/g, '$1NE'],
        [/(\d+°\s*)SH-G'/g, '$1NW'],
        [/(\d+°\s*)J-SHQ\b/g, '$1SE'],
        [/(\d+°\s*)J-G'/g, '$1SW'],
        [/(\d+°\s*)SHQ\b/g, '$1E'],
        [/(\d+°\s*)SH\b/g, '$1N'],
        [/(\d+°\s*)J\b/g, '$1S'],
        [/(\d+°\s*)G'/g, '$1W'],
        [/(\d+)\s*soniya\b/gi, '$1 s'],
        [/(\d+)\s*daqiqa\b/gi, '$1 min'],
        [/(\d+)\s*metr\b/gi, '$1 m'],
        [/(\d+)\s*(dona|ta)\b/gi, '$1 pcs']
    ];

    const UZ_WORDS = {
        "o'q": 'ammo', "o'qlar": 'ammo', "o'yin": 'game', "o'yinni": 'game',
        "o'yinchi": 'player', "o'yinchilar": 'players', "do'st": 'friend',
        "do'stlar": 'friends', "do'kon": 'shop', 'qurol': 'weapon',
        'qurollar': 'weapons', 'magazin': 'mag', 'nishon': 'target',
        'nishonlar': 'targets', 'dushman': 'enemy', 'dushmanlar': 'enemies',
        'kompas': 'compass', 'kompassiz': 'without compass', 'kamera': 'camera',
        'ruxsat': 'permission', 'majburiy': 'required', 'xona': 'room',
        'kod': 'code', 'kodi': 'code', 'selfi': 'selfie', 'rasm': 'photo',
        'ism': 'name', 'ismingiz': 'your name', 'jamoa': 'team', 'ovoz': 'sound',
        'grafika': 'graphics', 'sifat': 'quality', 'tezlik': 'speed',
        'masofa': 'distance', 'balandlik': 'height', 'aniqlik': 'accuracy',
        'vaqt': 'time', 'soniya': 'sec', 'daqiqa': 'min', 'metr': 'm',
        'ball': 'score', 'ochko': 'score', 'rekord': 'best', 'tanga': 'coins',
        'pul': 'money', 'narx': 'price', 'bepul': 'free', 'yangi': 'new',
        'eski': 'old', 'katta': 'large', 'kichik': 'small', 'past': 'low',
        'tepa': 'top', 'chap': 'left', "o'ng": 'right', "o'rta": 'medium',
        'yoqilgan': 'on', "o'chirilgan": 'off', 'tayyor': 'ready', "yo'q": 'none',
        'bor': 'yes', 'kerak': 'needed', 'bosing': 'tap', 'tanlang': 'select',
        'tanlash': 'select', 'tanlangan': 'selected', 'kiriting': 'enter',
        'kuting': 'wait', 'kutmoqda': 'waiting', 'yuklanmoqda': 'loading',
        'ulanmoqda': 'connecting', 'aniqlanmoqda': 'detecting', 'sarflangan': 'used',
        'sarf': 'used', 'qolgan': 'left', 'qoldi': 'left', 'jami': 'total',
        'boshlash': 'start', 'davom': 'continue', 'orqaga': 'back',
        'keyingi': 'next', 'oldingi': 'prev', 'chiqish': 'exit', 'saqlash': 'save',
        'yopish': 'close', 'bekor': 'cancel', 'tozalash': 'clear', 'tiklash': 'reset',
        'almashtirish': 'switch', "o'rnatish": 'install', 'olish': 'get',
        'sotib': 'buy', "ko'rish": 'watch', 'topilmadi': 'not found',
        'tugadi': 'finished', 'ochilmadi': 'failed', 'ishlamayapti': 'not working',
        'xato': 'error', 'muvaffaqiyatli': 'success', 'tasdiqlash': 'confirm',
        'sozlamalar': 'settings', 'menyu': 'menu', 'reklama': 'ad',
        'rejim': 'mode', 'holat': 'status', 'sezgirlik': 'sensitivity',
        'masshtab': 'scale', 'burish': 'rotation', 'stvol': 'muzzle',
        'avto': 'auto', 'tushunarli': 'ok', 'diqqat': 'notice',
        'ogohlantirish': 'warning', 'ekran': 'screen', 'telefon': 'phone',
        'qurilma': 'device', 'sensor': 'sensor', 'giroskop': 'gyro',
        'lokatsiya': 'location', 'joylashuv': 'location', 'xarita': 'map',
        'radar': 'radar', 'tugma': 'button', 'tugmani': 'button',
        'uchun': 'for', 'bilan': 'with', 'yoki': 'or', 'qayta': 'retry',
        'barchasi': 'all', 'yordam': 'help', 'qoidalar': 'rules',
        'daraja': 'level', 'bosqich': 'stage', 'yakka': 'solo',
        'yuborish': 'send', 'ulashish': 'share', 'nusxalash': 'copy'
    };

    const UZ_WORD_KEYS = Object.keys(UZ_WORDS).sort((a, b) => b.length - a.length);
    const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const UZ_WORDS_RE = new RegExp("(^|[^a-zA-Z'])(" + UZ_WORD_KEYS.map(escRe).join('|') + ")(?=$|[^a-zA-Z'])", 'gi');

    const normalizeUz = (s) => s
        .replace(/[\u2018\u2019\u02BB\u02BC\u00B4\u02B9\u02C8\u02CA\u02CB\u02BE\u02BF\u201A\u201B\u2032\uFF07`]/g, "'")
        .replace(/\s+/g, ' ')
        .trim();

    const matchCase = (orig, out) => {
        const t = orig.trim();
        if (t.length >= 2 && t === t.toUpperCase() && t !== t.toLowerCase()) return out.toUpperCase();
        if (t.length >= 1 && t[0] === t[0].toUpperCase() && t[0] !== t[0].toLowerCase() && out[0] === out[0].toLowerCase()) {
            return out[0].toUpperCase() + out.slice(1);
        }
        return out;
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

    function translateSingle(raw) {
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

        out = out.replace(UZ_WORDS_RE, (full, pre, word) => {
            const rep = UZ_WORDS[word.toLowerCase()];
            return rep ? (pre + matchCase(word, rep)) : full;
        });

        return out !== norm ? (parts.lead + out + parts.trail) : raw;
    }

    function translateColonPair(chunk) {
        if (!chunk || !chunk.includes(':') || /https?:/i.test(chunk) || /^\s*\d{1,2}:\d{2}/.test(chunk)) {
            return translateSingle(chunk);
        }
        const m = chunk.match(/^([^:]+):(.*)$/);
        if (!m) return translateSingle(chunk);
        const k = translateSingle(m[1]);
        const v = translateSingle(m[2]);
        return (k !== m[1] || v !== m[2]) ? (k + ':' + v) : chunk;
    }

    function translateText(raw) {
        if (!raw || !raw.trim()) return raw;
        if (!/[•·|\n]/.test(raw)) return translateColonPair(raw);
        const segs = raw.split(/(\s*[•·|\n]\s*)/);
        let changed = false;
        for (let i = 0; i < segs.length; i += 2) {
            const next = translateColonPair(segs[i]);
            if (next !== segs[i]) {
                segs[i] = next;
                changed = true;
            }
        }
        return changed ? segs.join('') : raw;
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

    function shouldSkip(el) {
        if (!el || el.nodeType !== 1) return true;
        if (SKIP_TAGS.has(el.tagName)) return true;
        return !!el.closest('[data-lm-own="1"], [data-tu-own-i18n="1"], #lm-corner-switch, #lm-settings-row, #tu-mp-back-btn, #tu-reload-lbl, #tu-ammo-stats');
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

    function patchDialogs() {
        if (window.__lmDialogsPatched) return;
        window.__lmDialogsPatched = true;
        const origAlert = window.alert;
        const origConfirm = window.confirm;
        if (typeof origAlert === 'function') {
            window.alert = (msg) => origAlert.call(window, st.lang === 'en' ? translateText(String(msg ?? '')) : msg);
        }
        if (typeof origConfirm === 'function') {
            window.confirm = (msg) => origConfirm.call(window, st.lang === 'en' ? translateText(String(msg ?? '')) : msg);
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

    function runFullScan() {
        if (st.isTranslating) return;
        st.isTranslating = true;
        try {
            scanSubtree(document.body);
        } finally {
            st.isTranslating = false;
        }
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

        runFullScan();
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
        patchDialogs();
        const oldSwitch = document.getElementById('tu-lang-switch');
        if (oldSwitch) oldSwitch.remove();

        mountCornerSwitch();
        ensureSettingsRow();
        applyLanguage(st.lang);

        setTimeout(() => { if (st.lang === 'en') runFullScan(); }, 400);
        setTimeout(() => { if (st.lang === 'en') runFullScan(); }, 1500);

        document.addEventListener('fullscreenchange', () => {
            mountCornerSwitch();
            scheduleSettingsCheck();
        });

        document.addEventListener('click', () => {
            setTimeout(() => {
                ensureSettingsRow();
                if (st.lang === 'en') runFullScan();
            }, 80);
            setTimeout(ensureSettingsRow, 300);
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
                    if (st.lang === 'en' && !st.isTranslating && m.attributeName !== 'style' && m.attributeName !== 'class') {
                        dirtyNodes.add(m.target);
                    }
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
            attributeFilter: ['style', 'class', 'placeholder', 'title', 'aria-label', 'value']
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
