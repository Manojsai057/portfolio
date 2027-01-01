// The interactive drone inside the project dialog: drag to rotate, and a button that
// pulls the drone apart to show its labelled parts.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createDrone, createRenderer, lightScene } from './drone-model.js';

const LABELS = [
  ['pi', 'Raspberry Pi'],
  ['camera', 'Camera'],
  ['mpu', 'MPU6050'],
  ['nrf', 'NRF24L01'],
  ['uno', 'Arduino Uno'],
  ['props', 'Propellers'],
  ['frame', 'Frame and motors'],
  ['battery', 'Battery'],
];

// Mounts the viewer inside `container` and returns a function that cleans it up.
export function mountDroneViewer(container) {
  const canvas = container.querySelector('canvas');
  const labelLayer = container.querySelector('.viewer-labels');
  const toggle = container.querySelector('.viewer-toggle');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let renderer;
  try {
    renderer = createRenderer(canvas);
  } catch {
    container.classList.add('is-unavailable');
    return () => {};
  }

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
  camera.position.set(2.6, 1.7, 3.4);
  lightScene(scene, renderer);

  const holder = new THREE.Group();
  const drone = createDrone();
  holder.add(drone);
  scene.add(holder);

  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, 0.05, 0);
  controls.enableZoom = false; // the dialog itself needs the scroll wheel
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.minPolarAngle = 0.35;
  controls.maxPolarAngle = 1.75;
  controls.autoRotate = !reduced;
  controls.autoRotateSpeed = 1.1;

  const labels = LABELS.map(([name, text]) => {
    const el = document.createElement('span');
    el.className = 'viewer-label';
    el.textContent = text;
    labelLayer.appendChild(el);
    return { el, part: drone.userData.parts[name] };
  });

  let exploded = false;
  let amount = 0;
  function onToggle() {
    exploded = !exploded;
    toggle.setAttribute('aria-pressed', String(exploded));
    toggle.textContent = exploded ? 'Reassemble' : 'Exploded view';
    container.classList.toggle('is-exploded', exploded);
  }
  toggle.addEventListener('click', onToggle);

  function resize() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  resize();

  const point = new THREE.Vector3();
  let raf = 0;
  let last = performance.now();
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;

    const goal = exploded ? 1 : 0;
    amount = reduced ? goal : THREE.MathUtils.lerp(amount, goal, 1 - Math.exp(-dt * 5));
    const eased = amount * amount * (3 - 2 * amount);
    drone.userData.setExplode(eased);
    drone.userData.update(dt, reduced ? 0 : 1 - eased);
    // Shrink and re-centre the model so the taller exploded stack still fits.
    // Narrow (phone) viewers see less from side to side, so shrink the model further there.
    const fit = Math.min(1, camera.aspect / 0.95);
    holder.scale.setScalar(THREE.MathUtils.lerp(1.3, 0.92, eased) * fit);
    holder.position.y = THREE.MathUtils.lerp(-0.02, -0.1, eased);

    controls.update();
    renderer.render(scene, camera);

    const w = container.clientWidth;
    const h = container.clientHeight;
    for (const { el, part } of labels) {
      point.copy(part.userData.anchor);
      part.localToWorld(point).project(camera);
      el.style.opacity = point.z < 1 ? eased : 0;
      el.style.transform = `translate(${((point.x + 1) / 2) * w}px, ${((1 - point.y) / 2) * h}px)`;
    }
  }
  raf = requestAnimationFrame(frame);

  return () => {
    cancelAnimationFrame(raf);
    observer.disconnect();
    toggle.removeEventListener('click', onToggle);
    controls.dispose();
    scene.traverse((o) => {
      o.geometry?.dispose();
      const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      mats.forEach((m) => {
        m.map?.dispose();
        m.dispose();
      });
    });
    scene.environment?.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  };
}
