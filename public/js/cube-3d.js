/**
 * Bộ điều khiển khối Rubik 3D bằng Three.js.
 * Có khung viền phát sáng giúp bé nhìn rõ ngay lát cắt sắp/đang xoay.
 */
import { COL, FN, GREY, MV, STD, qOf, shown, turn } from './cube-engine.js';

export const HOME_VIEW = { x: 0.42, y: -0.62 };
const hexN = (h) => parseInt(h.slice(1), 16);
const HEX_RE = /^#[0-9a-f]{6}$/i;

/**
 * Xác định màu viền & nền phát sáng theo đúng màu mặt đang xoay.
 * Ưu tiên tâm thực tế trên khối (để vẫn đúng sau khi xoay y / lật z2),
 * đồng thời giữ viền luôn dễ nhìn trên mặt trắng, vàng hoặc màu tùy chỉnh đậm.
 */
function resolveSliceColors(face, state, pal) {
  let code = null;
  const fn = FN[face];
  if (fn && Array.isArray(state)) {
    const fnKey = fn.join();
    const center = state.find((t) => t.p.join() === fnKey && t.n.join() === fnKey);
    if (center && center.c && center.c !== 'X') {
      code = center.c;
    }
  }
  if (!code) code = COL[face];

  let raw = null;
  if (pal && typeof pal === 'object') {
    const isStickerPal = 'Y' in pal || 'W' in pal || 'G' in pal || 'O' in pal;
    const isFacePal = !isStickerPal && ('U' in pal || 'D' in pal || 'F' in pal || 'L' in pal);
    if (isStickerPal && code && pal[code]) {
      raw = pal[code];
    } else if (isFacePal && pal[face]) {
      raw = pal[face];
    }
  }
  if (!raw && code && STD[code]) {
    raw = STD[code];
  }
  const fillHex = typeof raw === 'string' && HEX_RE.test(raw) ? hexN(raw) : 0xffd500;

  const r = (fillHex >> 16) & 255;
  const g = (fillHex >> 8) & 255;
  const b = fillHex & 255;
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

  const mix = (a, target, t) => Math.round(a + (target - a) * t);
  let edgeHex;
  if (lum > 0.9) {
    // Mặt trắng: dùng ánh xanh băng nhẹ để tách bạch trên cả nền tối lẫn sticker trắng
    edgeHex = 0xeaf4ff;
  } else {
    const boost = lum < 0.35 ? 0.55 : 0.25;
    edgeHex =
      (mix(r, 255, boost) << 16) |
      (mix(g, 255, boost) << 8) |
      mix(b, 255, boost);
  }
  const fillOpacity = lum > 0.85 ? 0.1 : 0.14;
  return { fillHex, edgeHex, fillOpacity };
}

export class Rubik3D {
  constructor(container, loadEl, opts = {}) {
    this.container = container;
    this.loadEl = loadEl;
    this.onBeforeAnim = opts.onBeforeAnim || null;
    this.getState = opts.getState;
    this.getPalette = opts.getPalette;
    this.getMask = opts.getMask;
    this.getGreyOn = opts.getGreyOn;
    this.getSpeed = opts.getSpeed || (() => 1100);

    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.world = null;
    this.pivot = null;
    this.sliceGroup = null;
    this.sliceMesh = null;
    this.sliceEdges = null;
    this.sliceFillBase = 0.12;
    this.cubies = [];
    this.slots = new Map();
    this.anim = null;
    this.queue = [];
    this.viewT = null;
    this.previewMove = '';
    this.resizeObs = null;
    this.rafId = 0;
  }

  init() {
    const THREE = window.THREE;
    if (!THREE) {
      if (this.loadEl) {
        this.loadEl.textContent = 'Không tải được thư viện 3D. Bé nhờ ba mẹ tải lại trang nhé!';
      }
      return false;
    }
    if (this.loadEl) this.loadEl.remove();

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.container.prepend(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    this.camera.position.set(0, 0, 11.8);

    // Ánh sáng tươi tắn như khối đồ chơi thật
    this.scene.add(new THREE.AmbientLight(0xfffaf0, 0.85));
    const key = new THREE.DirectionalLight(0xffffff, 0.55);
    key.position.set(4, 7, 8);
    this.scene.add(key);
    const fill = new THREE.DirectionalLight(0xc8e4ff, 0.25);
    fill.position.set(-5, -3, 4);
    this.scene.add(fill);

    this.world = new THREE.Group();
    this.world.rotation.set(HOME_VIEW.x, HOME_VIEW.y, 0);
    this.scene.add(this.world);

    this.pivot = new THREE.Group();
    this.world.add(this.pivot);

    // Nhóm riêng hiển thị vòng sáng quanh tầng đang/sắp xoay (không ảnh hưởng pivot.children)
    this.sliceGroup = new THREE.Group();
    this.sliceGroup.visible = false;
    const sGeo = new THREE.BoxGeometry(3.16, 3.16, 1.08);
    const sMat = new THREE.MeshBasicMaterial({
      color: 0xffd500,
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
    });
    this.sliceMesh = new THREE.Mesh(sGeo, sMat);
    const eGeo = new THREE.EdgesGeometry(sGeo);
    const eMat = new THREE.LineBasicMaterial({
      color: 0xffdf33,
      transparent: true,
      opacity: 0.9,
    });
    this.sliceEdges = new THREE.LineSegments(eGeo, eMat);
    this.sliceGroup.add(this.sliceMesh, this.sliceEdges);
    this.world.add(this.sliceGroup);

    const body = new THREE.BoxGeometry(0.96, 0.96, 0.96);
    const bm = new THREE.MeshLambertMaterial({ color: 0x171b26 });
    const sh = new THREE.Shape();
    const h = 0.42;
    const r = 0.1;
    sh.moveTo(-h + r, -h);
    sh.lineTo(h - r, -h);
    sh.quadraticCurveTo(h, -h, h, -h + r);
    sh.lineTo(h, h - r);
    sh.quadraticCurveTo(h, h, h - r, h);
    sh.lineTo(-h + r, h);
    sh.quadraticCurveTo(-h, h, -h, h - r);
    sh.lineTo(-h, -h + r);
    sh.quadraticCurveTo(-h, -h, -h + r, -h);
    const sg = new THREE.ShapeGeometry(sh);

    for (let x = -1; x <= 1; x++) {
      for (let y = -1; y <= 1; y++) {
        for (let z = -1; z <= 1; z++) {
          if (!x && !y && !z) continue;
          const g = new THREE.Group();
          g.position.set(x, y, z);
          g.userData.p = [x, y, z];
          g.add(new THREE.Mesh(body, bm));
          for (const f in FN) {
            const n = FN[f];
            if (x * n[0] + y * n[1] + z * n[2] !== 1) continue;
            const m = new THREE.Mesh(
              sg,
              new THREE.MeshLambertMaterial({ color: hexN(GREY), side: THREE.DoubleSide })
            );
            m.position.set(n[0] * 0.486, n[1] * 0.486, n[2] * 0.486);
            if (n[0]) m.rotation.y = (n[0] * Math.PI) / 2;
            else if (n[1]) m.rotation.x = (-n[1] * Math.PI) / 2;
            else if (n[2] < 0) m.rotation.y = Math.PI;
            g.add(m);
            this.slots.set(`${x},${y},${z}|${n.join()}`, m);
          }
          this.world.add(g);
          this.cubies.push(g);
        }
      }
    }

    this.resizeObs = new ResizeObserver(() => this.size());
    this.resizeObs.observe(this.container);
    this.size();

    let drag = null;
    this.container.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      drag = { x: e.clientX, y: e.clientY };
      this.container.setPointerCapture(e.pointerId);
      this.container.style.cursor = 'grabbing';
    });
    this.container.addEventListener('pointermove', (e) => {
      if (!drag) return;
      this.world.rotation.y += (e.clientX - drag.x) * 0.01;
      this.world.rotation.x = Math.max(
        -1.35,
        Math.min(1.35, this.world.rotation.x + (e.clientY - drag.y) * 0.01)
      );
      drag = { x: e.clientX, y: e.clientY };
      this.viewT = null;
    });
    const up = () => {
      drag = null;
      this.container.style.cursor = '';
    };
    this.container.addEventListener('pointerup', up);
    this.container.addEventListener('pointercancel', up);

    this.rafId = requestAnimationFrame((now) => this.loop(now));
    return true;
  }

  size() {
    if (!this.renderer) return;
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.position.z = w / h < 1 ? 11.8 / Math.max(w / h, 0.62) : 11.8;
    this.camera.updateProjectionMatrix();
  }

  paint() {
    if (!this.renderer) return;
    const state = this.getState();
    const pal = this.getPalette();
    const mask = this.getMask();
    const greyOn = this.getGreyOn();
    for (const t of state) {
      const m = this.slots.get(`${t.p.join()}|${t.n.join()}`);
      if (!m) continue;
      const color = t.c === 'X' ? GREY : shown(t, mask, greyOn) ? pal[t.c] : GREY;
      m.material.color.setHex(hexN(color));
    }
  }

  setView(x, y) {
    this.viewT = { x, y };
  }

  viewHome() {
    this.setView(HOME_VIEW.x, HOME_VIEW.y);
  }

  viewBack() {
    this.setView(HOME_VIEW.x, HOME_VIEW.y + Math.PI);
  }

  viewBottom() {
    this.setView(-0.82, HOME_VIEW.y);
  }

  positionSliceHighlight(m) {
    if (!this.sliceGroup || !m || !MV[m[0]]) {
      if (this.sliceGroup) this.sliceGroup.visible = false;
      return;
    }
    const [ax, ly] = MV[m[0]];
    if (ly === null) {
      this.sliceGroup.visible = false;
      return;
    }
    const { fillHex, edgeHex, fillOpacity } = resolveSliceColors(
      m[0],
      typeof this.getState === 'function' ? this.getState() : null,
      typeof this.getPalette === 'function' ? this.getPalette() : null
    );
    this.sliceMesh.material.color.setHex(fillHex);
    this.sliceEdges.material.color.setHex(edgeHex);
    this.sliceFillBase = fillOpacity;
    this.sliceMesh.material.opacity = fillOpacity;
    this.sliceEdges.material.opacity = 0.92;

    this.sliceGroup.visible = true;
    this.sliceGroup.rotation.set(0, 0, 0);
    this.sliceMesh.position.set(0, 0, 0);
    this.sliceEdges.position.set(0, 0, 0);
    if (ax === 0) {
      this.sliceMesh.rotation.set(0, Math.PI / 2, 0);
      this.sliceEdges.rotation.set(0, Math.PI / 2, 0);
      this.sliceMesh.position.x = ly;
      this.sliceEdges.position.x = ly;
    } else if (ax === 1) {
      this.sliceMesh.rotation.set(Math.PI / 2, 0, 0);
      this.sliceEdges.rotation.set(Math.PI / 2, 0, 0);
      this.sliceMesh.position.y = ly;
      this.sliceEdges.position.y = ly;
    } else {
      this.sliceMesh.rotation.set(0, 0, 0);
      this.sliceEdges.rotation.set(0, 0, 0);
      this.sliceMesh.position.z = ly;
      this.sliceEdges.position.z = ly;
    }
  }

  highlightMove(m) {
    this.previewMove = m || '';
    if (!this.anim) {
      this.positionSliceHighlight(this.previewMove);
    }
  }

  loop(now) {
    if (this.viewT) {
      this.world.rotation.x += (this.viewT.x - this.world.rotation.x) * 0.14;
      this.world.rotation.y += (this.viewT.y - this.world.rotation.y) * 0.14;
      if (
        Math.abs(this.viewT.x - this.world.rotation.x) +
          Math.abs(this.viewT.y - this.world.rotation.y) <
        0.002
      ) {
        this.viewT = null;
      }
    }
    if (this.sliceGroup && this.sliceGroup.visible && !this.anim) {
      const base = this.sliceFillBase ?? 0.12;
      const pulse = Math.max(0.05, base - 0.04) + 0.06 * Math.sin(now * 0.006);
      this.sliceMesh.material.opacity = pulse;
      this.sliceEdges.material.opacity = 0.7 + 0.28 * Math.sin(now * 0.006);
    }
    if (this.anim) {
      const k = Math.min(1, (now - this.anim.t0) / this.anim.dur);
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      const ang = this.anim.ang * e;
      this.pivot.rotation[this.anim.axis] = ang;
      if (this.sliceGroup.visible) {
        this.sliceGroup.rotation[this.anim.axis] = ang;
      }
      if (k >= 1) this.endAnim();
    } else if (this.queue.length) {
      this.startAnim(this.queue.shift());
    }
    this.renderer.render(this.scene, this.camera);
    this.rafId = requestAnimationFrame((t) => this.loop(t));
  }

  startAnim(job) {
    const m = job.m;
    const [ax, ly] = MV[m[0]];
    const q = qOf(m);
    this.pivot.rotation.set(0, 0, 0);
    for (const c of this.cubies) {
      if (ly === null || c.userData.p[ax] === ly) this.pivot.attach(c);
    }
    if (!job.fast) {
      this.positionSliceHighlight(m);
      if (this.onBeforeAnim) this.onBeforeAnim(m);
    } else {
      this.sliceGroup.visible = false;
    }
    const speed = this.getSpeed();
    const dur = (m.includes('2') ? 1.4 : 1) * (ly === null ? 1.3 : 1) * (job.fast ? 95 : speed * 0.72);
    this.anim = {
      m,
      axis: 'xyz'[ax],
      ang: (q * Math.PI) / 2,
      t0: performance.now(),
      dur,
      done: job.done,
    };
  }

  endAnim() {
    const a = this.anim;
    this.anim = null;
    for (const c of [...this.pivot.children]) {
      this.world.attach(c);
      const [x, y, z] = c.userData.p;
      c.position.set(x, y, z);
      c.rotation.set(0, 0, 0);
    }
    this.pivot.rotation.set(0, 0, 0);
    this.sliceGroup.rotation.set(0, 0, 0);
    turn(this.getState(), a.m);
    this.paint();
    if (!this.queue.length) {
      this.positionSliceHighlight(this.previewMove);
    }
    if (a.done) a.done();
  }

  flush() {
    this.queue = [];
    if (this.anim) {
      this.pivot.rotation[this.anim.axis] = this.anim.ang;
      this.anim.done = null;
      this.endAnim();
    }
  }

  animMove(m, done, fast = false) {
    if (!this.renderer) {
      turn(this.getState(), m);
      if (done) done();
      return;
    }
    this.queue.push({ m, done, fast });
  }
}
