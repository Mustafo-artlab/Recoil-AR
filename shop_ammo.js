'use strict';

window.RecoilShop = (() => {
    const FIREBASE_DB_URL = 'https://recoil-ar-default-rtdb.europe-west1.firebasedatabase.app';
    const dbBase = FIREBASE_DB_URL.replace(/\/+$/, '');

    // Foydalanuvchining doimiy ID si (brauzer yangilansa ham balans saqlanadi)
    const STORAGE_UID = 'recoil_user_uid';
    const STORAGE_BAL = 'recoil_user_balance';
    const STORAGE_TX  = 'recoil_user_tx';

    let userId = localStorage.getItem(STORAGE_UID);
    if (!userId) {
        userId = 'U' + Date.now().toString(36).toUpperCase() + Math.floor(100 + Math.random() * 900);
        localStorage.setItem(STORAGE_UID, userId);
    }

    // Boshlang'ich balans: yangi o'yinchiga $300 (keyinchalik $0 qilib faqat to'lov bilan to'ldiriladigan qilish mumkin)
    let balance = parseFloat(localStorage.getItem(STORAGE_BAL));
    if (isNaN(balance)) {
        balance = 300;
        localStorage.setItem(STORAGE_BAL, String(balance));
    }

    let transactions = [];
    try {
        transactions = JSON.parse(localStorage.getItem(STORAGE_TX) || '[]');
    } catch (_) {
        transactions = [];
    }

    let isProcessing = false;

    // O'q paketlari (asosiy paket: $100 = 30 o'q)
    const PACKS = [
        { id: 'ammo_30',  title: '30 ta o‘q (Standart)',  ammo: 30,  price: 100 },
        { id: 'ammo_90',  title: '90 ta o‘q (Katta)',     ammo: 90,  price: 250 },
        { id: 'ammo_200', title: '200 ta o‘q (Pro)',      ammo: 200, price: 500 }
    ];

    // --- FIREBASE BILAN REAL BALANS VA DAROMAD HISOBI ---
    async function fbPatch(path, data) {
        const r = await fetch(`${dbBase}/${path}.json`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
    }

    async function fbPost(path, data) {
        const r = await fetch(`${dbBase}/${path}.json`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
    }

    async function fbGet(path) {
        const r = await fetch(`${dbBase}/${path}.json`);
        if (!r.ok) return null;
        return r.json();
    }

    // Serverdan foydalanuvchi balansini yuklash (agar serverda mavjud bo'lsa)
    async function syncBalanceFromServer() {
        try {
            const remote = await fbGet(`wallet/${userId}`);
            if (remote && typeof remote.balance === 'number') {
                balance = remote.balance;
                localStorage.setItem(STORAGE_BAL, String(balance));
                refreshUI();
            } else {
                // Yangi hamyon yaratish
                await fbPatch(`wallet/${userId}`, {
                    uid: userId,
                    balance: balance,
                    totalSpent: 0,
                    updatedAt: Date.now()
                });
            }
        } catch (_) {}
    }

    // --- BALANSNI SAQLASH VA TRANZAKSIYA YOZISH ---
    function saveLocal() {
        localStorage.setItem(STORAGE_BAL, String(balance));
        localStorage.setItem(STORAGE_TX, JSON.stringify(transactions.slice(0, 20)));
    }

    function toast(msg) {
        const el = document.getElementById('status-msg');
        if (!el) return;
        el.textContent = msg;
        el.style.opacity = '1';
        clearTimeout(toast._t);
        toast._t = setTimeout(() => { el.style.opacity = '0'; }, 1800);
    }

    // O'q xarid qilish (real balansdan ayirish + serverga sotuv yozish)
    async function buyPack(pack) {
        if (isProcessing) return;
        if (balance < pack.price) {
            toast(`⚠ Balans yetarli emas! Kerak: $${pack.price}, Sizda: $${balance}`);
            return;
        }

        isProcessing = true;
        refreshUI();

        const oldBalance = balance;
        const newBalance = Number((balance - pack.price).toFixed(2));
        const tx = {
            id: 'TX' + Date.now(),
            uid: userId,
            packId: pack.id,
            title: pack.title,
            ammo: pack.ammo,
            amount: -pack.price,
            balanceAfter: newBalance,
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            ts: Date.now()
        };

        try {
            // 1. Balansni yangilash
            balance = newBalance;
            transactions.unshift(tx);
            saveLocal();

            // 2. O'yin ichida zaxira o'qni qo'shish
            if (window.RecoilGame && typeof window.RecoilGame.addAmmo === 'function') {
                window.RecoilGame.addAmmo(pack.ammo);
            }

            // 3. Serverga hamyon va umumiy sotuv (daromad) yozuvini yuborish
            await fbPatch(`wallet/${userId}`, {
                balance: balance,
                updatedAt: Date.now()
            });
            await fbPost(`sales/orders`, tx);

            toast(`✓ +${pack.ammo} o‘q olindi (-$${pack.price})`);
        } catch (err) {
            // Internet xatosi bo'lsa balansni qaytarish
            balance = oldBalance;
            transactions.shift();
            saveLocal();
            toast('⚠ Server xatosi: xarid bekor qilindi');
        } finally {
            isProcessing = false;
            refreshUI();
        }
    }

    // Kelajakda Click / Payme / Google Play Billing ulanadigan nuqta
    async function requestTopUp(amount) {
        if (isProcessing) return;
        isProcessing = true;
        refreshUI();

        try {
            const newBalance = Number((balance + amount).toFixed(2));
            const tx = {
                id: 'TOP' + Date.now(),
                uid: userId,
                title: 'Hisob to‘ldirish',
                amount: +amount,
                balanceAfter: newBalance,
                time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                ts: Date.now()
            };

            balance = newBalance;
            transactions.unshift(tx);
            saveLocal();

            await fbPatch(`wallet/${userId}`, {
                balance: balance,
                updatedAt: Date.now()
            });
            await fbPost(`wallet/${userId}/topups`, tx);

            toast(`✓ Balans +$${amount} ga to‘ldirildi`);
        } catch (_) {
            toast('⚠ To‘ldirishda tarmoq xatosi');
        } finally {
            isProcessing = false;
            refreshUI();
        }
    }

    // --- UI (DO'KON TUGMASI VA OYNASI) ---
    function refreshUI() {
        const btn = document.getElementById('btn-ammo-shop');
        if (btn) btn.textContent = `🛒 $${balance}`;

        const balEl = document.getElementById('shop-bal-val');
        if (balEl) balEl.textContent = `$${balance}`;

        const uidEl = document.getElementById('shop-uid-val');
        if (uidEl) uidEl.textContent = `ID: ${userId}`;

        const txList = document.getElementById('shop-tx-list');
        if (txList) {
            if (!transactions.length) {
                txList.innerHTML = `<div style="color:#8c9684;font-size:11px;text-align:center">Hali xaridlar yo‘q</div>`;
            } else {
                txList.innerHTML = transactions.slice(0, 5).map(t => `
                    <div style="display:flex;justify-content:space-between;font-size:11px;padding:3px 0;border-bottom:1px solid rgba(140,150,132,0.2)">
                        <span style="color:#dce2d5">${t.time} • ${t.title}</span>
                        <span style="color:${t.amount < 0 ? '#ff6b6b' : '#7dff66'};font-weight:700">
                            ${t.amount < 0 ? '-$' + Math.abs(t.amount) : '+$' + t.amount}
                        </span>
                    </div>
                `).join('');
            }
        }

        document.querySelectorAll('.shop-buy-btn').forEach(b => {
            b.disabled = isProcessing;
            b.style.opacity = isProcessing ? '0.6' : '1';
        });
    }

    function injectShopUI() {
        if (document.getElementById('btn-ammo-shop')) return;

        const btn = document.createElement('button');
        btn.id = 'btn-ammo-shop';
        btn.type = 'button';
        btn.textContent = `🛒 $${balance}`;
        btn.style.cssText = 'position:fixed;bottom:14px;left:50%;transform:translateX(-50%);z-index:86;padding:7px 15px;background:rgba(18,24,16,0.94);border:1.5px solid #f0b93c;color:#7dff66;font-weight:900;font-size:12px;border-radius:6px;letter-spacing:0.5px';

        const modal = document.createElement('div');
        modal.id = 'ammo-shop-modal';
        modal.style.cssText = 'position:fixed;inset:0;z-index:97;background:rgba(6,10,6,0.92);display:none;flex-direction:column;align-items:center;justify-content:center;padding:12px';

        const packsHTML = PACKS.map(p => `
            <button type="button" class="cs-btn shop-buy-btn" data-pack="${p.id}"
                style="width:100%;display:flex;justify-content:space-between;align-items:center;padding:10px 12px">
                <span style="font-weight:700">🔫 ${p.title}</span>
                <span style="color:#f0b93c;font-weight:900">$${p.price}</span>
            </button>
        `).join('');

        modal.innerHTML = `
            <div style="width:min(92vw,330px);background:#1b2218;border:2px solid #f0b93c;padding:14px;border-radius:8px;display:flex;flex-direction:column;gap:9px">
                <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #485442;padding-bottom:8px">
                    <div>
                        <div style="color:#f0b93c;font-weight:900;font-size:14px">O‘Q DO‘KONI</div>
                        <div id="shop-uid-val" style="color:#8c9684;font-size:10px">ID: ${userId}</div>
                    </div>
                    <div style="text-align:right">
                        <div style="color:#8c9684;font-size:10px">BALANS</div>
                        <div id="shop-bal-val" style="color:#7dff66;font-weight:900;font-size:16px">$${balance}</div>
                    </div>
                </div>

                ${packsHTML}

                <div style="display:flex;gap:6px;margin-top:2px">
                    <button type="button" id="btn-topup-100" class="cs-btn" style="flex:1;padding:8px;color:#7dff66;font-size:11px">+ $100 To‘ldirish</button>
                    <button type="button" id="btn-topup-500" class="cs-btn" style="flex:1;padding:8px;color:#7dff66;font-size:11px">+ $500 To‘ldirish</button>
                </div>

                <div style="background:rgba(0,0,0,0.28);padding:7px 9px;border-radius:5px">
                    <div style="color:#f0b93c;font-size:10px;font-weight:700;margin-bottom:4px">OXIRGI TRANZAKSIYALAR</div>
                    <div id="shop-tx-list"></div>
                </div>

                <button type="button" id="btn-shop-close" class="cs-btn" style="width:100%;padding:8px">Yopish</button>
            </div>
        `;

        document.body.appendChild(btn);
        document.body.appendChild(modal);

        btn.addEventListener('click', () => {
            refreshUI();
            modal.style.display = 'flex';
        });
        document.getElementById('btn-shop-close').addEventListener('click', () => {
            modal.style.display = 'none';
        });

        modal.querySelectorAll('.shop-buy-btn').forEach(b => {
            b.addEventListener('click', () => {
                const pack = PACKS.find(p => p.id === b.dataset.pack);
                if (pack) buyPack(pack);
            });
        });

        document.getElementById('btn-topup-100').addEventListener('click', () => requestTopUp(100));
        document.getElementById('btn-topup-500').addEventListener('click', () => requestTopUp(500));

        refreshUI();
        syncBalanceFromServer();
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', injectShopUI);
    else injectShopUI();

    return {
        getBalance: () => balance,
        getUserId: () => userId,
        buyPack,
        requestTopUp
    };
})();
