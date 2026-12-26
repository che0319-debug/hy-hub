import {
  WebGLRenderer, Scene, Color, OrthographicCamera, Vector2, Vector3, Raycaster,
  HemisphereLight, DirectionalLight, AmbientLight, Group, Mesh, MeshBasicMaterial, NeutralToneMapping, PCFSoftShadowMap,
} from 'three';
import { toon, outline } from '../life-island/mats.js';
import { makeBot, animateBot, BOT_COLORS, STATUS_COLORS } from '../life-island/bots.js';
import { box } from '../life-island/geo.js';
import { ROOMS, ROOM_ORDER, STANDS, MEETING_SEATS, standFor, FLOOR_Y, PLINTH_H, roomSignAnchor } from './layout.js';
import { buildOffice, buildFurnitureGroup, buildSigns, makeRoomFloors, buildFloors } from './office.js';
import { soft } from './mats.js';
import { buildCampus } from './campus.js';
import { bfsPath } from './walk.js';
import { VIEW_HOME, clampFrustum, clampTarget, defaultViewFor, roomLabelsVisible } from './view.js';
import { pixelRatioFor, isLowEnd, campusDensity, isNarrow } from './device.js';

export function webglOk() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

export const K_BOT_KIND = { '950157': 'p950157', cw: 'cw', tiffany: 'tiffany', frank: 'frank', terry: 'terry' };
const RING_BY_PERSON = { '950157': 0x2d85f7, tiffany: 0x3cbf5a, cw: 0xf2a93a, frank: 0xf2a93a, terry: 0x9b6bdb };
function ringColor(key, status) {
  if (status && status !== 'wait') return STATUS_COLORS[status] ?? STATUS_COLORS.wait;
  return RING_BY_PERSON[key] ?? STATUS_COLORS.wait;
}

function floorY() { return PLINTH_H + FLOOR_Y; }

const WALK_SPEED = 1.55;
const BOT_SCALE = 2.6;
const TAG_Y = 1.95;

export function createKOfficeScene(container, labelLayer, opts = {}) {
  const W0 = Math.max(16, container.clientWidth || 640);
  const H0 = Math.max(16, container.clientHeight || 360);

  const widthHint = container.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : W0) || W0;
  const lowEnd = isLowEnd(typeof navigator !== 'undefined' ? navigator : undefined, widthHint);
  const renderer = new WebGLRenderer({ antialias: !lowEnd, alpha: false, powerPreference: lowEnd ? 'low-power' : 'default' });
  renderer.setPixelRatio(pixelRatioFor(widthHint, typeof window !== 'undefined' ? window.devicePixelRatio : 1));
  renderer.setSize(W0, H0);
  renderer.setClearColor(0x6faf62, 1);
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = !lowEnd;
  renderer.shadowMap.type = PCFSoftShadowMap;
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.setAttribute('data-koffice3d', 'canvas');
  container.appendChild(renderer.domElement);

  const scene = new Scene();
  scene.background = new Color(0x6faf62);

  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
  const homeView = defaultViewFor(widthHint);
  const view = { ...homeView };
  const target = { ...homeView };
  function placeCamera() {
    const ce = Math.cos(view.el), dist = 48;
    camera.position.set(
      view.tx + Math.sin(view.az) * ce * dist,
      view.ty + Math.sin(view.el) * dist,
      view.tz + Math.cos(view.az) * ce * dist,
    );
    camera.lookAt(view.tx, view.ty, view.tz);
    camera.updateMatrixWorld();
  }

  // 暖色柔光：天空半球光＋低強度環境光補暗部＋一盞暖色主光投柔和陰影
  const hemi = new HemisphereLight(0xffffff, 0xbab6b0, 1.45);
  scene.add(hemi);
  scene.add(new AmbientLight(0xffffff, 0.3));
  const sun = new DirectionalLight(0xfff0dc, 2.0);
  sun.position.set(14, 26, 18);
  sun.castShadow = !lowEnd;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 4;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 80;
  sun.shadow.camera.left = -18;
  sun.shadow.camera.right = 18;
  sun.shadow.camera.top = 18;
  sun.shadow.camera.bottom = -18;
  sun.target.position.set(1.5, 0, 2.5);
  scene.add(sun.target);
  scene.add(sun);

  const matToon = soft();
  const matBot = toon();
  const matOL = outline(0.01, 0x6a4552);

  const campus = buildCampus(matToon, { density: campusDensity(lowEnd) });
  scene.add(campus.group);

  const officeBuilt = buildOffice();
  const officeMesh = new Mesh(officeBuilt.geo, matToon);
  officeMesh.castShadow = officeMesh.receiveShadow = true;
  scene.add(officeMesh);
  if (officeBuilt.overlays) scene.add(officeBuilt.overlays);
  scene.add(buildFloors());

  const furniture = buildFurnitureGroup(matToon);
  scene.add(furniture);
  scene.add(buildSigns(matToon));

  const pickMeshes = [];
  scene.add(makeRoomFloors(matToon, pickMeshes));

  let dashGroup = null;
  function clearDash() {
    if (!dashGroup) return;
    dashGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    scene.remove(dashGroup);
    dashGroup = null;
  }
  function setDash(path) {
    clearDash();
    if (!path || path.length < 2) return;
    const samples = [];
    for (let i = 0; i < path.length - 1; i++) {
      const a = path[i], b = path[i + 1];
      const d = Math.hypot(b.x - a.x, b.z - a.z);
      const n = Math.max(1, Math.round(d / 0.16));
      for (let k = 0; k < n; k++) samples.push({ x: a.x + (b.x - a.x) * (k / n), z: a.z + (b.z - a.z) * (k / n) });
    }
    samples.push(path[path.length - 1]);
    dashGroup = new Group();
    dashGroup.userData.kind = 'dash';
    for (let i = 0; i < samples.length - 1; i += 2) {
      const a = samples[i], b = samples[i + 1];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      if (len < 0.05) continue;
      const mesh = new Mesh(box(0.16, 0.035, Math.min(0.28, len * 0.9), 0.01, 1), new MeshBasicMaterial({ color: 0x2a3548 }));
      mesh.position.set((a.x + b.x) / 2, floorY() + 0.05, (a.z + b.z) / 2);
      mesh.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
      dashGroup.add(mesh);
    }
    scene.add(dashGroup);
  }

  const bots = [];
  const initial = (opts.peopleView || []).map(standFor).filter(Boolean);
  for (const p of initial) {
    const home = STANDS[p.key];
    const bot = makeBot(p.kind, matBot, matOL, p.status || 'wait');
    bot.root.position.set(home.x, floorY(), home.z);
    bot.root.scale.setScalar(BOT_SCALE);
    bot.root.rotation.y = view.az;
    bot.root.userData.person = p.key;
    const col = ringColor(p.key, p.status || 'wait');
    bot.ring.material.color.setHex(col);
    bot.dot.material.color.setHex(col);
    scene.add(bot.root);
    const lp = { kind: 'bot', id: p.key, name: p.name, status: p.status, x: home.x, y: floorY() + TAG_Y, z: home.z };
    bots.push({
      bot, p, lp, phase: Math.random() * 4, rot: view.az,
      moving: false, from: null, to: null, t: 0, wait: 0.4 + Math.random() * 1.2,
      route: [], goal: null,
    });
  }

  if (labelLayer) {
    labelLayer.innerHTML = '';
    labelLayer.style.pointerEvents = 'none';
  }
  const labels = [];
  function addLabel(kind, id, text, x, y, z, extra = {}) {
    if (!labelLayer) return;
    const el = document.createElement('div');
    el.className = kind === 'bot' ? 'ko-3d-tag' : 'ko-3d-room';
    el.textContent = text;
    if (kind === 'bot') {
      el.dataset.person = id;
      el.dataset.room = extra.room || '';
      el.dataset.status = extra.status || 'wait';
      el.setAttribute('aria-label', text);
    } else {
      el.dataset.room = id;
      el.setAttribute('role', 'button');
      el.tabIndex = 0;
      el.style.pointerEvents = 'auto';
      el.setAttribute('aria-label', text);
    }
    labelLayer.appendChild(el);
    labels.push({ kind, id, el, x, y, z });
  }
  for (const b of bots) addLabel('bot', b.p.key, b.p.name, b.lp.x, b.lp.y, b.lp.z, { room: b.p.room, status: b.p.status });
  for (const key of ROOM_ORDER) {
    const a = roomSignAnchor(key);
    addLabel('room', key, ROOMS[key].label, a.x, a.y + 0.15, a.z);
  }

  let W = W0, H = H0, disposed = false, paused = false, raf = 0, timeScale = 1;
  function resize() {
    W = container.clientWidth || W; H = container.clientHeight || H;
    if (!W || !H) return;
    renderer.setSize(W, H);
    const aspect = W / H;
    const fr = view.frustum;
    camera.left = -fr * aspect; camera.right = fr * aspect;
    camera.top = fr; camera.bottom = -fr;
    camera.updateProjectionMatrix();
    placeCamera();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(container);
  resize();

  function applyTarget() {
    const fr = clampFrustum(target.frustum);
    const p = clampTarget(target.tx, target.tz, fr);
    target.frustum = view.frustum = fr;
    target.tx = view.tx = p.tx;
    target.tz = view.tz = p.tz;
    resize();
  }

  // ---- 縮放／平移：綁在舞台上，避免滾輪捲動整頁，也不被名牌層擋住 ----
  const stage = container.closest('.ko-stage-3d') || container;
  stage.style.touchAction = 'none';
  renderer.domElement.style.touchAction = 'none';
  const ptrs = new Map();
  let dragMoved = 0, pinch0 = 0, downAt = null;
  const ray = new Raycaster(), ndc = new Vector2();
  function pickRoom(ev) {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(pickMeshes, false)[0];
    return hit ? hit.object.userData.room : null;
  }
  function onPointerDown(e) {
    if (e.target.closest?.('.ko-3d-room') && e.pointerType !== 'touch') return;
    stage.setPointerCapture?.(e.pointerId);
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    dragMoved = 0;
    downAt = { x: e.clientX, y: e.clientY };
    if (ptrs.size === 2) {
      const [a, b2] = [...ptrs.values()];
      pinch0 = Math.hypot(a.x - b2.x, a.y - b2.y);
    }
  }
  function onPointerMove(e) {
    const p = ptrs.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    dragMoved += Math.abs(dx) + Math.abs(dy);
    p.x = e.clientX; p.y = e.clientY;
    if (ptrs.size === 2) {
      const [a, b2] = [...ptrs.values()];
      const d = Math.hypot(a.x - b2.x, a.y - b2.y);
      if (pinch0) target.frustum = clampFrustum(target.frustum * (pinch0 / d));
      pinch0 = d;
    } else {
      const k = view.frustum * 0.0032;
      target.tx -= (dx * Math.cos(view.az) + dy * Math.sin(view.az)) * k;
      target.tz -= (-dx * Math.sin(view.az) + dy * Math.cos(view.az)) * k;
    }
    const fr = clampFrustum(target.frustum);
    const cl = clampTarget(target.tx, target.tz, fr);
    target.frustum = fr; target.tx = cl.tx; target.tz = cl.tz;
  }
  function onPointerUp(e) {
    ptrs.delete(e.pointerId);
    pinch0 = 0;
    if (downAt && dragMoved < 8 && ptrs.size === 0 && opts.onSelect) {
      if (e.target.closest?.('.ko-3d-room')) opts.onSelect(e.target.closest('.ko-3d-room').dataset.room);
      else {
        const key = pickRoom(e);
        if (key) opts.onSelect(key);
      }
    }
    downAt = null;
  }
  function onWheel(e) {
    e.preventDefault();
    e.stopPropagation();
    target.frustum = clampFrustum(target.frustum * Math.exp(e.deltaY * 0.0012));
    const cl = clampTarget(target.tx, target.tz, target.frustum);
    target.tx = cl.tx; target.tz = cl.tz;
  }
  stage.addEventListener('pointerdown', onPointerDown);
  stage.addEventListener('pointermove', onPointerMove);
  stage.addEventListener('pointerup', onPointerUp);
  stage.addEventListener('pointercancel', onPointerUp);
  stage.addEventListener('wheel', onWheel, { passive: false });
  stage.addEventListener('contextmenu', e => e.preventDefault());

  if (labelLayer) {
    labelLayer.addEventListener('keydown', ev => {
      if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches('[data-room]:not([data-person])')) {
        ev.preventDefault();
        opts.onSelect?.(ev.target.dataset.room);
      }
    });
  }

  const motionQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  let motionOff = !!(motionQuery && motionQuery.matches);
  const onMotion = () => { motionOff = !!(motionQuery && motionQuery.matches); };
  motionQuery?.addEventListener?.('change', onMotion);

  const proj = new Vector3();
  function project(x, y, z) {
    proj.set(x, y, z).project(camera);
    return { x: (proj.x * 0.5 + 0.5) * W, y: (-proj.y * 0.5 + 0.5) * H, visible: proj.z >= -1 && proj.z <= 1 };
  }
  function labelBox(el, x, y) {
    const w = el.offsetWidth || 40, h = el.offsetHeight || 16;
    return { l: x - w / 2, r: x + w / 2, t: y - h, b: y };
  }
  function boxesOverlap(a, b, pad = 3) {
    return a.l < b.r + pad && a.r > b.l - pad && a.t < b.b + pad && a.b > b.t - pad;
  }
  function placeLabels() {
    const showRooms = roomLabelsVisible(view.frustum, W);
    const tagBoxes = [];
    // 人名牌先排：由上往下，撞到已放好的名牌就往上／左右挪，保證不重疊
    const botLabels = labels.filter(l => l.kind === 'bot').map(l => ({ l, p: project(l.x, l.y, l.z) }));
    botLabels.sort((a, b2) => a.p.y - b2.p.y);
    for (const { l, p } of botLabels) {
      if (!p.visible) { l.el.style.visibility = 'hidden'; continue; }
      let x = p.x, y = p.y;
      const h = (l.el.offsetHeight || 18) + 3, w = (l.el.offsetWidth || 50) + 4;
      const tries = [[0, 0]];
      for (let k = 1; k <= 6; k++) tries.push([0, -h * k], [w * 0.6 * k, -h * (k - 1) * 0.5], [-w * 0.6 * k, -h * (k - 1) * 0.5], [0, h * k]);
      for (const [dx, dy] of tries) {
        const bx = labelBox(l.el, p.x + dx, p.y + dy);
        if (!tagBoxes.some(tb => boxesOverlap(bx, tb, 2))) { x = p.x + dx; y = p.y + dy; break; }
      }
      l.el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
      l.el.style.visibility = 'visible';
      tagBoxes.push(labelBox(l.el, x, y));
    }
    for (const l of labels) {
      if (l.kind !== 'bubble') continue;
      const bot = bots.find(b => b.p.key === l.id);
      if (!bot) { l.el.style.visibility = 'hidden'; continue; }
      const p = project(bot.lp.x, bot.lp.y + 0.35, bot.lp.z);
      if (!p.visible) { l.el.style.visibility = 'hidden'; continue; }
      l.el.style.transform = `translate(${p.x}px, ${p.y - 22}px) translate(-50%, -100%)`;
      l.el.style.visibility = 'visible';
    }
    for (const l of labels) {
      if (l.kind === 'bot' || l.kind === 'bubble') continue;
      const p = project(l.x, l.y, l.z);
      {
        let vis = p.visible && showRooms;
        let x = p.x, y = p.y;
        if (vis) {
          const shifts = [[0, 0], [0, -16], [0, -28], [-18, -10], [18, -10], [0, -40]];
          let placed = false;
          for (const [dx, dy] of shifts) {
            const box = labelBox(l.el, p.x + dx, p.y + dy);
            if (!tagBoxes.some(tb => boxesOverlap(box, tb))) {
              x = p.x + dx; y = p.y + dy; placed = true; break;
            }
          }
          if (!placed) vis = false;
        }
        l.el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
        l.el.style.visibility = 'visible';
        l.el.style.opacity = vis ? '1' : '0';
        l.el.style.pointerEvents = 'auto';
      }
    }
  }

  function planTrip(b, toX, toZ, mode) {
    const x = b.bot.root.position.x, z = b.bot.root.position.z;
    const home = STANDS[b.p.key]?.home;
    const path = bfsPath(x, z, toX, toZ, mode, home);
    b.route = path.length ? path.slice(1) : [];
    b.moving = false;
    b.to = null;
    b.wait = 0;
  }

  function updateWalkers(dt, t) {
    dt *= timeScale;
    let dashPath = null;
    for (const b of bots) {
      const status = b.p.status || 'wait';
      const home = STANDS[b.p.key]?.home;
      const wantMeeting = status === 'you';
      if (wantMeeting && b.goal !== 'meeting' && b.goal !== 'meeting-stay') {
        const s = MEETING_SEATS[b.p.key];
        if (s) planTrip(b, s.x, s.z, 'trip');
        b.goal = 'meeting';
      } else if (!wantMeeting && (b.goal === 'meeting' || b.goal === 'meeting-stay')) {
        const s = STANDS[b.p.key];
        planTrip(b, s.x, s.z, 'trip');
        b.goal = 'home';
      }

      if (!b.moving) {
        b.wait -= dt;
        if (b.route.length) {
          const nx = b.route.shift();
          b.from = { x: b.bot.root.position.x, z: b.bot.root.position.z };
          b.to = nx;
          b.t = 0;
          b.moving = true;
        } else if (b.goal === 'meeting') {
          b.goal = 'meeting-stay';
        } else if (b.goal === 'home') {
          b.goal = null;
          b.wait = 0.6 + Math.random();
        } else {
          // 閒置：留在自己的座位，慢慢轉回面向鏡頭
          let d = ((view.az - b.rot + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
          b.rot += d * Math.min(1, dt * 4);
          b.bot.root.rotation.y = b.rot;
        }
      }
      if (b.moving && b.to) {
        const dist = Math.hypot(b.to.x - b.from.x, b.to.z - b.from.z) || 0.001;
        b.t += (dt * WALK_SPEED) / dist;
        const k = Math.min(1, b.t);
        const x = b.from.x + (b.to.x - b.from.x) * k;
        const z = b.from.z + (b.to.z - b.from.z) * k;
        b.bot.root.position.set(x, floorY(), z);
        const heading = Math.atan2(b.to.x - b.from.x, b.to.z - b.from.z);
        let d = ((heading - b.rot + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
        b.rot += d * Math.min(1, dt * 10);
        b.bot.root.rotation.y = b.rot;
        if (b.t >= 1) { b.moving = false; b.to = null; }
      }
      b.lp.x = b.bot.root.position.x;
      b.lp.z = b.bot.root.position.z;
      const rec = labels.find(l => l.kind === 'bot' && l.id === b.p.key);
      if (rec) { rec.x = b.lp.x; rec.z = b.lp.z; }

      if (wantMeeting && b.goal === 'meeting') {
        const rest = [];
        if (b.to) rest.push(b.to);
        rest.push(...b.route);
        dashPath = [{ x: b.lp.x, z: b.lp.z }, ...rest];
      }
    }
    setDash(dashPath);
    if (!motionOff) {
      for (const b of bots) animateBot(b.bot, t, b.phase, b.moving, b.p.status === 'you');
    }
  }

  let last = 0, wantPause = false;
  function loop(now) {
    if (disposed) return;
    if (wantPause || (typeof document !== 'undefined' && document.hidden)) {
      raf = 0;
      return;
    }
    raf = requestAnimationFrame(loop);
    const t = now * 0.001;
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    const k = 0.22;
    view.frustum += (target.frustum - view.frustum) * k;
    view.tx += (target.tx - view.tx) * k;
    view.tz += (target.tz - view.tz) * k;
    resize();
    updateWalkers(dt, t);
    renderer.render(scene, camera);
    placeLabels();
  }
  raf = requestAnimationFrame(loop);
  const onVisibility = () => {
    if (typeof document === 'undefined') return;
    if (document.hidden) {
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
    } else if (!disposed && !wantPause && !raf) {
      last = 0;
      raf = requestAnimationFrame(loop);
    }
  };
  document.addEventListener('visibilitychange', onVisibility);
  const onContextLost = ev => {
    ev.preventDefault();
    opts.onContextLost?.();
  };
  renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);
  opts.onReady?.({ campus: campus.counts, rooms: ROOM_ORDER.slice(), colors: BOT_COLORS });

  const api = {
    setBubbles(next) {
      const want = next && typeof next === 'object' ? next : {};
      const keep = new Set();
      for (const [id, text] of Object.entries(want)) {
        if (!text) continue;
        keep.add(id);
        let rec = labels.find(l => l.kind === 'bubble' && l.id === id);
        if (!rec) {
          const el = document.createElement('div');
          el.className = 'ko-3d-bubble';
          el.setAttribute('role', 'status');
          if (labelLayer) labelLayer.appendChild(el);
          rec = { kind: 'bubble', id, el, x: 0, y: 0, z: 0 };
          labels.push(rec);
        }
        rec.el.textContent = text;
      }
      for (let i = labels.length - 1; i >= 0; i--) {
        if (labels[i].kind !== 'bubble' || keep.has(labels[i].id)) continue;
        labels[i].el.remove();
        labels.splice(i, 1);
      }
    },
    setPeople(viewList) {
      const stands = (viewList || []).map(standFor).filter(Boolean);
      const byKey = new Map(stands.map(s => [s.key, s]));
      for (const b of bots) {
        const s = byKey.get(b.p.key);
        if (!s) continue;
        b.p = s;
        b.lp.status = s.status;
        const rec = labels.find(l => l.kind === 'bot' && l.id === s.key);
        if (rec) {
          rec.el.dataset.room = s.room;
          rec.el.dataset.status = s.status || 'wait';
          if (s.recency) rec.el.dataset.recency = s.recency;
          else delete rec.el.dataset.recency;
        }
        if (s.status && b.bot.status !== s.status) {
          b.bot.status = s.status;
          const col = ringColor(s.key, s.status);
          b.bot.ring.material.color.setHex(col);
          b.bot.dot.material.color.setHex(col);
        }
      }
    },
    setSelected(key) {
      for (const l of labels) {
        if (l.kind === 'room') l.el.classList.toggle('is-sel', l.id === key);
      }
    },
    setView(v = {}) {
      if (v.frustum != null) target.frustum = clampFrustum(v.frustum);
      if (v.tx != null) target.tx = v.tx;
      if (v.tz != null) target.tz = v.tz;
      if (v.immediate !== false) {
        const fr = clampFrustum(target.frustum);
        const cl = clampTarget(target.tx, target.tz, fr);
        view.frustum = target.frustum = fr;
        view.tx = target.tx = cl.tx;
        view.tz = target.tz = cl.tz;
        resize();
      }
    },
    getView() { return { ...view, aspect: W / (H || 1) }; },
    setTimeScale(n) { timeScale = Math.max(0.2, Number(n) || 1); },
    getPeople() {
      return bots.map(b => ({
        key: b.p.key, status: b.p.status, room: b.p.room,
        x: b.bot.root.position.x, z: b.bot.root.position.z, goal: b.goal, moving: b.moving,
      }));
    },
    getStats() {
      const info = renderer.info.render;
      return {
        calls: info.calls,
        triangles: info.triangles,
        points: info.points,
        lines: info.lines,
        pixelRatio: renderer.getPixelRatio(),
        shadows: !!renderer.shadowMap.enabled,
        lowEnd,
        density: campusDensity(lowEnd),
        drawingBuffer: { w: renderer.domElement.width, h: renderer.domElement.height },
      };
    },
    pause(v) {
      wantPause = !!v;
      if (wantPause) {
        paused = true;
        if (raf) { cancelAnimationFrame(raf); raf = 0; }
      } else if (!disposed) {
        paused = false;
        last = 0;
        if (!raf) raf = requestAnimationFrame(loop);
      }
    },
    resize,
    counts: campus.counts,
    rooms: ROOM_ORDER.slice(),
    stands: { ...STANDS },
    canvas: renderer.domElement,
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      motionQuery?.removeEventListener?.('change', onMotion);
      document.removeEventListener('visibilitychange', onVisibility);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      stage.removeEventListener('pointerdown', onPointerDown);
      stage.removeEventListener('pointermove', onPointerMove);
      stage.removeEventListener('pointerup', onPointerUp);
      stage.removeEventListener('pointercancel', onPointerUp);
      stage.removeEventListener('wheel', onWheel);
      if (window.__KO3D_API === api) window.__KO3D_API = null;
      clearDash();
      scene.traverse(o => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); });
      });
      renderer.dispose();
      renderer.domElement.remove();
      labels.forEach(l => l.el.remove());
    },
  };
  window.__KO3D_API = api;
  return api;
}
