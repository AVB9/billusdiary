// src/components/layout/specialBouquet.js

function createDaisyPetalGeometry(THREE) {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.bezierCurveTo(-0.085, 0.06, -0.105, 0.24, -0.065, 0.36);
    shape.quadraticCurveTo(0, 0.43, 0.065, 0.36);
    shape.bezierCurveTo(0.105, 0.24, 0.085, 0.06, 0, 0);

    const geo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.024,
        bevelEnabled: true,
        bevelThickness: 0.014,
        bevelSize: 0.012,
        bevelSegments: 3,
        curveSegments: 10,
    });
    geo.translate(0, 0, -0.012);
    return geo;
}

/**
 * Creates a flat, gently arched, tapered botanical leaf blade (wide in middle, tapering cleanly to tip).
 */
function createFlatTaperedLeafGeometry(THREE, length = 0.54, maxWidth = 0.115, arch = 0.08) {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.bezierCurveTo(
        -maxWidth * 0.72,
        length * 0.22,
        -maxWidth,
        length * 0.62,
        0,
        length
    );
    shape.bezierCurveTo(
        maxWidth,
        length * 0.62,
        maxWidth * 0.72,
        length * 0.22,
        0,
        0
    );

    const geo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.016,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.007,
        bevelSegments: 2,
        curveSegments: 14,
    });
    geo.translate(0, 0, -0.008);

    // Gentle organic arch along the leaf length
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        const u = Math.max(0, Math.min(1, y / length));
        pos.setZ(i, pos.getZ(i) + Math.sin(u * Math.PI) * arch);
    }
    geo.computeVertexNormals();
    return geo;
}

function createSparkleSprite(THREE, isHeart = false) {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 64, 64);

    if (isHeart) {
        ctx.strokeStyle = '#f8f6f2';
        ctx.lineWidth = 4.2;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(32, 48);
        ctx.bezierCurveTo(32, 48, 12, 34, 14, 22);
        ctx.bezierCurveTo(16, 13, 27, 13, 32, 22);
        ctx.bezierCurveTo(37, 13, 48, 13, 50, 22);
        ctx.bezierCurveTo(52, 34, 32, 48, 32, 48);
        ctx.stroke();
    } else {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(32, 6);
        ctx.quadraticCurveTo(35, 29, 58, 32);
        ctx.quadraticCurveTo(35, 35, 32, 58);
        ctx.quadraticCurveTo(29, 35, 6, 32);
        ctx.quadraticCurveTo(29, 29, 32, 6);
        ctx.closePath();
        ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    const mat = new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
    });
    return new THREE.Sprite(mat);
}

/**
 * Special preserved-color 3D golden-yellow daisy + twin lavender sprigs + flat tapered olive leaves bouquet.
 */
export function buildSpecialBouquet(THREE) {
    const bouquet = new THREE.Group();

    const stemMat = new THREE.MeshStandardMaterial({
        color: 0x527225,
        roughness: 0.85,
        metalness: 0.02,
    });
    const leafMat = new THREE.MeshStandardMaterial({
        color: 0x5f822b,
        roughness: 0.78,
        metalness: 0.02,
        side: THREE.DoubleSide,
    });
    const yellowFrontMat = new THREE.MeshStandardMaterial({
        color: 0xffe478,
        emissive: 0x6b5210,
        roughness: 0.58,
        metalness: 0.01,
    });
    const yellowBackMat = new THREE.MeshStandardMaterial({
        color: 0xf5cc4d,
        emissive: 0x4d390a,
        roughness: 0.64,
        metalness: 0.01,
    });
    const centerMat = new THREE.MeshStandardMaterial({
        color: 0x3a1010,
        roughness: 0.9,
        metalness: 0.04,
    });
    const lavLightMat = new THREE.MeshStandardMaterial({
        color: 0xc795e6,
        emissive: 0x251433,
        roughness: 0.72,
        metalness: 0.02,
    });
    const lavMidMat = new THREE.MeshStandardMaterial({
        color: 0xa66bc9,
        emissive: 0x1d0f28,
        roughness: 0.76,
        metalness: 0.02,
    });
    const lavDeepMat = new THREE.MeshStandardMaterial({
        color: 0x864ea8,
        emissive: 0x160a1f,
        roughness: 0.8,
        metalness: 0.02,
    });

    const petalGeo = createDaisyPetalGeometry(THREE);
    const budGeo = new THREE.SphereGeometry(0.072, 12, 10);
    const leftLeafGeo = createFlatTaperedLeafGeometry(THREE, 0.56, 0.105, 0.06);
    const rightLeafGeo = createFlatTaperedLeafGeometry(THREE, 0.62, 0.115, 0.07);

    // 1. Center Golden-Yellow Sunflower / Daisy
    const centerStemCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.04, -0.78, 0),
        new THREE.Vector3(-0.02, -0.36, 0.02),
        new THREE.Vector3(0.05, 0.06, 0.04),
        new THREE.Vector3(-0.04, 0.44, 0.05),
    ]);
    bouquet.add(
        new THREE.Mesh(new THREE.TubeGeometry(centerStemCurve, 14, 0.028, 8, false), stemMat)
    );

    const daisyHead = new THREE.Group();
    daisyHead.position.set(-0.05, 0.52, 0.09);
    daisyHead.scale.setScalar(0.84);
    daisyHead.rotation.set(0.12, 0.06, 0.08);

    for (let i = 0; i < 9; i++) {
        const angle = (i / 9) * Math.PI * 2 + 0.15;
        const p = new THREE.Mesh(petalGeo, yellowFrontMat);
        p.rotation.z = angle;
        p.rotation.x = -0.14;
        p.position.set(
            Math.cos(angle + Math.PI / 2) * 0.06,
            Math.sin(angle + Math.PI / 2) * 0.06,
            0.015
        );
        daisyHead.add(p);
    }

    for (let i = 0; i < 9; i++) {
        const angle = ((i + 0.5) / 9) * Math.PI * 2 + 0.15;
        const p = new THREE.Mesh(petalGeo, yellowBackMat);
        p.scale.set(0.96, 1.04, 0.9);
        p.rotation.z = angle;
        p.rotation.x = -0.22;
        p.position.set(
            Math.cos(angle + Math.PI / 2) * 0.07,
            Math.sin(angle + Math.PI / 2) * 0.07,
            -0.028
        );
        daisyHead.add(p);
    }

    const disc = new THREE.Mesh(new THREE.SphereGeometry(0.145, 20, 16), centerMat);
    disc.scale.set(1, 1, 0.58);
    disc.position.z = 0.045;
    daisyHead.add(disc);
    bouquet.add(daisyHead);

    // 2. Plump Lavender Sprigs
    const addLavenderSprig = ({ pts, whorlCount, startU = 0.42, scale = 1 }) => {
        const curve = new THREE.CatmullRomCurve3(pts);
        bouquet.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.025, 8, false), stemMat));

        const lavMats = [lavLightMat, lavMidMat, lavDeepMat];
        for (let w = 0; w < whorlCount; w++) {
            const frac = w / Math.max(1, whorlCount - 1);
            const u = startU + frac * (0.98 - startU);
            const pos = curve.getPointAt(u);
            const tangent = curve.getTangentAt(u);
            const taper = 1 - frac * 0.36;
            const budsInWhorl = w === whorlCount - 1 ? 1 : 3;

            for (let b = 0; b < budsInWhorl; b++) {
                const bud = new THREE.Mesh(budGeo, lavMats[(w + b) % lavMats.length]);
                const theta = (b / budsInWhorl) * Math.PI * 2 + w * 1.1;
                const spread = budsInWhorl === 1 ? 0 : 0.078 * scale * taper;
                bud.scale.set(0.88 * scale * taper, 1.28 * scale * taper, 0.88 * scale * taper);
                bud.position.set(
                    pos.x + Math.cos(theta) * spread,
                    pos.y + Math.sin(theta) * spread * 0.45,
                    pos.z + Math.sin(theta) * spread + 0.03
                );
                bud.rotation.z = -Math.atan2(tangent.x, tangent.y) + (b - 1) * 0.22;
                bouquet.add(bud);
            }
        }
    };

    addLavenderSprig({
        pts: [
            new THREE.Vector3(-0.08, -0.78, 0.02),
            new THREE.Vector3(0.06, -0.34, 0.04),
            new THREE.Vector3(0.28, 0.02, 0.06),
            new THREE.Vector3(0.56, 0.46, 0.08),
        ],
        whorlCount: 6,
        startU: 0.44,
        scale: 1.08,
    });

    addLavenderSprig({
        pts: [
            new THREE.Vector3(0.1, -0.74, -0.01),
            new THREE.Vector3(-0.08, -0.36, 0.01),
            new THREE.Vector3(-0.3, -0.02, 0.03),
            new THREE.Vector3(-0.46, 0.34, 0.04),
        ],
        whorlCount: 5,
        startU: 0.5,
        scale: 0.94,
    });

    // 3. Flat, Tapered Lower Olive-Green Leaves (wide blade tapering cleanly to tip)
    const leftLeaf = new THREE.Mesh(leftLeafGeo, leafMat);
    leftLeaf.position.set(-0.05, -0.44, 0.03);
    leftLeaf.rotation.set(0.18, 0.14, 1.08); // Sweeping gently up-left
    bouquet.add(leftLeaf);

    const rightLeaf = new THREE.Mesh(rightLeafGeo, leafMat);
    rightLeaf.position.set(0.04, -0.34, 0.04);
    rightLeaf.rotation.set(0.2, -0.16, -2.02); // Curving gracefully down-right
    bouquet.add(rightLeaf);

    // 4. Tiny Twinkling White Sparkles & Sketched Hearts
    const sparkles = [
        { sprite: createSparkleSprite(THREE, false), pos: [-0.52, 0.72, 0.14], scale: 0.15, phase: 0.2 },
        { sprite: createSparkleSprite(THREE, true), pos: [0.42, 0.76, 0.14], scale: 0.14, phase: 1.4 },
        { sprite: createSparkleSprite(THREE, false), pos: [-0.56, -0.08, 0.14], scale: 0.13, phase: 2.3 },
        { sprite: createSparkleSprite(THREE, true), pos: [0.58, -0.08, 0.14], scale: 0.13, phase: 3.1 },
    ];
    sparkles.forEach((s) => {
        s.sprite.position.set(s.pos[0], s.pos[1], s.pos[2]);
        s.sprite.scale.set(s.scale, s.scale, 1);
        bouquet.add(s.sprite);
    });

    const disposeBouquet = () => {
        petalGeo.dispose();
        budGeo.dispose();
        leftLeafGeo.dispose();
        rightLeafGeo.dispose();
        stemMat.dispose();
        leafMat.dispose();
        yellowFrontMat.dispose();
        yellowBackMat.dispose();
        centerMat.dispose();
        lavLightMat.dispose();
        lavMidMat.dispose();
        lavDeepMat.dispose();
        sparkles.forEach((s) => {
            s.sprite.material.map?.dispose();
            s.sprite.material.dispose();
        });
    };

    return { bouquet, sparkles, disposeBouquet };
}
