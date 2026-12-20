'use strict';

window.RecoilID = (() => {
    const myId = 'P' + Math.floor(1000 + Math.random() * 9000);
    let myName = "O'yinchi-" + myId.slice(1);
    let mySig = null;
    const peers = {}; // { id: { id, name, sig } }
    const activeConns = []; // ulangan barcha PeerJS kanallari
    let camStream = null;
    let peerHooksDone = false;

    const off = document.createElement('canvas');
    off.width = 48;
    off.height = 72;
    const octx = off.getContext('2d', { willReadFrequently: true });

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
        if (!videoEl || !videoEl.videoWidth) return null;
        octx.drawImage(videoEl, sx, sy, sw, sh, 0, 0, 48, 72);
        const data = octx.getImageData(0, 0, 48, 72).data;
        const vec = new Float32Array(54);
        const zones = [[0, 22], [22, 44], [44, 72]];

        zones.forEach(([y0, y1], zi) => {
            const base = zi * 18;
            let count = 0;
            for (let y = y0; y < y1; y++) {
                for (let x = 6; x < 42; x++) {
                    const idx = (y * 48 + x) * 4;
                    const [h, s, v] = rgbToHsv(data[idx], data[idx + 1], data[idx + 2]);
                    if (s > 0.20 && v > 0.12) {
                        const hBin = Math.min(11, Math.floor(h / 30));
                        vec[base + hBin] += s;
                    } else {
                        const vBin = Math.min(5, Math.floor(v * 6));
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

    function showToast(txt) {
        const el = document.getElementById('status-msg');
        if (!el) return;
        el.textContent = txt;
        el.style.opacity = '1';
        clearTimeout(showToast._t);
        showToast._t = setTimeout(() => { el.style.opacity = '0'; }, 1400);
    }

    // Barcha ulangan telefonlarga o'z profilimizni yuborish
    function broadcastProfile() {
        if (!mySig) return;
        const payload = { type: 'profile', id: myId, name: myName, sig: mySig };
        activeConns.forEach(c => {
            try { if (c.open) c.__rawSend(payload); } catch (_) {}
        });
    }

    function injectUI() {
        const mpPanel = document.getElementById('mp-panel');
        if (!mpPanel || document.getElementById('btn-open-selfie')) return;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.id = 'btn-open-selfie';
        btn.className = 'cs-btn';
        btn.style.cssText = 'width:100%;margin-top:6px;color:#7dff66';
        btn.textContent = '📷 SELFIE SKANER (AI TANISH)';
        btn.addEventListener('click', openModal);
        mpPanel.appendChild(btn);

        const modal = document.createElement('div');
        modal.id = 'selfie-modal';
        modal.style.cssText = 'position:fixed;inset:0;z-index:95;background:rgba(8,12,8,0.96);display:none;flex-direction:column;align-items:center;justify-content:center;padding:12px;gap:8px';
        modal.innerHTML = `
            <div style="color:#f0b93c;font-weight:900;font-size:13px;text-align:center">UZOQROQ TURING: BOSH, YELKA VA KO‘KRAK KO‘RINSIN</div>
            <input id="selfie-name" type="text" maxlength="14" value="${myName}" placeholder="Ismingiz"
                style="width:220px;padding:6px;background:#282e22;border:1px solid #8c9684;color:#f0b93c;text-align:center;font-weight:700;font-size:13px">
            <div style="position:relative;width:220px;height:290px;border:2px solid #f0b93c;overflow:hidden;background:#000">
                <video id="selfie-vid" autoplay playsinline muted style="width:100%;height:100%;object-fit:cover;transform:scaleX(-1)"></video>
                <svg viewBox="0 0 100 130" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;opacity:0.75">
                    <circle cx="50" cy="30" r="16" fill="none" stroke="#4eff38" stroke-width="1.8" stroke-dasharray="4 3"/>
                    <path d="M16 128 C16 74, 28 56, 50 56 C72 56, 84 74, 84 128" fill="none" stroke="#4eff38" stroke-width="1.8" stroke-dasharray="4 3"/>
                </svg>
            </div>
            <div style="display:flex;gap:8px">
                <button type="button" id="btn-take-selfie" class="cs-btn primary" style="width:auto;padding:9px 18px">✓ SKANERLASH</button>
                <button type="button" id="btn-close-selfie" class="cs-btn" style="padding:9px 14px">Bekor qilish</button>
            </div>
        `;
        document.body.appendChild(modal);

        document.getElementById('btn-close-selfie').addEventListener('click', closeModal);
        document.getElementById('btn-take-selfie').addEventListener('click', captureSelfie);
    }

    async function openModal() {
        const modal = document.getElementById('selfie-modal');
        const vid = document.getElementById('selfie-vid');
        modal.style.display = 'flex';
        try {
            camStream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: 'user', width: { ideal: 480 }, height: { ideal: 640 } }, audio: false
            });
            vid.srcObject = camStream;
            vid.play().catch(() => {});
        } catch (_) {
            alert('Old kameraga ruxsat berilmadi');
            closeModal();
        }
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
        mySig = extractSignature(vid, vw * 0.15, vh * 0.08, vw * 0.70, vh * 0.84);
        const btn = document.getElementById('btn-open-selfie');
        if (btn) btn.textContent = '✓ SKANERLANDI: ' + myName;
        closeModal();
        broadcastProfile();
    }

    function hookPeerJS() {
        if (peerHooksDone || typeof window.Peer === 'undefined') return;
        peerHooksDone = true;
        const OrigPeer = window.Peer;

        function patchConn(conn) {
            if (!conn || conn.__recoilPatched) return;
            conn.__recoilPatched = true;
            activeConns.push(conn);

            const origSend = conn.send.bind(conn);
            conn.__rawSend = origSend;

            conn.send = function (data) {
                if (data && data.type === 'hit' && !data.__aiChecked) {
                    const list = Object.values(peers);
                    if (list.length === 0) {
                        // Profillar kelmagan bo'lsa ham o'qni yuborib, holatni ko'rsatamiz
                        showToast('⚠ Profil yo\'q — oddiy HIT');
                        return origSend({ ...data, __aiChecked: true });
                    }
                    const videoEl = document.getElementById('camera-feed');
                    if (videoEl && videoEl.videoWidth) {
                        const vw = videoEl.videoWidth, vh = videoEl.videoHeight;
                        const cw = vw * 0.28, ch = vh * 0.50;
                        const targetSig = extractSignature(videoEl, (vw - cw) / 2, (vh - ch) / 2, cw, ch);
                        if (targetSig) {
                            let best = null, bestScore = 0;
                            for (const p of list) {
                                const sc = cosineSim(targetSig, p.sig);
                                if (sc > bestScore) { bestScore = sc; best = p; }
                            }
                            const pct = Math.round(bestScore * 100);
                            if (best && bestScore >= 0.55) {
                                showToast('🎯 ' + best.name + ' (' + pct + '%)');
                                return origSend({ ...data, targetId: best.id, __aiChecked: true });
                            }
                            showToast('AI: ' + (best ? best.name : '?') + ' ' + pct + '% (past)');
                            return;
                        }
                    }
                }
                return origSend(data);
            };

            const origOn = conn.on.bind(conn);
            conn.on = function (evt, cb) {
                if (evt === 'open') {
                    return origOn('open', function () {
                        setTimeout(broadcastProfile, 300);
                        setTimeout(broadcastProfile, 1200);
                        return cb.apply(this, arguments);
                    });
                }
                if (evt === 'data') {
                    return origOn('data', function (d) {
                        if (d && d.type === 'profile' && d.id && d.sig && d.id !== myId) {
                            const isNew = !peers[d.id];
                            peers[d.id] = { id: d.id, name: d.name || d.id, sig: d.sig };
                            if (isNew) {
                                showToast('✓ ' + (d.name || d.id) + ' qo‘shildi');
                                broadcastProfile();
                            }
                            return;
                        }
                        if (d && d.type === 'hit' && d.targetId && d.targetId !== myId) {
                            return;
                        }
                        return cb.apply(this, arguments);
                    });
                }
                return origOn(evt, cb);
            };
        }

        window.Peer = function () {
            const p = new OrigPeer(...arguments);
            const origConnect = p.connect.bind(p);
            p.connect = function () {
                const c = origConnect(...arguments);
                patchConn(c);
                return c;
            };
            const origOn = p.on.bind(p);
            p.on = function (evt, cb) {
                if (evt === 'connection') {
                    return origOn('connection', function (c) {
                        patchConn(c);
                        return cb.call(this, c);
                    });
                }
                return origOn(evt, cb);
            };
            return p;
        };
        window.Peer.prototype = OrigPeer.prototype;
    }

    function boot() {
        injectUI();
        hookPeerJS();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();

    return { myId, peers };
})();
