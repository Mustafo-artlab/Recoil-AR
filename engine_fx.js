'use strict';

/**
 * PulseTag AR - Counter-Strike 60 FPS Viewmodel (Qo'l + Qurol + Zatvor + Olov)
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
    slideKick: 0,

    init(canvasEl) {
        const ObjectPool = window.PulseEngine.ObjectPool;
        this.canvas = canvasEl;
        this.ctx = canvasEl.getContext('2d', { alpha: true });
        this.resize();

        this.tracerPool = new ObjectPool(() => ({
            x: 0, y: 0, tx: 0, ty: 0,
            progress: 0, speed: 9, width: 5, color: '#ffe082'
        }), 50);

        this.particlePool = new ObjectPool(() => ({
            type: 'smoke', x: 0, y: 0, vx: 0, vy: 0,
            size: 10, growth: 24, gravity: 0, drag: 0.96,
            alpha: 1, life: 0, maxLife: 0.5, color: '210,210,210'
        }), 180);

        this.shellPool = new ObjectPool(() => ({
            x: 0, y: 0, vx: 0, vy: 0,
            rot: 0, vRot: 0, life: 0, maxLife: 0.95,
            bounced: false, color: '#d4a33a'
        }), 40);

        this.impactPool = new ObjectPool(() => ({
            x: 0, y: 0, radius: 3, maxRadius: 34,
            life: 0, maxLife: 0.18, color: '#ffae33'
        }), 25);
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

        this.slideKick = 1.0;

        const muzzleX = this.width * 0.58 + State.swayX * 0.7;
        const muzzleY = this.height * 0.66 + State.recoilOffsetY * 0.4;

        // 1. O'q izi (Tracer)
        const t = this.tracerPool.acquire();
        const spread = State.crosshairBloom * 12;
        t.x = muzzleX;
        t.y = muzzleY;
        t.tx = cx + MathUtils.rand(-spread, spread);
        t.ty = cy + MathUtils.rand(-spread, spread);
        t.progress = 0;
        t.speed = weapon.tracerSpeed;
        t.width = weapon.tracerWidth;
        t.color = weapon.tracerColor;

        // 2. Porox tutuni
        for (let i = 0; i < weapon.smokeCount; i++) {
            const p = this.particlePool.acquire();
            const angle = MathUtils.rand(0, Math.PI * 2);
            const speed = MathUtils.rand(18, 95);
            p.type = 'smoke';
            p.x = muzzleX + MathUtils.rand(-12, 12);
            p.y = muzzleY + MathUtils.rand(-10, 10);
            p.vx = Math.cos(angle) * speed * 0.5;
            p.vy = -MathUtils.rand(55, 140);
            p.size = MathUtils.rand(9, 18) * weapon.muzzleScale;
            p.growth = MathUtils.rand(24, 48);
            p.gravity = -15;
            p.drag = 0.96;
            p.alpha = MathUtils.rand(0.28, 0.48);
            p.life = 0;
            p.maxLife = MathUtils.rand(0.45, 0.9);
            p.color = '215,215,215';
        }

        // 3. Olovli uchqunlar
        for (let i = 0; i < weapon.sparkCount; i++) {
            const p = this.particlePool.acquire();
            const angle = -Math.PI * 0.65 + MathUtils.rand(-0.7, 0.7);
            const speed = MathUtils.rand(150, 340);
            p.type = 'spark';
            p.x = muzzleX;
            p.y = muzzleY;
            p.vx = Math.cos(angle) * speed;
            p.vy = Math.sin(angle) * speed;
            p.size = MathUtils.rand(1.8, 3.2);
            p.growth = 0;
            p.gravity = 580;
            p.drag = 0.985;
            p.alpha = 1;
            p.life = 0;
            p.maxLife = MathUtils.rand(0.14, 0.28);
            p.color = '255,210,100';
        }

        // 4. O'ng tomonga uchib chiquvchi jez giliz
        const s = this.shellPool.acquire();
        s.x = this.width * 0.68 + State.swayX;
        s.y = this.height * 0.73 + State.recoilOffsetY * 0.4;
        s.vx = MathUtils.rand(150, 260);
        s.vy = -MathUtils.rand(220, 340);
        s.rot = MathUtils.rand(0, Math.PI * 2);
        s.vRot = MathUtils.rand(-20, 20);
        s.life = 0;
        s.maxLife = MathUtils.rand(0.8, 1.15);
        s.bounced = false;
        s.color = weapon.shellColor;
    },

    spawnImpact(x, y, isCrit = false) {
        const imp = this.impactPool.acquire();
        imp.x = x;
        imp.y = y;
        imp.radius = 3;
        imp.maxRadius = isCrit ? 52 : 32;
        imp.life = 0;
        imp.maxLife = isCrit ? 0.25 : 0.18;
        imp.color = isCrit ? '#ff3333' : '#ffbb44';
    },
    /**
     * Counter-Strike 1st-Person Qo'l + Qurol Viewmodel (60 FPS)
     */
    drawCSViewmodel(weapon, State) {
        const ctx = this.ctx;
        const w = this.width;
        const h = this.height;

        const breathe = Math.sin(performance.now() * 0.0028) * 3.5;
        const reloadDip = State.reloading ? 95 : 0;
        const kickY = State.recoilOffsetY * 1.15;
        const kickRot = -State.recoilOffsetY * 0.0075;
        const slideOffset = this.slideKick * 22;

        const originX = w * 0.72 + State.swayX * 1.15;
        const originY = h * 0.84 + breathe + kickY + reloadDip + State.swayY * 0.8;

        ctx.save();
        ctx.translate(originX, originY);
        ctx.rotate(-0.28 + kickRot + (State.reloading ? 0.35 : 0));

        const scale = Math.min(w / 390, 1.25);
        ctx.scale(scale, scale);

        // --- 1. CHAP QO'L (Yordamchi taktik qo'l) ---
        ctx.save();
        ctx.fillStyle = '#2b3036';
        ctx.beginPath();
        ctx.roundRect(-155, 42, 95, 130, 18);
        ctx.fill();

        const leftGlove = ctx.createLinearGradient(-110, 15, -35, 85);
        leftGlove.addColorStop(0, '#3a3f46');
        leftGlove.addColorStop(1, '#191c20');
        ctx.fillStyle = leftGlove;
        ctx.beginPath();
        ctx.roundRect(-105, 18, 72, 62, 16);
        ctx.fill();

        ctx.fillStyle = '#c89b7b';
        for (let i = 0; i < 3; i++) {
            ctx.beginPath();
            ctx.roundRect(-58 + i * 14, 14 + i * 7, 13, 24, 6);
            ctx.fill();
        }
        ctx.restore();

        // --- 2. QUROL KORPUSI (CS Glock / M4A1 / AWP) ---
        if (weapon.id === 'laser') {
            // === DESERT EAGLE / GLOCK-19 TACTICAL ===
            ctx.fillStyle = '#181b1f';
            ctx.beginPath();
            ctx.moveTo(-25, 10);
            ctx.lineTo(28, 10);
            ctx.lineTo(48, 95);
            ctx.lineTo(-4, 95);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = '#252a30';
            ctx.beginPath();
            ctx.roundRect(-118, -16, 156, 28, 5);
            ctx.fill();

            ctx.strokeStyle = '#181b1f';
            ctx.lineWidth = 6;
            ctx.beginPath();
            ctx.moveTo(-42, 12);
            ctx.lineTo(-42, 34);
            ctx.lineTo(-8, 34);
            ctx.stroke();

            // Harakatlanuvchi zatvor (Slide)
            ctx.save();
            ctx.translate(slideOffset, 0);
            const slideGrad = ctx.createLinearGradient(-122, -48, 42, -12);
            slideGrad.addColorStop(0, '#5a636e');
            slideGrad.addColorStop(0.45, '#2e343b');
            slideGrad.addColorStop(1, '#171a1e');
            ctx.fillStyle = slideGrad;
            ctx.beginPath();
            ctx.roundRect(-124, -46, 164, 32, 4);
            ctx.fill();

            ctx.fillStyle = 'rgba(0,0,0,0.45)';
            for (let i = 0; i < 6; i++) {
                ctx.fillRect(6 + i * 5, -42, 2.5, 24);
            }

            ctx.fillStyle = '#111';
            ctx.fillRect(-118, -53, 8, 7);
            ctx.fillRect(26, -53, 10, 7);
            ctx.fillStyle = '#39ff14';
            ctx.fillRect(-116, -52, 4, 4);
            ctx.restore();
        } else if (weapon.id === 'plasma') {
            // === M4A1-S CARBINE ===
            ctx.fillStyle = '#16191d';
            ctx.fillRect(-195, -24, 90, 14);
            ctx.fillStyle = '#252a32';
            ctx.beginPath();
            ctx.roundRect(-112, -34, 165, 36, 5);
            ctx.fill();
            ctx.fillStyle = '#1a1d22';
            ctx.beginPath();
            ctx.moveTo(-45, 2);
            ctx.lineTo(-18, 2);
            ctx.lineTo(-26, 65);
            ctx.lineTo(-54, 62);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#121519';
            ctx.fillRect(-55, -52, 78, 18);
            ctx.fillStyle = '#ff3b00';
            ctx.fillRect(-48, -46, 8, 6);
        } else {
            // === AWP MAGNUM ===
            ctx.fillStyle = '#15181c';
            ctx.fillRect(-215, -26, 115, 11);
            ctx.fillStyle = '#3a4a35';
            ctx.beginPath();
            ctx.roundRect(-108, -28, 175, 36, 6);
            ctx.fill();
            ctx.fillStyle = '#181c20';
            ctx.beginPath();
            ctx.roundRect(-85, -58, 115, 22, 6);
            ctx.fill();
            ctx.fillStyle = '#2a7fff';
            ctx.fillRect(-82, -55, 6, 16);
        }

        // --- 3. O'NG QO'L (Asosiy qo'l + Taktik qo'lqop) ---
        ctx.save();
        ctx.fillStyle = '#23282e';
        ctx.beginPath();
        ctx.roundRect(14, 52, 82, 140, 20);
        ctx.fill();

        const rightGlove = ctx.createLinearGradient(-15, 10, 65, 85);
        rightGlove.addColorStop(0, '#444b54');
        rightGlove.addColorStop(1, '#1a1e24');
        ctx.fillStyle = rightGlove;
        ctx.beginPath();
        ctx.roundRect(-12, 12, 68, 66, 18);
        ctx.fill();

        ctx.fillStyle = '#121418';
        ctx.beginPath();
        ctx.roundRect(-6, 20, 48, 14, 6);
        ctx.fill();

        ctx.fillStyle = '#c89b7b';
        ctx.beginPath();
        ctx.roundRect(-24, 6, 26, 14, 7);
        ctx.fill();
        ctx.restore();

        // --- 4. CS USLUBIDAGI MUZZLE FLASH ---
        if (State.muzzleTimer > 0) {
            const mx = weapon.id === 'laser' ? -136 : weapon.id === 'plasma' ? -204 : -224;
            const my = -24;
            const r = 64 * weapon.muzzleScale;

            const grad = ctx.createRadialGradient(mx, my, 3, mx, my, r);
            grad.addColorStop(0, 'rgba(255,255,245,0.98)');
            grad.addColorStop(0.3, 'rgba(255,195,55,0.88)');
            grad.addColorStop(0.7, 'rgba(255,95,0,0.4)');
            grad.addColorStop(1, 'rgba(255,60,0,0)');

            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(mx, my, r, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.restore();
    },
    render(dt, State) {
        const ctx = this.ctx;
        ctx.clearRect(0, 0, this.width, this.height);

        // Zatvor qaytishi
        this.slideKick = Math.max(0, this.slideKick - dt * 11);

        ctx.save();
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

        // 2. O'q izlari (Tracers)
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
            const tailP = Math.max(0, t.progress - 0.24);
            const tailX = t.x + (t.tx - t.x) * tailP;
            const tailY = t.y + (t.ty - t.y) * tailP;

            const lw = Math.max(1, (1 - t.progress) * t.width);
            ctx.strokeStyle = t.color;
            ctx.lineWidth = lw;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(tailX, tailY);
            ctx.lineTo(curX, curY);
            ctx.stroke();
        }

        // 3. Zarba to'lqini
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
            ctx.lineWidth = 2.5 * (1 - ratio);
            ctx.beginPath();
            ctx.arc(imp.x, imp.y, r, 0, Math.PI * 2);
            ctx.stroke();
            ctx.globalAlpha = 1;
        }

        // 4. Jez gilizlar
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

            ctx.save();
            ctx.translate(s.x, s.y);
            ctx.rotate(s.rot);
            ctx.fillStyle = s.color;
            ctx.fillRect(-7, -2.5, 14, 5);
            ctx.restore();
        }

        // 5. Counter-Strike Qo'l + Qurol Viewmodel
        this.drawCSViewmodel(State.getCurrentWeapon(), State);

        // 6. Yengil ekran chaqnashi
        if (State.flashAlpha > 0.01) {
            ctx.fillStyle = `rgba(255, 225, 150, ${(State.flashAlpha * 0.55).toFixed(3)})`;
            ctx.fillRect(0, 0, this.width, this.height);
        }

        ctx.restore();
    }
};
