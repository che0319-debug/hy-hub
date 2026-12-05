import { createKOfficeScene, webglOk } from './scene.js';

window.__KO3D = { createKOfficeScene, webglOk };
document.dispatchEvent(new CustomEvent('ko3d-ready'));
