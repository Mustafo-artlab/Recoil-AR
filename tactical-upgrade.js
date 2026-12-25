'use strict';

(() => {
    if (window.__recoilTacticalUpgradeV6) return;
    window.__recoilTacticalUpgradeV6 = true;

    const MAG_SIZE = 30;
    const LOW_AMMO_AT = 8;

    // 3D AK-47 ni to'g'ri o'lcham va burchakka keltirish (tagi kesilmaydi)
    const AK_PRESET_KEY = 'recoil_ak_3d_v6';
    const AK_PRESET = {
        scale: 1.08,
        x: 0.25,
        y: -0.25,
        z: -0.50,
        ry: 178,
        rx: 2,
        rz: 0
    };

    const st = {
        lastAmmo: MAG_SIZE,
        reloading: false,
        scoped: false,
        audioCtx: null,
        hitTimer: null,
        dotTimer: null,
        reloadRaf: null,
        sensorsStarted: false
    };

    // Haqiqiy 3D prujina-inersiya fizikasi (radian va 3D birliklarda)
    const phys = {
        // Pozitsiya siljishi (3D metr)
        px: 0, py: 0, vpx: 0, vpy: 0,
        // Burchak siljishi (yaw Y, pitch X, tactical cant roll Z)
        yaw: 0, pitch: 0, roll: 0,
        vYaw: 0, vPitch: 0, vRoll: 0,
        tRoll: 0,
        // Otish va yurish
        kickPitch: 0, kickZ: 0,
        walkEnergy: 0, walkPhase: 0,
        lastAlpha: null, lastBeta: null, lastGamma: null,
        lastTime: performance.now()
    };

    const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

    function applyCenteredAKOnce() {
        try {
            if (localStorage.getItem(AK_PRESET_KEY) === '1') return;
        } catch (_) {}

        let applied = false;
        Object.keys(AK_PRESET).forEach((k) => {
            const el = document.getElementById('s-' + k);
            if (!el) return;
            el.value = String(AK_PRESET[k]);
            el.dispatchEvent(new Event('input', { bubbles: true }));
            applied = true;
        });

        // Stvol uchini qayta avtomatik aniqlash
        const autoBtn = document.getElementById('btn-auto-muzzle');
        if (autoBtn) autoBtn.click();

        if (applied) {
            try { localStorage.setItem(AK_PRESET_KEY, '1'); } catch (_) {}
        }
    }

    function playHitFX(isCrit) {
        try {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return;
            if (!st.audioCtx) st.audioCtx = new AC();
            if (st.audioCtx.state === 'suspended') st.audioCtx.resume().catch(() => {});
            const ac = st.audioCtx;
            const t = ac.currentTime;

            const osc = ac.createOscillator();
            const g = ac.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(isCrit ? 1900 : 1350, t);
            osc.frequency.exponentialRampToValueAtTime(620, t + 0.045);
            g.gain.setValueAtTime(0.16, t);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
            osc.connect(g).connect(ac.destination);
            osc.start(t);
            osc.stop(t + 0.055);
        } catch (_) {}
    }

    function makeEl(tag, id, cls, html) {
        const el = document.createElement(tag);
        if (id) el.id = id;
        el.className = ('tu-ui ' + (cls || '')).trim();
        el.dataset.csOwn = '1';
        if (html) el.innerHTML = html;
        return el;
    }

    const laserDot   = makeEl('div', 'tu-laser-dot', '', '');
    const hitmarker  = makeEl('div', 'tu-hitmarker', '', '<span></span><span></span><span></span><span></span>');
    const ammoMeter  = makeEl('div', 'tu-ammo-meter', '', '<div id="tu-ammo-fill"></div>');
    const ammoAlert  = makeEl('div', 'tu-ammo-alert', '', 'LOW AMMO');
    const reloadRing = makeEl('div', 'tu-reload-ring', '', `
        <svg viewBox="0 0 68 68">
            <circle id="tu-reload-bg" cx="34" cy="34" r="30"></circle>
            <circle id="tu-reload-fg" cx="34" cy="34" r="30"></circle>
        </svg>
        <div id="tu-reload-lbl">RELOAD</div>
    `);

    const allNodes = [laserDot, hitmarker, ammoMeter, ammoAlert, reloadRing];

    function mountAll() {
        const fs = document.fullscreenElement;
        const root = (fs && fs.tagName !== 'VIDEO' && fs.tagName !== 'CANVAS') ? fs : document.body;
        if (!root) return;
        allNodes.forEach(n => { if (!root.contains(n)) root.appendChild(n); });
    }

    // Sensorlar: 3D giroskop (yonbosh og'ish + burish) va akselerometr (yurish)
    function startSensors() {
        if (st.sensorsStarted) return;
        st.sensorsStarted = true;

        const reqPerm = (Evt) => {
            if (typeof Evt !== 'undefined' && typeof Evt.requestPermission === 'function') {
                Evt.requestPermission().catch(() => {});
            }
        };
        reqPerm(window.DeviceOrientationEvent);
        reqPerm(window.DeviceMotionEvent);

        const getOrientSign = () => {
            const ang = (screen.orientation && typeof screen.orientation.angle === 'number')
                ? screen.orientation.angle
                : (typeof window.orientation === 'number' ? window.orientation : 90);
            return ang === 270 || ang === -90 ? -1 : 1;
        };

        window.addEventListener('deviceorientation', (e) => {
            if (e.beta == null || e.gamma == null) return;
            const sign = getOrientSign();
            const isLand = window.innerWidth >= window.innerHeight;

            // Telefonni yonbosh qilganda qurolni burchakdan otgandek 3D og'dirish (±32°)
            const tiltDeg = isLand ? (e.beta * sign) : e.gamma;
            phys.tRoll = clamp((tiltDeg * 0.65) * (Math.PI / 180), -0.58, 0.58);

            // Burish inersiyasi
            if (phys.lastAlpha !== null && e.alpha !== null) {
                let dA = e.alpha - phys.lastAlpha;
                if (dA > 180) dA -= 360;
                if (dA < -180) dA += 360;
                const dPitch = (isLand ? e.gamma : e.beta) - (isLand ? phys.lastGamma : phys.lastBeta);

                if (Math.abs(dA) < 30 && Math.abs(dPitch) < 30) {
                    phys.vYaw += clamp(dA * 0.045, -0.9, 0.9);
                    phys.vPitch += clamp(dPitch * 0.035 * sign, -0.7, 0.7);
                    phys.vpx += clamp(dA * 0.015, -0.35, 0.35);
                }
            }
            phys.lastAlpha = e.alpha;
            phys.lastBeta = e.beta;
            phys.lastGamma = e.gamma;
        }, { passive: true });

        window.addEventListener('devicemotion', (e) => {
            const sign = getOrientSign();
            const rr = e.rotationRate;
            if (rr && (rr.alpha != null || rr.beta != null)) {
                phys.vYaw += clamp((rr.alpha || 0) * 0.0025, -0.6, 0.6);
                phys.vPitch += clamp((rr.beta || 0) * 0.002 * sign, -0.5, 0.5);
                phys.vRoll += clamp((rr.gamma || 0) * 0.002, -0.5, 0.5);
            }

            const acc = e.acceleration;
            if (acc && (acc.x != null || acc.y != null || acc.z != null)) {
                const ax = acc.x || 0, ay = acc.y || 0, az = acc.z || 0;
                const mag = Math.sqrt(ax * ax + ay * ay + az * az);
                if (mag > 0.65) {
                    phys.vpx += clamp(-ay * 0.025 * sign, -0.25, 0.25);
                    phys.vpy += clamp(ax * 0.025 * sign, -0.25, 0.25);
                    phys.walkEnergy = Math.min(1.5, phys.walkEnergy + mag * 0.14);
                }
            }
        }, { passive: true });
    }

    // Three.js ichiga bevosita ulanish (Haqiqiy 3D qurol + Haqiqiy 3D lazer)
    function hookThreeJS() {
        if (typeof THREE === 'undefined' || !THREE.WebGLRenderer) {
            setTimeout(hookThreeJS, 150);
            return;
        }
        if (THREE.WebGLRenderer.prototype.__tuHookedV6) return;
        THREE.WebGLRenderer.prototype.__tuHookedV6 = true;

        const origRender = THREE.WebGLRenderer.prototype.render;
        let cachedRig = null;
        let cachedMuzzle = null;
        let laserGroup = null;
        let laserCore = null;
        let laserGlow = null;

        const pStart = new THREE.Vector3();
        const pEnd   = new THREE.Vector3();
        const pMid   = new THREE.Vector3();

        function ensure3DObjects(scene) {
            if (!cachedRig) {
                for (let i = 0; i < scene.children.length; i++) {
                    const ch = scene.children[i];
                    if (ch && ch.isGroup && ch.children.length >= 2) {
                        const muzzle = ch.children.find(c => c.children && c.children.some(x => x.isPointLight));
                        if (muzzle) {
                            cachedRig = ch;
                            cachedMuzzle = muzzle;
                            break;
                        }
                    }
                }
            }

            if (cachedRig && !laserGroup) {
                laserGroup = new THREE.Group();

                // Ingichka yorqin 3D lazer o'zagi
                const coreGeo = new THREE.CylinderGeometry(0.0011, 0.0018, 1, 6, 1, true);
                coreGeo.rotateX(Math.PI / 2);
                const coreMat = new THREE.MeshBasicMaterial({
                    color: 0x7dff66,
                    transparent: true,
                    opacity: 0.92,
                    blending: THREE.AdditiveBlending,
                    depthWrite: false
                });
                laserCore = new THREE.Mesh(coreGeo, coreMat);

                // Yumshoq yashil nur (glow)
                const glowGeo = new THREE.CylinderGeometry(0.0032, 0.0052, 1, 6, 1, true);
                glowGeo.rotateX(Math.PI / 2);
                const glowMat = new THREE.MeshBasicMaterial({
                    color: 0x39ff14,
                    transparent: true,
                    opacity: 0.26,
                    blending: THREE.AdditiveBlending,
                    depthWrite: false
                });
                laserGlow = new THREE.Mesh(glowGeo, glowMat);

                laserGroup.add(laserCore, laserGlow);
                laserGroup.frustumCulled = false;
                scene.add(laserGroup);
            }
        }

        THREE.WebGLRenderer.prototype.render = function (scene, camera) {
            try {
                if (scene && camera) {
                    ensure3DObjects(scene);
                    const now = performance.now();
                    const dt = Math.min((now - phys.lastTime) / 1000, 0.04);
                    phys.lastTime = now;

                    const inGame = document.documentElement.getAttribute('data-cs-in-game') === '1';

                    if (cachedRig && inGame) {
                        // Yurish va nafas olish
                        phys.walkEnergy *= Math.exp(-3.0 * dt);
                        phys.walkPhase += dt * (2.6 + phys.walkEnergy * 5.2);
                        const bobX = Math.sin(phys.walkPhase) * (0.004 + phys.walkEnergy * 0.018);
                        const bobY = Math.abs(Math.cos(phys.walkPhase)) * (0.003 + phys.walkEnergy * 0.014);

                        // Otish recoil qaytishi
                        phys.kickPitch *= Math.exp(-15 * dt);
                        phys.kickZ *= Math.exp(-14 * dt);

                        // 3D prujina fizikasi
                        const targetRoll = st.reloading ? -0.45 : phys.tRoll;
                        phys.vpx += (-42 * phys.px - 9.0 * phys.vpx) * dt;
                        phys.vpy += (-42 * phys.py - 9.0 * phys.vpy) * dt;
                        phys.vYaw += (-38 * phys.yaw - 8.5 * phys.vYaw) * dt;
                        phys.vPitch += (-38 * phys.pitch - 8.5 * phys.vPitch) * dt;
                        phys.vRoll += (-34 * (phys.roll - targetRoll) - 7.2 * phys.vRoll) * dt;

                        phys.px = clamp(phys.px + phys.vpx * dt, -0.06, 0.06);
                        phys.py = clamp(phys.py + phys.vpy * dt, -0.045, 0.045);
                        phys.yaw = clamp(phys.yaw + phys.vYaw * dt, -0.18, 0.18);
                        phys.pitch = clamp(phys.pitch + phys.vPitch * dt, -0.14, 0.14);
                        phys.roll = clamp(phys.roll + phys.vRoll * dt, -0.62, 0.62);

                        // Yonbosh og'ganda qurolni biroz ichkariga va tepaga tortish (tagi kesilmasligi uchun)
                        const cantAmt = Math.abs(phys.roll);
                        const cantShiftX = -Math.sign(cachedRig.position.x || 1) * cantAmt * 0.09;
                        const cantShiftY = cantAmt * 0.065;

                        // To'g'ridan-to'g'ri 3D AK-47 rig ga qo'llash
                        cachedRig.position.x += phys.px + bobX + cantShiftX;
                        cachedRig.position.y += phys.py + bobY + cantShiftY;
                        cachedRig.position.z += phys.kickZ;

                        cachedRig.rotation.x += phys.pitch + phys.kickPitch;
                        cachedRig.rotation.y += phys.yaw;
                        cachedRig.rotation.z += phys.roll + bobX * 1.4;

                        // 3D matritsani yangilab, haqiqiy stvol uchidan markazgacha 3D lazer chizish
                        cachedRig.updateMatrixWorld(true);

                        const showLaser = !st.scoped && !st.reloading;
                        if (laserGroup && cachedMuzzle) {
                            laserGroup.visible = showLaser;
                            if (showLaser) {
                                cachedMuzzle.getWorldPosition(pStart);
                                pEnd.set(0, 0, -25).applyMatrix4(camera.matrixWorld);
                                const dist = pStart.distanceTo(pEnd);
                                pMid.copy(pStart).add(pEnd).multiplyScalar(0.5);

                                laserGroup.position.copy(pMid);
                                laserGroup.lookAt(pEnd);
                                laserGroup.scale.set(1, 1, dist);
                            }
                        }
                        laserDot.classList.toggle('off', !showLaser);
                    } else if (laserGroup) {
                        laserGroup.visible = false;
                        laserDot.classList.add('off');
                    }
                }
            } catch (_) {}

            return origRender.call(this, scene, camera);
        };
    }

    function triggerShotFeedback(isCrit = false) {
        phys.kickPitch = Math.min(0.11, phys.kickPitch + 0.045);
        phys.kickZ = Math.min(0.06, phys.kickZ + 0.025);
        phys.vRoll += (Math.random() - 0.5) * 0.35;

        laserDot.classList.add('kick');
        clearTimeout(st.dotTimer);
        st.dotTimer = setTimeout(() => laserDot.classList.remove('kick'), 60);

        hitmarker.classList.toggle('crit', isCrit);
        hitmarker.classList.add('show');
        clearTimeout(st.hitTimer);
        st.hitTimer = setTimeout(() => hitmarker.classList.remove('show'), 120);

        playHitFX(isCrit);
        try { if (navigator.vibrate) navigator.vibrate(15); } catch (_) {}
    }

    function startReloadAnim(durationMs = 2200) {
        const fg = reloadRing.querySelector('#tu-reload-fg');
        if (!fg) return;
        st.reloading = true;
        cancelAnimationFrame(st.reloadRaf);
        reloadRing.classList.add('active');
        const t0 = performance.now();
        const circ = 188.5;

        const step = (now) => {
            const p = Math.min(1, (now - t0) / durationMs);
            fg.style.strokeDashoffset = String(circ * (1 - p));
            if (p < 1) {
                st.reloadRaf = requestAnimationFrame(step);
            } else {
                st.reloading = false;
                reloadRing.classList.remove('active');
                fg.style.strokeDashoffset = String(circ);
            }
        };
        st.reloadRaf = requestAnimationFrame(step);
    }

    function updateAmmoUI(cur) {
        const fill = ammoMeter.querySelector('#tu-ammo-fill');
        const pct = Math.max(0, Math.min(100, (cur / MAG_SIZE) * 100));
        if (fill) fill.style.height = pct + '%';

        ammoMeter.classList.toggle('low', cur > 0 && cur <= LOW_AMMO_AT);
        ammoMeter.classList.toggle('empty', cur <= 0);

        if (cur <= 0) {
            ammoAlert.textContent = 'NO AMMO';
            ammoAlert.classList.add('show');
        } else if (cur <= LOW_AMMO_AT) {
            ammoAlert.textContent = 'LOW AMMO';
            ammoAlert.classList.add('show');
        } else {
            ammoAlert.classList.remove('show');
        }
    }

    function watchGameState() {
        const ammoEl = document.getElementById('ammo-cur');
        if (ammoEl) {
            st.lastAmmo = parseInt(ammoEl.textContent, 10) || 0;
            updateAmmoUI(st.lastAmmo);

            const obs = new MutationObserver(() => {
                const cur = parseInt(ammoEl.textContent, 10);
                if (isNaN(cur)) return;
                if (cur < st.lastAmmo) {
                    triggerShotFeedback(Math.random() < 0.22);
                }
                st.lastAmmo = cur;
                updateAmmoUI(cur);
            });
            obs.observe(ammoEl, { childList: true, characterData: true, subtree: true });
        }

        const btnReload = document.getElementById('btn-reload');
        if (btnReload) {
            btnReload.addEventListener('click', () => {
                if (st.lastAmmo < MAG_SIZE) startReloadAnim(2200);
            });
        }

        const scopeEl = document.getElementById('cs-scope-overlay');
        if (scopeEl) {
            const sObs = new MutationObserver(() => {
                st.scoped = scopeEl.style.display === 'block';
            });
            sObs.observe(scopeEl, { attributes: true, attributeFilter: ['style'] });
        }
    }

    function init() {
        mountAll();
        watchGameState();
        hookThreeJS();
        setTimeout(applyCenteredAKOnce, 600);
        window.addEventListener('pointerdown', startSensors, { once: true, passive: true });
        startSensors();
    }

    document.addEventListener('fullscreenchange', mountAll);
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
