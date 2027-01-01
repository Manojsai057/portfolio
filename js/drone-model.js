// A quadcopter built entirely from three.js geometry (no model file to download).
// The front of the drone points along +Z. It is roughly 2.2 units wide.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const ACCENT = 0xff6a2b;
const MOTOR_OFFSET = 0.66; // distance of each motor from the centre on X and Z

function carbonTexture(repeatX, repeatY) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const light = (x + y) % 4 < 2;
      g.fillStyle = light ? '#262a33' : '#121419';
      g.fillRect(x * 8, y * 8, 8, 8);
      g.fillStyle = light ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.25)';
      g.fillRect(x * 8, y * 8, 8, 2);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.25, 'rgba(255,255,255,.55)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeMaterials() {
  const std = (o) => new THREE.MeshStandardMaterial(o);
  return {
    carbon: std({ map: carbonTexture(5, 8), roughness: 0.42, metalness: 0.45 }),
    carbonArm: std({ map: carbonTexture(2, 10), roughness: 0.42, metalness: 0.45 }),
    alu: std({ color: 0xc3cad6, roughness: 0.28, metalness: 1 }),
    dark: std({ color: 0x0e1014, roughness: 0.55, metalness: 0.25 }),
    rubber: std({ color: 0x08090b, roughness: 0.9 }),
    bell: std({ color: ACCENT, roughness: 0.3, metalness: 0.85 }),
    copper: std({ color: 0xd08040, roughness: 0.35, metalness: 1 }),
    prop: std({ color: 0x181b22, roughness: 0.3, metalness: 0.15, side: THREE.DoubleSide }),
    propTip: std({ color: ACCENT, roughness: 0.4, side: THREE.DoubleSide }),
    pcbUno: std({ color: 0x0b7f94, roughness: 0.5, metalness: 0.1 }),
    pcbPi: std({ color: 0x1f8a46, roughness: 0.5, metalness: 0.1 }),
    pcbBlue: std({ color: 0x2b55c4, roughness: 0.5, metalness: 0.1 }),
    pcbBlack: std({ color: 0x15181d, roughness: 0.5, metalness: 0.1 }),
    chip: std({ color: 0x0a0b0d, roughness: 0.35, metalness: 0.2 }),
    gold: std({ color: 0xe0b64e, roughness: 0.3, metalness: 1 }),
    battery: std({ color: 0x2b303b, roughness: 0.6, metalness: 0.1 }),
    batteryLabel: std({ color: 0xf2c230, roughness: 0.55 }),
    strap: std({ color: 0x0b0c0f, roughness: 0.95 }),
    ribbon: std({ color: 0xe9e4d6, roughness: 0.7 }),
    wireRed: std({ color: 0xc62828, roughness: 0.6 }),
    lens: new THREE.MeshPhysicalMaterial({
      color: 0x0a1230,
      roughness: 0.05,
      metalness: 0.3,
      clearcoat: 1,
      clearcoatRoughness: 0.03,
    }),
  };
}

export function createDrone() {
  const M = makeMaterials();
  const glow = glowTexture();
  const root = new THREE.Group();
  const parts = {};

  // Each part is a group that slides along its `explode` vector in the exploded view.
  const part = (name, explode, anchor) => {
    const g = new THREE.Group();
    g.userData.explode = new THREE.Vector3(...explode);
    g.userData.anchor = new THREE.Vector3(...anchor);
    root.add(g);
    parts[name] = g;
    return g;
  };
  const mesh = (parent, geo, mat, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const box = (parent, w, h, d, mat, x, y, z, r = 0) =>
    mesh(
      parent,
      r ? new RoundedBoxGeometry(w, h, d, 3, r) : new THREE.BoxGeometry(w, h, d),
      mat,
      x,
      y,
      z,
    );
  const cyl = (parent, r, h, mat, x, y, z, seg = 28) =>
    mesh(parent, new THREE.CylinderGeometry(r, r, h, seg), mat, x, y, z);
  const up = new THREE.Vector3(0, 1, 0);
  const strut = (parent, a, b, r, mat) => {
    const va = new THREE.Vector3(...a);
    const vb = new THREE.Vector3(...b);
    const dir = vb.clone().sub(va);
    const m = cyl(parent, r, dir.length(), mat, 0, 0, 0, 12);
    m.position.copy(va).add(vb).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(up, dir.normalize());
    return m;
  };

  // ---- Frame: bottom plate, arms, motors, standoffs --------------------------------
  const frame = part('frame', [0, 0, 0], [-MOTOR_OFFSET, 0.1, MOTOR_OFFSET]);
  box(frame, 0.5, 0.03, 0.86, M.carbon, 0, 0, 0, 0.012);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      cyl(frame, 0.014, 0.2, M.alu, sx * 0.19, 0.1, sz * 0.31, 10);

      const arm = new THREE.Group();
      arm.rotation.y = Math.atan2(sx, sz);
      frame.add(arm);
      box(arm, 0.11, 0.032, 0.82, M.carbonArm, 0, 0, 0.53, 0.012);
      box(arm, 0.075, 0.026, 0.2, M.dark, 0, 0.03, 0.42, 0.008); // speed controller
      box(arm, 0.077, 0.004, 0.09, M.batteryLabel, 0, 0.044, 0.42);
      box(arm, 0.018, 0.012, 0.3, M.wireRed, 0, 0.024, 0.68);

      const mx = sx * MOTOR_OFFSET;
      const mz = sz * MOTOR_OFFSET;
      cyl(frame, 0.105, 0.034, M.carbonArm, mx, 0, mz);
      cyl(frame, 0.078, 0.04, M.dark, mx, 0.037, mz);
      cyl(frame, 0.07, 0.05, M.copper, mx, 0.08, mz, 18); // windings
      cyl(frame, 0.088, 0.062, M.bell, mx, 0.132, mz);
      cyl(frame, 0.09, 0.008, M.alu, mx, 0.1, mz);
      cyl(frame, 0.012, 0.07, M.alu, mx, 0.19, mz, 10);

      // Navigation lights: white at the front, red at the back.
      const color = sz > 0 ? 0xbfe4ff : 0xff3b30;
      mesh(
        frame,
        new THREE.SphereGeometry(0.02, 12, 12),
        new THREE.MeshBasicMaterial({ color }),
        mx,
        -0.03,
        mz,
      );
      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glow,
          color,
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      halo.scale.setScalar(0.26);
      halo.position.set(mx, -0.03, mz);
      frame.add(halo);
    }
  }

  // ---- Propellers --------------------------------------------------------------------
  const props = part('props', [0, 0.34, 0], [MOTOR_OFFSET, 0.22, MOTOR_OFFSET]);
  const outline = new THREE.Shape();
  outline.moveTo(0.02, -0.02);
  outline.bezierCurveTo(0.12, -0.07, 0.3, -0.055, 0.4, -0.014);
  outline.quadraticCurveTo(0.418, 0, 0.4, 0.014);
  outline.bezierCurveTo(0.3, 0.036, 0.12, 0.032, 0.02, 0.02);
  outline.closePath();
  const bladeGeo = new THREE.ExtrudeGeometry(outline, { depth: 0.007, bevelEnabled: false, curveSegments: 16 });
  bladeGeo.rotateX(Math.PI / 2);
  bladeGeo.rotateX(0.24); // blade pitch
  const tipGeo = new THREE.BoxGeometry(0.05, 0.009, 0.034);
  const discGeo = new THREE.CircleGeometry(0.42, 48).rotateX(-Math.PI / 2);
  const rotors = [];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const dir = sx * sz; // neighbouring propellers turn in opposite directions
      const hub = new THREE.Group();
      hub.position.set(sx * MOTOR_OFFSET, 0.2, sz * MOTOR_OFFSET);
      hub.rotation.y = Math.random() * Math.PI;
      props.add(hub);
      const blades = new THREE.Group();
      blades.scale.z = dir;
      hub.add(blades);
      for (const turn of [0, Math.PI]) {
        const b = mesh(blades, bladeGeo, M.prop);
        b.rotation.y = turn;
        const tip = mesh(b, tipGeo, M.propTip, 0.385, -0.004, 0);
        tip.rotation.x = 0.24;
      }
      cyl(hub, 0.034, 0.03, M.dark, 0, 0, 0, 16);
      cyl(hub, 0.02, 0.022, M.alu, 0, 0.024, 0, 6);
      const disc = mesh(
        hub,
        discGeo,
        new THREE.MeshBasicMaterial({
          color: 0xaec4ea,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
        0,
        0.002,
        0,
      );
      rotors.push({ hub, dir, disc });
    }
  }

  // ---- Arduino Uno (flight controller) ---------------------------------------------
  const uno = part('uno', [-1.15, 0.28, 0], [-0.1, 0.1, 0.1]);
  box(uno, 0.36, 0.014, 0.5, M.pcbUno, 0, 0.05, 0, 0.006);
  box(uno, 0.06, 0.03, 0.26, M.chip, 0.07, 0.072, 0.04);
  box(uno, 0.1, 0.075, 0.11, M.alu, -0.08, 0.094, -0.205, 0.006); // USB socket
  box(uno, 0.085, 0.07, 0.1, M.chip, 0.1, 0.092, -0.21, 0.006); // power jack
  for (const sx of [-1, 1]) box(uno, 0.022, 0.05, 0.38, M.chip, sx * 0.165, 0.082, 0.04);
  cyl(uno, 0.022, 0.05, M.alu, -0.02, 0.082, -0.1, 14);
  cyl(uno, 0.022, 0.05, M.alu, 0.035, 0.082, -0.1, 14);
  box(uno, 0.03, 0.02, 0.07, M.alu, -0.06, 0.067, 0.02, 0.008); // crystal
  box(uno, 0.035, 0.02, 0.035, M.gold, -0.12, 0.067, 0.2);

  // ---- MPU6050 (motion sensor) ------------------------------------------------------
  const mpu = part('mpu', [1.2, 0.3, -0.1], [-0.06, 0.1, 0.13]);
  box(mpu, 0.11, 0.012, 0.15, M.pcbBlue, -0.06, 0.1, 0.13, 0.004);
  box(mpu, 0.04, 0.012, 0.04, M.chip, -0.06, 0.112, 0.13);
  box(mpu, 0.1, 0.014, 0.014, M.gold, -0.06, 0.108, 0.065);
  for (const sx of [-1, 1]) cyl(mpu, 0.006, 0.05, M.alu, -0.06 + sx * 0.04, 0.078, 0.19, 6);

  // ---- NRF24L01 (radio) -------------------------------------------------------------
  const nrf = part('nrf', [0, 0.25, -1.0], [0, 0.07, -0.36]);
  box(nrf, 0.22, 0.012, 0.1, M.pcbBlack, 0, 0.06, -0.355, 0.004);
  box(nrf, 0.04, 0.012, 0.04, M.chip, -0.03, 0.072, -0.35);
  box(nrf, 0.03, 0.016, 0.05, M.alu, 0.03, 0.074, -0.35, 0.006);
  box(nrf, 0.07, 0.014, 0.014, M.gold, -0.06, 0.07, -0.325);
  for (let i = 0; i < 4; i++) box(nrf, 0.008, 0.002, 0.06, M.gold, 0.065 + i * 0.012, 0.067, -0.355);
  cyl(nrf, 0.014, 0.04, M.gold, 0.085, 0.085, -0.39, 10);
  strut(nrf, [0.085, 0.1, -0.39], [0.085, 0.4, -0.5], 0.008, M.rubber);
  mesh(nrf, new THREE.SphereGeometry(0.012, 10, 10), M.rubber, 0.085, 0.4, -0.5);

  // ---- Top deck -----------------------------------------------------------------------
  const deck = part('deck', [0, 0.5, 0], [0, 0.2, 0]);
  box(deck, 0.44, 0.024, 0.7, M.carbon, 0, 0.2, 0, 0.01);

  // ---- Raspberry Pi -------------------------------------------------------------------
  const pi = part('pi', [0, 0.92, 0], [0.14, 0.27, 0.1]);
  box(pi, 0.32, 0.014, 0.48, M.pcbPi, 0, 0.245, 0, 0.006);
  box(pi, 0.085, 0.018, 0.085, M.chip, -0.02, 0.261, 0.05);
  box(pi, 0.065, 0.006, 0.065, M.alu, -0.02, 0.272, 0.05);
  box(pi, 0.05, 0.014, 0.07, M.chip, 0.03, 0.259, -0.06);
  for (const x of [-0.1, 0, 0.1]) box(pi, 0.078, 0.085, 0.1, M.alu, x, 0.294, -0.195, 0.006);
  for (const x of [-0.1, 0, 0.1]) box(pi, 0.055, 0.05, 0.004, M.chip, x, 0.294, -0.247);
  box(pi, 0.026, 0.045, 0.4, M.chip, 0.14, 0.274, 0.02);
  box(pi, 0.014, 0.012, 0.39, M.gold, 0.14, 0.298, 0.02);
  for (const z of [-0.02, 0.08]) box(pi, 0.04, 0.03, 0.06, M.alu, -0.145, 0.267, z, 0.004);

  // ---- Camera ---------------------------------------------------------------------------
  const camera = part('camera', [0, 0.1, 0.95], [0, 0.12, 0.5]);
  const cam = new THREE.Group();
  cam.position.set(0, 0.105, 0.44);
  cam.rotation.x = -0.28; // tilted slightly upwards
  camera.add(cam);
  box(cam, 0.15, 0.13, 0.09, M.dark, 0, 0, 0, 0.012);
  const barrel = cyl(cam, 0.05, 0.07, M.chip, 0, 0, 0.07);
  barrel.rotation.x = Math.PI / 2;
  const ring = mesh(cam, new THREE.TorusGeometry(0.05, 0.008, 10, 32), M.alu, 0, 0, 0.105);
  ring.rotation.z = 0;
  const glass = mesh(cam, new THREE.SphereGeometry(0.042, 24, 16), M.lens, 0, 0, 0.092);
  glass.scale.z = 0.45;
  for (const sx of [-1, 1]) box(camera, 0.012, 0.19, 0.09, M.alu, sx * 0.09, 0.1, 0.42, 0.004);
  box(camera, 0.1, 0.004, 0.16, M.ribbon, 0, 0.17, 0.36);

  // ---- Battery --------------------------------------------------------------------------
  const battery = part('battery', [0, -0.4, 0], [0.13, -0.09, 0.1]);
  box(battery, 0.26, 0.11, 0.56, M.battery, 0, -0.085, 0, 0.02);
  box(battery, 0.264, 0.06, 0.3, M.batteryLabel, 0, -0.085, 0.02, 0.012);
  box(battery, 0.29, 0.172, 0.05, M.strap, 0, -0.062, -0.17, 0.008);
  box(battery, 0.29, 0.172, 0.05, M.strap, 0, -0.062, 0.21, 0.008);
  box(battery, 0.07, 0.045, 0.05, M.batteryLabel, 0.04, -0.07, -0.33, 0.006);
  strut(battery, [0.025, -0.07, -0.28], [0.025, -0.07, -0.32], 0.012, M.wireRed);
  strut(battery, [0.055, -0.07, -0.28], [0.055, -0.07, -0.32], 0.012, M.rubber);

  // ---- Landing gear -------------------------------------------------------------------
  const gear = part('gear', [0, -0.72, 0], [0.3, -0.3, 0.2]);
  for (const sx of [-1, 1]) {
    const skid = cyl(gear, 0.017, 0.8, M.dark, sx * 0.3, -0.3, 0, 12);
    skid.rotation.x = Math.PI / 2;
    for (const sz of [-1, 1]) {
      strut(gear, [sx * 0.2, -0.01, sz * 0.24], [sx * 0.3, -0.3, sz * 0.24], 0.013, M.alu);
      mesh(gear, new THREE.SphereGeometry(0.026, 12, 12), M.rubber, sx * 0.3, -0.3, sz * 0.4);
    }
  }

  // ---- Behaviour ----------------------------------------------------------------------
  let explodeAmount = 0;
  root.userData.parts = parts;
  root.userData.setExplode = (t) => {
    explodeAmount = t;
    for (const g of Object.values(parts)) g.position.copy(g.userData.explode).multiplyScalar(t);
  };
  // `spin` runs from 0 (stopped) to 1 (full speed).
  root.userData.update = (dt, spin) => {
    for (const r of rotors) {
      r.hub.rotation.y += r.dir * dt * 30 * spin;
      r.disc.material.opacity = 0.13 * spin * (1 - explodeAmount);
    }
  };
  return root;
}

// Shared renderer settings and lighting, so the drone looks the same everywhere it appears.
export function createRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  return renderer;
}

export function lightScene(scene, renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.75;
  pmrem.dispose();
  const key = new THREE.DirectionalLight(0xfff1e0, 2.6);
  key.position.set(4, 6, 5);
  const rim = new THREE.DirectionalLight(0x6aa5ff, 2.2);
  rim.position.set(-5, 2, -4);
  const fill = new THREE.DirectionalLight(0xff8a55, 0.7);
  fill.position.set(-3, -2, 4);
  scene.add(key, rim, fill);
}
