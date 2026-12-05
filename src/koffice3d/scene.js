import {
  WebGLRenderer, Scene, Color, OrthographicCamera, Vector2, Vector3, Raycaster,
  HemisphereLight, DirectionalLight, Group, Mesh, NoToneMapping, PCFShadowMap,
} from 'three';
import { toon, outline } from '../life-island/mats.js';
import { makeBot, animateBot, BOT_COLORS, STATUS_COLORS } from '../life-island/bots.js';
import { ROOMS, ROOM_ORDER, STANDS, standFor, FLOOR_Y, PLINTH_H, roomSignAnchor } from './layout.js';
import { buildOffice, buildFurnitureGroup, buildSigns, makeRoomFloors } from './office.js';
import { buildCampus, CAMPUS } from './campus.js';

export function webglOk() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

export const K_BOT_KIND = { '950157': 'p950157', cw: 'cw', tiffany: 'tiffany', frank: 'frank', terry: 'terry' };
const RING_BY_PERSON = { '950157': 0x2d85f7, tiffany: 0x3cbf5a, cw: 0xf2a93a, frank: 0xf2a93a, terry: 0x9b6bdb };
function ringColor(key, status) {
  if (status && status !== 'wait') return STATUS_COLORS[status] ?? STATUS_COLORS.wait;
  return RING_BY_PERSON[key] ?? STATUS_COLORS.wait;
}

// container: 放 canvas；labelLayer: 名牌與房間標牌的 DOM 層
// opts: { onSelect(roomKey), onReady() }
export function createKOfficeScene(container, labelLayer, opts = {}) {
  const W0 = Math.max(16, container.clientWidth || 640);
  const H0 = Math.max(16, container.clientHeight || 360);

  const renderer = new WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(W0, H0);
  renderer.setClearColor(0x6faf62, 1);
  renderer.toneMapping = NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.setAttribute('data-koffice3d', 'canvas');
  container.appendChild(renderer.domElement);

  const scene = new Scene();
  scene.background = new Color(0x6faf62);

  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
  // 等角約 45° 斜俯，鏡頭在東南側，對準辦公樓與園區中心。
  const view = { az: Math.PI / 4, el: Math.PI / 4, tx: 1.2, ty: 1.15, tz: 2.4, frustum: 11.0 };
  const tmp = new Vector3();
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

  const hemi = new HemisphereLight(0xf3f6ff, 0x7a9168, 0.85);
  scene.add(hemi);
  const sun = new DirectionalLight(0xfff4e0, 1.05);
  sun.position.set(18, 28, 14);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 80;
  sun.shadow.camera.left = -28;
  sun.shadow.camera.right = 28;
  sun.shadow.camera.top = 28;
  sun.shadow.camera.bottom = -28;
  scene.add(sun);

  const matToon = toon();
  const matOL = outline(0.01, 0x6a4552);

  const campus = buildCampus(matToon);
  scene.add(campus.group);

  const officeBuilt = buildOffice();
  const officeMesh = new Mesh(officeBuilt.geo, matToon);
  officeMesh.castShadow = officeMesh.receiveShadow = true;
  scene.add(officeMesh);
  if (officeBuilt.overlays) scene.add(officeBuilt.overlays);

  const furniture = buildFurnitureGroup(matToon);
  scene.add(furniture);

  const signs = buildSigns(matToon);
  scene.add(signs);

  const pickMeshes = [];
  scene.add(makeRoomFloors(matToon, pickMeshes));

  // 角色（沿用 Life 島 bots.js 造型，全員藍 0x2d85f7）
  const bots = [];
  const initial = (opts.peopleView || []).map(standFor).filter(Boolean);
  for (const p of initial) {
    const bot = makeBot(p.kind, matToon, matOL, p.status || 'wait');
    bot.root.position.set(p.x, PLINTH_H + FLOOR_Y, p.z);
    bot.root.scale.setScalar(2.15);
    bot.root.rotation.y = view.az;
    bot.root.userData.person = p.key;
    const col = ringColor(p.key, p.status || 'wait');
    bot.ring.material.color.setHex(col);
    bot.dot.material.color.setHex(col);
    scene.add(bot.root);
    const lp = { kind: 'bot', id: p.key, name: p.name, status: p.status, x: p.x, y: PLINTH_H + FLOOR_Y + 1.55, z: p.z };
    bots.push({ bot, p, lp, phase: Math.random() * 4 });
  }

  // DOM 名牌＋房間標牌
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

  let W = W0, H = H0, disposed = false, paused = false, raf = 0;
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

  const ray = new Raycaster(), ndc = new Vector2();
  function pickRoom(ev) {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(pickMeshes, false)[0];
    return hit ? hit.object.userData.room : null;
  }
  const onClick = ev => {
    const key = pickRoom(ev);
    if (key && opts.onSelect) opts.onSelect(key);
  };
  renderer.domElement.addEventListener('click', onClick);
  if (labelLayer) {
    labelLayer.addEventListener('click', ev => {
      const room = ev.target.closest('[data-room]:not([data-person])');
      if (room && opts.onSelect) opts.onSelect(room.dataset.room);
    });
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
  function placeLabels() {
    for (const l of labels) {
      const p = project(l.x, l.y, l.z);
      l.el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -100%)`;
      l.el.style.visibility = p.visible ? 'visible' : 'hidden';
    }
  }

  let last = 0;
  function loop(now) {
    if (disposed) return;
    raf = requestAnimationFrame(loop);
    if (paused) return;
    const t = now * 0.001;
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    if (!motionOff) {
      for (const b of bots) animateBot(b.bot, t, b.phase, false, false);
    }
    renderer.render(scene, camera);
    placeLabels();
  }
  raf = requestAnimationFrame(loop);
  opts.onReady?.({ campus: campus.counts, rooms: ROOM_ORDER.slice(), colors: BOT_COLORS });

  return {
    setPeople(viewList) {
      const stands = (viewList || []).map(standFor).filter(Boolean);
      const byKey = new Map(stands.map(s => [s.key, s]));
      for (const b of bots) {
        const s = byKey.get(b.p.key);
        if (!s) continue;
        b.p = s;
        b.lp.x = s.x; b.lp.z = s.z; b.lp.status = s.status;
        b.bot.root.position.set(s.x, FLOOR_Y, s.z);
        const rec = labels.find(l => l.kind === 'bot' && l.id === s.key);
        if (rec) {
          rec.x = s.x; rec.z = s.z;
          rec.el.dataset.room = s.room;
          rec.el.dataset.status = s.status || 'wait';
        }
        // 狀態環顏色隨狀態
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
    pause(v) { paused = !!v; },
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
      renderer.domElement.removeEventListener('click', onClick);
      scene.traverse(o => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); });
      });
      renderer.dispose();
      renderer.domElement.remove();
      labels.forEach(l => l.el.remove());
    },
  };
}
