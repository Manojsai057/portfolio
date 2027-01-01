import { initStage } from './stage.js';
import { initProjects } from './projects.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Fade elements in as they scroll into view, slightly staggered within each group.
function initReveal() {
  if (reduced || !('IntersectionObserver' in window)) return;
  const items = document.querySelectorAll(
    '.section-head, .card, .split > *, .skills span, .timeline li, .certs li, .contact-copy, .hero-card > div',
  );
  items.forEach((el) => {
    el.classList.add('reveal');
    const index = [...el.parentElement.children].indexOf(el);
    el.style.setProperty('--delay', Math.min(index, 8) * 70 + 'ms');
  });
  document.body.classList.add('motion');
  const observer = new IntersectionObserver(
    (entries) =>
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('show');
          observer.unobserve(entry.target);
        }
      }),
    { threshold: 0.12 },
  );
  items.forEach((el) => observer.observe(el));
}

// Cards tilt towards the pointer, and a soft glow follows it.
function initTilt() {
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  document.querySelectorAll('.card, .certs li, .hero-card > div').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = (e.clientY - r.top) / r.height;
      el.style.setProperty('--mx', x * 100 + '%');
      el.style.setProperty('--my', y * 100 + '%');
      if (fine && !reduced) {
        el.style.setProperty('--ry', (x - 0.5) * 10 + 'deg');
        el.style.setProperty('--rx', (0.5 - y) * 10 + 'deg');
      }
    });
    el.addEventListener('pointerleave', () => {
      el.style.setProperty('--rx', '0deg');
      el.style.setProperty('--ry', '0deg');
    });
  });
}

// Reading-progress bar, and a solid header once the page has scrolled.
function initScrollChrome() {
  const bar = document.querySelector('.progress');
  const header = document.querySelector('.top');
  let pending = false;
  function update() {
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
    header.classList.toggle('is-scrolled', scrollY > 24);
    pending = false;
  }
  addEventListener(
    'scroll',
    () => {
      if (!pending) {
        pending = true;
        requestAnimationFrame(update);
      }
    },
    { passive: true },
  );
  update();
}

initStage();
initProjects();
initReveal();
initTilt();
initScrollChrome();
