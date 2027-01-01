// The full-page 3D background: a starfield and the drone, which flies to a new spot
// for each section as you scroll.
import * as THREE from 'three';
import { createDrone, createRenderer, lightScene } from './drone-model.js';

// Where the drone sits as you scroll, in page order. Each stop is one of:
//   fit  - hover inside that (empty) element, as large as fits
//   head - hover in the empty space to the right of a section heading
//   side - slip into the page margin (-1 = left, 1 = right) while the section's cards are on screen
const STOPS = [
  { el: '.hero-stage', type: 'fit', yaw: -0.6, pitch: 0.42 },
  { el: '#work .section-head', type: 'head', yaw: 0.75, pitch: 0.5 },
  { el: '#work .grid', type: 'side', side: 1, yaw: -0.9, pitch: 0.4 },
  { el: '#experience .section-head', type: 'head', yaw: -0.7, pitch: 0.5 },
  { el: '#experience .split', type: 'side', side: -1, yaw: 0.9, pitch: 0.4 },
  { el: '#skills .section-head', type: 'head', yaw: 0.6, pitch: 0.55 },
  { el: '#skills .split', type: 'side', side: 1, yaw: -0.9, pitch: 0.4 },
  { el: '#certifications .section-head', type: 'head', yaw: -0.5, pitch: 0.5 },
  { el: '.contact-stage', type: 'fit', yaw: 0.45, pitch: 0.36 },
];

const FOV = 35;
const CAMERA_Z = 8;
const HALF_H = Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * CAMERA_Z;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lerp = THREE.MathUtils.lerp;

let paused = false;
export function pauseStage(value) {
  paused = value;
}

function makeStars() {
  const count = 1400;
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 34;
    pos[i * 3 + 1] = (Math.random() - 0.5) * 26;
    pos[i * 3 + 2] = -3 - Math.random() * 16;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, '#fff');
  grad.addColorStop(0.4, 'rgba(255,255,255,.6)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 32);
  return new THREE.Points(
    geo,
    new THREE.PointsMaterial({
      map: new THREE.CanvasTexture(c),
      size: 0.09,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      color: 0xcfdcff,
    }),
  );
}

export function initStage() {
  const canvas = document.getElementById('stage');
  let renderer;
  try {
    renderer = createRenderer(canvas);
  } catch {
    document.documentElement.classList.add('no-webgl');
    return;
  }

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60);
  camera.position.z = CAMERA_Z;
  lightScene(scene, renderer);

  const stars = makeStars();
  scene.add(stars);
  const drone = createDrone();
  scene.add(drone);

  const stops = STOPS.map((s) => ({ ...s, node: document.querySelector(s.el) })).filter((s) => s.node);
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  addEventListener('pointermove', (e) => {
    pointer.x = (e.clientX / innerWidth) * 2 - 1;
    pointer.y = (e.clientY / innerHeight) * 2 - 1;
  });

  function resize() {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);
  resize();

  // Work out where a stop wants the drone, in world units.
  function poseOf(stop) {
    const pxPerUnit = innerHeight / 2 / HALF_H;
    const narrow = innerWidth < 760;
    const r = stop.node.getBoundingClientRect();
    let px; // centre of the drone, in screen pixels
    let py;
    let scale;
    if (stop.type === 'fit') {
      px = r.left + r.width / 2;
      py = r.top + r.height / 2;
      scale = Math.min(r.width / pxPerUnit / 2.3, r.height / pxPerUnit / 1.5, 1.45);
    } else if (stop.type === 'head') {
      px = r.left + r.width * (narrow ? 0.82 : 0.78);
      py = r.top + r.height * 0.45;
      scale = (narrow ? 130 : 250) / pxPerUnit / 2.2; // a fixed width in pixels
    } else {
      // In the margin beside the cards; on narrow screens there is no margin, so fly off-screen.
      const margin = Math.max(0, (innerWidth - Math.min(1180, innerWidth - 48)) / 2);
      const offset = narrow ? innerWidth / 2 + 120 : innerWidth / 2 - Math.max(margin / 2, 40);
      px = innerWidth / 2 + stop.side * offset;
      py = innerHeight * 0.5;
      scale = THREE.MathUtils.clamp(margin / pxPerUnit / 2.4, 0.26, 0.6);
    }
    return {
      x: (px - innerWidth / 2) / pxPerUnit,
      y: -(py - innerHeight / 2) / pxPerUnit,
      scale,
      yaw: stop.yaw,
      pitch: stop.pitch,
    };
  }

  // Blend between the two stops either side of the middle of the screen.
  function targetPose() {
    const mid = innerHeight / 2;
    const centres = stops.map((s) => {
      const r = s.node.getBoundingClientRect();
      return r.top + r.height / 2;
    });
    // Make sure the last stop is fully reached when the page is scrolled to the bottom.
    const remaining = document.documentElement.scrollHeight - innerHeight - scrollY;
    const last = centres.length - 1;
    centres[last] = Math.min(centres[last], mid + Math.max(0, remaining));

    let i = 0;
    while (i < last - 1 && centres[i + 1] <= mid) i++;
    const a = poseOf(stops[i]);
    if (centres[i] >= mid || last === 0) return a;
    const b = poseOf(stops[i + 1]);
    const raw = (mid - centres[i]) / (centres[i + 1] - centres[i]);
    const t = THREE.MathUtils.smoothstep(raw, 0.12, 0.88);
    return {
      x: lerp(a.x, b.x, t),
      y: lerp(a.y, b.y, t),
      scale: lerp(a.scale, b.scale, t),
      yaw: lerp(a.yaw, b.yaw, t),
      pitch: lerp(a.pitch, b.pitch, t),
    };
  }

  let pose = null;
  let last = performance.now();
  let time = 0;
  let shown = false;

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (paused || document.hidden || !stops.length) return;
    time += dt;

    const target = targetPose();
    if (!pose || reduced) pose = { ...target, vx: 0, vy: 0 };
    const k = 1 - Math.exp(-dt * 4.5);
    const px = pose.x;
    const py = pose.y;
    for (const key of ['x', 'y', 'scale', 'yaw', 'pitch']) pose[key] = lerp(pose[key], target[key], k);
    // Velocity drives a banking tilt, like a real drone leaning into its turn.
    pose.vx = lerp(pose.vx, (pose.x - px) / Math.max(dt, 0.001), 0.12);
    pose.vy = lerp(pose.vy, (pose.y - py) / Math.max(dt, 0.001), 0.12);
    pointer.sx = lerp(pointer.sx, pointer.x, 0.06);
    pointer.sy = lerp(pointer.sy, pointer.y, 0.06);

    const bob = reduced ? 0 : Math.sin(time * 1.7) * 0.06;
    const sway = reduced ? 0 : Math.sin(time * 0.6) * 0.14;
    drone.position.set(pose.x, pose.y + bob * pose.scale, 0);
    drone.scale.setScalar(pose.scale);
    drone.rotation.set(
      pose.pitch + pointer.sy * 0.16 + THREE.MathUtils.clamp(pose.vy * 0.05, -0.3, 0.3),
      pose.yaw + sway + pointer.sx * 0.32,
      THREE.MathUtils.clamp(-pose.vx * 0.08, -0.5, 0.5) + (reduced ? 0 : Math.sin(time * 1.1) * 0.03),
    );
    drone.userData.update(dt, reduced ? 0 : 1);

    stars.position.y = scrollY * 0.0009;
    stars.rotation.z = time * 0.004;
    stars.rotation.y = pointer.sx * 0.02;

    renderer.render(scene, camera);
    if (!shown) {
      shown = true;
      canvas.classList.add('is-ready');
    }
  }
  requestAnimationFrame(frame);
}
