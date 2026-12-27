import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const HOT = '#ff4f1a', INK = '#141210', BONE = '#f6f3ee';
const SCREEN_HOT = '#f03800'; // reads as HOT once lit
const W = 4.3, D = 3.1, GAP = 1.22;

function drawing(w: number, h: number, paint: (c: CanvasRenderingContext2D) => void) {
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
  paint(canvas.getContext('2d')!);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const screen = () => drawing(1200, 840, (c) => {
  const box = (x: number, y: number, w: number, h: number, color: string, r = 8) => { c.fillStyle = color; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
  c.fillStyle = BONE; c.fillRect(0, 0, 1200, 840);
  box(0, 0, 1200, 430, SCREEN_HOT, 0);
  box(50, 40, 150, 20, INK); for (const x of [860, 960, 1060]) box(x, 40, 80, 20, INK);
  box(50, 130, 470, 58, INK); box(50, 206, 330, 58, INK);
  box(50, 300, 400, 16, '#7a2208'); box(50, 330, 350, 16, '#7a2208'); box(50, 366, 150, 38, INK);
  c.fillStyle = INK;
  for (let i = 0; i < 4; i++) {
    c.fillStyle = [BONE, INK, BONE, INK][i];
    const y = 130 + i * 58; c.beginPath(); c.moveTo(860, y); c.lineTo(1080, y + 50); c.lineTo(860, y + 100); c.lineTo(640, y + 50); c.fill();
  }
  for (let i = 0; i < 3; i++) {
    const x = 50 + i * 376; box(x, 480, 348, 310, '#fff', 14); box(x, 480, 348, 160, i === 1 ? SCREEN_HOT : INK, 14);
    box(x + 24, 668, 210, 22, INK); box(x + 24, 708, 290, 12, '#b9b2a9'); box(x + 24, 732, 240, 12, '#b9b2a9');
  }
});

const board = () => drawing(1200, 840, (c) => {
  c.fillStyle = '#1b1816'; c.fillRect(0, 0, 1200, 840);
  c.lineWidth = 5; c.lineJoin = 'round';
  for (let i = 0; i < 13; i++) {
    c.strokeStyle = i % 4 === 1 ? HOT : '#6d645b';
    const y = 250 + i * 28, edge = 60 + i * 60;
    c.beginPath(); c.moveTo(600, y); c.lineTo(330 - (i % 3) * 20, y); c.lineTo(240 - (i % 3) * 20, edge); c.lineTo(40, edge); c.stroke();
    c.beginPath(); c.moveTo(600, y); c.lineTo(860 + (i % 3) * 20, y); c.lineTo(950 + (i % 3) * 20, edge); c.lineTo(1160, edge); c.stroke();
    c.fillStyle = c.strokeStyle; for (const x of [40, 1160]) { c.beginPath(); c.arc(x, edge, 10, 0, 7); c.fill(); }
  }
});

export interface Machine {
  /** Slides one layer out, or none for -1. */
  focus(layer: number): void;
  /** Sends a pulse down through the layers and back up. */
  pulse(): Promise<void>;
  /** Moves the model straight to its finished pose and draws one frame. */
  settle(): void;
  dispose(): void;
}

/** Builds the four-layer model. `onAnchors` gets each layer's right-hand edge, in pixels, on every frame. */
export function createMachine(canvas: HTMLCanvasElement, onAnchors: (points: { x: number; y: number }[]) => void): Machine {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.03);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.55;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(20, 1, 1, 60);
  const sun = new THREE.DirectionalLight('#fff3e6', 2.6);
  sun.position.set(-2.2, 12, 3.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 5;
  sun.shadow.bias = -0.0006;
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 24 });
  scene.add(sun);

  const rig = new THREE.Group();
  scene.add(rig);

  const bone = new THREE.MeshPhysicalMaterial({ color: BONE, roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.3 });
  const ink = new THREE.MeshPhysicalMaterial({ color: '#1d1a18', roughness: 0.42, metalness: 0.35, clearcoat: 0.3 });
  const steel = new THREE.MeshStandardMaterial({ color: '#d8d3cc', roughness: 0.24, metalness: 1 });
  const hot = new THREE.MeshStandardMaterial({ color: HOT, roughness: 0.5 });

  const add = (parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const block = (w: number, h: number, d: number, r = 0.06) => new RoundedBoxGeometry(w, h, d, 4, r);
  const printed = (parent: THREE.Object3D, map: THREE.Texture, y: number, inset: number) => {
    const m = add(parent, new THREE.PlaneGeometry(W - inset, D - inset), new THREE.MeshStandardMaterial({ map, roughness: 0.45 }), 0, y);
    m.rotation.x = -Math.PI / 2;
    m.castShadow = false;
  };

  const strips: THREE.MeshStandardMaterial[] = [];
  const layers = [0, 1, 2, 3].map((i) => {
    const g = new THREE.Group();
    rig.add(g);
    add(g, block(W, 0.24, D, 0.09), i % 2 ? ink : bone);
    // A light along the front edges that comes on as a request passes.
    const strip = new THREE.MeshStandardMaterial({ color: i % 2 ? '#4a423b' : '#cfc8be', emissive: '#ffffff', emissiveIntensity: 0, roughness: 0.4 });
    strips.push(strip);
    add(g, new THREE.BoxGeometry(W - 0.6, 0.045, 0.02), strip, 0, 0, D / 2 + 0.002);
    add(g, new THREE.BoxGeometry(0.02, 0.045, D - 0.6), strip, W / 2 + 0.002, 0, 0);
    return g;
  });

  // Interface: a screen lying flat.
  printed(layers[0], screen(), 0.123, 0.26);

  // Services: a circuit board with one main chip.
  printed(layers[1], board(), 0.123, 0.2);
  add(layers[1], block(1.15, 0.16, 1.15, 0.04), bone, 0, 0.2, 0);
  add(layers[1], block(0.62, 0.06, 0.62, 0.02), hot, 0, 0.3, 0);
  for (const [x, z, w, d] of [[-1.35, -0.95, 0.5, 0.34], [1.3, -0.9, 0.6, 0.3], [-1.3, 0.95, 0.34, 0.5], [1.4, 0.85, 0.42, 0.42]])
    add(layers[1], block(w, 0.12, d, 0.03), steel, x, 0.18, z);

  // Data: three stacks of discs.
  const disc = new THREE.CylinderGeometry(0.56, 0.56, 0.1, 48);
  ([[-1.3, 3], [0, 4], [1.3, 2]] as const).forEach(([x, n]) => {
    for (let i = 0; i < n; i++) add(layers[2], disc, i === n - 1 ? (n === 4 ? hot : ink) : steel, x, 0.18 + i * 0.135, 0);
  });

  // Delivery: a finned base that everything stands on.
  const fin = block(0.1, 0.3, D - 0.35, 0.03);
  for (let i = 0; i < 15; i++) add(layers[3], fin, i === 7 ? hot : steel, -1.85 + i * 0.264, 0.24, 0);

  const rods: THREE.Mesh[] = [];
  const rod = new THREE.CylinderGeometry(0.045, 0.045, 1, 16);
  for (const x of [-1, 1]) for (const z of [-1, 1]) rods.push(add(rig, rod, steel, x * (W / 2 - 0.17), 0, z * (D / 2 - 0.17)));

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ color: '#5a1200', opacity: 0.24 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -1.5 * GAP - 0.14;
  floor.receiveShadow = true;
  rig.add(floor);

  const packet = add(rig, new THREE.SphereGeometry(0.13, 24, 16), new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#fff', emissiveIntensity: 1.2 }));
  packet.castShadow = false;
  packet.visible = false;

  let open = still ? 1 : 0.12, turn = still ? 0 : -0.7, spin = 0, lean = 0, focused = -1, frame = 0, visible = true, last = 0;
  let trip = -1, arrived: (() => void) | undefined;
  const slide = [0, 0, 0, 0];
  const v = new THREE.Vector3();

  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
    renderer.setSize(w, h, false);
    // On wide layouts the labels sit over the right of the canvas, so the model is fitted to the rest.
    const room = w > 560 ? w - 215 : w;
    camera.aspect = w / h;
    // Fit the model to whichever side of the canvas is tighter.
    const reach = Math.max(17.5, (17.8 * h) / room);
    camera.position.set(0.56, 0.5, 0.66).normalize().multiplyScalar(reach);
    camera.lookAt(0, 0.02, 0);
    camera.setViewOffset(w, h, (w - room) / 2, 0, w, h); // also updates the projection
  }

  function place() {
    const spread = GAP * open;
    layers.forEach((g, i) => g.position.set(0, (1.5 - i) * spread - (1 - open) * 0.9, slide[i]));
    const top = layers[0].position.y, bottom = layers[3].position.y;
    for (const r of rods) { r.scale.y = Math.max(0.01, top - bottom); r.position.y = (top + bottom) / 2; }
    rig.rotation.y = turn + spin + lean;

    if (trip >= 0) {
      const way = trip < 0.5 ? trip * 2 : 2 - trip * 2;
      packet.position.set(W / 2 + 0.3, top + (bottom - top) * way, D / 2 + 0.3);
      strips.forEach((s, i) => { s.emissiveIntensity = Math.max(0, 1 - Math.abs(way * 3 - i) * 1.6) * 2.2; });
    }
    packet.visible = trip >= 0;
    renderer.render(scene, camera);

    // Labels follow each layer's resting place, so they never collide when one slides out.
    onAnchors(layers.map((g, i) => {
      let best = { x: -Infinity, y: 0 };
      for (const x of [-1, 1]) for (const z of [-1, 1]) {
        g.localToWorld(v.set((x * W) / 2, 0, (z * D) / 2 - slide[i])).project(camera);
        const px = ((v.x + 1) / 2) * canvas.clientWidth;
        if (px > best.x) best = { x: px, y: ((1 - v.y) / 2) * canvas.clientHeight };
      }
      return best;
    }));
  }

  function tick(now: number) {
    frame = 0;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    const ease = (from: number, to: number, speed: number) => (still ? to : from + (to - from) * (1 - Math.exp(-dt * speed)));
    open = ease(open, 1, 2.6);
    turn = ease(turn, 0, 2.2);
    if (!dragging) spin = ease(spin, 0, 1.6);
    lean = ease(lean, leanTo, 3);
    slide.forEach((s, i) => { slide[i] = ease(s, i === focused ? 0.5 : 0, 7); });
    if (trip >= 0 && (trip += dt / 1.7) >= 1) {
      trip = -1;
      strips.forEach((s) => { s.emissiveIntensity = 0; });
      arrived?.();
    }
    place();
    const moving = Math.abs(1 - open) + Math.abs(turn) + Math.abs(spin) + Math.abs(leanTo - lean)
      + slide.reduce((sum, s, i) => sum + Math.abs(s - (i === focused ? 0.5 : 0)), 0) > 0.002;
    if (moving || trip >= 0 || dragging) wake();
  }
  // Frames are drawn only while something moves and the model is on screen.
  function wake() { if (!frame && visible) { if (performance.now() - last > 100) last = performance.now(); frame = requestAnimationFrame(tick); } }

  let dragging = false, leanTo = 0, from = 0;
  const down = (e: PointerEvent) => { dragging = true; from = e.clientX - spin * 220; canvas.setPointerCapture(e.pointerId); wake(); };
  const move = (e: PointerEvent) => {
    if (dragging) spin = (e.clientX - from) / 220;
    else if (e.pointerType === 'mouse' && !still) leanTo = ((e.clientX - canvas.getBoundingClientRect().left) / canvas.clientWidth - 0.5) * 0.24;
    wake();
  };
  const up = () => { dragging = false; wake(); };
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('pointerleave', () => { leanTo = 0; wake(); });

  const sized = new ResizeObserver(() => { resize(); place(); });
  sized.observe(canvas);
  const seen = new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake(); });
  seen.observe(canvas);
  resize();
  wake();

  return {
    focus(layer) { focused = layer; wake(); },
    pulse() {
      if (still) return Promise.resolve();
      arrived?.();
      trip = 0;
      wake();
      return new Promise((done) => { arrived = () => { arrived = undefined; done(); }; });
    },
    settle() { open = 1; turn = spin = lean = 0; place(); },
    dispose() {
      cancelAnimationFrame(frame);
      visible = false;
      sized.disconnect();
      seen.disconnect();
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
      scene.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        o.geometry.dispose();
        o.material.map?.dispose();
        o.material.dispose();
      });
      env.dispose();
      renderer.dispose();
    },
  };
}
