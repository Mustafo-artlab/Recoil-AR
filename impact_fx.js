'use strict';

window.RecoilFX = (() => {
    let canvas, ctx;
    let w = window.innerWidth;
    let h = window.innerHeight;
    const particles = [];
    const marks = [];
    let bloodFlash = 0;

    function resize() {
        w = window.innerWidth;
        h = window.innerHeight;
        if (canvas) {
            canvas.width = w;
            canvas.height = h;
        }
    }

    // Oddiy o'q otilgandagi effekt (chaqnash + uchqun + tutun + recoil)
    function spawnShotFX() {
        const cx = w * 0.5;
        const cy = h * 0.5;

        const cam = document.getElementById('camera-feed');
        if (cam) {
            cam.style.transition = 'transform 60ms ease-out';
            cam.style.transform = `scale(1.03) translate(${(Math.random() - 0.5) * 8}px, 6px)`;
            setTimeout(() => {
                cam.style.transform = 'scale(1) translate(0, 0)';
            }, 65);
        }

        marks.push({ x: cx, y: cy, r: 22, life: 1, decay: 0.14 });

        for (let i = 0; i < 10; i++) {
            const a = Math.random() * Math.PI * 2;
            const s = 2.5 + Math.random() * 5.5;
            particles.push({
                kind: 'spark',
                x: cx, y: cy,
                vx: Math.cos(a) * s,
                vy: Math.sin(a) * s - 1.5,
                size: 2 + Math.random() * 2.2,
                life: 1,
                decay: 0.05 + Math.random() * 0.04
            });
        }

        for (let i = 0; i < 8; i++) {
            const a = Math.random() * Math.PI * 2;
            const s = 0.6 + Math.random() * 1.4;
            particles.push({
                kind: 'smoke',
                x: cx + (Math.random() - 0.5) * 10,
                y: cy + (Math.random() - 0.5) * 10,
                vx: Math.cos(a) * s,
                vy: Math.sin(a) * s - 1.2,
                size: 12 + Math.random() * 14,
                grow: 0.7,
                life: 1,
                decay: 0.02 + Math.random() * 0.015
            });
        }
    }

    // Odamga / raqibga o'q tekkandagi QIZIL QON effekti
    function spawnBlood(x = w * 0.5, y = h * 0.5) {
        bloodFlash = 0.65;

        // 1. Qizil qon sachrashi (18 ta tomchi)
        for (let i = 0; i < 18; i++) {
            const a = Math.random() * Math.PI * 2;
            const s = 2.2 + Math.random() * 7.5;
            particles.push({
                kind: 'blood',
                x: x + (Math.random() - 0.5) * 8,
                y: y + (Math.random() - 0.5) * 8,
                vx: Math.cos(a) * s,
                vy: Math.sin(a) * s - 1.8,
                size: 3 + Math.random() * 6,
                life: 1,
                decay: 0.022 + Math.random() * 0.018
            });
        }

        // 2. Markazdagi qizil tuman (spray)
        for (let i = 0; i < 5; i++) {
            const a = Math.random() * Math.PI * 2;
            const s = 0.5 + Math.random() * 1.5;
            particles.push({
                kind: 'bloodMist',
                x, y,
                vx: Math.cos(a) * s,
                vy: Math.sin(a) * s,
                size: 14 + Math.random() * 14,
                grow: 0.8,
                life: 1,
                decay: 0.032
            });
        }
    }

    function loop() {
        ctx.clearRect(0, 0, w, h);

        // Zarba paytidagi yengil qizil chaqnash
        if (bloodFlash > 0.01) {
            ctx.fillStyle = `rgba(180, 0, 0, ${bloodFlash * 0.28})`;
            ctx.fillRect(0, 0, w, h);
            bloodFlash *= 0.88;
        }

        // Chaqnash
        for (let i = marks.length - 1; i >= 0; i--) {
            const m = marks[i];
            m.life -= m.decay;
            if (m.life <= 0) { marks.splice(i, 1); continue; }
            const g = ctx.createRadialGradient(m.x, m.y, 1, m.x, m.y, m.r * (1.4 - m.life * 0.4));
            g.addColorStop(0, `rgba(255, 240, 180, ${m.life * 0.9})`);
            g.addColorStop(0.5, `rgba(255, 160, 50, ${m.life * 0.5})`);
            g.addColorStop(1, 'rgba(255, 100, 0, 0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(m.x, m.y, m.r * 1.4, 0, Math.PI * 2);
            ctx.fill();
        }

        // Uchqun, tutun va qon zarrachalari
        for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.life -= p.decay;
            if (p.life <= 0) { particles.splice(i, 1); continue; }

            p.x += p.vx;
            p.y += p.vy;

            if (p.kind === 'spark') {
                p.vy += 0.28;
                ctx.fillStyle = `rgba(255, ${Math.floor(170 + p.life * 80)}, 70, ${p.life})`;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
                ctx.fill();
            } else if (p.kind === 'smoke') {
                p.size += p.grow;
                p.vx *= 0.95;
                p.vy *= 0.96;
                const grad = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, p.size);
                grad.addColorStop(0, `rgba(210, 205, 195, ${p.life * 0.35})`);
                grad.addColorStop(1, 'rgba(130, 130, 130, 0)');
                ctx.fillStyle = grad;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
                ctx.fill();
            } else if (p.kind === 'blood') {
                p.vy += 0.34; // Qon tomchilari pastga tushadi
                p.vx *= 0.97;
                ctx.fillStyle = `rgba(195, 12, 18, ${p.life})`;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
                ctx.fill();
            } else if (p.kind === 'bloodMist') {
                p.size += p.grow;
                const grad = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, p.size);
                grad.addColorStop(0, `rgba(210, 15, 20, ${p.life * 0.48})`);
                grad.addColorStop(1, 'rgba(140, 0, 0, 0)');
                ctx.fillStyle = grad;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        requestAnimationFrame(loop);
    }

    function init() {
        if (document.getElementById('recoil-fx-canvas')) return;
        canvas = document.createElement('canvas');
        canvas.id = 'recoil-fx-canvas';
        canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:45';
        document.body.appendChild(canvas);
        ctx = canvas.getContext('2d');
        resize();

        window.addEventListener('resize', resize);
        ['btn-fire', 'btn-fire-left', 'btn-test-fire'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.addEventListener('touchstart', spawnShotFX, { passive: true });
        });

        requestAnimationFrame(loop);
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();

    return { spawnShotFX, spawnBlood };
})();
