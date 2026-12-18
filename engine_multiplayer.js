'use strict';

/**
 * PulseTag AR - Internet Multiplayer Moduli (WebRTC / PeerJS)
 * Serversiz, 4 xonali xona kodi orqali real vaqtda zarba (hit), fonar va vibratsiya almashish
 */
window.PulseEngine = window.PulseEngine || {};

window.PulseEngine.Multiplayer = {
    peer: null,
    connections: [],
    roomCode: '',
    isHost: false,
    connected: false,
    onStatusChange: null,

    // Tasodifiy 4 xonali xona kodi yaratish
    generateCode() {
        return String(Math.floor(1000 + Math.random() * 9000));
    },

    // Xona yaratish (Host)
    createRoom(callback) {
        if (typeof Peer === 'undefined') {
            this._notify('PeerJS yuklanmadi (internetni tekshiring)');
            return;
        }

        this.disconnect();
        this.isHost = true;
        this.roomCode = this.generateCode();
        const peerId = 'pulsetag-' + this.roomCode;

        this.peer = new Peer(peerId);

        this.peer.on('open', () => {
            this.connected = true;
            this._notify(`XONA KODI: ${this.roomCode}`);
            if (callback) callback({ ok: true, code: this.roomCode, isHost: true });
        });

        this.peer.on('connection', (conn) => {
            this._setupConnection(conn);
        });

        this.peer.on('error', (err) => {
            this._notify('Xatolik: ' + (err.type || 'ulanib bo\'lmadi'));
            if (callback) callback({ ok: false, error: err.type });
        });
    },

    // Kod orqali xonaga qo'shilish (Guest)
    joinRoom(code, callback) {
        const cleanCode = String(code || '').trim();
        if (cleanCode.length !== 4) {
            this._notify('4 xonali kod kiriting');
            return;
        }
        if (typeof Peer === 'undefined') {
            this._notify('PeerJS yuklanmadi (internetni tekshiring)');
            return;
        }

        this.disconnect();
        this.isHost = false;
        this.roomCode = cleanCode;

        this.peer = new Peer();

        this.peer.on('open', () => {
            const conn = this.peer.connect('pulsetag-' + cleanCode, { reliable: true });
            this._setupConnection(conn, callback);
        });

        this.peer.on('error', (err) => {
            this._notify('Xona topilmadi yoki internet xatosi');
            if (callback) callback({ ok: false, error: err.type });
        });
    },

    // Ulanishni sozlash
    _setupConnection(conn, joinCallback) {
        conn.on('open', () => {
            this.connections.push(conn);
            this.connected = true;
            this._notify(`ULANDI! (${this.connections.length} o'yinchi)`);
            if (joinCallback) joinCallback({ ok: true, code: this.roomCode, isHost: false });
        });

        conn.on('data', (data) => {
            this._handleData(data);
        });

        conn.on('close', () => {
            this.connections = this.connections.filter(c => c !== conn);
            if (this.connections.length === 0) {
                this.connected = false;
                this._notify('O\'yinchi chiqib ketdi');
            }
        });
    },

    // Kelgan signallarni qayta ishlash
    _handleData(data) {
        if (!data || !data.type) return;

        if (data.type === 'hit') {
            const dmg = Number(data.damage) || 25;
            // Narigi telefonga zarba tekkanida: ekran qizaradi, fonar yonib o'chadi, vibratsiya beradi
            if (typeof window.PulseTagTakeDamage === 'function') {
                window.PulseTagTakeDamage(dmg);
            }
        }

        if (data.type === 'ping') {
            // Kerak bo'lsa ping/pong tekshirish uchun
            this._notify('ALOQA BARQAROR');
        }
    },

    // Raqibga zarba yuborish
    sendHit(damage = 25, isCrit = false) {
        if (!this.connected || this.connections.length === 0) return;

        const payload = {
            type: 'hit',
            damage: damage,
            crit: isCrit,
            ts: Date.now()
        };

        this.connections.forEach(conn => {
            if (conn && conn.open) {
                conn.send(payload);
            }
        });
    },

    // Ulanishni uzish
    disconnect() {
        this.connections.forEach(conn => {
            try { conn.close(); } catch (_) {}
        });
        this.connections = [];
        if (this.peer) {
            try { this.peer.destroy(); } catch (_) {}
            this.peer = null;
        }
        this.connected = false;
    },

    _notify(msg) {
        if (typeof this.onStatusChange === 'function') {
            this.onStatusChange(msg);
        }
        const statusEl = document.getElementById('status-msg');
        if (statusEl) {
            statusEl.textContent = msg;
            statusEl.style.opacity = '1';
            setTimeout(() => {
                statusEl.style.opacity = '0';
            }, 1800);
        }
    }
};
                                 
