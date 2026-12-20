'use strict';

window.RecoilDecals = (() => {
    const FIREBASE_DB_URL = 'https://recoil-ar-default-rtdb.europe-west1.firebasedatabase.app';
    const dbBase = FIREBASE_DB_URL.replace(/\/+$/, '');

    const MAX_HOLES = 40;
    const PROC_W = 160;   // Kamera tahlil o'lchami (tez ishlashi uchun)
    const PROC_H = 90;
    const PATCH = 12;     // 12x12 = 144 ta piksel kodi
    const HALF = PATCH / 2;
    const MATCH_THRESHOLD = 0.72; // Piksellar kamida 72% mos kelsa yopishadi

    let canvas, ctx;
    let width = window.innerWidth;
    let height = window.innerHeight;

    // Piksellarni o'qish uchun yashirin kichik canvas
    const procCanvas = document.createElement('canvas');
    procCanvas.width = PROC_W;
    procCanvas.height = PROC_H;
    const pctx = procCanvas.getContext('2d', { willReadFrequently: true });

    const holes = [];     // { id, patch, mean, std, gx, gy, visible, rot, type, size }
    const particles = []; // uchqun va tutun
    const decalSprites = [];
    let frameCount = 0;

    // --- 1. REALISTIK O'Q TESHIGI ---
    function createBulletHoleSprite(seed) {
        const c = document.createElement('canvas');
        c.width = 64;
        c.height = 64;
        const g = c.getContext('2d');
        const cx = 32, cy = 32;

        const outer = g.createRadialGradient(cx, cy, 4, cx, cy, 26);
        outer.addColorStop(0, 'rgba(15, 15, 15, 0.92)');
        outer.addColorStop(0.35, 'rgba(35, 32, 28, 0.65)');
        outer.addColorStop(0.7, 'rgba(60, 55, 48, 0.22)');
        outer.addColorStop(1, 'rgba(0, 0, 0, 0)');
        g.fillStyle = outer;
        g.beginPath();
        g.arc(cx, cy, 26, 0, Math.PI * 2);
        g.fill();

        g.strokeStyle = 'rgba(20, 18, 16, 0.78)';
        for (let i = 0; i < 8; i++) {
            const ang = (i * Math.PI * 2) / 8 + ((seed * 1.7 + i) % 0.6);
            const len = 11 + ((seed * 13 + i * 7) % 14);
            g.lineWidth = 1.1;
            g.beginPath();
            g.moveTo(cx + Math.cos(ang) * 5, cy + Math.sin(ang) * 5);
            g.lineTo(cx + Math.cos(ang + 0.08) * (len * 0.55), cy + Math.sin(ang + 0.08) * (len * 0.55));
            g.lineTo(cx + Math.cos(ang) * len, cy + Math.sin(ang) * len);
            g.stroke();
        }

        g.fillStyle = 'rgba(175, 168, 155, 0.45)';
        g.beginPath();
        g.arc(cx, cy, 9.5, 0, Math.PI * 2);
        g.fill();

        const core = g.createRadialGradient(cx - 1, cy - 1, 1, cx, cy, 7.5);
        core.addColorStop(0, '#050505');
        core.addColorStop(0.75, '#181614');
        core.addColorStop(1, 'rgba(40, 36, 32, 0.9)');
        g.fillStyle = core;
        g.beginPath();
        g.arc(cx, cy, 7.2, 0, Math.PI * 2);
        g.fill();

        return c;
    }

    // --- 2. PIKSELLARNI KODGA AYLANTIRISH VA SOLISHTIRISH (ZNCC) ---
    function grabGrayFrame() {
        const vid = document.getElementById('camera-feed');
        if (!vid || !vid.videoWidth || !vid.videoHeight) return null;
        pctx.drawImage(vid, 0, 0, PROC_W, PROC_H);
        const rgba = pctx.getImageData(0, 0, PROC_W, PROC_H).data;
        const gray = new Uint8Array(PROC_W * PROC_H);
        for (let i = 0, j = 0; i < gray.length; i++, j += 4) {
            gray[i] = (rgba[j] * 77 + rgba[j + 1] * 150 + rgba[j + 2] * 29) >> 8;
        }
        return gray;
    }

    function extractPatch(gray, cx, cy) {
        const x0 = Math.max(0, Math.min(PROC_W - PATCH, Math.round(cx - HALF)));
        const y0 = Math.max(0, Math.min(PROC_H - PATCH, Math.round(cy - HALF)));
        const arr = new Array(PATCH * PATCH);
        let sum = 0;
        let k = 0;
        for (let y = 0; y < PATCH; y++) {
            const row = (y0 + y) * PROC_W + x0;
            for (let x = 0; x < PATCH; x++) {
                const v = gray[row + x];
                arr[k++] = v;
                sum += v;
            }
        }
        const mean = sum / arr.length;
        let varSum = 0;
        for (let i = 0; i < arr.length; i++) {
            const d = arr[i] - mean;
            varSum += d * d;
        }
        const std = Math.sqrt(varSum);
        return { patch: arr, mean, std };
    }

    // Berilgan hudud ichidan aynan o'sha piksellarni qidirib topish
    function findPatchInFrame(gray, hole, radius, step) {
        if (hole.std < 25) return null; // Teksturasiz silliq joy
        const minX = Math.max(0, Math.floor(hole.gx - HALF - radius));
        const maxX = Math.min(PROC_W - PATCH, Math.ceil(hole.gx - HALF + radius));
        const minY = Math.max(0, Math.floor(hole.gy - HALF - radius));
        const maxY = Math.min(PROC_H - PATCH, Math.ceil(hole.gy - HALF + radius));

        const pArr = hole.patch;
        const pMean = hole.mean;
        const pStd = hole.std;
        const len = pArr.length;

        let bestScore = -1;
        let bestX = hole.gx;
        let bestY = hole.gy;

        for (let y0 = minY; y0 <= maxY; y0 += step) {
            for (let x0 = minX; x0 <= maxX; x0 += step) {
                let sum = 0;
                for (let y = 0; y < PATCH; y++) {
                    const row = (y0 + y) * PROC_W + x0;
                    for (let x = 0; x < PATCH; x++) sum += gray[row + x];
                }
                const mean = sum / len;
                let dot = 0, varSum = 0, k = 0;
                for (let y = 0; y < PATCH; y++) {
                    const row = (y0 + y) * PROC_W + x0;
                    for (let x = 0; x < PATCH; x++) {
                        const dv = gray[row + x] - mean;
                        varSum += dv * dv;
                        dot += dv * (pArr[k++] - pMean);
                    }
                }
                const denom = Math.sqrt(varSum) * pStd;
                if (denom > 1) {
                    const score = dot / denom;
                    if (score > bestScore) {
                        bestScore = score;
                        bestX = x0 + HALF;
                        bestY = y0 + HALF;
                    }
                }
            }
        }
        return bestScore >= MATCH_THRESHOLD ? { x: bestX, y: bestY, score: bestScore } : null;
    }

    // --- 3. FIREBASE SERVERGA SAQLASH ---
    function getRoomKey() {
        const inp = document.getElementById('room-input');
        const code = inp && inp.value.trim() ? inp.value.trim() : 'solo';
        return code.replace(/[^a-zA-Z0-9_-]/g, '');
    }

    async function saveHoleToServer(hole) {
        try {
            const room = getRoomKey();
            await fetch(`${dbBase}/decals/${room}/${hole.id}.json`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id: hole.id,
                    patch: hole.patch,
                    mean: Number(hole.mean.toFixed(2)),
                    std: Number(hole.std.toFixed(2)),
                    type: hole.type,
                    rot: Number(hole.rot.toFixed(2)),
                    size: Math.round(hole.size),
                    ts: Date.now()
                })
            });
        } catch (_) {}
    }

    // --- 4. O'Q OTILGANDA PIKSEL KODINI OLISH VA SERVERGA YOZISH ---
    function spawnImpact() {
        const gray = grabGrayFrame();
        if (!gray) return;

        const cx = PROC_W * 0.5;
        const cy = PROC_H * 0.5;
        const sig = extractPatch(gray, cx, cy);

        const hole = {
            id: 'H' + Date.now() + Math.floor(Math.random() * 99),
            patch: sig.patch,
            mean: sig.mean,
            std: sig.std,
            gx: cx,
            gy: cy,
            sx: width * 0.5,
            sy: height * 0.5,
            visible: true,
            type: Math.floor(Math.random() * decalSprites.length),
            rot: Math.random() * Math.PI * 2,
            size: 26 + Math.random() * 10
        };

        holes.push(hole);
        if (holes.length > MAX_HOLES) holes.shift();

        // Server xotirasiga yozish
        saveHoleToServer(hole);

        // Uchqunlar
        for (let i = 0; i < 8; i++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 1.8 + Math.random() * 3.8;
            particles.push({
                kind: 'spark', hole, ox: 0, oy: 0,
                vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 1.2,
                life: 1, decay: 0.055 + Math.random() * 0.04, size: 1.8 + Math.random() * 1.8
            });
        }

        // Tutun
        for (let i = 0; i < 7; i++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 0.35 + Math.random() * 1.1;
            particles.push({
                kind: 'smoke', hole,
                ox: (Math.random() - 0.5) * 8, oy: (Math.random() - 0.5) * 8,
                vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 0.9,
                life: 1, decay: 0.016 + Math.random() * 0.012,
                size: 10 + Math.random() * 12, grow: 0.55 + Math.random() * 0.45
            });
        }
    }

    // --- 5. HAR KADRDA PIKSELLARNI KUZATISH VA CHIZISH ---
    function trackHoles() {
        if (!holes.length) return;
        const gray = grabGrayFrame();
        if (!gray) return;

        const scaleX = width / PROC_W;
        const scaleY = height / PROC_H;

        for (let i = 0; i < holes.length; i++) {
            const h = holes[i];
            let match = null;

            if (h.visible) {
                // Avval oxirgi turgan joyi atrofidan tez qidiradi
                match = findPatchInFrame(gray, h, 14, 2);
            } else if ((frameCount + i) % 8 === 0) {
                // Agar kamera boshqa joyga ketib qaytgan bo'lsa, butun ekrandan qidirib topadi
                h.gx = PROC_W * 0.5;
                h.gy = PROC_H * 0.5;
                match = findPatchInFrame(gray, h, PROC_W * 0.5, 4);
            }

            if (match) {
                h.gx = match.x;
                h.gy = match.y;
                // Silliq yopishish (titrashsiz)
                const tx = match.x * scaleX;
                const ty = match.y * scaleY;
                if (!h.visible) {
                    h.sx = tx;
                    h.sy = ty;
                } else {
                    h.sx += (tx - h.sx) * 0.45;
                    h.sy += (ty - h.sy) * 0.45;
                }
                h.visible = true;
            } else if (h.visible) {
                h.visible = false;
            }
        }
    }

    function render() {
        frameCount++;
        if (frameCount % 2 === 0) trackHoles(); // 30 FPS da piksel kuzatuvi (telefon qizimasligi uchun)

        ctx.clearRect(0, 0, width, height);

        for (let i = 0; i < holes.length; i++) {
            const h = holes[i];
            if (!h.visible) continue;
            ctx.save();
            ctx.translate(h.sx, h.sy);
            ctx.rotate(h.rot);
            ctx.drawImage(decalSprites[h.type], -h.size * 0.5, -h.size * 0.5, h.size, h.size);
            ctx.restore();
        }

        for (let i = particles.length - 1; i >= 0; i--) {
            const pt = particles[i];
            pt.life -= pt.decay;
            if (pt.life <= 0) { particles.splice(i, 1); continue; }

            pt.ox += pt.vx;
            pt.oy += pt.vy;
            if (pt.kind === 'spark') pt.vy += 0.22;
            else { pt.size += pt.grow; pt.vx *= 0.96; pt.vy *= 0.97; }

            if (!pt.hole.visible) continue;
            const px = pt.hole.sx + pt.ox;
            const py = pt.hole.sy + pt.oy;

            if (pt.kind === 'spark') {
                ctx.fillStyle = `rgba(255, ${Math.floor(170 + pt.life * 80)}, 70, ${pt.life})`;
                ctx.beginPath();
                ctx.arc(px, py, pt.size, 0, Math.PI * 2);
                ctx.fill();
            } else {
                const grad = ctx.createRadialGradient(px, py, 1, px, py, pt.size);
                grad.addColorStop(0, `rgba(205, 200, 190, ${pt.life * 0.42})`);
                grad.addColorStop(0.6, `rgba(145, 140, 132, ${pt.life * 0.22})`);
                grad.addColorStop(1, 'rgba(120, 120, 120, 0)');
                ctx.fillStyle = grad;
                ctx.beginPath();
                ctx.arc(px, py, pt.size, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        requestAnimationFrame(render);
    }

    function resize() {
        width = window.innerWidth;
        height = window.innerHeight;
        if (canvas) { canvas.width = width; canvas.height = height; }
    }

    function init() {
        if (document.getElementById('decal-canvas')) return;
        for (let i = 1; i <= 3; i++) decalSprites.push(createBulletHoleSprite(i));

        canvas = document.createElement('canvas');
        canvas.id = 'decal-canvas';
        canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:45';
        document.body.appendChild(canvas);
        ctx = canvas.getContext('2d');
        resize();

        window.addEventListener('resize', resize);
        window.addEventListener('orientationchange', () => setTimeout(resize, 150));

        ['btn-fire', 'btn-fire-left', 'btn-test-fire'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.addEventListener('touchstart', spawnImpact, { passive: true });
        });

        requestAnimationFrame(render);
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();

    return {
        spawnImpact,
        clear: () => { holes.length = 0; particles.length = 0; }
    };
})();
