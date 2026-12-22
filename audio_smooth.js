'use strict';

(() => {
    if (window.__recoilAudioSmoothV1) return;
    window.__recoilAudioSmoothV1 = true;

    function patchAudio() {
        const AE = window.AudioEngine;
        if (!AE || !AE.ctx) {
            setTimeout(patchAudio, 200);
            return;
        }

        // AudioContext uxlab qolsa darhol uyg'otish
        const wake = () => {
            try {
                if (AE.ctx.state === 'suspended') AE.ctx.resume();
            } catch (_) {}
        };
        document.addEventListener('touchstart', wake, { passive: true });
        document.addEventListener('pointerdown', wake, { passive: true });

        // Bir vaqtda juda ko'p ovoz to'planib, qotishini cheklash
        let activeVoices = 0;
        const MAX_VOICES = 6;
        let lastShotAt = 0;

        if (typeof AE.playBuffer === 'function') {
            AE.playBuffer = function (key, vol = 1.0, rateVar = 0.03) {
                if (!this.ctx || !this.buffers || !this.buffers[key]) return false;
                if (activeVoices >= MAX_VOICES) return true;

                try {
                    wake();
                    const s = this.ctx.createBufferSource();
                    s.buffer = this.buffers[key];
                    if (rateVar > 0) {
                        s.playbackRate.value = 1 + (Math.random() - 0.5) * rateVar;
                    }

                    const g = this.ctx.createGain();
                    g.gain.value = vol;

                    // Og'ir kompressor/reverbni chetlab o'tib, to'g'ridan-to'g'ri masterga ulash
                    const out = this.master || this.ctx.destination;
                    s.connect(g);
                    g.connect(out);

                    activeVoices++;
                    s.onended = () => {
                        activeVoices = Math.max(0, activeVoices - 1);
                        try { s.disconnect(); g.disconnect(); } catch (_) {}
                    };

                    s.start(0);
                    return true;
                } catch (_) {
                    return false;
                }
            };
        }

        // Tez otishda sintez/gilza ovozlari ustma-ust tushib, tiqilib qolmasligi uchun
        if (typeof AE.playShot === 'function') {
            const origShot = AE.playShot.bind(AE);
            AE.playShot = function (...args) {
                const now = performance.now();
                if (now - lastShotAt < 70) return;
                lastShotAt = now;
                return origShot(...args);
            };
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', patchAudio);
    } else {
        patchAudio();
    }
})();
