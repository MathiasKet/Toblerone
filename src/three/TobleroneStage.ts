import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { TOBLERONE_FLAVOURS } from '../data/flavours';
import type { TobleroneAssetBundle } from '../graphics/tobleroneAssets';

// Authentic sleek Toblerone 100g triangular prism upright proportion (matches 480x1656 original carton face)
export const BAR_ASPECT = 3.45;

export interface BarScreenState {
  x: number;
  y: number;
  h: number;
  rz: number;
  ry: number;
  rx: number;
  z: number;
  op: number;
  sx?: number;
  sy?: number;
  shadow?: number;
  /** 0..1: hinges open top triangular flap and slides sculpted 3D chocolate peaks out */
  peek?: number;
}

interface BarInstance {
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  frontMat: THREE.MeshPhysicalMaterial;
  nutritionMat: THREE.MeshPhysicalMaterial;
  heritageMat: THREE.MeshPhysicalMaterial;
  capMat: THREE.MeshStandardMaterial;
  edgeMat: THREE.MeshStandardMaterial;
  shadowMesh: THREE.Mesh;
  shadowMat: THREE.MeshBasicMaterial;
  topLidPivot?: THREE.Group;
  innerBarGroup?: THREE.Group;
  chocMat?: THREE.MeshPhysicalMaterial;
  flavourIndex: number;
  slotOffset: number;
}

interface FlavourThreeTextures {
  front: THREE.CanvasTexture;
  frontBump: THREE.CanvasTexture;
  nutrition: THREE.CanvasTexture;
  heritage: THREE.CanvasTexture;
  cap: THREE.CanvasTexture;
  chocColor: THREE.Color;
  edgeColor: THREE.Color;
}

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function createQuadGeometry(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  height: number,
): THREE.BufferGeometry {
  const halfH = height / 2;
  const geom = new THREE.BufferGeometry();

  const positions = new Float32Array([
    ax, -halfH, az,
    bx, -halfH, bz,
    bx,  halfH, bz,
    ax,  halfH, az,
  ]);

  const uvs = new Float32Array([
    0, 0,
    1, 0,
    1, 1,
    0, 1,
  ]);

  const indices = new Uint16Array([0, 1, 2, 0, 2, 3]);

  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geom.setIndex(new THREE.BufferAttribute(indices, 1));
  geom.computeVertexNormals();
  return geom;
}

function createTriangleCapGeometry(
  v0: [number, number],
  v1: [number, number],
  v2: [number, number],
  y: number,
  faceUp: boolean,
): THREE.BufferGeometry {
  const geom = new THREE.BufferGeometry();
  const positions = new Float32Array([
    v0[0], y, v0[1],
    v1[0], y, v1[1],
    v2[0], y, v2[1],
  ]);
  const uvs = new Float32Array([
    0.08, 0.14,
    0.92, 0.14,
    0.5, 0.92,
  ]);
  const indices = faceUp ? new Uint16Array([0, 2, 1]) : new Uint16Array([0, 1, 2]);
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geom.setIndex(new THREE.BufferAttribute(indices, 1));
  geom.computeVertexNormals();
  return geom;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.04,
    size / 2,
    size / 2,
    size * 0.48,
  );
  grad.addColorStop(0, 'rgba(20, 12, 6, 0.58)');
  grad.addColorStop(0.48, 'rgba(20, 12, 6, 0.24)');
  grad.addColorStop(1, 'rgba(20, 12, 6, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds an authentic beveled Toblerone triangular chocolate peak segment.
 */
function buildInnerChocolatePeakGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const s = 0.72;
  const apothem = s / (2 * Math.sqrt(3));
  const circumR = s / Math.sqrt(3);
  shape.moveTo(-s * 0.5, apothem);
  shape.lineTo(s * 0.5, apothem);
  shape.lineTo(0, -circumR);
  shape.closePath();

  const peakGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.036,
    bevelSize: 0.028,
    bevelSegments: 3,
  });
  peakGeo.rotateX(Math.PI / 2);
  peakGeo.center();
  return peakGeo;
}

export class TobleroneStage {
  public readonly isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envRenderTarget: THREE.WebGLRenderTarget;
  private textures: FlavourThreeTextures[];
  private paperBumpTex: THREE.CanvasTexture;
  private chocBumpTex: THREE.CanvasTexture;
  private sharedGeos: THREE.BufferGeometry[] = [];
  private shadowTex: THREE.CanvasTexture;
  private pool: BarInstance[] = [];
  private traveller: BarInstance;
  private raycaster = new THREE.Raycaster();
  private ndc = new THREE.Vector2();
  private vw = window.innerWidth;
  private vh = window.innerHeight;
  private disposed = false;

  constructor(canvas: HTMLCanvasElement, assets: TobleroneAssetBundle) {
    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !this.isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.setClearColor(0x000000, 0);

    this.scene = new THREE.Scene();

    // Realistic softbox studio reflection environment
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRenderTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    pmrem.dispose();

    // Photographic 3-point Swiss studio lighting rig (warm directional key + soft alpine fill + warm rim)
    const hemi = new THREE.HemisphereLight(0xfff9f0, 0xb8b2c4, 0.78);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff6e5, 1.32);
    key.position.set(-0.7, 0.95, 1.55);
    this.scene.add(key);

    const fill = new THREE.DirectionalLight(0xdce6f5, 0.36);
    fill.position.set(1.1, 0.25, 0.85);
    this.scene.add(fill);

    const rim = new THREE.DirectionalLight(0xffe1a8, 0.42);
    rim.position.set(0.9, -0.4, -1.1);
    this.scene.add(rim);

    this.camera = new THREE.PerspectiveCamera(35, this.vw / Math.max(1, this.vh), 10, 10000);
    this.updateCamera();

    const maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());

    // Data maps stay in linear space (NoColorSpace)
    this.paperBumpTex = new THREE.CanvasTexture(assets.paperBumpCanvas);
    this.paperBumpTex.anisotropy = maxAniso;

    this.chocBumpTex = new THREE.CanvasTexture(assets.chocBumpCanvas);
    this.chocBumpTex.wrapS = THREE.RepeatWrapping;
    this.chocBumpTex.wrapT = THREE.RepeatWrapping;
    this.chocBumpTex.repeat.set(2, 2);

    this.textures = assets.flavours.map((set, idx) => {
      const mkColorTex = (c: HTMLCanvasElement) => {
        const t = new THREE.CanvasTexture(c);
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = maxAniso;
        t.needsUpdate = true;
        return t;
      };
      const mkBumpTex = (c: HTMLCanvasElement) => {
        const t = new THREE.CanvasTexture(c);
        t.anisotropy = maxAniso;
        t.needsUpdate = true;
        return t;
      };
      const flav = TOBLERONE_FLAVOURS[idx];
      return {
        front: mkColorTex(set.frontCanvas),
        frontBump: mkBumpTex(set.frontBumpCanvas),
        nutrition: mkColorTex(set.nutritionCanvas),
        heritage: mkColorTex(set.heritageCanvas),
        cap: mkColorTex(set.capCanvas),
        chocColor: new THREE.Color(flav.chocColor),
        edgeColor: new THREE.Color(flav.boxDeep),
      };
    });

    this.shadowTex = createContactShadowTexture();

    // True equilateral triangular prism geometry (face width = 1.0, height = BAR_ASPECT)
    const r = 1 / (2 * Math.sqrt(3));
    const R = 1 / Math.sqrt(3);
    const v0: [number, number] = [-0.5, r];
    const v1: [number, number] = [0.5, r];
    const v2: [number, number] = [0, -R];

    const frontGeo = createQuadGeometry(v0[0], v0[1], v1[0], v1[1], BAR_ASPECT);
    const nutritionGeo = createQuadGeometry(v2[0], v2[1], v0[0], v0[1], BAR_ASPECT);
    const heritageGeo = createQuadGeometry(v1[0], v1[1], v2[0], v2[1], BAR_ASPECT);

    const bottomCapGeo = createTriangleCapGeometry(v0, v1, v2, -BAR_ASPECT / 2, false);
    const topCapGeo = createTriangleCapGeometry(
      [v0[0], v0[1] + R],
      [v1[0], v1[1] + R],
      [v2[0], v2[1] + R],
      0,
      true,
    );

    // Subtle folded cardboard beveled corner creases (matching real carton edges, not thick toy tubes)
    const edgeGeo = new THREE.CylinderGeometry(0.01, 0.01, BAR_ASPECT + 0.004, 6);
    const hitGeo = new THREE.CylinderGeometry(R * 1.06, R * 1.06, BAR_ASPECT, 3);
    hitGeo.rotateY(Math.PI);

    const shadowGeo = new THREE.PlaneGeometry(1.36, 1.08 * BAR_ASPECT);
    const peakGeo = buildInnerChocolatePeakGeometry();
    const foilWrapGeo = new THREE.CylinderGeometry(0.41, 0.41, BAR_ASPECT * 0.36, 3);
    foilWrapGeo.rotateY(Math.PI);

    this.sharedGeos.push(
      frontGeo,
      nutritionGeo,
      heritageGeo,
      bottomCapGeo,
      topCapGeo,
      edgeGeo,
      hitGeo,
      shadowGeo,
      peakGeo,
      foilWrapGeo,
    );

    const createBarInstance = (withInnerPeaks: boolean): BarInstance => {
      const group = new THREE.Group();
      group.rotation.order = 'ZYX';

      const initTex = this.textures[0];

      // Authentic satin-matte Swiss printed cardstock with physical embossed logo bump!
      const frontMat = new THREE.MeshPhysicalMaterial({
        map: initTex.front,
        bumpMap: initTex.frontBump,
        bumpScale: 0.014,
        transparent: true,
        roughness: 0.56,
        metalness: 0.03,
        clearcoat: 0.18,
        clearcoatRoughness: 0.42,
        envMapIntensity: 0.38,
      });

      const nutritionMat = new THREE.MeshPhysicalMaterial({
        map: initTex.nutrition,
        bumpMap: this.paperBumpTex,
        bumpScale: 0.007,
        transparent: true,
        roughness: 0.62,
        metalness: 0.02,
        clearcoat: 0.12,
        clearcoatRoughness: 0.48,
        envMapIntensity: 0.32,
      });

      const heritageMat = new THREE.MeshPhysicalMaterial({
        map: initTex.heritage,
        bumpMap: this.paperBumpTex,
        bumpScale: 0.008,
        transparent: true,
        roughness: 0.58,
        metalness: 0.03,
        clearcoat: 0.16,
        clearcoatRoughness: 0.44,
        envMapIntensity: 0.36,
      });

      const capMat = new THREE.MeshStandardMaterial({
        map: initTex.cap,
        bumpMap: this.paperBumpTex,
        bumpScale: 0.006,
        transparent: true,
        roughness: 0.68,
        metalness: 0.02,
        envMapIntensity: 0.28,
      });

      const edgeMat = new THREE.MeshStandardMaterial({
        color: initTex.edgeColor,
        transparent: true,
        roughness: 0.52,
        metalness: 0.06,
        envMapIntensity: 0.32,
      });

      const frontMesh = new THREE.Mesh(frontGeo, frontMat);
      const nutMesh = new THREE.Mesh(nutritionGeo, nutritionMat);
      const herMesh = new THREE.Mesh(heritageGeo, heritageMat);
      const bottomCap = new THREE.Mesh(bottomCapGeo, capMat);
      group.add(frontMesh, nutMesh, herMesh, bottomCap);

      // Subtle folded cardboard corners
      const corners: [number, number][] = [v0, v1, v2];
      for (const [cx, cz] of corners) {
        const rib = new THREE.Mesh(edgeGeo, edgeMat);
        rib.position.set(cx * 0.996, 0, cz * 0.996);
        group.add(rib);
      }

      // Hinged top triangular flap
      const topLidPivot = new THREE.Group();
      topLidPivot.position.set(0, BAR_ASPECT / 2, -R);
      const topCapMesh = new THREE.Mesh(topCapGeo, capMat);
      topLidPivot.add(topCapMesh);
      group.add(topLidPivot);

      const hitMesh = new THREE.Mesh(
        hitGeo,
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      hitMesh.userData.barRef = null;
      group.add(hitMesh);

      let innerBarGroup: THREE.Group | undefined;
      let chocMat: THREE.MeshPhysicalMaterial | undefined;

      if (withInnerPeaks) {
        innerBarGroup = new THREE.Group();
        innerBarGroup.visible = false;

        // Tempered real Swiss chocolate PBR surface with micro-bump & subtle cocoa-butter satin sheen
        chocMat = new THREE.MeshPhysicalMaterial({
          color: initTex.chocColor,
          bumpMap: this.chocBumpTex,
          bumpScale: 0.012,
          roughness: 0.34,
          metalness: 0.02,
          clearcoat: 0.28,
          clearcoatRoughness: 0.32,
          envMapIntensity: 0.48,
        });

        // Crinkled metallic inner aluminum-gold protective foil sleeve
        const foilMat = new THREE.MeshStandardMaterial({
          color: 0xe6c873,
          bumpMap: this.paperBumpTex,
          bumpScale: 0.015,
          roughness: 0.26,
          metalness: 0.84,
          envMapIntensity: 0.95,
        });

        for (let p = 0; p < 6; p++) {
          const peakMesh = new THREE.Mesh(peakGeo, chocMat);
          peakMesh.position.set(0, BAR_ASPECT * 0.39 - p * 0.215, 0);
          peakMesh.scale.set(1 - p * 0.012, 1, 1 - p * 0.012);
          innerBarGroup.add(peakMesh);
        }

        const foilCollar = new THREE.Mesh(foilWrapGeo, foilMat);
        foilCollar.position.set(0, BAR_ASPECT * 0.39 - 1.42, 0);
        innerBarGroup.add(foilCollar);

        group.add(innerBarGroup);
      }

      const shadowMat = new THREE.MeshBasicMaterial({
        map: this.shadowTex,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
      });
      const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
      shadowMesh.renderOrder = -1;

      group.visible = false;
      shadowMesh.visible = false;

      this.scene.add(shadowMesh);
      this.scene.add(group);

      const inst: BarInstance = {
        group,
        hitMesh,
        frontMat,
        nutritionMat,
        heritageMat,
        capMat,
        edgeMat,
        shadowMesh,
        shadowMat,
        topLidPivot,
        innerBarGroup,
        chocMat,
        flavourIndex: 0,
        slotOffset: 0,
      };
      hitMesh.userData.barRef = inst;
      return inst;
    };

    for (let i = 0; i < 11; i++) {
      this.pool.push(createBarInstance(false));
    }
    this.traveller = createBarInstance(true);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    canvas.addEventListener('webglcontextlost', this.handleContextLost, false);
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
  };

  public resize(vw: number, vh: number) {
    this.vw = Math.max(1, vw);
    this.vh = Math.max(1, vh);
    const dprCap = this.isSoftwareGl ? 1 : this.vw < 820 ? 1.75 : 2;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
    this.renderer.setSize(this.vw, this.vh, false);
    this.updateCamera();
  }

  private updateCamera() {
    const scaleK = Math.min(this.vw / 1440, this.vh / 900);
    const D = Math.max(1000, Math.min(2200, 1500 * scaleK));
    this.camera.aspect = this.vw / this.vh;
    this.camera.fov = (2 * Math.atan((this.vh / 2) / D) * 180) / Math.PI;
    this.camera.near = 10;
    this.camera.far = 4 * D;
    this.camera.position.set(0, 0, D);
    this.camera.updateProjectionMatrix();
  }

  private setBarFlavour(inst: BarInstance, flavourIndex: number) {
    const n = TOBLERONE_FLAVOURS.length;
    const idx = ((flavourIndex % n) + n) % n;
    if (inst.flavourIndex === idx) return;
    inst.flavourIndex = idx;
    const tex = this.textures[idx];
    inst.frontMat.map = tex.front;
    inst.frontMat.bumpMap = tex.frontBump;
    inst.nutritionMat.map = tex.nutrition;
    inst.heritageMat.map = tex.heritage;
    inst.capMat.map = tex.cap;
    inst.edgeMat.color.copy(tex.edgeColor);
    if (inst.chocMat) {
      inst.chocMat.color.copy(tex.chocColor);
    }
  }

  private applyBarState(
    inst: BarInstance,
    state: BarScreenState | null,
    flavourIndex: number,
    slotOffset: number,
  ) {
    if (!state || state.op <= 0.01) {
      inst.group.visible = false;
      inst.shadowMesh.visible = false;
      return;
    }

    this.setBarFlavour(inst, flavourIndex);
    inst.slotOffset = slotOffset;

    const sx = state.sx ?? 1;
    const sy = state.sy ?? 1;
    const shadowFactor = state.shadow ?? 1;
    const unitScale = state.h / BAR_ASPECT;

    const wx = state.x - this.vw / 2;
    const wy = this.vh / 2 - state.y;
    const wz = state.z;

    inst.group.visible = true;
    inst.group.position.set(wx, wy, wz);
    inst.group.scale.set(unitScale * sx, unitScale * sy, unitScale);
    inst.group.rotation.set(
      (state.rx * Math.PI) / 180,
      (state.ry * Math.PI) / 180,
      (-state.rz * Math.PI) / 180,
    );

    const op = Math.max(0, Math.min(1, state.op));
    inst.frontMat.opacity = op;
    inst.nutritionMat.opacity = op;
    inst.heritageMat.opacity = op;
    inst.capMat.opacity = op;
    inst.edgeMat.opacity = op;

    if (inst.topLidPivot && inst.innerBarGroup) {
      const peek = Math.max(0, Math.min(1, state.peek ?? 0));
      inst.topLidPivot.rotation.x = -peek * 1.44;
      if (peek > 0.02) {
        inst.innerBarGroup.visible = true;
        inst.innerBarGroup.position.y = 0.02 + peek * 0.56;
      } else {
        inst.innerBarGroup.visible = false;
      }
    }

    const sOp = 0.52 * op * shadowFactor;
    if (sOp > 0.01) {
      inst.shadowMesh.visible = true;
      inst.shadowMesh.position.set(wx, wy - state.h * 0.045, wz - state.h * 0.34);
      inst.shadowMesh.rotation.set(0, 0, (-state.rz * Math.PI) / 180);
      const ryRad = (state.ry * Math.PI) / 180;
      const widthMod = 0.7 + 0.3 * Math.abs(Math.cos(ryRad * 1.5));
      inst.shadowMesh.scale.set(unitScale * sx * widthMod, unitScale * sy, 1);
      inst.shadowMat.opacity = sOp;
    } else {
      inst.shadowMesh.visible = false;
    }
  }

  public updatePoolBar(
    poolIdx: number,
    state: BarScreenState | null,
    flavourIndex: number,
    slotOffset: number,
  ) {
    const inst = this.pool[poolIdx];
    if (!inst) return;
    this.applyBarState(inst, state, flavourIndex, slotOffset);
  }

  public updateTraveller(state: BarScreenState | null, flavourIndex: number, slotOffset: number) {
    this.applyBarState(this.traveller, state, flavourIndex, slotOffset);
  }

  public raycastBar(
    clientX: number,
    clientY: number,
  ): { kind: 'traveller' | 'pool'; slotOffset: number } | null {
    this.ndc.set((clientX / this.vw) * 2 - 1, -(clientY / this.vh) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.camera);

    const targets: THREE.Object3D[] = [];
    if (this.traveller.group.visible) targets.push(this.traveller.hitMesh);
    for (const p of this.pool) {
      if (p.group.visible) targets.push(p.hitMesh);
    }
    if (targets.length === 0) return null;

    const hits = this.raycaster.intersectObjects(targets, false);
    if (hits.length === 0) return null;

    const hitObj = hits[0].object;
    const barRef = hitObj.userData.barRef as BarInstance | null;
    if (!barRef) return null;

    return {
      kind: barRef === this.traveller ? 'traveller' : 'pool',
      slotOffset: barRef.slotOffset,
    };
  }

  public render() {
    if (this.disposed) return;
    this.renderer.render(this.scene, this.camera);
  }

  public afterDraw(cb: () => void): number {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      return window.setTimeout(cb, 80);
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    let timer = 0;
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (status === gl.UNSIGNALED) {
        timer = window.setTimeout(poll, 6);
      } else {
        if (sync) gl.deleteSync(sync);
        timer = window.setTimeout(cb, 80);
      }
    };
    timer = window.setTimeout(poll, 6);
    return timer;
  }

  public dispose() {
    this.disposed = true;
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);

    const disposeInst = (inst: BarInstance) => {
      inst.frontMat.dispose();
      inst.nutritionMat.dispose();
      inst.heritageMat.dispose();
      inst.capMat.dispose();
      inst.edgeMat.dispose();
      inst.shadowMat.dispose();
      inst.chocMat?.dispose();
    };
    this.pool.forEach(disposeInst);
    disposeInst(this.traveller);

    this.sharedGeos.forEach((g) => g.dispose());
    this.textures.forEach((t) => {
      t.front.dispose();
      t.frontBump.dispose();
      t.nutrition.dispose();
      t.heritage.dispose();
      t.cap.dispose();
    });
    this.paperBumpTex.dispose();
    this.chocBumpTex.dispose();
    this.shadowTex.dispose();
    this.envRenderTarget.dispose();
    this.renderer.dispose();
  }
}
