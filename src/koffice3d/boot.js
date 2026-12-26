import { createKOfficeScene, webglOk } from './scene.js';
import { applyKActivity, bubbleText, executorSummary, normalizeActivity, pickBubbleIds } from '../life-island/islandActivity.mjs';

window.__KO3D = { createKOfficeScene, webglOk, applyKActivity, bubbleText, executorSummary, normalizeActivity, pickBubbleIds };
document.dispatchEvent(new CustomEvent('ko3d-ready'));
