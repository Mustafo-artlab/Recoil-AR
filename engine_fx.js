'use strict';

/**
 * PulseTag AR - 3-MODUL: 60 FPS Grafik Dvigateli (3D O'q, Tutun, Olov, Giliz, Qurol HUD)
 */
window.PulseEngine = window.PulseEngine || {};

window.PulseEngine.FX = {
    canvas: null,
    ctx: null,
    width: 0,
    height: 0,

    tracerPool: null,
    particlePool: null,
    shellPool: null,
    impactPool: null,

    init(canvasEl) {
        const ObjectPool = window.PulseEngine.ObjectPool;
        this.canvas = canvasEl;
        this.ctx = canvasEl.getContext('2d', { alpha: true });
        this.resize();

        // Zero-GC Object Pools (60 FPS da qotmaslik uchun)
        this.tracerPool = new ObjectPool(() => ({
            x: 0, y: 0, tx: 0, ty: 0,
            progress: 0, speed: 8, width: 6, color: '#ffcf55'
        }), 60);

        this.particlePool = new ObjectPool(() => ({
            type: 'smoke', x: 0, y: 0, vx: 0, vy: 0,
            size: 10, growth: 20, gravity: 0, drag: 1,
            alpha: 1, life: 0, maxLife: 0.6, color: '210,210,210'
        }), 220);

        this.shellPool = new ObjectPool(() => ({
            x: 0, y: 0, vx: 0, vy: 0,
            rot: 0, vRot: 0, life: 0, maxLife: 1.0,
            bounced: false, color: '#d4a33a'
        }), 50);

        this.impactPool = new ObjectPool(() => ({
            x: 0, y: 0, radius: 4, maxRadius: 42,
            life: 0, maxLife: 0.22, color: '#ff9d2e'
        }), 30);
    },

    resize() {
        if (!this.canvas) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        this.width = window.innerWidth;
        this.height = window.innerHeight;
        this.canvas.width = Math.floor(this.width * dpr);
        this.canvas.height = Math.floor(this.height * dpr);
        this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    },

    spawnShotFX(weapon, State) {
        const MathUtils = window.PulseEngine.MathUtils;
        const cx = this.width * 0.5;
        const cy = this.height * 0.5;

        // Stvol chiqish nuqtasi (giroskop va recoil bilan moslashgan)
        const muzzleX = cx + this.width * 0.16 + State.swayX * 0.6;
        const muzzleY = this.height * 0.86 + State.recoilOffsetY * 0.4;

        // 1. 3D perspektiv o'q izi (Tracer)
        const t = this.tracerPool.acquire();
        const spread = State.crosshairBloom * 14;
        t.x = muzzleX;
        t.y = muzzleY;
        t.tx = cx + MathUtils.rand(-spread, spread);
        t.ty = cy + MathUtils.rand(-spread, spread);
        t.progress = 0;
        t.speed = weapon.tracerSpeed;
        t.width = weapon.tracerWidth;
        t.color = weapon.tracerColor;

        // 2. Porox tutuni (ko'p qatlamli)
        for (let i = 0; i < weapon.smokeCount; i++) {
            const p = this.particlePool.acquire();
            const angle = MathUtils.rand(0, Math.PI * 2);
            const speed = MathUtils.rand(20, 120);
            p.type = 'smoke';
            p.x = muzzleX + MathUtils.rand(-16, 16);
            p.y = muzzleY + MathUtils.rand(-12, 8);
            p.vx = Math.cos(angle) * speed * 0.55;
            p.vy = -MathUtils.rand(65, 165);
            p.size = MathUtils.rand(10, 22) * weapon.muzzleScale;
            p.growth = MathUtils.rand(28, 55);
            p.gravity = -18;
            p.drag = 0.96;
            p.alpha = MathUtils.rand(0.32, 0.55);
            p.life = 0;
            p.maxLife = MathUtils.rand(0.55, 1.05);
            p.color = '215,215,215';
        }

        // 3. Olovli uchqunlar
        for (let i = 0; i < weapon.sparkCount; i++) {
            const p = this.particlePool.acquire();
            const angle = -Math.PI * 0.5 + MathUtils.rand(-0.85, 0.85);
            const speed = MathUtils.rand(160, 380);
            p.type = 'spark';
            p.x = muzzleX;
            p.y = muzzleY - 8;
            p.vx = Math.cos(angle) * speed;
            p.vy = Math.sin(angle) * speed;
            p.size = MathUtils.rand(2, 3.8);
            p.growth = 0;
            p.gravity = 620;
            p.drag = 0.985;
            p.alpha = 1;
            p.life = 0;
            p.maxLife = MathUtils.rand(0.16, 0.34);
            p.color = '255,205,90';
        }

        // 4. Uchib chiquvchi jez giliz
        const s = this.shellPool.acquire();
        s.x = muzzleX + 22;
        s.y = muzzleY - 38;
        s.vx = MathUtils.rand(135, 250);
        s.vy = -MathUtils.rand(240, 370);
        s.rot = MathUtils.rand(0, Math.PI * 2);
        s.vRot = MathUtils.rand(-18, 18);
        s.life = 0;
        s.maxLife = MathUtils.rand(0.85, 1.25);
        s.bounced = false;
        s.color = weapon.shellColor;
    },

    spawnImpact(x, y, isCrit = false) {
        const imp = this.impactPool.acquire();
        imp.x = x;
        imp.y = y;
        imp.radius = 4;
        imp.maxRadius = isCrit ? 62 : 38;
        imp.life = 0;
        imp.maxLife = isCrit ? 0.3 : 0.2;
        imp.color = isCrit ? '#ff2a2a' : '#ffaa22';
    },

    // Pastki qismda taktik qurol siluetini chizish (GTA/FPS uslubida)
    drawWeaponViewmodel(weapon, State) {
        const ctx = this.ctx;
        const baseX = this.width * 0.68 + State.swayX * 1.1;
        const baseY = this.height * 0.88 + State.recoilOffsetY + State.swayY * 0.7;
        const reloadDip = State.reloading ? 75 : 0;

        ctx.save();
        ctx.translate(baseX, baseY + reloadDip);
        ctx.rotate(State.reloading ? 0.28 : -State.recoilOffsetY * 0.004);

        const scale = weapon.id === 'sniper' ? 1.25 : weapon.id === 'plasma' ? 1.12 : 1.0;
        ctx.scale(scale, scale);

        // Qurol korpusi (metall gradient)
        const bodyGrad = ctx.createLinearGradient(-90, -40, 90, 30);
        bodyGrad.addColorStop(0, '#3a4048');
        bodyGrad.addColorStop(0.5, '#1d2126');
        bodyGrad.addColorStop(1, '#0e1013');

        ctx.fillStyle = bodyGrad;
        ctx.beginPath();
        ctx.roundRect(-95, -24, 175, 34, 6);
        ctx.fill();

        // Stvol (barrel)
        ctx.fillStyle = '#121518';
        ctx.fillRect(-135, -17, 46, 12);

        // Optik nishon (sniper/carbine uchun)
        if (weapon.id !== 'laser') {
            ctx.fillStyle = '#252a30';
            ctx.fillRect(-45, -36, 86, 13);
            ctx.fillStyle = '#ff6a00';
            ctx.fillRect(-42, -33, 8, 7);
        }

        // Muzzle flash (otish paytidagi olov)
        if (State.muzzleTimer > 0) {
            const mGrad = ctx.createRadialGradient(-145, -11, 2, -145, -11, 68 * weapon.muzzleScale);
            mGrad.addColorStop(0, 'rgba(255,255,240,0.98)');
            mGrad.addColorStop(0.35, 'rgba(255,165,30,0.85)');
            mGrad.addColorStop(1, 'rgba(255,60,0,0)');
            ctx.fillStyle = mGrad;
            ctx.beginPath();
            ctx.arc(-145, -11, 68 * weapon.muzzleScale, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.restore();
    },

    // Hitmarker (X belgisi)
    drawHitmarker(State) {
        if (State.hitmarkerTimer <= 0) return;
        const ctx = this.ctx;
        const cx = this.width * 0.5;
        const cy = this.height * 0.5;
        const alpha = Math.min(1, State.hitmarkerTimer * 5);

        ctx.save();
        ctx.strokeStyle = State.hitmarkerCrit
            ? `rgba(255, 45, 45, ${alpha})`
            : `rgba(255, 255, 255, ${alpha})`;
        ctx.lineWidth = State.hitmarkerCrit ? 3.5 : 2.5;
        ctx.beginPath();

        const gap = 8;
        const len = 18;
        // 4 ta diagonal chiziq
        ctx.moveTo(cx - gap, cy - gap); ctx.lineTo(cx - len, cy - len);
        ctx.moveTo(cx + gap, cy - gap); ctx.lineTo(cx + len, cy - len);
        ctx.moveTo(cx - gap, cy + gap); ctx.lineTo(cx - len, cy + len);
        ctx.moveTo(cx + gap, cy + gap); ctx.lineTo(cx + len, cy + len);
        ctx.stroke();
        ctx.restore();
    },

    render(dt, State) {
        const ctx = this.ctx;
        ctx.clearRect(0, 0, this.width, this.height);

        ctx.save();
        // Kamera silkinishi (recoil shake)
        if (State.screenShake > 0.25) {
            const sx = (Math.random() - 0.5) * State.screenShake;
            const sy = (Math.random() - 0.5) * State.screenShake;
            ctx.translate(sx, sy);
        }

        // 1. Tutun va uchqunlar
        const pActive = this.particlePool.active;
        for (let i = pActive.length - 1; i >= 0; i--) {
            const p = pActive[i];
            p.life += dt;
            if (p.life >= p.maxLife) {
                this.particlePool.releaseAt(i);
                continue;
            }
            p.vx *= p.drag;
            p.vy = p.vy * p.drag + p.gravity * dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.size += p.growth * dt;

            const ratio = 1 - p.life / p.maxLife;
            ctx.fillStyle = `rgba(${p.color},${(p.alpha * ratio).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
        }

        // 2. 3D perspektiv o'q izlari (Tracers)
        const tActive = this.tracerPool.active;
        for (let i = tActive.length - 1; i >= 0; i--) {
            const t = tActive[i];
            t.progress += t.speed * dt;
            if (t.progress >= 1) {
                this.spawnImpact(t.tx, t.ty, State.hitmarkerCrit);
                this.tracerPool.releaseAt(i);
                continue;
            }
            const curX = t.x + (t.tx - t.x) * t.progress;
            const curY = t.y + (t.ty - t.y) * t.progress;
            const tailP = Math.max(0, t.progress - 0.26);
            const tailX = t.x + (t.tx - t.x) * tailP;
            const tailY = t.y + (t.ty - t.y) * tailP;

            const w = Math.max(1.2, (1 - t.progress) * t.width);
            ctx.strokeStyle = t.color;
            ctx.lineWidth = w;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(tailX, tailY);
            ctx.lineTo(curX, curY);
            ctx.stroke();

            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = w * 0.42;
            ctx.beginPath();
            ctx.moveTo(tailX, tailY);
            ctx.lineTo(curX, curY);
            ctx.stroke();
        }

        // 3. Zarba (Impact) to'lqinlari
        const iActive = this.impactPool.active;
        for (let i = iActive.length - 1; i >= 0; i--) {
            const imp = iActive[i];
            imp.life += dt;
            if (imp.life >= imp.maxLife) {
                this.impactPool.releaseAt(i);
                continue;
            }
            const ratio = imp.life / imp.maxLife;
            const r = imp.radius + (imp.maxRadius - imp.radius) * ratio;
            ctx.strokeStyle = imp.color;
            ctx.globalAlpha = 1 - ratio;
            ctx.lineWidth = 3 * (1 - ratio);
            ctx.beginPath();
            ctx.arc(imp.x, imp.y, r, 0, Math.PI * 2);
            ctx.stroke();
            ctx.globalAlpha = 1;
        }

        // 4. Gravitatsiyali jez gilizlar
        const sActive = this.shellPool.active;
        for (let i = sActive.length - 1; i >= 0; i--) {
            const s = sActive[i];
            s.life += dt;
            if (s.life >= s.maxLife) {
                this.shellPool.releaseAt(i);
                continue;
            }
            s.x += s.vx * dt;
            s.y += s.vy * dt;
            s.vy += 1050 * dt;
            s.rot += s.vRot * dt;

            // Pastki qismdan yengil sakrash effekti
            if (!s.bounced && s.y > this.height * 0.94 && s.vy > 0) {
                s.vy *= -0.35;
                s.vx *= 0.6;
                s.vRot *= 0.5;
                s.bounced = true;
            }

            ctx.save();
            ctx.translate(s.x, s.y);
            ctx.rotate(s.rot);
            ctx.fillStyle = s.color;
            ctx.fillRect(-8, -3, 16, 6);
            ctx.fillStyle = '#fff0a8';
            ctx.fillRect(-8, -3, 16, 2);
            ctx.restore();
        }

        // 5. Taktik qurol silueti
        this.drawWeaponViewmodel(State.getCurrentWeapon(), State);

        // 6. Hitmarker
        this.drawHitmarker(State);

        // 7. Ekran chaqnashi (flash)
        if (State.flashAlpha > 0.01) {
            ctx.fillStyle = `rgba(255, 225, 160, ${State.flashAlpha.toFixed(3)})`;
            ctx.fillRect(0, 0, this.width, this.height);
        }

        ctx.restore();
    }
};
      
