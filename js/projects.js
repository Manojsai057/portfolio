// Project cards open a details dialog. Each project can add its own extras to the dialog,
// chosen by the card's data-project attribute.
import { pauseStage } from './stage.js';
import { mountDroneViewer } from './drone-viewer.js';

// ---------- Drone project content ----------
const DRONE_DESCRIPTION =
  'Designed a drone flight controller with Arduino Uno, NRF24L01 and MPU6050, and integrated Raspberry Pi for aerial object detection. The build splits the work into two layers: the Arduino handles the fast, low-level job of flying, while the Raspberry Pi handles the heavier job of seeing. The project explores how embedded control and computer vision can work together on an aerial platform.';

const DRONE_STEPS = [
  ['Communicate', 'Commands and data are exchanged over the NRF24L01’s 2.4 GHz radio link.'],
  ['Sense', 'The MPU6050 reports rotation and acceleration on three axes each.'],
  ['Control', 'The Arduino Uno combines both to drive the four motors and hold the drone steady.'],
  ['Detect', 'The Raspberry Pi processes camera frames on board to detect objects from the air.'],
];

const DRONE_PARTS = [
  ['Arduino Uno', 'An ATmega328P microcontroller board. It runs the flight-control code.'],
  ['NRF24L01', 'A 2.4 GHz radio transceiver, connected to the Arduino over SPI.'],
  ['MPU6050', 'A 3-axis gyroscope and 3-axis accelerometer in one chip, read over I²C.'],
  ['Raspberry Pi', 'A single-board Linux computer for image processing and object detection.'],
  ['Camera', 'Captures the aerial video that the Raspberry Pi analyses.'],
  ['Frame and rotors', 'The frame supports the parts; the four rotors provide lift.'],
];

// ---------- SIDS project content ----------
const SIDS_FACTS = [
  ['Under 1 year', 'SIDS is the sudden, unexplained death of an apparently healthy infant.'],
  ['1–4 months', 'The peak-risk age. About 90% of cases occur before 6 months.'],
  ['Known risk factors', 'Sleep position, premature birth or low birth weight, and smoke exposure.'],
];

const SIDS_MODELS = [
  ['Support vector machine', 'Finds the boundary that separates the classes with the widest margin.', true],
  ['Random forest', 'Combines the votes of many decision trees.'],
  ['Logistic regression', 'Estimates the probability of an outcome from a weighted sum of factors.'],
  ['Gradient boosting', 'Builds trees one after another, each correcting the errors of the last.'],
  ['Recurrent neural network', 'A neural network designed for sequential data.'],
];

const tiles = (items) =>
  items.map(([title, note]) => `<div><strong>${title}</strong><p>${note}</p></div>`).join('');

const extras = {
  // Adds the interactive 3D drone, a longer description, how it works and the parts list.
  drone(copy) {
    copy.querySelector('h3').insertAdjacentHTML(
      'afterend',
      `<div class="viewer">
        <canvas aria-label="Interactive 3D model of the drone" role="img"></canvas>
        <div class="viewer-labels" aria-hidden="true"></div>
        <p class="viewer-fallback">3D preview is not available in this browser.</p>
        <div class="viewer-bar">
          <button type="button" class="viewer-toggle" aria-pressed="false">Exploded view</button>
          <span class="viewer-hint">Drag to rotate</span>
        </div>
      </div>
      <p class="viewer-note">Concept illustration — not to scale.</p>`,
    );
    const text = copy.querySelector(':scope > p:not(.viewer-note)');
    text.textContent = DRONE_DESCRIPTION;
    text.insertAdjacentHTML(
      'afterend',
      `<h4 class="detail-title">How it works</h4>
      <ol class="steps">${DRONE_STEPS.map(
        ([title, note]) => `<li><strong>${title}</strong><p>${note}</p></li>`,
      ).join('')}</ol>
      <h4 class="detail-title">Components</h4>
      <div class="part-details">${tiles(DRONE_PARTS)}</div>`,
    );
    return mountDroneViewer(copy.querySelector('.viewer'));
  },

  // Adds background on SIDS, the models compared and the model-comparison illustration.
  sids(copy) {
    copy.querySelector(':scope > p').insertAdjacentHTML(
      'afterend',
      `<h4 class="detail-title">The problem</h4>
      <div class="facts">${tiles(SIDS_FACTS)}</div>
      <h4 class="detail-title">Models compared</h4>
      <ul class="models">${SIDS_MODELS.map(
        ([name, note, best]) =>
          `<li${best ? ' class="is-best"' : ''}><strong>${name}${
            best ? ' <span>Best performer</span>' : ''
          }</strong><p>${note}</p></li>`,
      ).join('')}</ul>
      <div class="sids-scene" role="img" aria-label="Conceptual flow from data to model comparison and evaluation">
        <small>Conceptual model comparison</small>
        <div class="sids-flow">
          <span class="sids-node">Data</span><b class="sids-arrow">→</b>
          <span class="sids-node">Compare models</span><b class="sids-arrow">→</b>
          <span class="sids-node">Evaluation</span>
        </div>
        <div class="sids-bars" aria-hidden="true"><span></span><span></span><span></span></div>
        <p class="sids-result">SVM • best of models evaluated</p>
        <p class="sids-caption">Illustrative flow and bars, not measured values</p>
      </div>
      <p class="detail-note">This is a research exercise in comparing models, not a diagnostic tool.</p>`,
    );
  },
};

function openProject(card) {
  const title = card.querySelector('h3').textContent;
  const dialog = document.createElement('dialog');
  dialog.className = 'project-dialog';
  dialog.setAttribute('aria-label', title + ' details');

  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'close';
  close.textContent = '×';
  close.setAttribute('aria-label', 'Close');
  close.addEventListener('click', () => dialog.close());
  dialog.appendChild(close);

  const copy = card.cloneNode(true);
  copy.className = 'project-copy';
  for (const attr of ['role', 'tabindex', 'style', 'aria-label']) copy.removeAttribute(attr);
  copy.querySelector('.project-hint').remove();
  dialog.appendChild(copy);

  document.body.appendChild(dialog);
  dialog.showModal();
  pauseStage(true); // the page behind is covered, so stop drawing it
  const cleanup = extras[card.dataset.project]?.(copy);

  dialog.addEventListener(
    'close',
    () => {
      cleanup?.();
      pauseStage(false);
      dialog.remove();
      card.focus();
    },
    { once: true },
  );
}

export function initProjects() {
  document.querySelectorAll('#work .card').forEach((card) => {
    card.tabIndex = 0;
    card.setAttribute('role', 'button');
    card.setAttribute('aria-label', 'View details for ' + card.querySelector('h3').textContent);
    const hint = document.createElement('span');
    hint.className = 'project-hint';
    hint.textContent = 'View project details →';
    card.appendChild(hint);

    card.addEventListener('click', () => openProject(card));
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openProject(card);
      }
    });
  });
}
