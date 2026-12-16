/* ============================================================
   MaterialKit · 查看器
   渲染器 / 影棚环境 / 三灯+反弹光 / 轨道相机 / 拾取 / 归一化 / 盒式 UV
   后处理链：GTAO(环境光遮蔽) / Bloom / DoF / FXAA·SMAA·MSAA / Output
   地面四模式：柔光圆盘 / 镜面 / 仅阴影 / 无（圆盘与影面错位防 z-fighting）
   调试视图：标准 / 线框 / 法线 / UV
   实时统计 + 设备分级 + 移动端/网络性能估算
   ============================================================ */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { OutlinePass } from 'three/addons/postprocessing/OutlinePass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { makeMaterial, WHITE } from './materials.js';

export const LIGHT_PRESETS = {
  studio:   { zh: '影棚', envIntensity: 1.0,  envRotation: 0,   keyIntensity: 2.6, keyAzimuth: 38,  keyElevation: 52, fillIntensity: .55, rimIntensity: 1.1, exposure: 1.0,  keyColor: '#ffffff' },
  soft:     { zh: '柔光', envIntensity: 1.35, envRotation: 20,  keyIntensity: 1.2, keyAzimuth: 20,  keyElevation: 65, fillIntensity: .9,  rimIntensity: .35, exposure: 1.05, keyColor: '#fff6ec' },
  dramatic: { zh: '轮廓', envIntensity: .22,  envRotation: -30, keyIntensity: 3.4, keyAzimuth: -55, keyElevation: 22, fillIntensity: .08, rimIntensity: 2.6, exposure: 1.0,  keyColor: '#ffffff' },
  outdoor:  { zh: '户外', envIntensity: 1.5,  envRotation: 45,  keyIntensity: 3.0, keyAzimuth: 60,  keyElevation: 72, fillIntensity: .7,  rimIntensity: .5,  exposure: 1.1,  keyColor: '#ffe8c8' },
};

/* 渲染特性默认值
   默认关 GTAO / 用 FXAA：GTAO 全分辨率 16 采样在核显（Intel UHD）上实测 160~200ms/帧，
   MSAA×4 再叠 +70ms；默认只留轻量路径，需要 AO 时在调试 tab 里开并选质量档。 */
export const FX_DEFAULTS = {
  ibl: true, bounce: true, bounceIntensity: .35,
  gtao: false, gtaoIntensity: .85, gtaoQuality: 'low',
  bloom: false, bloomStrength: .3,
  dof: false, dofAperture: 2.2,
  aa: 'fxaa',
  toneMapping: 'aces',
  shadows: true, shadowType: 'pcfsoft', shadowSize: 2048,
  ground: 'disc',
  debugView: 'standard',
};
/* GTAO 质量档：scale=相对渲染分辨率的倍率，samples=每像素采样数，pd=泊松降噪采样 */
export const GTAO_QUALITY = {
  low:  { zh: '低 · 半分辨率 8 采样', scale: .5,  samples: 8,  pd: 4 },
  mid:  { zh: '中 · 0.75× 12 采样', scale: .75, samples: 12, pd: 6 },
  high: { zh: '高 · 全分辨率 16 采样', scale: 1,   samples: 16, pd: 8 },
};
export const TONE_MAPS = {
  aces: THREE.ACESFilmicToneMapping, agx: THREE.AgXToneMapping,
  neutral: THREE.NeutralToneMapping, reinhard: THREE.ReinhardToneMapping,
  linear: THREE.LinearToneMapping,
};
const SHADOW_TYPES = { pcf: THREE.PCFShadowMap, pcfsoft: THREE.PCFSoftShadowMap, vsm: THREE.VSMShadowMap };
/* 设备分级相对 GPU 耗时系数（越大越慢） */
export const TIERS = {
  'desktop-high': { zh: '桌面·高性能', g: 1 },
  'desktop-mid':  { zh: '桌面·集成显卡', g: 2.2 },
  'mobile-high':  { zh: '旗舰手机', g: 3.2 },
  'mobile-mid':   { zh: '中端手机', g: 6.5 },
  'mobile-low':   { zh: '入门手机', g: 13 },
};

const rad = d => d * Math.PI / 180;
const bootStart = performance.now();

export class Viewer {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(innerWidth, innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.info.autoReset = false;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#1b2129');
    this.camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, .01, 200);
    this.camera.position.set(3, 2, 4);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = .08;
    this.controls.autoRotateSpeed = 1.1;
    /* 右键留给材质面板：中键平移、滚轮缩放、左键旋转 */
    this.controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.PAN, RIGHT: null };

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTex = pmrem.fromScene(new RoomEnvironment(), .04).texture;
    this.scene.environment = this.envTex;
    this.scene.environmentIntensity = 1;
    pmrem.dispose();

    this.key = new THREE.DirectionalLight(0xffffff, 2.6);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.bias = -0.00015;
    this.key.shadow.normalBias = .02;
    this.fill = new THREE.DirectionalLight(0xdfe8ff, .55);
    this.rim = new THREE.DirectionalLight(0xe8f4ff, 1.1);
    /* 地面反弹光（GI 近似的一部分）：朝下的面吃到地面反射 */
    this.bounce = new THREE.HemisphereLight(0x000000, 0x9a9a9a, .35);
    this.scene.add(this.key, this.key.target, this.fill, this.rim, this.bounce);

    /* 地面：影面 y=0，圆盘抬高 .002 并固定 renderOrder —— 共面透明面会 z-fighting */
    this.ground = new THREE.Group();
    this.shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: .3 }));
    this.shadowPlane.rotation.x = -Math.PI / 2;
    this.shadowPlane.receiveShadow = true;
    this.shadowPlane.renderOrder = 1;
    const alphaCv = document.createElement('canvas');
    alphaCv.width = alphaCv.height = 256;
    const actx = alphaCv.getContext('2d');
    const grd = actx.createRadialGradient(128, 128, 10, 128, 128, 128);
    grd.addColorStop(0, '#ffffff'); grd.addColorStop(.55, '#888888'); grd.addColorStop(1, '#000000');
    actx.fillStyle = grd; actx.fillRect(0, 0, 256, 256);
    this.disc = new THREE.Mesh(
      new THREE.CircleGeometry(1, 64),
      new THREE.MeshBasicMaterial({ color: 0x2a3138, alphaMap: new THREE.CanvasTexture(alphaCv), transparent: true, opacity: .55, depthWrite: false })
    );
    this.disc.rotation.x = -Math.PI / 2;
    this.disc.position.y = .002;
    this.disc.renderOrder = 2;
    this.reflector = null;
    this.ground.add(this.shadowPlane, this.disc);
    this.scene.add(this.ground);

    /* 调试视图材质 */
    this.dbgMats = {
      wireframe: new THREE.MeshBasicMaterial({ wireframe: true, color: 0x8bd1d8 }),
      normal: new THREE.MeshNormalMaterial(),
      uv: new THREE.MeshBasicMaterial({ map: makeUvChecker() }),
    };

    this.raycaster = new THREE.Raycaster();
    this.modelRoot = null;
    this.parts = [];
    this.modelName = '';
    this.modelFormat = '';
    this.lightRadius = 6;
    this.maxDim = 2;
    this.cfg = null;
    this.fx = { ...FX_DEFAULTS };
    this.composer = null;
    this.gtaoPass = null; this.bloomPass = null; this.bokehPass = null; this.fxaaPass = null;
    this.outlinePass = null;
    this.selection = [];
    this._postSig = '';
    this.timing = { parseMs: 0, firstFrameMs: 0, modelBytes: 0 };
    this.stats = { fps: 0, ms: 0, calls: 0, tris: 0, geometries: 0, textures: 0, programs: 0, pixelRatio: 1, width: 0, height: 0, post: false };
    this._acc = 0; this._frames = 0; this._first = true;
    this.clock = new THREE.Clock();

    addEventListener('resize', () => this.resize());
    this.renderer.setAnimationLoop(() => this._frame());
    this.applyFx();
  }

  _frame() {
    const dt = this.clock.getDelta();
    this.controls.update();
    if (this.bokehPass) this.bokehPass.uniforms['focus'].value = this.camera.position.distanceTo(this.controls.target);
    this.renderer.info.reset();
    if (this.composer) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
    if (this._first) { this.timing.firstFrameMs = performance.now() - bootStart; this._first = false; }
    this._acc += dt; this._frames++;
    if (this._acc >= .5) {
      const info = this.renderer.info;
      this.stats = {
        fps: Math.round(this._frames / this._acc),
        ms: +(this._acc / this._frames * 1000).toFixed(2),
        calls: info.render.calls, tris: info.render.triangles,
        geometries: info.memory.geometries, textures: info.memory.textures,
        programs: info.programs ? info.programs.length : 0,
        pixelRatio: this.renderer.getPixelRatio(),
        width: innerWidth, height: innerHeight,
        post: !!this.composer,
        benchMs: this.stats.benchMs, benchFps: this.stats.benchFps,
      };
      this._acc = 0; this._frames = 0;
      if (this.onStats) this.onStats(this.stats);
    }
  }

  resize() {
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(innerWidth, innerHeight);
    if (this.composer) this.composer.setSize(innerWidth, innerHeight);
    if (this.fxaaPass) {
      const pr = this.renderer.getPixelRatio();
      this.fxaaPass.material.uniforms['resolution'].value.set(1 / (innerWidth * pr), 1 / (innerHeight * pr));
    }
  }

  /* ---------- 光照 ---------- */
  setLighting(cfg) {
    this.cfg = cfg;
    this.scene.environmentIntensity = cfg.envIntensity;
    this.scene.environmentRotation.y = rad(cfg.envRotation);
    this.key.intensity = cfg.keyIntensity;
    this.key.color.set(cfg.keyColor || '#ffffff');
    const R = this.lightRadius, az = rad(cfg.keyAzimuth), el = rad(cfg.keyElevation);
    this.key.position.set(R * Math.cos(el) * Math.sin(az), R * Math.sin(el), R * Math.cos(el) * Math.cos(az));
    this.fill.intensity = cfg.fillIntensity;
    this.fill.position.set(-R * .7, R * .35, R * .6);
    this.rim.intensity = cfg.rimIntensity;
    this.rim.position.set(-R * .3, R * .6, -R);
    this.renderer.toneMappingExposure = cfg.exposure;
    this.controls.autoRotate = !!cfg.autoRotate;
    this.setBackground(cfg.bg);
    this._applyGround();
  }

  setBackground(hexStr) {
    const bg = new THREE.Color(hexStr);
    this.scene.background = bg;
    const lum = .2126 * bg.r + .7152 * bg.g + .0722 * bg.b;
    this.disc.material.color = lum < .35
      ? bg.clone().lerp(new THREE.Color(1, 1, 1), .09)
      : bg.clone().lerp(new THREE.Color(0, 0, 0), .07);
  }

  /* ---------- 渲染特性 ---------- */
  setFx(partial) {
    Object.assign(this.fx, partial);
    this.applyFx();
  }
  applyFx() {
    const f = this.fx;
    this.scene.environment = f.ibl ? this.envTex : null;
    this.bounce.visible = f.bounce;
    this.bounce.intensity = f.bounceIntensity;
    this.key.castShadow = f.shadows;
    this.renderer.shadowMap.type = SHADOW_TYPES[f.shadowType] || THREE.PCFSoftShadowMap;
    if (this.key.shadow.mapSize.x !== f.shadowSize) {
      this.key.shadow.mapSize.set(f.shadowSize, f.shadowSize);
      if (this.key.shadow.map) { this.key.shadow.map.dispose(); this.key.shadow.map = null; }
    }
    this.renderer.toneMapping = TONE_MAPS[f.toneMapping] || THREE.ACESFilmicToneMapping;
    /* 调试视图 */
    this.scene.overrideMaterial = f.debugView === 'standard' ? null : this.dbgMats[f.debugView];
    this._applyGround();
    /* 后处理链：签名变了才重建（含「是否有选中」——描边需要 composer） */
    const sig = [f.gtao, f.gtaoQuality, f.bloom, f.dof, f.aa, this.selection.length > 0].join('|');
    if (sig !== this._postSig) { this._postSig = sig; this._rebuildPost(); }
    if (this.gtaoPass) this.gtaoPass.blendIntensity = f.gtaoIntensity;
    if (this.bloomPass) this.bloomPass.strength = f.bloomStrength;
    if (this.bokehPass) this.bokehPass.uniforms['aperture'].value = f.dofAperture * 1e-4;
    if (this.outlinePass) this.outlinePass.selectedObjects = this.selection.map(p => p.mesh);
  }
  _rebuildPost() {
    if (this.composer) { this.composer.dispose(); this.composer = null; }
    for (const p of [this.gtaoPass, this.bloomPass, this.bokehPass, this.outlinePass]) if (p && p.dispose) p.dispose();
    this.gtaoPass = this.bloomPass = this.bokehPass = this.fxaaPass = this.outlinePass = null;
    const f = this.fx;
    const need = f.gtao || f.bloom || f.dof || f.aa === 'fxaa' || f.aa === 'smaa' || this.selection.length > 0;
    if (!need) return;
    const w = innerWidth, h = innerHeight, pr = this.renderer.getPixelRatio();
    const c = new EffectComposer(this.renderer);
    if (f.aa === 'msaa') { c.renderTarget1.samples = 4; c.renderTarget2.samples = 4; }
    c.addPass(new RenderPass(this.scene, this.camera));
    if (f.gtao) {
      const q = GTAO_QUALITY[f.gtaoQuality] || GTAO_QUALITY.low;
      const g = new GTAOPass(this.scene, this.camera, w, h);
      g.output = GTAOPass.OUTPUT.Default;
      g.updateGtaoMaterial({ radius: this.maxDim * .12, distanceExponent: 1, thickness: 1, scale: 1, samples: q.samples, distanceFallOff: 1, screenSpaceRadius: false });
      g.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 4, radiusExponent: 1, rings: 2, samples: q.pd });
      /* 低/中档：内部 RT 按 scale 缩（composer.setSize 会给所有 pass 传有效分辨率，这里拦一道） */
      if (q.scale !== 1) {
        const origSetSize = g.setSize.bind(g);
        g.setSize = (sw, sh) => origSetSize(Math.max(1, Math.round(sw * q.scale)), Math.max(1, Math.round(sh * q.scale)));
      }
      g.blendIntensity = f.gtaoIntensity;
      c.addPass(g); this.gtaoPass = g;
    }
    if (f.bloom) { const b = new UnrealBloomPass(new THREE.Vector2(w, h), f.bloomStrength, .5, .85); c.addPass(b); this.bloomPass = b; }
    if (f.dof) {
      const b = new BokehPass(this.scene, this.camera, { focus: this.camera.position.distanceTo(this.controls.target), aperture: f.dofAperture * 1e-4, maxblur: .01 });
      c.addPass(b); this.bokehPass = b;
    }
    /* 选中描边：后处理 OutlinePass，不改动任何材质 */
    if (this.selection.length) {
      const o = new OutlinePass(new THREE.Vector2(w, h), this.scene, this.camera);
      o.edgeStrength = 3; o.edgeGlow = 0; o.edgeThickness = 2; o.pulsePeriod = 0;
      o.visibleEdgeColor.set('#8bd1d8');
      o.hiddenEdgeColor.set('#2b6a72');
      o.selectedObjects = this.selection.map(p => p.mesh);
      c.addPass(o); this.outlinePass = o;
    }
    if (f.aa === 'fxaa') {
      const p = new ShaderPass(FXAAShader);
      p.material.uniforms['resolution'].value.set(1 / (w * pr), 1 / (h * pr));
      c.addPass(p); this.fxaaPass = p;
    } else if (f.aa === 'smaa') c.addPass(new SMAAPass(w * pr, h * pr));
    c.addPass(new OutputPass());
    this.composer = c;
    c.setSize(w, h);   /* 让所有 pass 拿到有效分辨率（×像素比），GTAO 按质量档缩放 */
  }
  _applyGround() {
    const f = this.fx;
    const dbg = f.debugView !== 'standard';
    const mode = dbg ? 'none' : f.ground;
    this.ground.visible = mode !== 'none' && !!this.cfg && this.cfg.ground !== false;
    this.shadowPlane.visible = mode === 'disc' || mode === 'shadow';
    this.disc.visible = mode === 'disc';
    if (mode === 'mirror') {
      if (!this.reflector) {
        this.reflector = new Reflector(new THREE.CircleGeometry(1, 64), {
          clipBias: .003, textureWidth: 1024, textureHeight: 1024, color: 0x9a9a9a,
        });
        this.reflector.rotation.x = -Math.PI / 2;
        this.reflector.position.y = .001;
        this.ground.add(this.reflector);
      }
      this.reflector.visible = true;
      this.reflector.scale.setScalar(this.maxDim * 1.35);
    } else if (this.reflector) this.reflector.visible = false;
  }

  /* ---------- 模型 ---------- */
  loadModel(object, format, name) {
    this.disposeModel();
    const root = new THREE.Group();
    root.add(object);
    this.modelRoot = root;
    this.modelName = name;
    this.modelFormat = format;
    this.scene.add(root);
    if (format === 'obj' || format === 'stl') {
      const b = new THREE.Box3().setFromObject(object);
      const s = b.getSize(new THREE.Vector3());
      if (s.z < s.y && s.z < s.x) object.rotation.x = -Math.PI / 2;
    }
    const box = new THREE.Box3().setFromObject(object);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    object.position.sub(center);
    root.scale.setScalar(2 / maxDim);
    const seen = new Map();
    let tris = 0;
    root.traverse(o => {
      if (!o.isMesh) return;
      let nm = o.name || (o.parent && o.parent.name) || '零件';
      if (seen.has(nm)) { seen.set(nm, seen.get(nm) + 1); nm = nm + '.' + seen.get(nm); }
      else seen.set(nm, 1);
      o.name = nm;
      ensureUVs(o.geometry);
      o.material = makeMaterial(WHITE);
      o.castShadow = o.receiveShadow = true;
      const g = o.geometry;
      const n = g.index ? g.index.count / 3 : g.attributes.position.count / 3;
      tris += n;
      this.parts.push({ name: nm, mesh: o, visible: true, tris: Math.round(n) });
    });
    this.trisTotal = Math.round(tris);
    this.fit();
    return this.parts;
  }

  disposeModel() {
    if (!this.modelRoot) return;
    this.scene.remove(this.modelRoot);
    this.modelRoot.traverse(o => {
      if (!o.isMesh) return;
      o.geometry.dispose();
      const m = o.material;
      for (const k of ['map', 'bumpMap', 'roughnessMap']) if (m[k]) m[k].dispose();
      m.dispose();
    });
    this.modelRoot = null;
    this.parts = [];
  }

  fit() {
    if (!this.modelRoot) return;
    const box = new THREE.Box3().setFromObject(this.modelRoot);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    this.maxDim = maxDim;
    this.lightRadius = maxDim * 2.5;
    const dir = new THREE.Vector3(1.5, 1.05, 2.1).normalize();
    this.camera.position.copy(center).addScaledVector(dir, maxDim * 1.8);
    this.camera.near = maxDim / 100;
    this.camera.far = maxDim * 100;
    this.camera.updateProjectionMatrix();
    this.controls.target.copy(center);
    this.controls.minDistance = maxDim * .35;
    this.controls.maxDistance = maxDim * 12;
    this.controls.update();
    this.ground.position.y = box.min.y - .002;
    this.disc.scale.setScalar(maxDim * 1.35);
    if (this.reflector) this.reflector.scale.setScalar(maxDim * 1.35);
    const sc = this.key.shadow.camera;
    sc.left = sc.bottom = -maxDim * 1.3;
    sc.right = sc.top = maxDim * 1.3;
    sc.near = .1; sc.far = this.lightRadius * 3;
    sc.updateProjectionMatrix();
    if (this.gtaoPass) this.gtaoPass.updateGtaoMaterial({ radius: maxDim * .12 });
    if (this.cfg) this.setLighting(this.cfg);
  }

  pick(clientX, clientY) {
    const r = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const meshes = this.parts.filter(p => p.visible).map(p => p.mesh);
    const hit = this.raycaster.intersectObjects(meshes, false)[0];
    return hit ? this.parts.find(p => p.mesh === hit.object) : null;
  }

  /* 选中 = 后处理描边（OutlinePass），不写材质 emissive，避免干扰材质调整与导出 */
  setSelected(parts, highlight = true) {
    this.selection = parts || [];
    this.applyFx();
    if (this.outlinePass) this.outlinePass.selectedObjects = this.selection.map(p => p.mesh);
  }

  renderOnce() {
    if (this.composer) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }
  /* 同步渲染 burst 实测单帧耗时：每帧 readPixels 1px 强制 GPU 同步。
     只计时 renderOnce 的提交耗时是假的（GPU 异步，会得到 ~1ms → 560fps 的假数）；
     readPixels 会等 GPU 画完，才量得到真实帧时间。也不受后台标签 RAF 节流影响。 */
  bench(n = 4) {
    const gl = this.renderer.getContext();
    if (!this._benchPx) this._benchPx = new Uint8Array(4);
    const px = this._benchPx;
    const sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    this.renderOnce(); sync();
    const t0 = performance.now();
    for (let i = 0; i < n; i++) { this.renderOnce(); sync(); }
    const ms = (performance.now() - t0) / n;
    this.stats.benchMs = +ms.toFixed(1);
    this.stats.benchFps = Math.round(1000 / ms);
    if (this.onStats) this.onStats(this.stats);
    return ms;
  }
  screenshot() {
    this.renderOnce();
    return this.canvas.toDataURL('image/png');
  }

  /* ---------- 设备 / 性能估算 ---------- */
  device() {
    const gl = this.renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    const cores = navigator.hardwareConcurrency || 4;
    const mem = navigator.deviceMemory || 4;
    const mobile = /Android|iPhone|iPad|iPod|Mobi/i.test(navigator.userAgent);
    let tier;
    if (mobile) tier = mem >= 6 && cores >= 8 ? 'mobile-high' : mem >= 4 ? 'mobile-mid' : 'mobile-low';
    else tier = /RTX|Radeon RX|Arc|Apple M\d/i.test(gpu) ? 'desktop-high' : 'desktop-mid';
    return { gpu, cores, mem, mobile, tier };
  }
  postMult(f = this.fx) {
    return 1 + (f.gtao ? .5 : 0) + (f.bloom ? .25 : 0) + (f.dof ? .2 : 0)
      + (f.aa === 'fxaa' || f.aa === 'smaa' ? .1 : 0) + (f.ground === 'mirror' ? .4 : 0)
      + (this.selection.length ? .3 : 0);
  }
  /* 以当前实测帧耗时标定，按设备系数/分辨率/后处理倍率外推 */
  estimate(targetTier, opts = {}) {
    const dev = this.device();
    const s = this.stats;
    const f = opts.fx || this.fx;
    const pixC = s.width * s.height * s.pixelRatio * s.pixelRatio;
    const pixT = opts.width ? opts.width * opts.height * (opts.dpr || 2) ** 2 : pixC;
    const gC = TIERS[dev.tier].g, gT = TIERS[targetTier].g;
    const base = s.benchMs || s.ms || 16;
    const ms = base * (gT / gC) * (pixT / pixC) * (this.postMult(f) / this.postMult());
    const fps = 1000 / ms;
    const fillBound = pixT / pixC > 1 || this.postMult(f) > 1.2;
    return { tier: targetTier, ms: +ms.toFixed(1), fps: Math.round(fps), fillBound, pixels: Math.round(pixT) };
  }
  network() {
    const entries = performance.getEntriesByType('resource')
      .filter(e => e.name.includes(location.host) || /jsdelivr|unpkg/.test(e.name))
      .map(e => ({ name: e.name.split('/').slice(-1)[0], bytes: e.transferSize || e.decodedBodySize || 0, ms: Math.round(e.duration) }));
    const total = entries.reduce((a, b) => a + b.bytes, 0);
    const rates = { '3G': .4, '4G': 4, '5G': 20, 'Wi-Fi': 12 };
    const download = {};
    for (const k in rates) download[k] = +(total / 1e6 / rates[k]).toFixed(2);
    return { entries, total, download, modelBytes: this.timing.modelBytes, parseMs: Math.round(this.timing.parseMs), firstFrameMs: Math.round(this.timing.firstFrameMs) };
  }
}

function makeUvChecker() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const ctx = cv.getContext('2d');
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    ctx.fillStyle = (x + y) % 2 ? '#d97a4f' : '#191d23';
    ctx.fillRect(x * 16, y * 16, 16, 16);
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* 无 UV 的 CAD 几何：按面法线主轴盒式投影，0.25 模型单位 = 一张贴图 */
function ensureUVs(geometry) {
  if (geometry.attributes.uv) return;
  const pos = geometry.attributes.position;
  if (!pos) return;
  const uv = new Float32Array(pos.count * 2);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const cb = new THREE.Vector3(), ab = new THREE.Vector3();
  const TILE = .25;
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2);
    cb.subVectors(c, b); ab.subVectors(a, b); cb.cross(ab);
    const ax = Math.abs(cb.x), ay = Math.abs(cb.y), az = Math.abs(cb.z);
    for (let k = 0; k < 3; k++) {
      const v = k === 0 ? a : k === 1 ? b : c;
      let u0, v0;
      if (ax >= ay && ax >= az) { u0 = v.z; v0 = v.y; }
      else if (ay >= ax && ay >= az) { u0 = v.x; v0 = v.z; }
      else { u0 = v.x; v0 = v.y; }
      uv[(i + k) * 2] = u0 / TILE;
      uv[(i + k) * 2 + 1] = v0 / TILE;
    }
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}