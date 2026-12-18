import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* -------------------------------------------------------------------------- */
/* 1. Lenis Smooth Inertia Scroll synced to GSAP ScrollTrigger                */
/* -------------------------------------------------------------------------- */
let lenis: Lenis | null = null;
if (!prefersReducedMotion) {
  lenis = new Lenis({
    duration: 1.15,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    smoothWheel: true,
  });

  lenis.on('scroll', ScrollTrigger.update);

  gsap.ticker.add((time) => {
    lenis?.raf(time * 1000);
  });
  gsap.ticker.lagSmoothing(0);
}

// Smooth anchor scrolling via Lenis
document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach((anchor) => {
  anchor.addEventListener('click', (e) => {
    const id = anchor.getAttribute('href');
    if (!id || id === '#') return;
    const target = document.querySelector(id);
    if (target) {
      e.preventDefault();
      if (lenis) lenis.scrollTo(target as HTMLElement, { offset: -64 });
      else target.scrollIntoView({ behavior: 'smooth' });
    }
  });
});

/* -------------------------------------------------------------------------- */
/* 2. Three.js WebGL Stage: Dual-Layer Icosahedron + 3D Dot Constellation     */
/* -------------------------------------------------------------------------- */
const canvas = document.getElementById('sotd-webgl') as HTMLCanvasElement | null;

interface SceneState {
  targetColor: THREE.Color;
  groupX: number;
  groupY: number;
  groupZ: number;
  groupScale: number;
  scrollRotY: number;
  scrollRotX: number;
  finaleBlend: number;
}

const sceneState: SceneState = {
  targetColor: new THREE.Color('#ffc359'),
  groupX: window.innerWidth > 900 ? 1.75 : 0,
  groupY: window.innerWidth > 900 ? 0.05 : 0.35,
  groupZ: 0,
  groupScale: window.innerWidth > 900 ? 1.08 : 0.72,
  scrollRotY: 0,
  scrollRotX: 0,
  finaleBlend: 0,
};

let accentLight: THREE.PointLight | null = null;
let plasticMat: THREE.MeshPhysicalMaterial | null = null;

/**
 * Generates a tileable fine micro-grain bump map for genuine soft-touch matte plastic.
 */
function createSoftTouchTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    // Soft high-frequency bead-blasted matte grain
    const v = 118 + Math.floor(Math.random() * 24);
    d[i] = v;
    d[i + 1] = v;
    d[i + 2] = v;
    d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

/**
 * Builds an icosahedron with subtly rounded/beveled edges and corners
 * while keeping its unmistakable 20-face polyhedral silhouette.
 */
function createSoftIcosahedronGeometry(radius: number): THREE.BufferGeometry {
  // Base 20-face normals from a unit icosahedron
  const base = new THREE.IcosahedronGeometry(1, 0);
  const basePos = base.attributes.position;
  const faceNormals: THREE.Vector3[] = [];
  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vC = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();

  for (let i = 0; i < basePos.count; i += 3) {
    vA.fromBufferAttribute(basePos, i);
    vB.fromBufferAttribute(basePos, i + 1);
    vC.fromBufferAttribute(basePos, i + 2);
    ab.subVectors(vB, vA);
    ac.subVectors(vC, vA);
    const n = new THREE.Vector3().crossVectors(ab, ac).normalize();
    faceNormals.push(n);
  }
  base.dispose();

  // High-resolution sphere whose vertices are softly projected onto the 20 icosahedral planes
  // using a smooth log-sum-exp (p-norm) envelope -> crisp flat faces with velvety rounded bevels!
  const geo = new THREE.IcosahedronGeometry(1, 5);
  const pos = geo.attributes.position;
  const dir = new THREE.Vector3();
  const p = 18; // Higher = sharper edges, lower = rounder pill. 18 = tactile molded bevel!

  for (let i = 0; i < pos.count; i++) {
    dir.fromBufferAttribute(pos, i).normalize();
    let sum = 0;
    for (let f = 0; f < faceNormals.length; f++) {
      const dot = Math.max(0, dir.dot(faceNormals[f]));
      sum += Math.pow(dot, p);
    }
    const maxLike = Math.pow(sum, 1 / p);
    // Distance to unit-inscribed icosahedron plane, softly filleted at every edge & vertex
    const dist = (0.88 / Math.max(0.001, maxLike)) * radius;
    pos.setXYZ(i, dir.x * dist, dir.y * dist, dir.z * dist);
  }

  geo.computeVertexNormals();
  return geo;
}

if (canvas) {
  try {
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 100);
    camera.position.set(0, 0, 6.4);

    // Studio lighting calibrated for true obsidian-black matte faces (neutral-cool key, thin grazing accent rim)
    const hemi = new THREE.HemisphereLight('#cbd5e1', '#050608', 0.32);
    scene.add(hemi);

    // Thin grazing rim light behind the right edge so faces stay true obsidian (never muddy brown)
    accentLight = new THREE.PointLight('#ffc359', 5.5, 16, 2.0);
    accentLight.position.set(4.8, 1.4, -1.2);
    scene.add(accentLight);

    const coolRim = new THREE.PointLight('#94a3b8', 11, 18, 1.8);
    coolRim.position.set(-4.2, 2.4, 2.8);
    scene.add(coolRim);

    const keySoftbox = new THREE.DirectionalLight('#f1f5f9', 0.95);
    keySoftbox.position.set(-1.8, 4.2, 4.6);
    scene.add(keySoftbox);

    // Master sculptural group
    const icosaGroup = new THREE.Group();
    scene.add(icosaGroup);

    // Crisp geometric icosahedron in true matte obsidian-black plastic
    const coreGeo = new THREE.IcosahedronGeometry(1.55, 0);
    const grainTex = createSoftTouchTexture();
    plasticMat = new THREE.MeshPhysicalMaterial({
      color: '#07080a',
      roughness: 0.78,
      metalness: 0.08,
      clearcoat: 0,
      sheen: 0.14,
      sheenRoughness: 0.8,
      sheenColor: new THREE.Color('#cbd5e1'),
      flatShading: true,
      bumpMap: grainTex,
      bumpScale: 0.005,
    });
    const coreMesh = new THREE.Mesh(coreGeo, plasticMat);
    icosaGroup.add(coreMesh);

    // Pick face 0 of the icosahedron and compute the exact Quaternion that orients
    // it dead-forward (+Z) with one vertex pointing straight up (+Y) — matching the
    // iconic upright 'A' triangle in the center of the icosahedron logo!
    const posAttr = coreGeo.attributes.position;
    const fA = new THREE.Vector3().fromBufferAttribute(posAttr, 0);
    const fB = new THREE.Vector3().fromBufferAttribute(posAttr, 1);
    const fC = new THREE.Vector3().fromBufferAttribute(posAttr, 2);
    const fCenter = new THREE.Vector3().add(fA).add(fB).add(fC).divideScalar(3);
    const fNormal = new THREE.Vector3()
      .crossVectors(new THREE.Vector3().subVectors(fB, fA), new THREE.Vector3().subVectors(fC, fA))
      .normalize();
    // Ensure normal points outward
    if (fNormal.dot(fCenter) < 0) fNormal.negate();

    // Local orthonormal basis for this face: z = fNormal, y = toward vertex fA, x = y × z
    const fUp = new THREE.Vector3().subVectors(fA, fCenter).normalize();
    const fRight = new THREE.Vector3().crossVectors(fUp, fNormal).normalize();
    const fUpOrtho = new THREE.Vector3().crossVectors(fNormal, fRight).normalize();

    // Matrix whose columns are (fRight, fUpOrtho, fNormal) maps (+X,+Y,+Z) -> face basis;
    // its transpose/inverse maps the face basis -> (+X,+Y,+Z) (upright triangle facing camera!)
    const basisMat = new THREE.Matrix4().makeBasis(fRight, fUpOrtho, fNormal);
    const finaleAlignQuat = new THREE.Quaternion().setFromRotationMatrix(basisMat.clone().transpose());

    // Procedural soft radial white glow texture so the front 'A' face looks backlit from inside
    function createInnerGlowTexture(): THREE.CanvasTexture {
      const size = 256;
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const ctx = c.getContext('2d')!;
      const g = ctx.createRadialGradient(size / 2, size * 0.56, 4, size / 2, size * 0.56, size * 0.48);
      g.addColorStop(0, 'rgba(255, 255, 255, 1)');
      g.addColorStop(0.34, 'rgba(238, 243, 252, 0.7)');
      g.addColorStop(0.7, 'rgba(210, 224, 245, 0.22)');
      g.addColorStop(1, 'rgba(210, 224, 245, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
      return new THREE.CanvasTexture(c);
    }

    // Internal-glow 'A' triangle mounted flush on that exact face (backlit subsurface + white seam bleed)
    const offset = fNormal.clone().multiplyScalar(0.006);
    const shrink = (v: THREE.Vector3, amt: number) =>
      fCenter.clone().lerp(v, amt).add(offset);

    const triFillGeo = new THREE.BufferGeometry().setFromPoints([
      shrink(fA, 0.96),
      shrink(fB, 0.96),
      shrink(fC, 0.96),
    ]);
    // Map equilateral triangle UVs so the radial core centers cleanly inside the 'A' face
    triFillGeo.setAttribute(
      'uv',
      new THREE.BufferAttribute(new Float32Array([0.5, 0.92, 0.08, 0.18, 0.92, 0.18]), 2)
    );
    const innerGlowTex = createInnerGlowTexture();
    const triFillMat = new THREE.MeshBasicMaterial({
      map: innerGlowTex,
      color: '#ffffff',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const triFillMesh = new THREE.Mesh(triFillGeo, triFillMat);
    coreMesh.add(triFillMesh);

    // Subtle white light bleeding out of the seams around the 'A' facet
    const triEdgeGeo = new THREE.BufferGeometry().setFromPoints([
      shrink(fA, 0.992),
      shrink(fB, 0.992),
      shrink(fC, 0.992),
    ]);
    const triEdgeMat = new THREE.LineBasicMaterial({
      color: '#f2f6ff',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const triEdgeLoop = new THREE.LineLoop(triEdgeGeo, triEdgeMat);
    coreMesh.add(triEdgeLoop);

    // Soft internal white halo light blooming outward from behind the front face
    const finaleGlowLight = new THREE.PointLight('#f4f7ff', 0, 9, 2.0);
    finaleGlowLight.position.set(0, 0.08, 2.1);
    scene.add(finaleGlowLight);

    // Fullscreen GLSL Parallax Dot Grid with subtle concave distortion (strictly behind 3D icosahedron)
    const dotGridUniforms = {
      uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
      uOffset: { value: new THREE.Vector2(0, 0) },
      uMouse: { value: new THREE.Vector2(0, 0) },
      uBarrel: { value: -0.11 },
    };

    const dotGridGeo = new THREE.PlaneGeometry(2, 2);
    const dotGridMat = new THREE.ShaderMaterial({
      uniforms: dotGridUniforms,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.9999, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec2 uResolution;
        uniform vec2 uOffset;
        uniform vec2 uMouse;
        uniform float uBarrel;
        varying vec2 vUv;

        void main() {
          // Aspect-corrected centered coords (-1..1 vertically)
          vec2 p = vUv * 2.0 - 1.0;
          float aspect = uResolution.x / max(1.0, uResolution.y);
          vec2 pa = vec2(p.x * aspect, p.y);

          // Subtle lens barrel distortion (bowing gently outward toward the corners)
          float r2 = dot(p, p);
          vec2 warped = pa * (1.0 + uBarrel * r2);

          // Exact 26px grid & 1px dot radius matching httpixels, with concave warp & parallax
          float cellPx = 26.0;
          vec2 gridPx = warped * (uResolution.y * 0.5) + uOffset * cellPx;
          vec2 cell = (fract(gridPx / cellPx) - 0.5) * cellPx;
          float d = length(cell);

          // True 1px radius dot (matches CSS radial-gradient 1px on 26px grid)
          float dotMask = 1.0 - smoothstep(0.65, 1.15, d);

          // Gentle edge vignette so corners breathe softly
          float vig = 1.0 - smoothstep(0.65, 1.65, length(p));

          // Subtle cursor proximity warmth
          vec2 mPos = vec2(uMouse.x * aspect, uMouse.y);
          float mDist = length(pa - mPos);
          float mGlow = (1.0 - smoothstep(0.0, 0.48, mDist)) * 0.35;

          vec3 baseCol = vec3(1.0, 1.0, 1.0);
          vec3 warmCol = vec3(1.0, 0.765, 0.35);
          vec3 col = mix(baseCol, warmCol, mGlow);
          float alpha = dotMask * (0.09 + mGlow * 0.16) * (0.45 + 0.55 * vig);

          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    const dotGridMesh = new THREE.Mesh(dotGridGeo, dotGridMat);
    dotGridMesh.frustumCulled = false;
    dotGridMesh.renderOrder = -1;
    scene.add(dotGridMesh);

    // Pointer parallax state
    let mouseX = 0;
    let mouseY = 0;
    let smoothMouseX = 0;
    let smoothMouseY = 0;

    window.addEventListener('pointermove', (e) => {
      mouseX = (e.clientX / window.innerWidth) * 2 - 1;
      mouseY = -(e.clientY / window.innerHeight) * 2 + 1;
    });

    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      dotGridUniforms.uResolution.value.set(window.innerWidth, window.innerHeight);
    });

    // Single unified ScrollTrigger timeline across the entire page (zero handoff jumps!)
    const isDesktop = () => window.innerWidth > 900;

    const scrollTl = gsap.timeline({
      scrollTrigger: {
        trigger: '.sotd-main',
        start: 'top top',
        end: 'bottom bottom',
        scrub: 2.2,
        invalidateOnRefresh: true,
      },
    });

    scrollTl
      // Hero -> Manifesto: gentle glide left
      .to(sceneState, {
        groupX: () => (isDesktop() ? -1.45 : 0),
        groupY: -0.08,
        groupZ: -0.45,
        groupScale: () => (isDesktop() ? 1.12 : 0.72),
        scrollRotY: Math.PI * 0.32,
        scrollRotX: 0.18,
        duration: 1,
        ease: 'sine.inOut',
      })
      // Manifesto -> Selected Works: calm drift right
      .to(sceneState, {
        groupX: () => (isDesktop() ? 1.5 : 0),
        groupY: -0.06,
        groupZ: -0.85,
        groupScale: () => (isDesktop() ? 0.96 : 0.68),
        scrollRotY: Math.PI * 0.62,
        scrollRotX: -0.12,
        duration: 1.2,
        ease: 'sine.inOut',
      })
      // Selected Works -> Finale: return softly to center, shrink to ~60% scale, and lock upright 'A' triangle forward
      .to(sceneState, {
        groupX: 0,
        groupY: 0.08,
        groupZ: -0.25,
        groupScale: () => (isDesktop() ? 0.7 : 0.5),
        scrollRotY: Math.PI * 0.85,
        scrollRotX: 0.05,
        finaleBlend: 1,
        duration: 1.3,
        ease: 'sine.inOut',
      });

    const clock = new THREE.Clock();
    const spinEuler = new THREE.Euler(0, 0, 0, 'YXZ');
    const spinQuat = new THREE.Quaternion();
    const finaleMouseQuat = new THREE.Quaternion();
    const targetQuat = new THREE.Quaternion();
    const curQuat = new THREE.Quaternion();
    let curFinaleGlow = 0;

    function animate() {
      requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      smoothMouseX += (mouseX - smoothMouseX) * 0.03;
      smoothMouseY += (mouseY - smoothMouseY) * 0.03;

      // Smoothly shift grazing rim light color on project hover (keep obsidian faces clean)
      if (accentLight) accentLight.color.lerp(sceneState.targetColor, 0.045);

      const targetX = sceneState.groupX + smoothMouseX * 0.14;
      const targetY = sceneState.groupY + smoothMouseY * 0.11 + Math.sin(t * 0.45) * 0.04;
      icosaGroup.position.x += (targetX - icosaGroup.position.x) * 0.045;
      icosaGroup.position.y += (targetY - icosaGroup.position.y) * 0.045;
      icosaGroup.position.z += (sceneState.groupZ - icosaGroup.position.z) * 0.045;

      const s = sceneState.groupScale;
      icosaGroup.scale.setScalar(icosaGroup.scale.x + (s - icosaGroup.scale.x) * 0.045);

      // Blend smoothly from gentle ambient/scroll spin into the exact upright 'A' triangle pose
      const baseSpin = prefersReducedMotion ? 0 : t * 0.055;
      spinEuler.set(
        baseSpin * 0.4 + sceneState.scrollRotX - smoothMouseY * 0.11,
        baseSpin + sceneState.scrollRotY + smoothMouseX * 0.15,
        0
      );
      spinQuat.setFromEuler(spinEuler);

      // Tiny subtle mouse tilt on top of the locked upright 'A' pose so it stays alive
      finaleMouseQuat.setFromEuler(
        new THREE.Euler(-smoothMouseY * 0.07, smoothMouseX * 0.09, 0, 'YXZ')
      );
      const lockedPose = finaleMouseQuat.clone().multiply(finaleAlignQuat);

      const blend = Math.min(1, Math.max(0, sceneState.finaleBlend));
      // Ease the final lock-in so the 'A' face settles gracefully at the bottom of the page
      const easedBlend = blend * blend * (3 - 2 * blend);
      targetQuat.copy(spinQuat).slerp(lockedPose, easedBlend);
      curQuat.slerp(targetQuat, 0.06);
      coreMesh.quaternion.copy(curQuat);

      // Gently darken the studio lights as the icosahedron settles into its final center pose
      const dimFactor = 1 - easedBlend * 0.48;
      hemi.intensity = 0.32 * dimFactor;
      keySoftbox.intensity = 0.95 * dimFactor;
      coolRim.intensity = 11 * dimFactor;

      // Once settled at the bottom, breathe a subtle white glow from inside the darkened 'A' face
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const scrollRatio = window.scrollY / maxScroll;
      const glowTarget = Math.min(1, Math.max(0, (scrollRatio - 0.94) / 0.055));
      curFinaleGlow += (glowTarget - curFinaleGlow) * 0.045;
      const breath = 0.5 + 0.5 * Math.sin(t * 1.65);
      const pulse = 0.35 + breath * 0.65;
      triFillMat.opacity = curFinaleGlow * 0.26 * pulse;
      triEdgeMat.opacity = curFinaleGlow * 0.15 * pulse;
      finaleGlowLight.intensity = curFinaleGlow * 2.4 * pulse;

      // Smooth parallax on the barrel-distorted dot grid (scroll + gentle mouse drift)
      const scrollShift = window.scrollY * 0.0085;
      dotGridUniforms.uOffset.value.set(
        -smoothMouseX * 0.45,
        -scrollShift - smoothMouseY * 0.45
      );
      dotGridUniforms.uMouse.value.set(smoothMouseX, smoothMouseY);

      renderer.render(scene, camera);
    }

    animate();
  } catch {
    // Graceful fallback if WebGL is unavailable
  }
}

/* -------------------------------------------------------------------------- */
/* 3. Opening Curtain Preloader + Hero Line-Mask Reveal                       */
/* -------------------------------------------------------------------------- */
const curtain = document.getElementById('sotd-curtain');
const counterEl = document.getElementById('curtain-count');

function runIntro() {
  const heroLines = document.querySelectorAll('.hero-line-inner');
  const heroFades = document.querySelectorAll('.hero-fade');

  if (prefersReducedMotion || !curtain) {
    if (curtain) curtain.remove();
    gsap.set(heroLines, { yPercent: 0, opacity: 1 });
    gsap.set(heroFades, { y: 0, opacity: 1 });
    return;
  }

  const prog = { val: 0 };
  const tl = gsap.timeline();

  tl.to(prog, {
    val: 100,
    duration: 0.65,
    ease: 'power3.inOut',
    onUpdate: () => {
      if (counterEl) counterEl.textContent = String(Math.round(prog.val)).padStart(2, '0');
    },
  })
    .to(curtain, {
      yPercent: -100,
      duration: 0.72,
      ease: 'expo.inOut',
      onComplete: () => curtain.remove(),
    })
    .fromTo(
      heroLines,
      { yPercent: 110, opacity: 0 },
      {
        yPercent: 0,
        opacity: 1,
        duration: 0.95,
        stagger: 0.09,
        ease: 'expo.out',
      },
      '-=0.32'
    )
    .fromTo(
      heroFades,
      { y: 20, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        duration: 0.75,
        stagger: 0.08,
        ease: 'power3.out',
      },
      '-=0.55'
    );
}

runIntro();

/* -------------------------------------------------------------------------- */
/* 4. Scrubbed Word-by-Word Manifesto Reveal                                  */
/* -------------------------------------------------------------------------- */
const manifestoEl = document.getElementById('manifesto-text');
if (manifestoEl) {
  const words = Array.from(manifestoEl.querySelectorAll('.m-word'));
  if (words.length && !prefersReducedMotion) {
    gsap.fromTo(
      words,
      { opacity: 0.15 },
      {
        opacity: 1,
        stagger: 0.06,
        ease: 'none',
        scrollTrigger: {
          trigger: '#act-manifesto',
          start: 'top 72%',
          end: 'bottom 55%',
          scrub: 0.6,
        },
      }
    );
  }
}

/* -------------------------------------------------------------------------- */
/* 5. Selected Works: 3D Tilt + Spotlight + Dynamic WebGL Color Shift         */
/* -------------------------------------------------------------------------- */
document.querySelectorAll<HTMLElement>('[data-work-card]').forEach((card) => {
  const tint = card.dataset.tint || '#ffc359';

  card.addEventListener('pointerenter', () => {
    sceneState.targetColor.set(tint);
    if (window.__amecAudio) window.__amecAudio.play('dot');
  });

  card.addEventListener('pointerleave', () => {
    sceneState.targetColor.set('#ffc359');
    if (!prefersReducedMotion) {
      gsap.to(card, { rotateX: 0, rotateY: 0, duration: 0.45, ease: 'power3.out' });
    }
  });

  card.addEventListener('pointermove', (e) => {
    const rect = card.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    card.style.setProperty('--mx', `${x}px`);
    card.style.setProperty('--my', `${y}px`);

    if (!prefersReducedMotion) {
      const rx = ((y / rect.height) - 0.5) * -3.2;
      const ry = ((x / rect.width) - 0.5) * 3.2;
      gsap.to(card, {
        rotateX: rx,
        rotateY: ry,
        transformPerspective: 1000,
        duration: 0.55,
        ease: 'power2.out',
      });
    }
  });
});

/* -------------------------------------------------------------------------- */
/* 6. Scroll-Triggered Hairline Draw-Ins & Staggered Section Reveals          */
/* -------------------------------------------------------------------------- */
if (!prefersReducedMotion) {
  document.querySelectorAll<HTMLElement>('[data-draw-rule]').forEach((rule) => {
    gsap.fromTo(
      rule,
      { scaleX: 0, transformOrigin: 'left center' },
      {
        scaleX: 1,
        duration: 0.9,
        ease: 'expo.out',
        scrollTrigger: {
          trigger: rule,
          start: 'top 88%',
          once: true,
        },
      }
    );
  });

  document.querySelectorAll<HTMLElement>('[data-reveal]').forEach((el) => {
    gsap.fromTo(
      el,
      { y: 28, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        duration: 0.85,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: el,
          start: 'top 86%',
          once: true,
        },
      }
    );
  });
}

/* -------------------------------------------------------------------------- */
/* 7. Magnetic Controls + Live Scroll Progress & Clock HUD                    */
/* -------------------------------------------------------------------------- */
if (!prefersReducedMotion) {
  document.querySelectorAll<HTMLElement>('[data-magnetic]').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) * 0.14;
      const dy = (e.clientY - (r.top + r.height / 2)) * 0.14;
      gsap.to(el, { x: dx, y: dy, duration: 0.35, ease: 'power2.out' });
    });
    el.addEventListener('pointerleave', () => {
      gsap.to(el, { x: 0, y: 0, duration: 0.5, ease: 'power3.out' });
    });
  });
}

const pctEl = document.getElementById('hud-scroll-pct');
const barEl = document.getElementById('hud-scroll-bar');
const clockEl = document.getElementById('hud-clock');
const sfxBtn = document.getElementById('sotd-sfx-btn');
const sfxLed = document.getElementById('sotd-sfx-led');

function updateScrollHud() {
  const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const ratio = Math.min(1, Math.max(0, window.scrollY / max));
  if (pctEl) pctEl.textContent = `${String(Math.round(ratio * 100)).padStart(2, '0')}%`;
  if (barEl) barEl.style.transform = `scaleX(${ratio})`;
}

window.addEventListener('scroll', updateScrollHud, { passive: true });
updateScrollHud();

function updateClock() {
  if (!clockEl) return;
  try {
    clockEl.textContent = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Chicago',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZoneName: 'short',
    })
      .format(new Date())
      .toLowerCase();
  } catch {}
}
updateClock();
setInterval(updateClock, 15000);

function syncSfx(on: boolean) {
  if (!sfxBtn || !sfxLed) return;
  sfxBtn.setAttribute('aria-pressed', String(on));
  sfxLed.classList.toggle('led--amber', on);
}

if (window.__amecAudio) syncSfx(window.__amecAudio.isEnabled());
if (sfxBtn) sfxBtn.addEventListener('click', () => window.__amecAudio?.toggle());
window.addEventListener('amec:sfx-change', (e: Event) => {
  const detail = (e as CustomEvent).detail;
  syncSfx(Boolean(detail && detail.enabled));
});
