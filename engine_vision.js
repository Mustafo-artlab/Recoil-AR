'use strict';

/**
 * PulseTag AR - 2-MODUL: Kamera (30 FPS), Fonar (Spichka), Giroskop va Nishon Tahlili
 */
window.PulseEngine = window.PulseEngine || {};

window.PulseEngine.Vision = {
    videoEl: null,
    stream: null,
    videoTrack: null,
    torchSupported: false,
    torchTimer: null,
    cameraReady: false,

    // Nishon markazini tahlil qilish uchun yengil yashirin (offscreen) canvas
    scanCanvas: null,
    scanCtx: null,
    prevCenterData: null,

    // Giroskop holati
    gyroEnabled: false,
    lastBeta: null,
    lastGamma: null,

    init(videoElement) {
        this.videoEl = videoElement;

        // 32x32 pikselli juda yengil tahlil oynasi (CPU ni umuman qiynamaydi)
        this.scanCanvas = document.createElement('canvas');
        this.scanCanvas.width = 32;
        this.scanCanvas.height = 32;
        this.scanCtx = this.scanCanvas.getContext('2d', { willReadFrequently: true });

        this.initGyroscope();
    },

    // Kamerani 30 FPS da barqaror ochish
    async startCamera() {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            return { ok: false, error: 'Brauzer kamerani qo\'llab-quvvatlamaydi' };
        }

        const constraints = {
            video: {
                facingMode: { ideal: 'environment' },
                width: { ideal: 1280, max: 1920 },
                height: { ideal: 720, max: 1080 },
                frameRate: { ideal: 30, max: 30 }
            },
            audio: false
        };

        try {
            this.stream = await navigator.mediaDevices.getUserMedia(constraints);
            this.videoEl.srcObject = this.stream;
            await this.videoEl.play();

            this.videoTrack = this.stream.getVideoTracks()[0] || null;
            this.cameraReady = true;

            // Fonar (spichka) imkoniyatini tekshirish
            if (this.videoTrack && typeof this.videoTrack.getCapabilities === 'function') {
                const caps = this.videoTrack.getCapabilities();
                if (caps && caps.torch) {
                    this.torchSupported = true;
                }
            }

            return { ok: true, torch: this.torchSupported };
        } catch (err) {
            // Agar orqa kamera ochilmasa, har qanday mavjud kamerani sinab ko'rish
            try {
                this.stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
                this.videoEl.srcObject = this.stream;
                await this.videoEl.play();
                this.videoTrack = this.stream.getVideoTracks()[0] || null;
                this.cameraReady = true;
                return { ok: true, torch: false };
            } catch (fallbackErr) {
                return { ok: false, error: 'Kamera ruxsati berilmadi' };
            }
        }
    },

    // Fonarni (spichkani) aniq millisekundga chaqnatish
    flashTorch(durationMs = 50) {
        if (!this.torchSupported || !this.videoTrack) return;

        clearTimeout(this.torchTimer);
        this.videoTrack.applyConstraints({
            advanced: [{ torch: true }]
        }).catch(() => {});

        this.torchTimer = setTimeout(() => {
            if (!this.videoTrack) return;
            this.videoTrack.applyConstraints({
                advanced: [{ torch: false }]
            }).catch(() => {});
        }, durationMs);
    },

    // Zarba olganda spichkani 2-3 marta tez miltillatish (Realistik hit-feedback)
    flashHitPattern() {
        if (!this.torchSupported || !this.videoTrack) return;
        this.flashTorch(90);
        setTimeout(() => this.flashTorch(90), 160);
    },

    // Telefon vibratsiyasi (xavfsiz chaqiruv)
    vibrate(pattern) {
        if (navigator && typeof navigator.vibrate === 'function') {
            try {
                navigator.vibrate(pattern);
            } catch (_) {}
        }
    },

    // Giroskop orqali qo'l harakatini sezish (GTA/FPS kabi qurol siljishi)
    initGyroscope() {
        const handleOrientation = (e) => {
            if (e.beta === null || e.gamma === null) return;
            const State = window.PulseEngine.State;
            const MathUtils = window.PulseEngine.MathUtils;

            if (this.lastBeta !== null && this.lastGamma !== null) {
                const dBeta = e.beta - this.lastBeta;
                const dGamma = e.gamma - this.lastGamma;

                // Keskin sakrashlarni filtrlash
                if (Math.abs(dBeta) < 25 && Math.abs(dGamma) < 25) {
                    State.targetSwayX = MathUtils.clamp(State.targetSwayX - dGamma * 2.2, -26, 26);
                    State.targetSwayY = MathUtils.clamp(State.targetSwayY - dBeta * 2.2, -22, 22);
                }
            }
            this.lastBeta = e.beta;
            this.lastGamma = e.gamma;
            this.gyroEnabled = true;
        };

        if (typeof window.DeviceOrientationEvent !== 'undefined') {
            window.addEventListener('deviceorientation', handleOrientation, true);
        }
    },

    // Nishon markazidagi harakat/obyektni tahlil qilish (Yakka o'yinda ham jonli hitmarker uchun)
    analyzeTargetAtCenter() {
        if (!this.cameraReady || !this.videoEl || this.videoEl.readyState < 2) {
            return { hit: false, crit: false };
        }

        const vw = this.videoEl.videoWidth;
        const vh = this.videoEl.videoHeight;
        if (!vw || !vh) return { hit: false, crit: false };

        // Kamera markazidan 120x120 qismni kesib olib 32x32 ga kichraytiramiz
        const cropSize = Math.min(vw, vh) * 0.22;
        const sx = (vw - cropSize) / 2;
        const sy = (vh - cropSize) / 2;

        this.scanCtx.drawImage(this.videoEl, sx, sy, cropSize, cropSize, 0, 0, 32, 32);
        const frame = this.scanCtx.getImageData(0, 0, 32, 32).data;

        let motionScore = 0;
        let contrastScore = 0;

        if (this.prevCenterData) {
            for (let i = 0; i < frame.length; i += 16) {
                const diff =
                    Math.abs(frame[i] - this.prevCenterData[i]) +
                    Math.abs(frame[i + 1] - this.prevCenterData[i + 1]) +
                    Math.abs(frame[i + 2] - this.prevCenterData[i + 2]);
                if (diff > 45) motionScore++;

                // Kontrast (obyekt qirralarini sezish)
                const lum = (frame[i] + frame[i + 1] + frame[i + 2]) / 3;
                if (lum > 40 && lum < 220) contrastScore++;
            }
        }

        // Joriy kadrni saqlab qo'yamiz
        this.prevCenterData = new Uint8ClampedArray(frame);

        // Agar markazda harakatlanayotgan obyekt yoki aniq nishon bo'lsa
        const hit = motionScore >= 6 || contrastScore >= 95;
        const crit = motionScore >= 18;
        return { hit, crit };
    },

    // Kamerani to'xtatish (kerak bo'lganda)
    stopCamera() {
        if (this.stream) {
            this.stream.getTracks().forEach(t => t.stop());
            this.stream = null;
            this.videoTrack = null;
            this.cameraReady = false;
        }
    }
};
          
