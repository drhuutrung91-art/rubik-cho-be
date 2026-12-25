/**
 * Bộ điều khiển khối Rubik 3D bằng Three.js.
 * Có khung viền phát sáng giúp bé nhìn rõ ngay lát cắt sắp/đang xoay.
 */
import { COL, FN, GREY, MV, STD, expand, qOf, shown, turn } from './cube-engine.js';
import { computeArrowTransforms, resolveSwipeMove } from './swipe-math.js';

export const HOME_VIEW = { x: 0.42, y: -0.62 };
const hexN = (h) => parseInt(h.slice(1), 16);
const HEX_RE = /^#[0-9a-f]{6}$/i;
const SWIPE_THRESHOLD_PX = 22;
const BOUNCE_DEG = 12;
const BOUNCE_MS = 280;
const TANGENT_DIRS = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
];

function normalizeSingleMove(m) {
  if (!m) return '';
  const list = expand(String(m).trim());
  const first = list[0] || '';
  return first && MV[first[0]] ? first : '';
}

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
    this.onSwipeMove = opts.onSwipeMove || null;
    this.isSwipeEnabled = opts.isSwipeEnabled || (() => false);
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
    this.bodyMat = null;
    this.sliceGroup = null;
    this.sliceMesh = null;
    this.sliceEdges = null;
    this.sliceFillBase = 0.12;
    this.arrowGroup = null;
    this.arrowMove = '';
    this.arrowItems = [];
    this.arrowGeos = null;
    this.spotlightGroup = null;
    this.spotPieceGroup = null;
    this.spotPieceMesh = null;
    this.spotPieceEdges = null;
    this.spotHomeGroup = null;
    this.spotHomeMesh = null;
    this.spotHomeEdges = null;
    this.spotHomeRings = [];
    this.spotPiecePos = null;
    this.spotHomePos = null;
    this.raycaster = null;
    this.pointerNdc = null;
    this.bounce = null;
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

    // Nhóm mũi tên 3D nổi quanh tầng đang/sắp xoay
    this.arrowGroup = new THREE.Group();
    this.arrowGroup.visible = false;
    this.world.add(this.arrowGroup);
    this.arrowGeos = {
      shaft: new THREE.BoxGeometry(0.16, 0.48, 0.09),
      shaftBg: new THREE.BoxGeometry(0.24, 0.56, 0.06),
      shaftShort: new THREE.BoxGeometry(0.15, 0.28, 0.09),
      shaftShortBg: new THREE.BoxGeometry(0.22, 0.34, 0.06),
      head: new THREE.ConeGeometry(0.24, 0.38, 12),
      headBg: new THREE.ConeGeometry(0.31, 0.46, 12),
    };

    // Nhóm đèn spotlight đánh dấu viên đang làm (vàng) & vị trí về nhà (xanh lá)
    this.spotlightGroup = new THREE.Group();
    this.spotlightGroup.visible = false;

    this.spotPieceGroup = new THREE.Group();
    this.spotPieceGroup.visible = false;
    const spGeo = new THREE.BoxGeometry(1.08, 1.08, 1.08);
    this.spotPieceMesh = new THREE.Mesh(
      spGeo,
      new THREE.MeshBasicMaterial({
        color: 0xffd500,
        transparent: true,
        opacity: 0.2,
        depthWrite: false,
      })
    );
    this.spotPieceEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(spGeo),
      new THREE.LineBasicMaterial({
        color: 0xffe44d,
        transparent: true,
        opacity: 0.95,
      })
    );
    this.spotPieceGroup.add(this.spotPieceMesh, this.spotPieceEdges);

    this.spotHomeGroup = new THREE.Group();
    this.spotHomeGroup.visible = false;
    const shGeo = new THREE.BoxGeometry(1.04, 1.04, 1.04);
    this.spotHomeMesh = new THREE.Mesh(
      shGeo,
      new THREE.MeshBasicMaterial({
        color: 0x00e68a,
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
      })
    );
    this.spotHomeEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(shGeo),
      new THREE.LineBasicMaterial({
        color: 0x00e68a,
        transparent: true,
        opacity: 0.92,
      })
    );
    this.spotHomeGroup.add(this.spotHomeMesh, this.spotHomeEdges);
    const ringGeo = new THREE.TorusGeometry(0.36, 0.055, 10, 24);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x00e68a,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.visible = false;
      this.spotHomeGroup.add(ring);
      this.spotHomeRings.push(ring);
    }

    this.spotlightGroup.add(this.spotPieceGroup, this.spotHomeGroup);
    this.world.add(this.spotlightGroup);

    this.raycaster = new THREE.Raycaster();
    this.pointerNdc = new THREE.Vector2();

    const body = new THREE.BoxGeometry(0.96, 0.96, 0.96);
    this.bodyMat = new THREE.MeshLambertMaterial({ color: 0x171b26 });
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
          const bodyMesh = new THREE.Mesh(body, this.bodyMat);
          bodyMesh.userData.cubie = g;
          g.add(bodyMesh);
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
            m.userData.cubie = g;
            m.userData.normal = [...n];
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
    let swipe = null;
    this.container.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      this.container.setPointerCapture(e.pointerId);
      const canSwipe =
        typeof this.isSwipeEnabled === 'function' &&
        this.isSwipeEnabled() &&
        !this.anim &&
        !this.queue.length &&
        !this.bounce;
      if (canSwipe) {
        const hitInfo = this.pickCubieFace(e.clientX, e.clientY);
        if (hitInfo) {
          swipe = {
            x: e.clientX,
            y: e.clientY,
            cubiePos: hitInfo.cubiePos,
            faceNormal: hitInfo.faceNormal,
          };
          drag = null;
          this.container.style.cursor = 'grabbing';
          return;
        }
      }
      swipe = null;
      drag = { x: e.clientX, y: e.clientY };
      this.container.style.cursor = 'grabbing';
    });
    this.container.addEventListener('pointermove', (e) => {
      if (swipe) {
        const dx = e.clientX - swipe.x;
        const dy = e.clientY - swipe.y;
        const dist = Math.hypot(dx, dy);
        if (dist < SWIPE_THRESHOLD_PX) return;
        const bestTangent = this.pickSwipeTangent(swipe.cubiePos, swipe.faceNormal, dx, dy);
        const move = bestTangent
          ? resolveSwipeMove(swipe.cubiePos, swipe.faceNormal, bestTangent)
          : null;
        swipe = null;
        if (move && typeof this.onSwipeMove === 'function') {
          this.container.style.cursor = '';
          this.onSwipeMove(move);
          return;
        }
        // Chạm tâm hoặc không map ra nước xoay: xoay góc nhìn mượt mà
        drag = { x: e.clientX, y: e.clientY };
        return;
      }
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
      swipe = null;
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

  pickCubieFace(clientX, clientY) {
    if (!this.renderer || !this.raycaster || !this.camera || !this.world) return null;
    const THREE = window.THREE;
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.cubies, true);
    if (!hits.length) return null;
    const hit = hits[0];
    let cubie = hit.object.userData && hit.object.userData.cubie;
    if (!cubie) {
      let cur = hit.object;
      while (cur && cur !== this.world) {
        if (cur.userData && Array.isArray(cur.userData.p)) {
          cubie = cur;
          break;
        }
        cur = cur.parent;
      }
    }
    if (!cubie || !Array.isArray(cubie.userData.p)) return null;

    let faceNormal = null;
    if (hit.object.userData && Array.isArray(hit.object.userData.normal)) {
      faceNormal = [...hit.object.userData.normal];
    } else if (hit.face && hit.face.normal) {
      this.world.updateMatrixWorld(true);
      const normalMat = new THREE.Matrix3().getNormalMatrix(hit.object.matrixWorld);
      const worldNormal = hit.face.normal.clone().applyMatrix3(normalMat).normalize();
      const worldInvQuat = new THREE.Quaternion();
      this.world.getWorldQuaternion(worldInvQuat);
      worldInvQuat.invert();
      const localNormal = worldNormal.applyQuaternion(worldInvQuat);
      const ax = Math.abs(localNormal.x);
      const ay = Math.abs(localNormal.y);
      const az = Math.abs(localNormal.z);
      if (ax >= ay && ax >= az) faceNormal = [localNormal.x >= 0 ? 1 : -1, 0, 0];
      else if (ay >= ax && ay >= az) faceNormal = [0, localNormal.y >= 0 ? 1 : -1, 0];
      else faceNormal = [0, 0, localNormal.z >= 0 ? 1 : -1];
    }
    if (!faceNormal) return null;
    return { cubiePos: [...cubie.userData.p], faceNormal };
  }

  pickSwipeTangent(cubiePos, faceNormal, dx, dy) {
    if (!this.renderer || !this.camera || !this.world) return null;
    const THREE = window.THREE;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const lenDrag = Math.hypot(dx, dy);
    if (!rect.width || !rect.height || lenDrag < 1e-4) return null;

    this.world.updateMatrixWorld(true);
    const sx = dx / lenDrag;
    const sy = -dy / lenDrag; // Y màn hình tăng xuống dưới, NDC tăng lên trên
    const origin = new THREE.Vector3(cubiePos[0], cubiePos[1], cubiePos[2]);
    this.world.localToWorld(origin);
    origin.project(this.camera);

    let best = null;
    let bestDot = 0;
    for (const t of TANGENT_DIRS) {
      if (t[0] * faceNormal[0] + t[1] * faceNormal[1] + t[2] * faceNormal[2] !== 0) continue;
      const tip = new THREE.Vector3(cubiePos[0] + t[0], cubiePos[1] + t[1], cubiePos[2] + t[2]);
      this.world.localToWorld(tip);
      tip.project(this.camera);
      const px = (tip.x - origin.x) * rect.width * 0.5;
      const py = (tip.y - origin.y) * rect.height * 0.5;
      const pLen = Math.hypot(px, py);
      if (pLen < 1e-4) continue;
      const dot = (px / pLen) * sx + (py / pLen) * sy;
      if (dot > bestDot) {
        bestDot = dot;
        best = t;
      }
    }
    return best;
  }

  clearArrows() {
    if (!this.arrowGroup) return;
    while (this.arrowGroup.children.length) {
      const child = this.arrowGroup.children[0];
      this.arrowGroup.remove(child);
    }
    for (const item of this.arrowItems) {
      if (item.fgMat) item.fgMat.dispose();
      if (item.bgMat) item.bgMat.dispose();
    }
    this.arrowItems = [];
    this.arrowMove = '';
  }

  updateArrows(move) {
    if (!this.arrowGroup || !this.arrowGeos) return;
    const mv = normalizeSingleMove(move);
    if (!mv) {
      this.arrowGroup.visible = false;
      this.arrowGroup.rotation.set(0, 0, 0);
      return;
    }
    if (mv !== this.arrowMove) {
      this.clearArrows();
      const THREE = window.THREE;
      const spec = computeArrowTransforms(mv);
      const arrows = spec && Array.isArray(spec.arrows) ? spec.arrows : [];
      const isDouble = Boolean(spec && spec.isDouble);
      const upRef = new THREE.Vector3(0, 1, 0);
      const basis = new THREE.Matrix4();

      for (const a of arrows) {
        if (!a || !Array.isArray(a.pos) || !Array.isArray(a.dir) || !Array.isArray(a.normal)) {
          continue;
        }
        const dirVec = new THREE.Vector3(a.dir[0], a.dir[1], a.dir[2]);
        if (dirVec.lengthSq() < 1e-6) continue;
        dirVec.normalize();
        const normVec = new THREE.Vector3(a.normal[0], a.normal[1], a.normal[2]);
        if (normVec.lengthSq() < 1e-6) normVec.set(0, 0, 1);
        normVec.normalize();

        const basePos = new THREE.Vector3(a.pos[0], a.pos[1], a.pos[2]);
        const nDot = basePos.dot(normVec);
        const pushOut = Math.max(0.08, 1.66 - nDot);
        basePos.addScaledVector(normVec, pushOut);

        const node = new THREE.Group();
        node.position.copy(basePos);

        const rightVec = new THREE.Vector3().crossVectors(dirVec, normVec);
        if (rightVec.lengthSq() > 1e-5) {
          rightVec.normalize();
          const zVec = new THREE.Vector3().crossVectors(rightVec, dirVec).normalize();
          basis.makeBasis(rightVec, dirVec, zVec);
          node.quaternion.setFromRotationMatrix(basis);
        } else {
          node.quaternion.setFromUnitVectors(upRef, dirVec);
        }

        const fgMat = new THREE.MeshBasicMaterial({
          color: 0xffe227,
          transparent: true,
          opacity: 0.94,
          depthWrite: false,
        });
        const bgMat = new THREE.MeshBasicMaterial({
          color: 0x0f172a,
          transparent: true,
          opacity: 0.72,
          depthWrite: false,
        });

        const meshGroup = new THREE.Group();
        if (isDouble) {
          const sBg = new THREE.Mesh(this.arrowGeos.shaftShortBg, bgMat);
          sBg.position.set(0, -0.25, -0.03);
          const sFg = new THREE.Mesh(this.arrowGeos.shaftShort, fgMat);
          sFg.position.set(0, -0.25, 0.01);

          const h1Bg = new THREE.Mesh(this.arrowGeos.headBg, bgMat);
          h1Bg.scale.set(0.92, 0.92, 0.36);
          h1Bg.position.set(0, -0.01, -0.03);
          const h1Fg = new THREE.Mesh(this.arrowGeos.head, fgMat);
          h1Fg.scale.set(0.92, 0.92, 0.42);
          h1Fg.position.set(0, -0.01, 0.01);

          const h2Bg = new THREE.Mesh(this.arrowGeos.headBg, bgMat);
          h2Bg.scale.set(0.92, 0.92, 0.36);
          h2Bg.position.set(0, 0.3, -0.03);
          const h2Fg = new THREE.Mesh(this.arrowGeos.head, fgMat);
          h2Fg.scale.set(0.92, 0.92, 0.42);
          h2Fg.position.set(0, 0.3, 0.01);

          meshGroup.add(sBg, sFg, h1Bg, h1Fg, h2Bg, h2Fg);
        } else {
          const sBg = new THREE.Mesh(this.arrowGeos.shaftBg, bgMat);
          sBg.position.set(0, -0.12, -0.03);
          const sFg = new THREE.Mesh(this.arrowGeos.shaft, fgMat);
          sFg.position.set(0, -0.12, 0.01);

          const hBg = new THREE.Mesh(this.arrowGeos.headBg, bgMat);
          hBg.scale.set(1, 1, 0.36);
          hBg.position.set(0, 0.27, -0.03);
          const hFg = new THREE.Mesh(this.arrowGeos.head, fgMat);
          hFg.scale.set(1, 1, 0.42);
          hFg.position.set(0, 0.27, 0.01);

          meshGroup.add(sBg, sFg, hBg, hFg);
        }

        node.add(meshGroup);
        this.arrowGroup.add(node);
        this.arrowItems.push({ node, basePos, dirVec, fgMat, bgMat });
      }
      this.arrowMove = mv;
    }
    this.arrowGroup.rotation.set(0, 0, 0);
    this.arrowGroup.visible = this.arrowItems.length > 0;
  }

  positionSliceHighlight(m) {
    const mv = normalizeSingleMove(m);
    if (!mv) {
      if (this.sliceGroup) this.sliceGroup.visible = false;
      if (this.arrowGroup) this.arrowGroup.visible = false;
      return;
    }
    this.updateArrows(mv);
    if (!this.sliceGroup) return;
    const [ax, ly] = MV[mv[0]];
    if (ly === null) {
      this.sliceGroup.visible = false;
      return;
    }
    const { fillHex, edgeHex, fillOpacity } = resolveSliceColors(
      mv[0],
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
    if (!this.anim && !this.bounce) {
      this.positionSliceHighlight(this.previewMove);
    }
  }

  setSpotlight(piecePos, homePos) {
    this.spotPiecePos = Array.isArray(piecePos) && piecePos.length === 3 ? [...piecePos] : null;
    this.spotHomePos = Array.isArray(homePos) && homePos.length === 3 ? [...homePos] : null;
    this.updateSpotlight();
  }

  updateSpotlight() {
    if (!this.spotlightGroup || !this.spotPieceGroup || !this.spotHomeGroup) return;
    if (this.spotPiecePos) {
      this.spotPieceGroup.position.set(
        this.spotPiecePos[0],
        this.spotPiecePos[1],
        this.spotPiecePos[2]
      );
      this.spotPieceGroup.visible = true;
    } else {
      this.spotPieceGroup.visible = false;
    }

    if (this.spotHomePos) {
      const [hx, hy, hz] = this.spotHomePos;
      this.spotHomeGroup.position.set(hx, hy, hz);
      const axes = [hx, hy, hz];
      for (let i = 0; i < 3; i++) {
        const ring = this.spotHomeRings[i];
        if (!ring) continue;
        if (axes[i] === 1 || axes[i] === -1) {
          ring.visible = true;
          ring.position.set(0, 0, 0);
          ring.rotation.set(0, 0, 0);
          if (i === 0) {
            ring.position.x = axes[i] * 0.56;
            ring.rotation.y = Math.PI / 2;
          } else if (i === 1) {
            ring.position.y = axes[i] * 0.56;
            ring.rotation.x = Math.PI / 2;
          } else {
            ring.position.z = axes[i] * 0.56;
          }
        } else {
          ring.visible = false;
        }
      }
      this.spotHomeGroup.visible = true;
    } else {
      this.spotHomeGroup.visible = false;
    }

    this.spotlightGroup.visible =
      !this.anim && !this.bounce && (Boolean(this.spotPiecePos) || Boolean(this.spotHomePos));
  }

  setSkin(skinDef) {
    if (skinDef && skinDef.bodyHex != null && this.bodyMat) {
      const hex =
        typeof skinDef.bodyHex === 'string' && HEX_RE.test(skinDef.bodyHex)
          ? hexN(skinDef.bodyHex)
          : skinDef.bodyHex;
      if (Number.isFinite(hex)) {
        this.bodyMat.color.setHex(hex);
      }
    }
    this.paint();
  }

  bounceWrongMove(m) {
    if (!this.renderer || this.anim || this.bounce) return;
    const mv = normalizeSingleMove(m);
    if (!mv) return;
    const [ax, ly] = MV[mv[0]];
    const q = qOf(mv);
    this.pivot.rotation.set(0, 0, 0);
    for (const c of this.cubies) {
      if (ly === null || c.userData.p[ax] === ly) this.pivot.attach(c);
    }
    if (this.spotlightGroup) this.spotlightGroup.visible = false;
    this.positionSliceHighlight(mv);
    this.bounce = {
      axis: 'xyz'[ax],
      dir: q >= 0 ? 1 : -1,
      t0: performance.now(),
      dur: BOUNCE_MS,
    };
  }

  endBounce() {
    if (!this.bounce) return;
    this.bounce = null;
    for (const c of [...this.pivot.children]) {
      this.world.attach(c);
      const [x, y, z] = c.userData.p;
      c.position.set(x, y, z);
      c.rotation.set(0, 0, 0);
    }
    this.pivot.rotation.set(0, 0, 0);
    if (this.sliceGroup) this.sliceGroup.rotation.set(0, 0, 0);
    if (this.arrowGroup) this.arrowGroup.rotation.set(0, 0, 0);
    this.positionSliceHighlight(this.previewMove);
    this.updateSpotlight();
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
    if (this.sliceGroup && this.sliceGroup.visible && !this.anim && !this.bounce) {
      const base = this.sliceFillBase ?? 0.12;
      const pulse = Math.max(0.05, base - 0.04) + 0.06 * Math.sin(now * 0.006);
      this.sliceMesh.material.opacity = pulse;
      this.sliceEdges.material.opacity = 0.7 + 0.28 * Math.sin(now * 0.006);
    }
    if (this.arrowGroup && this.arrowGroup.visible) {
      const s = Math.sin(now * 0.0065);
      const slide = this.anim || this.bounce ? 0 : s * 0.08;
      const scale = 1 + 0.07 * s;
      const fgOp = 0.78 + 0.2 * s;
      const bgOp = 0.56 + 0.16 * s;
      for (const item of this.arrowItems) {
        item.node.position.copy(item.basePos).addScaledVector(item.dirVec, slide);
        item.node.scale.set(scale, scale, scale);
        item.fgMat.opacity = fgOp;
        item.bgMat.opacity = bgOp;
      }
    }
    if (this.spotlightGroup && this.spotlightGroup.visible) {
      const p1 = Math.sin(now * 0.007);
      const p2 = Math.sin(now * 0.007 + Math.PI);
      if (this.spotPieceGroup.visible) {
        const sc = 1 + 0.06 * p1;
        this.spotPieceGroup.scale.set(sc, sc, sc);
        this.spotPieceMesh.material.opacity = 0.18 + 0.08 * p1;
        this.spotPieceEdges.material.opacity = 0.72 + 0.26 * p1;
      }
      if (this.spotHomeGroup.visible) {
        const sc = 1 + 0.065 * p2;
        this.spotHomeGroup.scale.set(sc, sc, sc);
        this.spotHomeMesh.material.opacity = 0.14 + 0.07 * p2;
        this.spotHomeEdges.material.opacity = 0.7 + 0.28 * p2;
        if (this.spotHomeRings.length) {
          this.spotHomeRings[0].material.opacity = 0.68 + 0.28 * p2;
        }
      }
    }
    if (this.bounce) {
      const k = Math.min(1, (now - this.bounce.t0) / this.bounce.dur);
      const ang =
        Math.sin(k * Math.PI * 3) * (1 - k) * ((BOUNCE_DEG * Math.PI) / 180) * this.bounce.dir;
      this.pivot.rotation[this.bounce.axis] = ang;
      if (this.sliceGroup && this.sliceGroup.visible) {
        this.sliceGroup.rotation[this.bounce.axis] = ang;
      }
      if (this.arrowGroup && this.arrowGroup.visible) {
        this.arrowGroup.rotation[this.bounce.axis] = ang;
      }
      if (k >= 1) this.endBounce();
    } else if (this.anim) {
      const k = Math.min(1, (now - this.anim.t0) / this.anim.dur);
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      const ang = this.anim.ang * e;
      this.pivot.rotation[this.anim.axis] = ang;
      if (this.sliceGroup.visible) {
        this.sliceGroup.rotation[this.anim.axis] = ang;
      }
      if (this.arrowGroup && this.arrowGroup.visible) {
        this.arrowGroup.rotation[this.anim.axis] = ang;
      }
      if (k >= 1) this.endAnim();
    } else if (this.queue.length) {
      this.startAnim(this.queue.shift());
    }
    this.renderer.render(this.scene, this.camera);
    this.rafId = requestAnimationFrame((t) => this.loop(t));
  }

  startAnim(job) {
    if (this.bounce) this.endBounce();
    const m = job.m;
    const [ax, ly] = MV[m[0]];
    const q = qOf(m);
    this.pivot.rotation.set(0, 0, 0);
    for (const c of this.cubies) {
      if (ly === null || c.userData.p[ax] === ly) this.pivot.attach(c);
    }
    if (this.spotlightGroup) this.spotlightGroup.visible = false;
    if (!job.fast) {
      this.positionSliceHighlight(m);
      if (this.onBeforeAnim) this.onBeforeAnim(m);
    } else {
      this.sliceGroup.visible = false;
      if (this.arrowGroup) this.arrowGroup.visible = false;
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
    if (this.arrowGroup) this.arrowGroup.rotation.set(0, 0, 0);
    turn(this.getState(), a.m);
    this.paint();
    if (!this.queue.length) {
      this.positionSliceHighlight(this.previewMove);
      this.updateSpotlight();
    }
    if (a.done) a.done();
  }

  flush() {
    this.queue = [];
    if (this.bounce) this.endBounce();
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
