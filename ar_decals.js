'use strict';

(async () => {
    // Three.js modulini dinamik yuklash
    const THREE = await import('https://unpkg.com/three@0.160.0/build/three.module.js');

    let renderer, scene, camera;
    let xrSession = null;
    let hitTestSource = null;
    let hitTestRequested = false;
    let reticle = null;
    let lastHitMatrix = null;
    let lastHitResult = null;
    let arOverlay = null;
    let arStatus = null;

    const particles = [];
    const anchoredHoles = [];
    const MAX_HOLES = 60;

    function makeHoleTexture() {
        const c = document.createElement('canvas');
        c.width = 128; c.height = 128;
        const g = c.getContext('2d');
        const cx = 64, cy = 64;

        const outer = g.createRadialGradient(cx, cy, 8, cx, cy, 52);
        outer.addColorStop(0, 'rgba(10,10,10,0.95)');
        outer.addColorStop(0.35, 'rgba(35,32,28,0.72)');
        outer.addColorStop(0.75, 'rgba(70,65,58,0.2)');
        outer.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = outer;
        g.beginPath(); g.arc(cx, cy, 52, 0, Math.PI * 2); g.fill();

        g.strokeStyle = 'rgba(18,16,14,0.85)';
        g.lineWidth = 2;
        for (let i = 0; i < 8; i++) {
            const a = (i * Math.PI * 2) / 8 + (i % 2) * 0.2;
            const len = 24 + (i * 7) % 24;
            g.beginPath();
            g.moveTo(cx + Math.cos(a) * 10, cy + Math.sin(a) * 10);
            g.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len);
            g.stroke();
        }

        g.fillStyle = '#050505';
        g.beginPath(); g.arc(cx, cy, 14, 0, Math.PI * 2); g.fill();

        const tex = new THREE.CanvasTexture(c);
        tex.needsUpdate = true;
        return tex;
    }

    const holeTexture = makeHoleTexture();

    function initScene() {
        scene = new THREE.Scene();
        camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.01, 30);

        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.setSize(window.innerWidth, window.innerHeight);
        renderer.xr.enabled = true;
        renderer.domElement.style.cssText = 'position:fixed;inset:0;z-index:100;pointer-events:none;display:none';
        document.body.appendChild(renderer.domElement);

        scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 1.2));

        const ringGeo = new THREE.RingGeometry(0.035, 0.05, 24).rotateX(-Math.PI / 2);
        const ringMat = new THREE.MeshBasicMaterial({ color: 0x4eff38, side: THREE.DoubleSide });
        reticle = new THREE.Mesh(ringGeo, ringMat);
        reticle.matrixAutoUpdate = false;
        reticle.visible = false;
        scene.add(reticle);
    }

    async function shoot() {
        if (!lastHitMatrix || !lastHitResult) {
            if (arStatus) arStatus.textContent = 'Devor/polga qarating (yashil halqa chiqsin)';
            return;
        }

        let anchor = null;
        if (typeof lastHitResult.createAnchor === 'function') {
            try { anchor = await lastHitResult.createAnchor(); } catch (_) {}
        }

        const pos = new THREE.Vector3();
        const quat = new THREE.Quaternion();
        const scale = new THREE.Vector3();
        lastHitMatrix.decompose(pos, quat, scale);
        const normal = new THREE.Vector3(0, 1, 0).applyQuaternion(quat).normalize();
        const rotY = Math.random() * Math.PI * 2;

        const holeGeo = new THREE.PlaneGeometry(0.09, 0.09).rotateX(-Math.PI / 2);
        const holeMat = new THREE.MeshBasicMaterial({
            map: holeTexture,
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide
        });
        const holeMesh = new THREE.Mesh(holeGeo, holeMat);
        holeMesh.position.copy(pos).addScaledVector(normal, 0.002);
        holeMesh.quaternion.copy(quat);
        holeMesh.rotateY(rotY);
        scene.add(holeMesh);

        anchoredHoles.push({ mesh: holeMesh, anchor, rotY });
        if (anchoredHoles.length > MAX_HOLES) {
            const old = anchoredHoles.shift();
            if (old.anchor && typeof old.anchor.delete === 'function') {
                try { old.anchor.delete(); } catch (_) {}
            }
            scene.remove(old.mesh);
            old.mesh.geometry.dispose();
            old.mesh.material.dispose();
        }

        for (let i = 0; i < 6; i++) {
            const sp = new THREE.Mesh(
                new THREE.SphereGeometry(0.005, 6, 6),
                new THREE.MeshBasicMaterial({ color: 0xffb84d, transparent: true, opacity: 1 })
            );
            sp.position.copy(pos).addScaledVector(normal, 0.01);
            const vel = normal.clone().multiplyScalar(0.015 + Math.random() * 0.02);
            vel.x += (Math.random() - 0.5) * 0.03;
            vel.y += (Math.random() - 0.5) * 0.03;
            vel.z += (Math.random() - 0.5) * 0.03;
            scene.add(sp);
            particles.push({ mesh: sp, vel, life: 1, decay: 0.06, kind: 'spark' });
        }

        for (let i = 0; i < 5; i++) {
            const sm = new THREE.Mesh(
                new THREE.SphereGeometry(0.018, 8, 8),
                new THREE.MeshBasicMaterial({ color: 0xd0ccc4, transparent: true, opacity: 0.45, depthWrite: false })
            );
            sm.position.copy(pos).addScaledVector(normal, 0.015);
            const vel = normal.clone().multiplyScalar(0.005);
            vel.y += 0.006 + Math.random() * 0.004;
            vel.x += (Math.random() - 0.5) * 0.008;
            vel.z += (Math.random() - 0.5) * 0.008;
            scene.add(sm);
            particles.push({ mesh: sm, vel, life: 1, decay: 0.02, kind: 'smoke' });
        }
    }

    function createOverlay() {
        if (arOverlay) return;
        arOverlay = document.createElement('div');
        arOverlay.style.cssText = 'display:none;position:fixed;inset:0;pointer-events:none;z-index:110';
        arOverlay.innerHTML = `
            <div id="arx-status" style="position:absolute;top:16px;left:50%;transform:translateX(-50%);background:rgba(10,16,10,0.86);border:1px solid #f0b93c;color:#f0b93c;padding:7px 14px;border-radius:20px;font-size:12px;font-weight:700;white-space:nowrap">Devor yoki polni sekin skanerlang...</div>
            <div style="position:absolute;top:50%;left:50%;width:26px;height:26px;transform:translate(-50%,-50%)">
                <div style="position:absolute;left:12px;top:0;width:2px;height:26px;background:#4eff38"></div>
                <div style="position:absolute;top:12px;left:0;height:2px;width:26px;background:#4eff38"></div>
            </div>
            <button id="arx-exit" type="button" style="pointer-events:auto;position:absolute;top:14px;right:14px;background:rgba(180,40,40,0.88);border:1px solid #ff9999;color:#fff;padding:7px 13px;border-radius:6px;font-size:12px;font-weight:800">✕ Chiqish</button>
            <button id="arx-shoot" type="button" style="pointer-events:auto;position:absolute;bottom:34px;left:50%;transform:translateX(-50%);width:86px;height:86px;border-radius:50%;background:rgba(240,185,60,0.28);border:3px solid #f0b93c;color:#fff;font-size:14px;font-weight:900">OTISH</button>
        `;
        document.body.appendChild(arOverlay);
        arStatus = document.getElementById('arx-status');
        document.getElementById('arx-shoot').addEventListener('click', shoot);
        document.getElementById('arx-exit').addEventListener('click', () => {
            if (xrSession) xrSession.end();
        });
    }

    async function startAR() {
        if (!navigator.xr) {
            alert('Bu brauzerda WebXR yo‘q. Android Chrome orqali oching.');
            return;
        }
        try {
            const ok = await navigator.xr.isSessionSupported('immersive-ar');
            if (!ok) {
                alert('Telefoningizda ARCore (Google Play Services for AR) topilmadi.');
                return;
            }
            if (!renderer) initScene();
            createOverlay();

            xrSession = await navigator.xr.requestSession('immersive-ar', {
                requiredFeatures: ['hit-test'],
                optionalFeatures: ['dom-overlay', 'anchors'],
                domOverlay: { root: arOverlay }
            });
            renderer.xr.setReferenceSpaceType('local');
            await renderer.xr.setSession(xrSession);

            renderer.domElement.style.display = 'block';
            arOverlay.style.display = 'block';
            hitTestRequested = false;
            hitTestSource = null;

            xrSession.addEventListener('end', () => {
                xrSession = null;
                arOverlay.style.display = 'none';
                renderer.domElement.style.display = 'none';
                hitTestSource = null;
                hitTestRequested = false;
                lastHitMatrix = null;
                lastHitResult = null;
            });

            const tmpMat = new THREE.Matrix4();
            const tmpPos = new THREE.Vector3();
            const tmpQuat = new THREE.Quaternion();
            const tmpScale = new THREE.Vector3();
            const tmpNormal = new THREE.Vector3();

            renderer.setAnimationLoop((ts, frame) => {
                if (frame) {
                    const refSpace = renderer.xr.getReferenceSpace();
                    const session = renderer.xr.getSession();

                    if (!hitTestRequested && session) {
                        session.requestReferenceSpace('viewer').then((viewerSpace) => {
                            session.requestHitTestSource({ space: viewerSpace }).then((src) => {
                                hitTestSource = src;
                            });
                        });
                        hitTestRequested = true;
                    }

                    if (hitTestSource) {
                        const hits = frame.getHitTestResults(hitTestSource);
                        if (hits.length > 0) {
                            lastHitResult = hits[0];
                            const pose = hits[0].getPose(refSpace);
                            reticle.visible = true;
                            reticle.matrix.fromArray(pose.transform.matrix);
                            lastHitMatrix = new THREE.Matrix4().fromArray(pose.transform.matrix);
                            arStatus.textContent = '✓ Yuza topildi — OTISH ni bosing';
                        } else {
                            reticle.visible = false;
                            lastHitMatrix = null;
                            lastHitResult = null;
                            arStatus.textContent = 'Devor yoki polni sekin skanerlang...';
                        }
                    }

                    if (frame.trackedAnchors) {
                        for (let i = 0; i < anchoredHoles.length; i++) {
                            const item = anchoredHoles[i];
                            if (!item.anchor || !frame.trackedAnchors.has(item.anchor)) continue;
                            const aPose = frame.getPose(item.anchor.anchorSpace, refSpace);
                            if (aPose) {
                                tmpMat.fromArray(aPose.transform.matrix);
                                tmpMat.decompose(tmpPos, tmpQuat, tmpScale);
                                tmpNormal.set(0, 1, 0).applyQuaternion(tmpQuat).normalize();
                                item.mesh.position.copy(tmpPos).addScaledVector(tmpNormal, 0.002);
                                item.mesh.quaternion.copy(tmpQuat);
                                item.mesh.rotateY(item.rotY);
                            }
                        }
                    }
                }

                for (let i = particles.length - 1; i >= 0; i--) {
                    const p = particles[i];
                    p.life -= p.decay;
                    if (p.life <= 0) {
                        scene.remove(p.mesh);
                        p.mesh.geometry.dispose();
                        p.mesh.material.dispose();
                        particles.splice(i, 1);
                        continue;
                    }
                    p.mesh.position.add(p.vel);
                    if (p.kind === 'spark') {
                        p.vel.y -= 0.0012;
                        p.mesh.material.opacity = p.life;
                    } else {
                        p.mesh.scale.multiplyScalar(1.045);
                        p.mesh.material.opacity = p.life * 0.42;
                    }
                }

                renderer.render(scene, camera);
            });
        } catch (err) {
            alert('AR ishga tushmadi: ' + err.message);
        }
    }

    // Asosiy index.html ustida tugma yaratish
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = '🎯 ARCore 6DoF';
    btn.style.cssText = 'position:fixed;top:12px;right:12px;z-index:99;background:rgba(20,28,18,0.92);border:1.5px solid #4eff38;color:#4eff38;padding:6px 11px;border-radius:6px;font-size:11px;font-weight:800';
    btn.addEventListener('click', startAR);
    document.body.appendChild(btn);

    window.RecoilAR6DoF = { start: startAR, shoot };
})();
