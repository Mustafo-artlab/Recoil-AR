'use strict';

window.RecoilDecals = (() => {
    const DEG = Math.PI / 180;
    const MAX_HOLES = 120; // Butun o'yin davomida saqlanadigan teshiklar soni

    let canvas, ctx;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let focal = 600;

    // Kamera 3D bazis vektorlari (giroskopdan hisoblanadi)
    let hasGyro = false;
    let camForward = [0, 0, -1];
    let camRight   = [1, 0, 0];
    let camUp      = [0, 1, 0];

    const holes = [];     // { v: [x,y,z], type, rot, scale }
    const particles = []; // uchqun va tutun zarrachalari
    const decalSprites = [];

    // --- 1. REALISTIK O'Q TESHIGI (3 XIL VARIANT) ---
    function createBulletHoleSprite(seed) {
        const c = document.createElement('canvas');
        c.width = 64;
        c.height = 64;
        const g = c.getContext('2d');
        const cx = 32, cy = 32;

        // Kuygan/changli tashqi halqa
        const outer = g.createRadialGradient(cx, cy, 4, cx, cy, 26);
        outer.addColorStop(0, 'rgba(15, 15, 15, 0.92)');
        outer.addColorStop(0.35, 'rgba(35, 32, 28, 0.65)');
        outer.addColorStop(0.7, 'rgba(60, 55, 48, 0.22)');
        outer.addColorStop(1, 'rgba(0, 0, 0, 0)');
        g.fillStyle = outer;
        g.beginPath();
        g.arc(cx, cy, 26, 0, Math.PI * 2);
        g.fill();

        // Devordagi mayda yoriqlar (radial chiziqlar)
        g.strokeStyle = 'rgba(20, 18, 16, 0.78)';
        for (let i = 0; i < 8; i++) {
            const ang = (i * Math.PI * 2) / 8 + ((seed * 1.7 + i) % 0.6);
            const len = 11 + ((seed * 13 + i * 7) % 14);
            g.lineWidth = 1.1;
            g.beginPath();
            g.moveTo(cx + Math.cos(ang) * 5, cy + Math.sin(ang) * 5);
            g.lineTo(
                cx + Math.cos(ang + 0.08) * (len * 0.55),
                cy + Math.sin(ang + 0.08) * (len * 0.55)
            );
            g.lineTo(cx + Math.cos(ang) * len, cy + Math.sin(ang) * len);
            g.stroke();
        }

        // Oqish/kulrang ko'chgan suvoq cheti
        g.fillStyle = 'rgba(175, 168, 155, 0.45)';
        g.beginPath();
        g.arc(cx, cy, 9.5, 0, Math.PI * 2);
        g.fill();

        // Chuqur qora markaz (teshik)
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

    // --- 2. GIROSKOPNI 3D VEKTORLARGA AYLANTIRISH ---
    function updateCameraBasis(alpha, beta, gamma) {
        const a = (alpha || 0) * DEG;
        const b = (beta || 0) * DEG;
        const g = (gamma || 0) * DEG;

        const cZ = Math.cos(a), sZ = Math.sin(a);
        const cX = Math.cos(b), sX = Math.sin(b);
        const cY = Math.cos(g), sY = Math.sin(g);

        // R = Rz(alpha) * Rx(beta) * Ry(gamma)
        const r11 = cZ * cY - sZ * sX * sY;
        const r12 = -cX * sZ;
        const r13 = cY * sZ * sX + cZ * sY;

        const r21 = cY * sZ + cZ * sX * sY;
        const r22 = cZ * cX;
        const r23 = sZ * sY - cZ * cY * sX;

        const r31 = -cX * sY;
        const r32 = sX;
        const r33 = cX * cY;

        // Qurilma koordinatasida orqa kamera -Z ga qaraydi
        const fwd = [-r13, -r23, -r33];
        let right = [r11, r21, r31];
        let up    = [r12, r22, r32];

        // Ekran burilishini (16:9 gorizontal yoki vertikal) hisobga olish
        const screenAng = ((screen.orientation && screen.orientation.angle) || window.orientation || 0) * DEG;
        if (screenAng !== 0) {
            const cs = Math.cos(screenAng), sn = Math.sin(screenAng);
            const nRight = [
                right[0] * cs - up[0] * sn,
                right[1] * cs - up[1] * sn,
                right[2] * cs - up[2] * sn
            ];
            const nUp = [
                right[0] * sn + up[0] * cs,
                right[1] * sn + up[1] * cs,
                right[2] * sn + up[2] * cs
            ];
            right = nRight;
            up = nUp;
        }

        camForward = fwd;
        camRight = right;
        camUp = up;
        hasGyro = true;
    }

    function dot(a, b) {
        return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    }

    function project(v) {
        const cz = dot(v, camForward);
        if (cz <= 0.15) return null; // Kamera ortida
        const cx = dot(v, camRight);
        const cy = dot(v, camUp);
        return {
            x: width * 0.5 + (cx / cz) * focal,
            y: height * 0.5 - (cy / cz) * focal,
            scale: Math.min(1.3, 1 / cz)
        };
    }

    // --- 3. O'Q TEKKANDA TESHIK + UCHQUN + TUTUN YARATISH ---
    function spawnImpact() {
        // Giroskop hali ishlamagan bo'lsa ham markazga qo'yish
        const dir = hasGyro ? [...camForward] : [0, 0, -1];

        // 1) Doimiy qoladigan teshikcha
        holes.push({
            v: dir,
            type: Math.floor(Math.random() * decalSprites.length),
            rot: Math.random() * Math.PI * 2,
            size: 26 + Math.random() * 10
        });
        if (holes.length > MAX_HOLES) holes.shift();

        // 2) Bir lahzalik uchqunlar (8 dona)
        for (let i = 0; i < 8; i++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 1.8 + Math.random() * 3.8;
            particles.push({
                kind: 'spark',
                v: dir,
                ox: 0,
                oy: 0,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd - 1.2,
                life: 1,
                decay: 0.055 + Math.random() * 0.04,
                size: 1.8 + Math.random() * 1.8
            });
        }

        // 3) Bir lahzalik tutun va chang buluti (7 dona)
        for (let i = 0; i < 7; i++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 0.35 + Math.random() * 1.1;
            particles.push({
                kind: 'smoke',
                v: dir,
                ox: (Math.random() - 0.5) * 8,
                oy: (Math.random() - 0.5) * 8,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd - 0.9, // tutun yuqoriga ko'tariladi
                life: 1,
                decay: 0.016 + Math.random() * 0.012,
                size: 10 + Math.random() * 12,
                grow: 0.55 + Math.random() * 0.45
            });
        }
    }

    // --- 4. CHIZISH SIKLI (60 FPS) ---
    function render() {
        ctx.clearRect(0, 0, width, height);

        // 1. Saqlangan barcha o'q teshiklari
        for (let i = 0; i < holes.length; i++) {
            const h = holes[i];
            const p = project(h.v);
            if (!p) continue;
            if (p.x < -50 || p.x > width + 50 || p.y < -50 || p.y > height + 50) continue;

            const sz = h.size * p.scale;
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(h.rot);
            ctx.drawImage(decalSprites[h.type], -sz * 0.5, -sz * 0.5, sz, sz);
            ctx.restore();
        }

        // 2. Uchqun va tutun animatsiyalari
        for (let i = particles.length - 1; i >= 0; i--) {
            const pt = particles[i];
            pt.life -= pt.decay;
            if (pt.life <= 0) {
                particles.splice(i, 1);
                continue;
            }

            pt.ox += pt.vx;
            pt.oy += pt.vy;
            if (pt.kind === 'spark') {
                pt.vy += 0.22; // gravitatsiya
            } else {
                pt.size += pt.grow;
                pt.vx *= 0.96;
                pt.vy *= 0.97;
            }

            const p = project(pt.v);
            if (!p) continue;
            const px = p.x + pt.ox;
            const py = p.y + pt.oy;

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

    // --- 5. ISHGA TUSHIRISH ---
    function resize() {
        width = window.innerWidth;
        height = window.innerHeight;
        if (canvas) {
            canvas.width = width;
            canvas.height = height;
        }
        // ~60° kamera burchagi uchun fokus masofasi
        focal = Math.max(width, height) * 0.86;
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

        window.addEventListener('deviceorientation', (e) => {
            if (e.alpha !== null && e.beta !== null && e.gamma !== null) {
                updateCameraBasis(e.alpha, e.beta, e.gamma);
            }
        }, true);

        // Otish tugmalariga avtomatik ulash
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
