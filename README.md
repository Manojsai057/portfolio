# Kolluru Manoj Sai — Portfolio

My personal portfolio: a single-page site with a 3D drone that flies alongside the page as you scroll.

**Live site:** https://portfolio-xi-two-6glf6azc8v.vercel.app

## What's in it

- **3D drone** — a quadcopter modelled in code with Three.js (no model file). It follows the scroll, leans towards the pointer, and can be rotated and pulled apart into labelled parts in the project view.
- **Projects**
  - Sudden Infant Death Syndrome Prediction using Machine Learning
  - Drone-based Object Detection (Arduino Uno, NRF24L01, MPU6050, Raspberry Pi)
- **Experience, skills, education and certifications**

## Built with

- HTML, CSS and JavaScript (no framework)
- [Three.js](https://threejs.org/) for the 3D scene
- [Vite](https://vite.dev/) for the dev server and build
- Hosted on [Vercel](https://vercel.com/)

## Run it locally

You need [Node.js](https://nodejs.org/) installed.

```
npm install
npm run dev
```

Then open the address it prints (usually http://localhost:5173).

To create the production build:

```
npm run build
```

## Project structure

| Path | What it holds |
|---|---|
| `index.html` | All page content |
| `css/main.css` | Theme, layout and the project dialog |
| `css/drone.css`, `css/sids.css` | Styles for the two project views |
| `js/drone-model.js` | The 3D drone |
| `js/stage.js` | The starfield and the drone's scroll flight |
| `js/drone-viewer.js` | The interactive drone inside the project dialog |
| `js/projects.js` | Project dialogs and their content |
| `js/main.js` | Scroll reveal, card tilt and the progress bar |

## Contact

- Email: manojsaik2004@gmail.com
- LinkedIn: https://www.linkedin.com/in/kolluru-manoj-sai/
