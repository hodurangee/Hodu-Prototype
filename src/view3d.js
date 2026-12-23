/* 3D 화면. 규칙은 모르고, 시키는 대로 그리고 움직인다. 바뀐 것이 있을 때만 다시 그린다. */
(function (root) {
  'use strict';
  const HS = (root.HS = root.HS || {});
  const THREE = root.THREE;
  const FOV = 32, HEAD = 0.1;
  const Y = new THREE.Vector3(0, 1, 0);

  /** 모서리가 둥근 상자 */
  function roundedBox(w, h, d, r) {
    const n = 5, half = 0.5 / n;
    r = Math.min(r, w / 2, h / 2, d / 2);
    const g = new THREE.BoxGeometry(1, 1, 1, n, n, n);
    const p = g.attributes.position, nm = g.attributes.normal, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const sx = Math.sign(v.x), sy = Math.sign(v.y), sz = Math.sign(v.z);
      v.set(v.x - sx * half, v.y - sy * half, v.z - sz * half).normalize();
      nm.setXYZ(i, v.x, v.y, v.z);
      p.setXYZ(i, sx * (w / 2 - r) + v.x * r, sy * (h / 2 - r) + v.y * r, sz * (d / 2 - r) + v.z * r);
    }
    return g;
  }

  /** 여러 도형을 정점 색을 입혀 하나로 합친다. */
  function merge(list) {
    const pos = [], nor = [], col = [];
    list.forEach(([g, shade]) => {
      const q = g.toNonIndexed();
      pos.push(...q.attributes.position.array); nor.push(...q.attributes.normal.array);
      for (let i = 0; i < q.attributes.position.count; i++) col.push(shade, shade, shade);
    });
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return out;
  }

  function screwGeometry() {
    const R = HS.SCREW_R;
    const at = (g, y) => { g.translate(0, y, 0); return g; };
    return merge([
      [at(new THREE.CylinderGeometry(R * 0.88, R, HEAD, 24), HEAD / 2), 1],
      [at(new THREE.BoxGeometry(R * 1.25, 0.012, R * 0.3), HEAD + 0.002), 0.28],
      [at(new THREE.BoxGeometry(R * 0.3, 0.012, R * 1.25), HEAD + 0.002), 0.28],
      [at(new THREE.CylinderGeometry(R * 0.4, R * 0.3, 0.42, 10), -0.21), 0.7],
      [at(new THREE.CylinderGeometry(R * 0.52, R * 0.52, 0.04, 10), -0.1), 0.85],
      [at(new THREE.CylinderGeometry(R * 0.5, R * 0.5, 0.04, 10), -0.2), 0.85],
      [at(new THREE.CylinderGeometry(R * 0.46, R * 0.46, 0.04, 10), -0.3), 0.85],
    ]);
  }

  const badgeCache = {};
  /** 나사 머리에 올리는 표시 (얼음 숫자, 자물쇠, 열쇠, 물음표, 색 기호) */
  function badgeTexture(kind, label) {
    const key = kind + ':' + label;
    if (badgeCache[key]) return badgeCache[key];
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d');
    x.textAlign = 'center'; x.textBaseline = 'middle';
    const disc = (fill) => { x.fillStyle = fill; x.beginPath(); x.arc(64, 64, 60, 0, 7); x.fill(); };
    const write = (t, size, fill, cx, cy) => { x.font = `900 ${size}px system-ui, sans-serif`; x.fillStyle = fill; x.fillText(t, cx, cy); };
    if (kind === 'ice') { disc('rgba(225,246,255,.94)'); write(label, label > 9 ? 70 : 82, '#1c6f9e', 64, 69); }
    if (kind === 'mystery') { disc('#f4f5f8'); write('?', 96, '#4d5362', 64, 70); }
    if (kind === 'symbol') { disc('rgba(255,255,255,.92)'); write(label, 84, '#23262e', 64, 70); }
    if (kind === 'lock') {
      disc('#3b3f4a'); x.strokeStyle = '#ffd25e'; x.lineWidth = 11;
      x.beginPath(); x.arc(64, 50, 20, Math.PI, 0); x.lineTo(84, 62); x.moveTo(44, 50); x.lineTo(44, 62); x.stroke();
      x.fillStyle = '#ffd25e'; x.fillRect(32, 56, 64, 48); write(label, 44, '#3b3f4a', 64, 83);
    }
    if (kind === 'key') {
      disc('rgba(255,248,222,.95)'); x.strokeStyle = '#a86f00'; x.lineWidth = 11;
      x.beginPath(); x.arc(38, 40, 16, 0, 7); x.moveTo(50, 50); x.lineTo(98, 50); x.moveTo(94, 50); x.lineTo(94, 68); x.moveTo(76, 50); x.lineTo(76, 64); x.stroke();
      write(label, 52, '#a86f00', 54, 92);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return (badgeCache[key] = t);
  }

  class View {
    constructor(canvas) {
      this.canvas = canvas;
      this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
      this.renderer.setPixelRatio(Math.min(root.devicePixelRatio || 1, 2));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 200);
      this.scene.add(new THREE.HemisphereLight('#ffffff', '#a9b4bd', 2.3));
      const sun = (this.sun = new THREE.DirectionalLight('#fff4e0', 2.1));
      sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.03;
      this.scene.add(sun, sun.target);
      this.pivot = new THREE.Group();
      this.scene.add(this.pivot);
      this.screwGeo = screwGeometry();
      this.badgeGeo = new THREE.PlaneGeometry(HS.SCREW_R * 1.72, HS.SCREW_R * 1.72).rotateX(-Math.PI / 2).translate(0, HEAD + 0.014, 0);
      this.iceGeo = new THREE.CylinderGeometry(HS.SCREW_R * 1.12, HS.SCREW_R * 1.25, HEAD, 8).translate(0, HEAD / 2 + 0.006, 0);
      this.iceMat = new THREE.MeshStandardMaterial({ color: '#c4ecff', transparent: true, opacity: 0.72, roughness: 0.1 });
      this.ray = new THREE.Raycaster();
      this.tweens = new Set();
      this.insets = { top: 0, bottom: 0 };
      this.radius = this.spanX = 4;
      this.zoom = 1; this.yaw = 0; this.pitch = 0; this.spinX = 0; this.spinY = 0;
      this.symbols = false;
      this.level = null;
      this.gen = 0; // 되돌리기 등으로 화면을 새로 맞출 때마다 증가
      this.frame = this.frame.bind(this);
      this.pending = false;
    }

    // ---------- 그리기 루프 ----------
    dirty() { if (!this.pending) { this.pending = true; requestAnimationFrame(this.frame); } }

    frame(now) {
      this.pending = false;
      for (const tw of [...this.tweens]) {
        if (tw.start === null) tw.start = now;
        const k = Math.min(1, Math.max(0, (now - tw.start) / tw.ms));
        tw.step(k);
        if (k >= 1) { this.tweens.delete(tw); tw.done(); }
      }
      if (!this.held && (Math.abs(this.spinX) > 0.0004 || Math.abs(this.spinY) > 0.0004)) {
        this.turn(this.spinX, this.spinY); this.spinX *= 0.88; this.spinY *= 0.88;
      }
      this.pivot.rotation.set(this.pitch, 0, 0);
      if (this.model) this.model.rotation.set(0, this.yaw, 0);
      this.renderer.render(this.scene, this.camera);
      if (this.tweens.size) this.dirty();
    }

    tween(ms, step) {
      return new Promise((done) => { this.tweens.add({ start: null, ms, step, done }); this.dirty(); });
    }

    turn(dx, dy) {
      this.yaw += dx;
      this.pitch = Math.max(-0.9, Math.min(1.5, this.pitch + dy));
      this.dirty();
    }

    setZoom(z) { this.zoom = Math.max(0.7, Math.min(2.6, z)); this.layout(); }

    layout(insets) {
      if (insets) this.insets = insets;
      const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
      if (!w || !h) return;
      const { top, bottom } = this.insets;
      const size = this.renderer.getSize(new THREE.Vector2());
      if (size.x !== w || size.y !== h) this.renderer.setSize(w, h, false);
      const tan = Math.tan((FOV * Math.PI) / 360);
      // 어느 쪽으로 돌려도 가로는 화면 안에, 세로는 상자와 도구 사이에 들어오는 거리
      const fit = Math.max((this.spanX * h) / w, (this.radius * h) / Math.max(120, h - top - bottom)) / tan;
      const dist = (fit + this.spanX * 0.45) / this.zoom;
      this.camera.aspect = w / h;
      this.camera.position.set(0, 0, Math.max(dist, this.radius + 1.5));
      this.camera.setViewOffset(w, h, 0, -(top - bottom) / 2, w, h);
      this.camera.updateProjectionMatrix();
      this.dirty();
    }

    // ---------- 스테이지 만들기 ----------
    load(level, game) {
      this.clear();
      this.level = level;
      const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
      level.parts.forEach((p) => [p, ...p.deco].forEach((o) => o.c.forEach((c, k) => {
        lo[k] = Math.min(lo[k], c - o.s[k] / 2); hi[k] = Math.max(hi[k], c + o.s[k] / 2);
      })));
      this.center = lo.map((v, k) => (v + hi[k]) / 2);
      this.radius = Math.hypot(...lo.map((v, k) => hi[k] - v)) / 2 * 0.95;
      this.spanX = Math.hypot(hi[0] - lo[0], hi[2] - lo[2]) / 2;
      const R = this.radius, cam = this.sun.shadow.camera;
      this.sun.position.set(-R * 0.7, R * 2, R * 2.4);
      Object.assign(cam, { left: -R * 1.1, right: R * 1.1, top: R * 1.1, bottom: -R * 1.1, near: 0.1, far: R * 7 });
      cam.updateProjectionMatrix();

      this.model = new THREE.Group();
      this.body = new THREE.Group();
      this.body.position.set(...this.center.map((v) => -v));
      this.model.add(this.body);
      this.pivot.add(this.model);
      this.parts = level.parts.map((p, i) => this.makePart(p, i));
      this.screws = level.screws.map((s, i) => this.makeScrew(s, i));
      this.yaw = -0.6; this.pitch = 0.42; this.zoom = 1; this.spinX = this.spinY = 0;
      this.sync(game);
      this.layout();
    }

    clear() {
      this.tweens.forEach((t) => t.done()); this.tweens.clear();
      if (!this.model) return;
      this.pivot.remove(this.model);
      this.model.traverse((o) => {
        if (!o.isMesh) return;
        if (!o.userData.sharedGeo) o.geometry.dispose();
        if (o.material !== this.iceMat) o.material.dispose();
      });
      this.model = null;
    }

    makePart(p, i) {
      const g = new THREE.Group();
      const add = (geo, color, c) => {
        const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.72 }));
        m.position.set(c[0] - p.c[0], c[1] - p.c[1], c[2] - p.c[2]);
        m.castShadow = m.receiveShadow = true;
        m.userData.part = i;
        g.add(m);
        return m;
      };
      const [w, h, d] = p.s;
      if (p.shape === 'box') add(roundedBox(w, h, d, p.layer ? 0.06 : 0.12), p.color, p.c);
      else {
        const axis = { cylX: 0, cylY: 1, cylZ: 2 }[p.shape];
        const geo = new THREE.CylinderGeometry(p.s[(axis + 1) % 3] / 2, p.s[(axis + 1) % 3] / 2, p.s[axis], 36);
        if (axis === 0) geo.rotateZ(Math.PI / 2);
        if (axis === 2) geo.rotateX(Math.PI / 2);
        add(geo, p.color, p.c);
      }
      p.deco.forEach((o) => {
        if (o.kind === 'ball') add(new THREE.SphereGeometry(o.s[0] / 2, 18, 12), o.color, o.c);
        if (o.kind === 'cube') add(roundedBox(...o.s, 0.04), o.color, o.c);
        if (o.kind === 'cone') {
          const m = add(new THREE.ConeGeometry(o.s[0] / 2 * (o.sides === 4 ? 1.35 : 1), o.s[1], o.sides), o.color, o.c);
          if (o.sides === 4) { m.rotation.y = Math.PI / 4; m.material.flatShading = true; }
        }
      });
      g.position.set(...p.c);
      this.body.add(g);
      return g;
    }

    makeScrew(s, i) {
      const f = HS.FACES[s.face];
      const normal = new THREE.Vector3().setComponent(f.axis, f.sign);
      const up = s.face === 'T' ? new THREE.Vector3(0, 0, -1) : Y.clone();
      const z = up.clone().negate();
      const g = new THREE.Group();
      g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(normal, z), normal, z));
      g.position.set(...s.p);
      const head = new THREE.Mesh(this.screwGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.12 }));
      head.castShadow = head.receiveShadow = true;
      const badge = new THREE.Mesh(this.badgeGeo, new THREE.MeshBasicMaterial({ transparent: true }));
      const ice = new THREE.Mesh(this.iceGeo, this.iceMat);
      [head, badge, ice].forEach((m) => { m.userData.screw = i; m.userData.sharedGeo = true; g.add(m); });
      this.body.add(g);
      return { group: g, head, badge, ice, normal, home: g.position.clone(), quat: g.quaternion.clone() };
    }

    /** 규칙 엔진의 상태대로 전부 다시 맞춘다 (시작, 되돌리기) */
    sync(game) {
      this.gen++;
      this.tweens.forEach((t) => t.done()); this.tweens.clear();
      this.parts.forEach((g, i) => {
        g.userData.falling = false;
        g.visible = !game.gone[i]; g.position.set(...this.level.parts[i].c); g.rotation.set(0, 0, 0); g.scale.setScalar(1);
        g.children.forEach((m) => m.material.emissive.set(0));
      });
      this.screws.forEach((s, i) => {
        s.leaving = false;
        s.group.visible = !game.removed[i]; s.group.position.copy(s.home); s.group.quaternion.copy(s.quat); s.group.scale.setScalar(1);
      });
      this.refresh(game);
    }

    /** 나사 색과 표시 갱신 */
    refresh(game) {
      this.screws.forEach((s, i) => {
        if (game.removed[i]) return;
        const d = this.level.screws[i], hidden = game.colorHidden(i), ice = game.iceLeft(i);
        s.head.material.color.set(hidden ? HS.UNKNOWN_COLOR : HS.COLORS[d.color].hex);
        s.ice.visible = ice > 0;
        let badge = null;
        if (ice > 0) badge = ['ice', ice];
        else if (d.key >= 0 && !game.removed[d.key]) badge = ['lock', d.lockNo];
        else if (d.keyNo) badge = ['key', d.keyNo];
        else if (hidden) badge = ['mystery', ''];
        else if (this.symbols) badge = ['symbol', HS.COLORS[d.color].symbol];
        s.badge.visible = !!badge;
        if (badge) {
          const map = badgeTexture(...badge);
          if (s.badge.material.map !== map) { s.badge.material.map = map; s.badge.material.needsUpdate = true; }
        }
      });
      this.dirty();
    }

    // ---------- 고르기 ----------
    toScreen(world) {
      const v = world.clone().project(this.camera);
      return { x: ((v.x + 1) / 2) * this.canvas.clientWidth, y: ((1 - v.y) / 2) * this.canvas.clientHeight };
    }

    hit(x, y) {
      const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
      this.ray.setFromCamera(new THREE.Vector2((x / w) * 2 - 1, 1 - (y / h) * 2), this.camera);
      const live = [];
      this.parts.forEach((g, i) => { if (g.visible && !g.userData.falling) live.push(g); });
      this.screws.forEach((s) => { if (s.group.visible && !s.leaving) live.push(s.group); });
      const isShown = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
      return this.ray.intersectObjects(live, true).find((r) => isShown(r.object)) || null;
    }

    /** 화면 좌표의 나사 번호. 손가락이 조금 빗나가도 가까이 보이는 나사를 잡아 준다. */
    pick(x, y, slack) {
      this.scene.updateMatrixWorld(true);
      const direct = this.hit(x, y);
      if (direct && direct.object.userData.screw !== undefined) return direct.object.userData.screw;
      let best = -1, bestD = slack;
      this.screws.forEach((s, i) => {
        if (!s.group.visible || s.leaving) return;
        const p = this.toScreen(s.group.localToWorld(new THREE.Vector3(0, HEAD, 0)));
        const d = Math.hypot(p.x - x, p.y - y);
        if (d >= bestD) return;
        const seen = this.hit(p.x, p.y);
        if (seen && seen.object.userData.screw === i) { best = i; bestD = d; }
      });
      return best;
    }

    // ---------- 움직임 ----------
    /** 나사를 돌려 빼고, 다 빠진 순간의 화면 위치와 크기를 알려준다. */
    async unscrew(i) {
      const s = this.screws[i];
      const gen = this.gen;
      s.leaving = true;
      s.badge.visible = s.ice.visible = false;
      const spin = new THREE.Quaternion();
      await this.tween(230, (k) => {
        s.group.position.copy(s.home).addScaledVector(s.normal, k * 0.75);
        s.group.quaternion.copy(s.quat).multiply(spin.setFromAxisAngle(Y, k * 9));
      });
      if (gen !== this.gen) return null; // 도중에 되돌리기나 스테이지 이동
      this.scene.updateMatrixWorld(true);
      const c = s.group.getWorldPosition(new THREE.Vector3());
      const p = this.toScreen(c), q = this.toScreen(c.clone().add(new THREE.Vector3(HS.SCREW_R, 0, 0)));
      s.group.visible = false; s.leaving = false;
      this.dirty();
      return { x: p.x, y: p.y, size: Math.max(14, Math.hypot(p.x - q.x, p.y - q.y) * 2) };
    }

    async drop(i) {
      const g = this.parts[i], p = this.level.parts[i];
      const out = new THREE.Vector3();
      if (p.face) out.setComponent(HS.FACES[p.face].axis, HS.FACES[p.face].sign);
      else out.set(p.c[0] - this.center[0], 0.4, p.c[2] - this.center[2]).normalize();
      const from = g.position.clone(), far = this.radius * 2.6;
      const gen = this.gen;
      g.userData.falling = true;
      await this.tween(620, (k) => {
        g.position.copy(from).addScaledVector(out, 2.4 * k);
        g.position.y -= far * k * k;
        g.rotation.set(out.z * k * 2.2, 0, -out.x * k * 2.2);
        g.scale.setScalar(k < 0.6 ? 1 : 1 - (k - 0.6) / 0.42);
      });
      if (gen !== this.gen) return;
      g.userData.falling = false; g.visible = false;
      this.dirty();
    }

    shake(i) {
      const s = this.screws[i], twist = new THREE.Quaternion();
      this.tween(260, (k) => { if (!s.leaving) s.group.quaternion.copy(s.quat).multiply(twist.setFromAxisAngle(Y, Math.sin(k * 19) * 0.35 * (1 - k))); });
    }

    flash(i) {
      this.tween(420, (k) => this.parts[i].children.forEach((m) => m.material.emissive.setRGB(0.55 * (1 - k), 0.1 * (1 - k), 0.05 * (1 - k))));
    }
  }

  HS.View = View;
})(globalThis);
