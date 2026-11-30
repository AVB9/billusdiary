// src/components/layout/FloatingBouquet.jsx
import { useEffect, useRef } from 'react';
import { buildSpecialBouquet } from '@layout/specialBouquet';

export default function FloatingBouquet({ width = 112, height = 112, style }) {
    const mountRef = useRef(null);

    useEffect(() => {
        const container = mountRef.current;
        if (!container) return undefined;

        let disposed = false;
        let cleanupScene = null;

        import('three')
            .then((THREE) => {
                if (disposed || !mountRef.current) return;

                const w = container.clientWidth || width;
                const h = container.clientHeight || height;

                const scene = new THREE.Scene();
                const camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 30);
                camera.position.set(0, 0.08, 3.35);
                camera.lookAt(0, 0.06, 0);

                const renderer = new THREE.WebGLRenderer({
                    antialias: true,
                    alpha: true,
                    powerPreference: 'high-performance',
                });
                renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
                renderer.setSize(w, h);
                renderer.toneMapping = THREE.ACESFilmicToneMapping;
                renderer.toneMappingExposure = 1.1;
                renderer.domElement.style.display = 'block';
                renderer.domElement.style.pointerEvents = 'none';
                container.appendChild(renderer.domElement);

                const hemiLight = new THREE.HemisphereLight(0xfff6e5, 0x24222c, 1.05);
                scene.add(hemiLight);

                const keyLight = new THREE.DirectionalLight(0xffe6c4, 1.35);
                keyLight.position.set(2.2, 3.2, 3.6);
                scene.add(keyLight);

                const fillLight = new THREE.PointLight(0xd9c2f0, 0.45, 10);
                fillLight.position.set(-2.0, 1.4, 2.2);
                scene.add(fillLight);

                const { bouquet, sparkles, disposeBouquet } = buildSpecialBouquet(THREE);
                const pivot = new THREE.Group();
                pivot.position.set(0, 0.04, 0);
                bouquet.scale.setScalar(0.92);
                pivot.add(bouquet);
                scene.add(pivot);

                let animId = 0;
                const clock = new THREE.Clock();

                const animate = () => {
                    animId = requestAnimationFrame(animate);
                    const t = clock.getElapsedTime();

                    pivot.position.y = 0.04 + Math.sin(t * 1.15) * 0.055;
                    pivot.rotation.z = Math.sin(t * 0.85 + 0.4) * 0.05;
                    pivot.rotation.y = Math.sin(t * 0.65) * 0.08;

                    for (let i = 0; i < sparkles.length; i++) {
                        const s = sparkles[i];
                        s.sprite.material.opacity = 0.48 + Math.sin(t * 2.2 + s.phase) * 0.42;
                    }

                    renderer.render(scene, camera);
                };

                animate();

                cleanupScene = () => {
                    cancelAnimationFrame(animId);
                    disposeBouquet();
                    renderer.dispose();
                    if (renderer.domElement.parentNode === container) {
                        container.removeChild(renderer.domElement);
                    }
                };
            })
            .catch(() => {
                // Ignore dynamic Three.js load errors on aborted navigation
            });

        return () => {
            disposed = true;
            if (cleanupScene) cleanupScene();
        };
    }, [width, height]);

    return (
        <div
            ref={mountRef}
            aria-hidden="true"
            style={{
                width: `${width}px`,
                height: `${height}px`,
                pointerEvents: 'none',
                ...style,
            }}
        />
    );
}
