import { useEffect, useRef } from 'react';
import { buildSpecialBouquet } from '@layout/specialBouquet';

function createTextSprite(THREE, text, color, fontSize = 54) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  ctx.font = `600 ${fontSize}px "IBM Plex Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, 64, 64);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  return new THREE.Sprite(material);
}

function createHeartSprite(THREE, color = '#f497a9') {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(64, 96);
  ctx.bezierCurveTo(64, 96, 22, 68, 22, 42);
  ctx.bezierCurveTo(22, 24, 42, 18, 54, 30);
  ctx.lineTo(64, 40);
  ctx.lineTo(74, 30);
  ctx.bezierCurveTo(86, 18, 106, 24, 106, 42);
  ctx.bezierCurveTo(106, 68, 64, 96, 64, 96);
  ctx.closePath();
  ctx.fill();

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  return new THREE.Sprite(material);
}

function createSoftFurTexture(THREE, patches, texSize = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = texSize;
  canvas.height = texSize;
  const ctx = canvas.getContext('2d');
  const scaleFactor = texSize / 512;

  ctx.fillStyle = '#f4e4d4';
  ctx.fillRect(0, 0, texSize, texSize);

  patches.forEach(({ x, y, rx, ry, rot = 0, color = '#d9935f', alpha = 0.92 }) => {
    ctx.save();
    ctx.translate(x * scaleFactor, y * scaleFactor);
    ctx.rotate(rot);
    ctx.scale((rx * scaleFactor) / 100, (ry * scaleFactor) / 100);
    const grad = ctx.createRadialGradient(0, 0, 26, 0, 0, 100);
    grad.addColorStop(0, color);
    grad.addColorStop(0.68, color);
    grad.addColorStop(1, 'rgba(244, 228, 212, 0)');
    ctx.globalAlpha = alpha;
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, 100, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}



function createTaperedTubeGeometry(THREE, curve, tubularSegments, radialSegments, rStart, rEnd) {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= tubularSegments; i += 1) {
    const u = i / tubularSegments;
    const p = curve.getPointAt(u);
    const N = frames.normals[i];
    const B = frames.binormals[i];

    const radius =
      THREE.MathUtils.lerp(rStart, rEnd, Math.pow(u, 1.35)) *
      (1 + Math.sin(u * Math.PI) * 0.08);

    for (let j = 0; j <= radialSegments; j += 1) {
      const v = (j / radialSegments) * Math.PI * 2;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);

      const nx = cos * N.x + sin * B.x;
      const ny = cos * N.y + sin * B.y;
      const nz = cos * N.z + sin * B.z;

      positions.push(p.x + radius * nx, p.y + radius * ny, p.z + radius * nz);
      normals.push(nx, ny, nz);
      uvs.push(u, j / radialSegments);
    }
  }

  for (let i = 1; i <= tubularSegments; i += 1) {
    for (let j = 1; j <= radialSegments; j += 1) {
      const a = (radialSegments + 1) * (i - 1) + (j - 1);
      const b = (radialSegments + 1) * i + (j - 1);
      const c = (radialSegments + 1) * i + j;
      const d = (radialSegments + 1) * (i - 1) + j;
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

export default function SleepingCatCanvas({ compact = false, showBouquet = true, width = 172, height = 132 }) {
  const mountRef = useRef(null);
  const stateRef = useRef({
    awakeTimer: 0,
    awakeBlend: 0,
    isAwake: false,
    isPurring: false,
    doubleClickStep: 0,
    pointerX: 0,
    pointerY: 0,
    spawnHeartTrigger: 0,
    earTwitchLeft: 0,
    earTwitchRight: 0,
    nextTwitchAt: 2.8,
  });

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return undefined;

    // Web Audio API + real MP3 hybrid:
    // Decodes /audio/cat-meow.mp3 & /audio/cat-purr.mp3 into AudioBuffers on demand so playback
    // NEVER triggers system Now Playing controls, and crossfades the 10s purr seamlessly!
    let audioCtx = null;
    let meowBuffer = null;
    let purrBuffer = null;
    let purrActive = false;
    let purrTimer = null;
    const activePurrNodes = new Set();

    const getAudioCtx = () => {
      if (typeof window === 'undefined') return null;
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      return audioCtx;
    };

    const loadBuffer = async (url) => {
      const ctx = getAudioCtx();
      if (!ctx) return null;
      try {
        const res = await fetch(url);
        if (!res.ok) return null;
        const ct = res.headers.get('content-type') || '';
        if (ct.includes('text/html')) return null;
        const arr = await res.arrayBuffer();
        return await ctx.decodeAudioData(arr);
      } catch {
        return null;
      }
    };

    const playMeow = async () => {
      try {
        const ctx = getAudioCtx();
        if (!ctx) return;
        if (!meowBuffer) meowBuffer = await loadBuffer('/audio/cat-meow.mp3');
        if (!meowBuffer || disposed) return;
        const src = ctx.createBufferSource();
        const gain = ctx.createGain();
        src.buffer = meowBuffer;
        gain.gain.value = 0.65;
        src.connect(gain);
        gain.connect(ctx.destination);
        src.start(0);
      } catch {
        // Ignore audio errors
      }
    };

    const stopPurr = () => {
      purrActive = false;
      if (purrTimer) {
        clearTimeout(purrTimer);
        purrTimer = null;
      }
      const ctx = audioCtx;
      activePurrNodes.forEach(({ src, gain }) => {
        try {
          if (ctx) {
            const now = ctx.currentTime;
            gain.gain.cancelScheduledValues(now);
            gain.gain.setValueAtTime(gain.gain.value, now);
            gain.gain.linearRampToValueAtTime(0.0001, now + 0.25);
            src.stop(now + 0.28);
          } else {
            src.stop();
          }
        } catch {
          // already stopped
        }
      });
      activePurrNodes.clear();
    };

    const schedulePurrCycle = (ctx, buffer, isFirst) => {
      if (!purrActive || disposed) return;
      const dur = buffer.duration;
      const fadeSec = Math.min(1.6, dur * 0.22);
      const now = ctx.currentTime;

      const src = ctx.createBufferSource();
      const gain = ctx.createGain();
      src.buffer = buffer;

      const targetVol = 0.45;
      const fadeIn = isFirst ? 0.45 : fadeSec;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(targetVol, now + fadeIn);
      if (dur > fadeIn + fadeSec) {
        gain.gain.setValueAtTime(targetVol, now + dur - fadeSec);
        gain.gain.linearRampToValueAtTime(0.0001, now + dur);
      }

      src.connect(gain);
      gain.connect(ctx.destination);
      const entry = { src, gain };
      activePurrNodes.add(entry);
      src.onended = () => activePurrNodes.delete(entry);
      src.start(now);

      const nextInMs = Math.max(400, Math.round((dur - fadeSec) * 1000));
      purrTimer = setTimeout(() => schedulePurrCycle(ctx, buffer, false), nextInMs);
    };

    const startPurr = async () => {
      try {
        stopPurr();
        const ctx = getAudioCtx();
        if (!ctx) return;
        purrActive = true;
        if (!purrBuffer) purrBuffer = await loadBuffer('/audio/cat-purr.mp3');
        if (!purrBuffer || !purrActive || disposed) return;
        schedulePurrCycle(ctx, purrBuffer, true);
      } catch {
        // Ignore audio errors
      }
    };

    let disposed = false;
    let cleanupScene = null;

    import('three').then((THREE) => {
      if (disposed || !mountRef.current) return;

      const width = container.clientWidth || (compact ? 144 : 440);
      const height = container.clientHeight || (compact ? 118 : 390);

      const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(
      compact ? 39 : 34,
      width / height,
      0.1,
      100
    );
    const baseCamX = 0.18;
    const baseCamY = compact ? (showBouquet ? 2.34 : 2.15) : 2.36;
    const baseCamZ = compact ? (showBouquet ? 5.18 : 4.65) : 4.8;
    const lookAtY = compact ? (showBouquet ? 0.44 : 0.28) : 0.42;
    camera.position.set(baseCamX, baseCamY, baseCamZ);
    camera.lookAt(0.12, lookAtY, 0.04);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'default',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, compact ? 1.5 : 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !compact;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.domElement.style.outline = 'none';
    renderer.domElement.style.userSelect = 'none';
    container.appendChild(renderer.domElement);

    const hemiLight = new THREE.HemisphereLight(0xfff1de, 0x1c1b22, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffddb8, 1.38);
    keyLight.position.set(3.2, 4.8, 3.0);
    keyLight.castShadow = !compact;
    const shadowSize = compact ? 512 : 1024;
    keyLight.shadow.mapSize.width = shadowSize;
    keyLight.shadow.mapSize.height = shadowSize;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(0xe5a96b, 1.05, 12);
    rimLight.position.set(-2.6, 2.2, -2.0);
    scene.add(rimLight);

    const fillLight = new THREE.PointLight(0x86c5a3, 0.38, 10);
    fillLight.position.set(2.0, 1.8, 1.6);
    scene.add(fillLight);

    const stageGroup = new THREE.Group();
    scene.add(stageGroup);

    // Cozy cushion (only the bed receives soft shadows from the cat)
    const cushionGroup = new THREE.Group();
    const cushion = new THREE.Mesh(
      new THREE.CylinderGeometry(1.42, 1.52, 0.24, 48),
      new THREE.MeshStandardMaterial({
        color: 0x24232a,
        roughness: 0.9,
        metalness: 0.03,
      })
    );
    cushion.scale.set(1.04, 1, 0.96);
    cushion.position.y = -0.08;
    cushion.receiveShadow = true;
    cushion.castShadow = true;
    cushionGroup.add(cushion);

    const cushionRim = new THREE.Mesh(
      new THREE.TorusGeometry(1.42, 0.13, 20, 56),
      new THREE.MeshStandardMaterial({
        color: 0x2f2d36,
        roughness: 0.88,
        metalness: 0.03,
      })
    );
    cushionRim.rotation.x = Math.PI / 2;
    cushionRim.scale.set(1.04, 0.96, 0.85);
    cushionRim.position.y = 0.02;
    cushionRim.receiveShadow = true;
    cushionGroup.add(cushionRim);
    stageGroup.add(cushionGroup);

    // Special golden-yellow & lavender bouquet floating gently above-right of Billu (desktop)
    let bouquetPivot = null;
    let sparkles = [];
    let disposeBouquet = null;
    const bouquetBaseY = 1.12;
    if (showBouquet) {
      const built = buildSpecialBouquet(THREE);
      sparkles = built.sparkles;
      disposeBouquet = built.disposeBouquet;
      bouquetPivot = new THREE.Group();
      bouquetPivot.position.set(0.94, bouquetBaseY, -0.28);
      built.bouquet.scale.setScalar(0.76);
      built.bouquet.rotation.set(0.05, -0.14, -0.06);
      bouquetPivot.add(built.bouquet);
      stageGroup.add(bouquetPivot);
    }

    // Soft painted organic fur textures (256px on compact for 4x lower VRAM)
    const furTexSize = compact ? 256 : 512;
    const bodyFurTex = createSoftFurTexture(THREE, [
      { x: 255, y: 120, rx: 145, ry: 95, rot: -0.15, color: '#d8915d', alpha: 0.94 },
      { x: 165, y: 165, rx: 105, ry: 78, rot: 0.25, color: '#cc824e', alpha: 0.82 },
      { x: 350, y: 175, rx: 92, ry: 70, rot: -0.3, color: '#df9d6b', alpha: 0.78 },
    ], furTexSize);

    const headFurTex = createSoftFurTexture(THREE, [
      { x: 180, y: 105, rx: 118, ry: 88, rot: -0.2, color: '#d8915d', alpha: 0.92 },
      { x: 340, y: 120, rx: 84, ry: 66, rot: 0.28, color: '#df9c6a', alpha: 0.85 },
    ], furTexSize);



    const bodyFurMat = new THREE.MeshStandardMaterial({
      map: bodyFurTex,
      roughness: 0.86,
      metalness: 0.01,
    });
    const headFurMat = new THREE.MeshStandardMaterial({
      map: headFurTex,
      roughness: 0.86,
      metalness: 0.01,
    });
    const furCream = new THREE.MeshStandardMaterial({
      color: 0xf4e4d4,
      roughness: 0.85,
      metalness: 0.01,
    });
    const furGinger = new THREE.MeshStandardMaterial({
      color: 0xd8915d,
      roughness: 0.85,
      metalness: 0.01,
    });

    const innerEarMat = new THREE.MeshStandardMaterial({
      color: 0xf2a7b3,
      roughness: 0.72,
    });
    const darkFeatureMat = new THREE.MeshStandardMaterial({
      color: 0x231d1b,
      roughness: 0.3,
    });
    const openEyeMat = new THREE.MeshStandardMaterial({
      color: 0x241d19,
      roughness: 0.12,
      metalness: 0.14,
    });
    const catchlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    // Cat root group
    const catGroup = new THREE.Group();
    catGroup.position.set(0, 0.04, 0);
    stageGroup.add(catGroup);

    // Curled body (receiveShadow = false so ears/head never cast partial shadows on the fur)
    const bodyGroup = new THREE.Group();
    bodyGroup.position.set(-0.22, 0.36, -0.18);
    catGroup.add(bodyGroup);

    const torso = new THREE.Mesh(
      new THREE.SphereGeometry(0.7, 40, 30),
      bodyFurMat
    );
    torso.scale.set(1.14, 0.64, 0.92);
    torso.castShadow = true;
    torso.receiveShadow = false;
    bodyGroup.add(torso);

    // Cute 2-blob paws nestled close to the body under the chin
    const pawGeo = new THREE.SphereGeometry(0.17, 22, 16);
    const leftPaw = new THREE.Mesh(pawGeo, furCream);
    leftPaw.scale.set(1.16, 0.56, 0.96);
    leftPaw.position.set(0.54, 0.1, 0.52);
    leftPaw.castShadow = true;
    leftPaw.receiveShadow = false;
    catGroup.add(leftPaw);

    const rightPaw = new THREE.Mesh(pawGeo, furCream);
    rightPaw.scale.set(1.16, 0.56, 0.96);
    rightPaw.position.set(0.24, 0.1, 0.6);
    rightPaw.castShadow = true;
    rightPaw.receiveShadow = false;
    catGroup.add(rightPaw);

    // Head positioned cleanly forward of the torso
    const headGroup = new THREE.Group();
    headGroup.position.set(0.54, 0.43, 0.38);
    headGroup.rotation.set(0.06, -0.28, -0.04);
    catGroup.add(headGroup);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 38, 30),
      headFurMat
    );
    head.scale.set(1.06, 0.92, 0.96);
    head.castShadow = false;
    head.receiveShadow = false;
    headGroup.add(head);

    // Sculpted soft-rounded cat ears (beveled organic silhouette, no sharp cones or body shadows)
    const outerEarShape = new THREE.Shape();
    outerEarShape.moveTo(-0.17, 0);
    outerEarShape.quadraticCurveTo(-0.145, 0.21, -0.036, 0.315);
    outerEarShape.quadraticCurveTo(0, 0.345, 0.036, 0.315);
    outerEarShape.quadraticCurveTo(0.145, 0.21, 0.17, 0);
    outerEarShape.quadraticCurveTo(0, -0.03, -0.17, 0);

    const outerEarGeo = new THREE.ExtrudeGeometry(outerEarShape, {
      depth: 0.065,
      bevelEnabled: true,
      bevelThickness: 0.038,
      bevelSize: 0.026,
      bevelSegments: 8,
      curveSegments: 20,
    });
    outerEarGeo.center();

    const innerEarShape = new THREE.Shape();
    innerEarShape.moveTo(-0.095, 0);
    innerEarShape.quadraticCurveTo(-0.08, 0.125, -0.018, 0.19);
    innerEarShape.quadraticCurveTo(0, 0.208, 0.018, 0.19);
    innerEarShape.quadraticCurveTo(0.08, 0.125, 0.095, 0);
    innerEarShape.quadraticCurveTo(0, -0.016, -0.095, 0);

    const innerEarGeo = new THREE.ExtrudeGeometry(innerEarShape, {
      depth: 0.022,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.01,
      bevelSegments: 5,
      curveSegments: 16,
    });
    innerEarGeo.center();

    const createEar = (side) => {
      const earPivot = new THREE.Group();
      earPivot.position.set(side * 0.255, 0.265, 0.01);
      earPivot.rotation.set(0.14, side * -0.18, side * -0.34);

      const outer = new THREE.Mesh(
        outerEarGeo,
        side < 0 ? furGinger : furCream
      );
      outer.position.set(0, 0.11, 0);
      outer.castShadow = false;
      outer.receiveShadow = false;
      earPivot.add(outer);

      const inner = new THREE.Mesh(innerEarGeo, innerEarMat);
      inner.position.set(0, 0.095, 0.052);
      inner.castShadow = false;
      inner.receiveShadow = false;
      earPivot.add(inner);

      headGroup.add(earPivot);
      return earPivot;
    };

    const leftEar = createEar(-1);
    const rightEar = createEar(1);

    // Nose
    const nose = new THREE.Mesh(
      new THREE.SphereGeometry(0.043, 16, 14),
      innerEarMat
    );
    nose.scale.set(1.25, 0.8, 0.75);
    nose.position.set(0, -0.03, 0.412);
    headGroup.add(nose);

    // Expressive curved sleeping eyes hugging the spherical contour of the face
    const closedEyesGroup = new THREE.Group();
    const createClosedEye = (side) => {
      const eyeGroup = new THREE.Group();
      const cx = side * 0.158;
      const cy = 0.05;
      const pts = [
        new THREE.Vector3(cx - side * 0.072, cy + 0.014, 0.386),
        new THREE.Vector3(cx - side * 0.035, cy - 0.022, 0.402),
        new THREE.Vector3(cx + side * 0.012, cy - 0.025, 0.404),
        new THREE.Vector3(cx + side * 0.058, cy - 0.004, 0.392),
        new THREE.Vector3(cx + side * 0.088, cy + 0.022, 0.376),
      ];
      const curve = new THREE.CatmullRomCurve3(pts);
      const tube = new THREE.Mesh(
        createTaperedTubeGeometry(THREE, curve, 24, 10, 0.012, 0.01),
        darkFeatureMat
      );
      eyeGroup.add(tube);

      const startCap = new THREE.Mesh(
        new THREE.SphereGeometry(0.012, 10, 10),
        darkFeatureMat
      );
      startCap.position.copy(pts[0]);
      eyeGroup.add(startCap);

      const endCap = new THREE.Mesh(
        new THREE.SphereGeometry(0.01, 10, 10),
        darkFeatureMat
      );
      endCap.position.copy(pts[pts.length - 1]);
      eyeGroup.add(endCap);

      return eyeGroup;
    };

    closedEyesGroup.add(createClosedEye(-1));
    closedEyesGroup.add(createClosedEye(1));
    headGroup.add(closedEyesGroup);

    // Awake glossy eyes
    const openEyesGroup = new THREE.Group();
    openEyesGroup.visible = false;
    [-0.155, 0.155].forEach((ex) => {
      const eyeBall = new THREE.Mesh(
        new THREE.SphereGeometry(0.058, 18, 16),
        openEyeMat
      );
      eyeBall.position.set(ex, 0.055, 0.378);
      openEyesGroup.add(eyeBall);

      const glint = new THREE.Mesh(
        new THREE.SphereGeometry(0.019, 10, 10),
        catchlightMat
      );
      glint.position.set(ex + 0.02, 0.076, 0.43);
      openEyesGroup.add(glint);
    });
    headGroup.add(openEyesGroup);

    // Soft cheek blush
    [-0.245, 0.245].forEach((bx) => {
      const blush = new THREE.Mesh(
        new THREE.SphereGeometry(0.054, 14, 10),
        innerEarMat
      );
      blush.scale.set(1.2, 0.62, 0.34);
      blush.position.set(bx, -0.045, 0.352);
      headGroup.add(blush);
    });

    // Whiskers
    const whiskerMat = new THREE.LineBasicMaterial({
      color: 0xd5c9be,
      transparent: true,
      opacity: 0.7,
    });
    [-1, 1].forEach((side) => {
      [-0.03, 0.012, 0.054].forEach((yOff, idx) => {
        const pts = [
          new THREE.Vector3(side * 0.2, -0.035 + yOff * 0.42, 0.37),
          new THREE.Vector3(
            side * (0.48 + idx * 0.03),
            -0.05 + yOff * 1.1,
            0.33
          ),
        ];
        headGroup.add(
          new THREE.Line(
            new THREE.BufferGeometry().setFromPoints(pts),
            whiskerMat
          )
        );
      });
    });

    // Original cozy curled tail close to the body with cream tip tucked up on the paw
    const tailPivot = new THREE.Group();
    tailPivot.position.set(-0.82, 0.21, -0.2);
    catGroup.add(tailPivot);

    const tailEndPoint = new THREE.Vector3(0.92, 0.02, 0.78);
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(-0.22, -0.04, 0.42),
      new THREE.Vector3(0.08, -0.07, 0.82),
      new THREE.Vector3(0.58, -0.06, 0.92),
      tailEndPoint,
    ]);
    const tailGeo = new THREE.TubeGeometry(tailCurve, 36, 0.095, 16, false);
    const tailMesh = new THREE.Mesh(tailGeo, furGinger);
    tailMesh.castShadow = true;
    tailMesh.receiveShadow = false;
    tailPivot.add(tailMesh);

    const tailTip = new THREE.Mesh(
      new THREE.SphereGeometry(0.098, 16, 14),
      furCream
    );
    tailTip.position.copy(tailEndPoint);
    tailPivot.add(tailTip);

    // Floating Zzz sprites
    const zSprites = [
      { sprite: createTextSprite(THREE, 'z', '#e5a96b', 42), phase: 0 },
      { sprite: createTextSprite(THREE, 'Z', '#f2efe9', 54), phase: 0.33 },
      { sprite: createTextSprite(THREE, 'z', '#e5a96b', 38), phase: 0.66 },
    ];
    zSprites.forEach(({ sprite }) => {
      sprite.scale.set(0.3, 0.3, 1);
      scene.add(sprite);
    });

    // Delicate heart particles on pet
    const hearts = Array.from({ length: 5 }, () => {
      const sprite = createHeartSprite(THREE, '#f497a9');
      sprite.scale.set(0.24, 0.24, 1);
      scene.add(sprite);
      return { sprite, active: false, age: 0, vx: 0, vz: 0 };
    });

    let lastHeartTrigger = 0;

    // Touch-safe tap & double-tap handling
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let tapStartX = 0;
    let tapStartY = 0;
    let lastTapTime = 0;

    const handlePointerMove = (e) => {
      if (e.pointerType === 'touch') return;
      const rect = renderer.domElement.getBoundingClientRect();
      stateRef.current.pointerX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      stateRef.current.pointerY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const handlePointerDown = (e) => {
      tapStartX = e.clientX;
      tapStartY = e.clientY;
    };

    const handlePointerUp = (e) => {
      const moved = Math.hypot(e.clientX - tapStartX, e.clientY - tapStartY);
      if (moved > 12) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(catGroup.children, true);

      if (hits.length > 0 || compact) {
        const now = performance.now();
        if (now - lastTapTime < 360) {
          const st = stateRef.current;
          const nextStep = (st.doubleClickStep % 4) + 1;
          st.doubleClickStep = nextStep;

          if (nextStep === 1) {
            // 1st double-click: wake + meow
            st.isAwake = true;
            st.isPurring = false;
            st.awakeTimer = 20.0;
            stopPurr();
            playMeow();
          } else if (nextStep === 2) {
            // 2nd double-click: go back to sleep
            st.isAwake = false;
            st.isPurring = false;
            st.awakeTimer = 0;
            stopPurr();
          } else if (nextStep === 3) {
            // 3rd double-click: wake + meow + start purring
            st.isAwake = true;
            st.isPurring = true;
            st.awakeTimer = 24.0;
            playMeow();
            startPurr();
          } else {
            // 4th double-click: back to sleep (resets cycle)
            st.isAwake = false;
            st.isPurring = false;
            st.awakeTimer = 0;
            stopPurr();
          }
          lastTapTime = 0;
        } else {
          lastTapTime = now;
          stateRef.current.spawnHeartTrigger += 1;
        }
      }
    };

    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const minW = compact ? 72 : 200;
        const minH = compact ? 60 : 240;
        const nextW = Math.max(minW, Math.floor(entry.contentRect.width));
        const nextH = Math.max(minH, Math.floor(entry.contentRect.height));
        camera.aspect = nextW / nextH;
        camera.updateProjectionMatrix();
        renderer.setSize(nextW, nextH);
      }
    });
    resizeObserver.observe(container);

    let animId = 0;
    let isInView = true;
    let isTabVisible = !document.hidden;
    const startTime = performance.now();
    let lastFrameTime = startTime;

    const shouldRun = () => isInView && isTabVisible && !disposed;

    const animate = () => {
      if (!shouldRun()) {
        animId = 0;
        return;
      }
      animId = requestAnimationFrame(animate);
      const now = performance.now();
      const dt = Math.min((now - lastFrameTime) * 0.001, 0.05);
      lastFrameTime = now;
      const t = (now - startTime) * 0.001;
      const st = stateRef.current;

      const smoothFast = 1 - Math.exp(-7.5 * dt);
      const smoothSlow = 1 - Math.exp(-3.6 * dt);

      if (st.isAwake) {
        st.awakeTimer -= dt;
        if (st.awakeTimer <= 0) {
          st.isAwake = false;
          if (st.isPurring) {
            st.isPurring = false;
            stopPurr();
          }
        }
      }

      const targetAwake = st.isAwake ? 1 : 0;
      st.awakeBlend += (targetAwake - st.awakeBlend) * smoothFast;

      // Calm, steady breathing + subtle purr micro-vibration when purring
      const breathPhase = t * 1.28;
      const breath =
        Math.sin(breathPhase) * 0.82 + Math.sin(breathPhase * 2 - 0.65) * 0.18;
      const purrVib = st.isPurring ? Math.sin(t * 28) * 0.008 : 0;

      bodyGroup.scale.set(
        1 + breath * 0.02 + purrVib,
        1 + breath * 0.042 + purrVib,
        1 + breath * 0.022
      );
      bodyGroup.position.y = 0.36 + breath * 0.014;

      // Smooth head rest / lift
      const targetHeadY = THREE.MathUtils.lerp(
        0.43 + breath * 0.01,
        0.56,
        st.awakeBlend
      );
      const targetHeadRotX = THREE.MathUtils.lerp(0.06, -0.09, st.awakeBlend);
      const targetHeadRotY = THREE.MathUtils.lerp(
        -0.28 + st.pointerX * 0.04,
        -0.16 + st.pointerX * 0.22,
        st.awakeBlend
      );
      const targetHeadRotZ = THREE.MathUtils.lerp(
        -0.04,
        st.pointerX * -0.05,
        st.awakeBlend
      );

      headGroup.position.y += (targetHeadY - headGroup.position.y) * smoothFast;
      headGroup.rotation.x += (targetHeadRotX - headGroup.rotation.x) * smoothFast;
      headGroup.rotation.y += (targetHeadRotY - headGroup.rotation.y) * smoothFast;
      headGroup.rotation.z += (targetHeadRotZ - headGroup.rotation.z) * smoothFast;

      // Awake eyes with natural occasional double-blink
      if (st.awakeBlend > 0.48) {
        const blinkCycle = t % 3.8;
        const isBlinking =
          (blinkCycle > 3.55 && blinkCycle < 3.68) ||
          (blinkCycle > 3.74 && blinkCycle < 3.8);
        openEyesGroup.visible = !isBlinking;
        closedEyesGroup.visible = isBlinking;
      } else {
        openEyesGroup.visible = false;
        closedEyesGroup.visible = true;
      }

      // Independent gentle ear flicks
      if (t >= st.nextTwitchAt) {
        if (Math.random() > 0.5) {
          st.earTwitchLeft = 1;
        } else {
          st.earTwitchRight = 1;
        }
        st.nextTwitchAt = t + 2.8 + Math.random() * 4.0;
      }
      st.earTwitchLeft = Math.max(0, st.earTwitchLeft - dt * 5.2);
      st.earTwitchRight = Math.max(0, st.earTwitchRight - dt * 5.2);

      const leftFlick = Math.sin(st.earTwitchLeft * Math.PI * 2) * 0.14;
      const rightFlick = Math.sin(st.earTwitchRight * Math.PI * 2) * 0.14;
      const earPerk = st.awakeBlend * 0.12;

      leftEar.rotation.z = 0.34 - earPerk + leftFlick;
      rightEar.rotation.z = -0.34 + earPerk - rightFlick;

      // Gentle steady idle tail sway
      tailPivot.rotation.y = Math.sin(t * 1.35) * 0.022;
      tailPivot.rotation.z = Math.cos(t * 0.95) * 0.008;

      // Floating Zzz sprites
      zSprites.forEach(({ sprite, phase }) => {
        if (st.awakeBlend > 0.25) {
          sprite.material.opacity *= 0.85;
          return;
        }
        const cycle = (t * 0.21 + phase) % 1;
        sprite.position.set(
          0.66 + Math.sin(cycle * Math.PI * 2) * 0.11 + cycle * 0.24,
          0.78 + cycle * 0.96,
          0.26
        );
        const fade = Math.sin(cycle * Math.PI);
        sprite.material.opacity = fade * 0.72 * (1 - st.awakeBlend);
        const scale = 0.19 + cycle * 0.15;
        sprite.scale.set(scale, scale, 1);
      });

      // Petting hearts
      if (st.spawnHeartTrigger !== lastHeartTrigger) {
        lastHeartTrigger = st.spawnHeartTrigger;
        const slot = hearts.find((h) => !h.active) || hearts[0];
        slot.active = true;
        slot.age = 0;
        slot.vx = (Math.random() - 0.5) * 0.34;
        slot.vz = (Math.random() - 0.5) * 0.2;
        slot.sprite.position.set(
          0.42 + (Math.random() - 0.5) * 0.26,
          0.84,
          0.32
        );
      }

      hearts.forEach((h) => {
        if (!h.active) return;
        h.age += dt;
        if (h.age > 1.3) {
          h.active = false;
          h.sprite.material.opacity = 0;
          return;
        }
        const p = h.age / 1.3;
        h.sprite.position.x += h.vx * dt;
        h.sprite.position.y += dt * 0.7;
        h.sprite.position.z += h.vz * dt;
        h.sprite.material.opacity = Math.sin(p * Math.PI) * 0.88;
        const s = 0.2 + Math.sin(p * Math.PI) * 0.11;
        h.sprite.scale.set(s, s, 1);
      });

      // Framerate-independent camera parallax
      const targetCamX = baseCamX + st.pointerX * (compact ? 0.1 : 0.26);
      const targetCamY = baseCamY + st.pointerY * (compact ? 0.07 : 0.14);
      camera.position.x += (targetCamX - camera.position.x) * smoothSlow;
      camera.position.y += (targetCamY - camera.position.y) * smoothSlow;
      camera.lookAt(0, lookAtY, 0.06);

      // Gentle floating bob, breeze sway & sparkle twinkle on the floating bouquet above Billu
      if (bouquetPivot) {
        bouquetPivot.position.y = bouquetBaseY + Math.sin(t * 1.15) * 0.05;
        bouquetPivot.rotation.z = Math.sin(t * 0.85 + 0.5) * 0.045;
        for (let i = 0; i < sparkles.length; i++) {
          const s = sparkles[i];
          s.sprite.material.opacity = 0.45 + Math.sin(t * 2.2 + s.phase) * 0.42;
        }
      }

      renderer.render(scene, camera);
    };

      const syncLoop = () => {
        if (shouldRun()) {
          if (!animId) {
            lastFrameTime = performance.now();
            renderer.render(scene, camera); // synchronous paint eliminates blank tab-switch flash
            animate();
          }
        } else if (animId) {
          cancelAnimationFrame(animId);
          animId = 0;
        }
      };

      const io =
        typeof IntersectionObserver !== 'undefined'
          ? new IntersectionObserver(
              (entries) => {
                isInView = Boolean(entries[0]?.isIntersecting);
                syncLoop();
              },
              { threshold: 0.02 }
            )
          : null;
      if (io) io.observe(container);

      const onVisibilityChange = () => {
        isTabVisible = !document.hidden;
        syncLoop();
      };
      const onHomeActive = () => {
        isInView = true;
        syncLoop();
      };
      document.addEventListener('visibilitychange', onVisibilityChange);
      window.addEventListener('BILLU_HOME_ACTIVE', onHomeActive);

      renderer.render(scene, camera);
      window.dispatchEvent(new CustomEvent('BILLU_HERO_READY'));
      animate();

      cleanupScene = () => {
        if (animId) cancelAnimationFrame(animId);
        if (io) io.disconnect();
        document.removeEventListener('visibilitychange', onVisibilityChange);
        window.removeEventListener('BILLU_HOME_ACTIVE', onHomeActive);
        resizeObserver.disconnect();
        renderer.domElement.removeEventListener('pointermove', handlePointerMove);
        renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
        renderer.domElement.removeEventListener('pointerup', handlePointerUp);
        if (disposeBouquet) disposeBouquet();
        scene.traverse((obj) => {
          if (obj.geometry) obj.geometry.dispose();
          if (obj.material) {
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            mats.forEach((m) => {
              if (m.map) m.map.dispose();
              m.dispose();
            });
          }
        });
        bodyFurTex.dispose();
        headFurTex.dispose();

        outerEarGeo.dispose();
        innerEarGeo.dispose();
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      };
    }).catch(() => {
      // Ignore dynamic Three.js load errors on aborted navigation
    });

    return () => {
      disposed = true;
      stopPurr();
      if (audioCtx) audioCtx.close().catch(() => {});
      if (cleanupScene) cleanupScene();
    };
  }, [compact, showBouquet]);

  if (compact) {
    return (
      <div
        className="mobile-mini-cat"
        ref={mountRef}
        onMouseDown={(e) => e.preventDefault()}
        role="img"
        aria-label="Interactive sleeping cat"
        title="Tap to pet · Double-tap to wake"
        style={{
          width: `${width}px`,
          height: `${height}px`,
          cursor: 'pointer',
          touchAction: 'manipulation',
          flexShrink: 0,
        }}
      />
    );
  }

  return (
    <div
      className="art-frame"
      onMouseDown={(e) => e.preventDefault()}
      role="region"
      aria-label="Interactive 3D sleeping cat canvas"
    >
      <div className="art-topbar">
        <div className="art-tab">
          <span className="status-dot" aria-hidden="true" />
          <span className="art-filename">sleepy_cat.three</span>
        </div>
      </div>

      <div className="art-body">
        <div
          className="cat-canvas-mount"
          ref={mountRef}
          title="Tap or click to pet · Double-tap to wake"
        />
      </div>
    </div>
  );
}
