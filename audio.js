'use strict';

/**
 * PulseTag AR - Ovoz Dvigateli (Web Audio API)
 * Internetsiz realistik o'q, giliz, bo'sh chertish va qayta o'qlash tovushlari
 */
class SoundFX {
    constructor() {
        this.ctx = null;
        this.muted = false;
        this.noiseCache = {};
    }

    init() {
        if (!this.ctx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return;
            this.ctx = new AudioCtx();
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
        }
    }

    toggleMute() {
        this.muted = !this.muted;
        return this.muted;
    }

    getNoiseBuffer(durationSec) {
        const key = durationSec.toFixed(2);
        if (this.noiseCache[key]) return this.noiseCache[key];

        const sampleRate = this.ctx.sampleRate;
        const length = Math.floor(sampleRate * durationSec);
        const buffer = this.ctx.createBuffer(1, length, sampleRate);
        const data = buffer.getChannelData(0);

        for (let i = 0; i < length; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        this.noiseCache[key] = buffer;
        return buffer;
    }

    playShot(weapon = 'laser') {
        if (this.muted) return;
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        const isSniper = weapon === 'sniper';
        const isAuto = weapon === 'plasma';

        // 1. Porox portlashi (Filtered White Noise)
        const noiseDur = isSniper ? 0.42 : isAuto ? 0.18 : 0.16;
        const noise = this.ctx.createBufferSource();
        noise.buffer = this.getNoiseBuffer(noiseDur);

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(isSniper ? 3200 : isAuto ? 2400 : 2100, now);
        filter.frequency.exponentialRampToValueAtTime(isSniper ? 120 : 180, now + noiseDur);

        const noiseGain = this.ctx.createGain();
        noiseGain.gain.setValueAtTime(isSniper ? 1.0 : isAuto ? 0.72 : 0.8, now);
        noiseGain.gain.exponentialRampToValueAtTime(0.01, now + noiseDur);

        noise.connect(filter);
        filter.connect(noiseGain);
        noiseGain.connect(this.ctx.destination);
        noise.start(now);

        // 2. Zarba (Low-end bass punch)
        const osc = this.ctx.createOscillator();
        const oscGain = this.ctx.createGain();
        osc.type = isSniper ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(isSniper ? 130 : isAuto ? 155 : 190, now);
        osc.frequency.exponentialRampToValueAtTime(32, now + (isSniper ? 0.22 : 0.12));

        oscGain.gain.setValueAtTime(isSniper ? 0.95 : 0.8, now);
        oscGain.gain.exponentialRampToValueAtTime(0.01, now + (isSniper ? 0.24 : 0.14));

        osc.connect(oscGain);
        oscGain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + (isSniper ? 0.26 : 0.15));

        // 3. Yerga tushgan jez giliz ovozi
        this.playShellCasing(now + (isSniper ? 0.45 : 0.26) + Math.random() * 0.08);
    }

    playShellCasing(startTime) {
        if (this.muted || !this.ctx) return;

        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(3100 + Math.random() * 700, startTime);
        osc.frequency.exponentialRampToValueAtTime(2200, startTime + 0.06);

        gain.gain.setValueAtTime(0.06, startTime);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.07);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(startTime);
        osc.stop(startTime + 0.08);
    }

    playEmpty() {
        if (this.muted) return;
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(950, now);
        osc.frequency.exponentialRampToValueAtTime(320, now + 0.03);

        gain.gain.setValueAtTime(0.22, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.05);
    }

    playReload() {
        if (this.muted) return;
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        // 1. Magazin chiqishi
        this._mechClick(now, 420, 0.24);
        // 2. Yangi magazin kirishi
        this._mechClick(now + 0.45, 640, 0.34);
        // 3. Zatvor tortilishi
        this._mechClick(now + 0.85, 920, 0.4);
    }

    _mechClick(time, freq, vol) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, time);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.38, time + 0.07);

        gain.gain.setValueAtTime(vol, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.08);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(time);
        osc.stop(time + 0.09);
    }
}

window.soundFX = new SoundFX();
