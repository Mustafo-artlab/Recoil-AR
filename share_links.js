'use strict';

(() => {
    if (window.__recoilShareLinks) return;
    window.__recoilShareLinks = true;

    const TG_URL = 'https://t.me/Recoil_AR';

    function openTelegram() {
        const w = window.open(TG_URL, '_blank', 'noopener,noreferrer');
        if (!w) window.location.href = TG_URL;
    }

    function addMenuInviteButton() {
        if (document.getElementById('btn-invite-friends')) return;

        // "Jamoa (Multiplayer)" yoki "Duel (1v1 Internet)" tugmasini topish
        const candidates = Array.from(document.querySelectorAll('button, a, div[role="button"]'));
        const anchor = candidates.find(el => {
            const t = (el.textContent || '').toLowerCase();
            return t.includes('jamoa') || t.includes('multiplayer') || t.includes('1v1');
        });
        if (!anchor || !anchor.parentElement) return;

        const btn = document.createElement('button');
        btn.id = 'btn-invite-friends';
        btn.type = 'button';
        btn.textContent = '📢 Do‘stlarni taklif qilish';
        btn.style.cssText = [
            'display: block',
            'width: 100%',
            'margin-top: 8px',
            'padding: 12px 16px',
            'background: #1b2d3b',
            'color: #6cc8ff',
            'border: 1px solid #3c8ec7',
            'border-radius: 6px',
            'font-size: 15px',
            'font-weight: 700',
            'text-align: left',
            'cursor: pointer',
            'box-sizing: border-box'
        ].join(';');

        btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            openTelegram();
        });

        // Agar ro'yxatda "Jamoa (Multiplayer)" bo'lsa, aynan shundan keyin qo'yadi
        const jamoaBtn = candidates.find(el => (el.textContent || '').toLowerCase().includes('jamoa'));
        const target = jamoaBtn || anchor;
        target.insertAdjacentElement('afterend', btn);
    }

    function addSettingsShareButton() {
        if (document.getElementById('btn-share-settings')) return;

        // O'yin ichidagi sozlama tugmasi (OPTIONS / gear / sozlama)
        const candidates = Array.from(document.querySelectorAll('button, a, div[role="button"]'));
        const settingsBtn = candidates.find(el => {
            const t = (el.textContent || '').toLowerCase();
            const id = (el.id || '').toLowerCase();
            const cls = (el.className || '').toString().toLowerCase();
            return t.includes('options') || t.includes('sozlama') || t.includes('⚙')
                || id.includes('option') || id.includes('setting')
                || cls.includes('option') || cls.includes('setting');
        });
        if (!settingsBtn || !settingsBtn.parentElement) return;

        const btn = document.createElement('button');
        btn.id = 'btn-share-settings';
        btn.type = 'button';
        btn.textContent = '↗ Ulashish';
        btn.title = 'Telegram kanalga ulashish';
        btn.style.cssText = [
            'margin-left: 6px',
            'padding: 6px 10px',
            'background: rgba(27, 45, 59, 0.9)',
            'color: #6cc8ff',
            'border: 1px solid #3c8ec7',
            'border-radius: 6px',
            'font-size: 12px',
            'font-weight: 700',
            'cursor: pointer',
            'z-index: 9999'
        ].join(';');

        btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            openTelegram();
        });

        settingsBtn.insertAdjacentElement('afterend', btn);
    }

    function init() {
        addMenuInviteButton();
        addSettingsShareButton();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    // Ekranlar almashganda (menu -> o'yin) tugmalar qayta qo'shilishi uchun
    const observer = new MutationObserver(() => init());
    observer.observe(document.documentElement, { childList: true, subtree: true });
})();
