import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import type { PlantId } from '../data/plants'

/* ---------- küçük yardımcılar ---------- */

function clamp(v: number, min = 0, max = 1) {
  return Math.min(max, Math.max(min, v))
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t
}

function smooth(t: number) {
  return t * t * (3 - 2 * t)
}

/** Tekrarlanabilir sözde rastgele sayı. */
function rnd(seed: number) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

function makeRadialTexture() {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
    g.addColorStop(0, 'rgba(255,255,255,1)')
    g.addColorStop(0.65, 'rgba(255,255,255,0.9)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, size, size)
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function leafGeometry(length: number, width: number, curl = 0.35) {
  const shape = new THREE.Shape()
  shape.moveTo(0, 0)
  shape.bezierCurveTo(width, length * 0.16, width * 0.92, length * 0.7, 0, length)
  shape.bezierCurveTo(-width * 0.92, length * 0.7, -width, length * 0.16, 0, 0)
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.018,
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: 0.012,
    bevelThickness: 0.008,
    curveSegments: 10,
  })
  geo.translate(0, 0, -0.009)
  // Yaprak ucu yerel +Z yönüne baksın; eklendiği noktadan dışarı doğru uzansın.
  geo.rotateX(Math.PI / 2)
  if (curl !== 0) {
    const pos = geo.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      pos.setY(i, pos.getY(i) + Math.abs(x) * curl + Math.abs(pos.getZ(i)) * curl * 0.25)
    }
    geo.computeVertexNormals()
  }
  return geo
}

/** XY düzleminde, tabandan uca doğru uzanan yassı taç yaprağı. */
function petalGeometry(length: number, width: number) {
  const shape = new THREE.Shape()
  shape.moveTo(0, 0)
  shape.bezierCurveTo(width, length * 0.22, width * 0.85, length * 0.78, 0, length)
  shape.bezierCurveTo(-width * 0.85, length * 0.78, -width, length * 0.22, 0, 0)
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.012,
    bevelEnabled: true,
    bevelSegments: 1,
    bevelSize: 0.008,
    bevelThickness: 0.006,
    curveSegments: 12,
  })
  geo.translate(0, 0, -0.006)
  return geo
}

interface LeafOptions {
  y: number
  angle: number
  length: number
  width: number
  tilt?: number
  color?: number
  x?: number
  z?: number
  curl?: number
  /** Bileşik yaprak: 3 = fasulye üçlüsü, 5 = domates tüysü yaprağı. */
  leaflets?: 0 | 3 | 5
}

/** Bileşik yaprak yerleşimleri: [rachis üzerindeki konum (0-1), yan açı, boy ölçeği]. */
const TRIFOLIATE_LAYOUT: [number, number, number][] = [
  [0.72, -1.05, 0.86],
  [0.72, 1.05, 0.86],
  [0.95, 0, 1],
]

const PINNATE_LAYOUT: [number, number, number][] = [
  [0.26, -1.28, 0.72],
  [0.26, 1.28, 0.72],
  [0.54, -1.02, 0.85],
  [0.54, 1.02, 0.85],
  [0.94, 0, 1],
]

/* ---------- sahne ---------- */

interface Particle {
  mesh: THREE.Mesh
  velocity: THREE.Vector3
  landed: boolean
  life: number
}

interface Ripple {
  mesh: THREE.Mesh
  life: number
}

type PourKind = 'water' | 'fertilizer'

export class PlantScene {
  private container: HTMLElement
  private renderer: THREE.WebGLRenderer
  private scene: THREE.Scene
  private camera: THREE.PerspectiveCamera
  private controls: OrbitControls
  private timer = new THREE.Timer()
  private raf = 0
  private observer: ResizeObserver
  private disposed = false

  private plantAnchor = new THREE.Group()
  private swayGroup = new THREE.Group()
  private plantTop = new THREE.Group()
  private rootsGroup = new THREE.Group()

  private soilMaterial!: THREE.MeshStandardMaterial
  private soilSurfaceMaterial!: THREE.MeshStandardMaterial
  private leafMaterials: { mat: THREE.MeshStandardMaterial; base: THREE.Color }[] = []

  private leafMat!: THREE.MeshStandardMaterial
  private leafLightMat!: THREE.MeshStandardMaterial
  private leafDarkMat!: THREE.MeshStandardMaterial
  private stemMat!: THREE.MeshStandardMaterial
  private rootMat!: THREE.MeshStandardMaterial

  private plantId: PlantId | null = null
  private stage = -1
  /** İlk yerleşimde kamera animasyonsuz konumlanır. */
  private firstFrame = true
  private progress = 0
  private health = 100
  private appear = 1
  private soilTargetOpacity = 0.94
  private autoFrame = true
  private frameDistance = 4.5
  private frameTargetY = 1.42
  /** Sıfırlama sırasında hedeflenen bakış yönü; null ise mevcut yön korunur. */
  private frameDir: THREE.Vector3 | null = null
  /** Dar (dikey) ekranlarda kadrajı yukarı kaydırıp biraz uzaklaş. */
  private narrowFrame = false
  /** Hareket azaltma tercihi açıksa salınım ve parçacıklar sakinleşir. */
  private calm = false

  private can!: THREE.Group
  private sack!: THREE.Group
  private pourPoint = new THREE.Object3D()
  private sackPoint = new THREE.Object3D()
  private pour: { kind: PourKind; time: number; spawnTimer: number } | null = null

  private particles: Particle[] = []
  private ripples: Ripple[] = []
  private dropletGeometry = new THREE.SphereGeometry(0.038, 8, 6)
  private dropletMaterial = new THREE.MeshStandardMaterial({
    color: 0x7cc9ef,
    roughness: 0.05,
    metalness: 0.1,
    transparent: true,
    opacity: 0.9,
  })
  private pelletGeometry = new THREE.IcosahedronGeometry(0.032, 0)
  private pelletMaterial = new THREE.MeshStandardMaterial({
    color: 0x7a5233,
    roughness: 1,
  })
  private rippleGeometry = new THREE.RingGeometry(0.05, 0.08, 24)

  private pollen?: THREE.Points

  constructor(container: HTMLElement) {
    this.container = container
    this.calm =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.setSize(container.clientWidth, container.clientHeight)
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.05
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.domElement.style.display = 'block'
    this.renderer.domElement.style.width = '100%'
    this.renderer.domElement.style.height = '100%'
    this.renderer.domElement.setAttribute('role', 'img')
    this.renderer.domElement.setAttribute(
      'aria-label',
      '3D bitki sahnesi: saksıdaki bitkiyi sürükleyerek döndürebilirsin.',
    )
    container.appendChild(this.renderer.domElement)

    this.scene = new THREE.Scene()

    this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 60)
    this.camera.position.set(2.55, 2.75, 3.9)

    this.controls = new OrbitControls(this.camera, this.renderer.domElement)
    this.controls.target.set(0, 1.42, 0)
    this.controls.enableDamping = true
    this.controls.dampingFactor = 0.075
    this.controls.enablePan = false
    this.controls.minDistance = 2.8
    this.controls.maxDistance = 8.6
    this.controls.minPolarAngle = 0.55
    this.controls.maxPolarAngle = 1.48
    this.controls.rotateSpeed = 0.65
    this.controls.zoomSpeed = 0.7
    // Yatay sürükleme döndürür, dikey hareket sayfayı kaydırır (tablet/mobil).
    this.renderer.domElement.style.touchAction = 'pan-y'
    this.controls.addEventListener('start', this.onUserInteract)
    this.controls.update()

    this.setupLights()
    this.setupMaterials()
    this.buildBase()
    this.buildTools()
    this.setupPollen()

    // Bitki toprağın hemen üstünde oturur (toprak yüzeyi soilTopY'de).
    this.plantAnchor.position.y = 1.343
    this.swayGroup.add(this.plantTop)
    this.plantAnchor.add(this.swayGroup)
    this.plantAnchor.add(this.rootsGroup)
    this.scene.add(this.plantAnchor)

    this.observer = new ResizeObserver(() => this.resize())
    this.observer.observe(container)
    this.resize()

    this.timer.connect(document)
    this.animate()
  }

  /* ---------- kurulum ---------- */

  private setupLights() {
    const hemi = new THREE.HemisphereLight(0xfffaf0, 0xbfd4b2, 1.35)
    this.scene.add(hemi)

    const key = new THREE.DirectionalLight(0xfff2d8, 2.5)
    key.position.set(4.2, 7.5, 5.2)
    key.castShadow = true
    key.shadow.mapSize.set(2048, 2048)
    key.shadow.camera.left = -4
    key.shadow.camera.right = 4
    key.shadow.camera.top = 5
    key.shadow.camera.bottom = -2
    key.shadow.camera.near = 1
    key.shadow.camera.far = 20
    key.shadow.bias = -0.0006
    key.shadow.normalBias = 0.02
    key.shadow.radius = 4
    this.scene.add(key)

    const fill = new THREE.DirectionalLight(0xd9ecff, 0.9)
    fill.position.set(-5, 3.4, -1.5)
    this.scene.add(fill)

    const warm = new THREE.PointLight(0xffd9a0, 12, 12, 2)
    warm.position.set(-1.5, 3.2, 2.6)
    this.scene.add(warm)
  }

  private setupMaterials() {
    this.leafMat = new THREE.MeshStandardMaterial({
      color: 0x5aa84f,
      roughness: 0.62,
      metalness: 0,
      side: THREE.DoubleSide,
    })
    this.leafLightMat = new THREE.MeshStandardMaterial({
      color: 0x74c163,
      roughness: 0.6,
      side: THREE.DoubleSide,
    })
    this.leafDarkMat = new THREE.MeshStandardMaterial({
      color: 0x438f42,
      roughness: 0.65,
      side: THREE.DoubleSide,
    })
    this.stemMat = new THREE.MeshStandardMaterial({ color: 0x4f9840, roughness: 0.7 })
    this.rootMat = new THREE.MeshStandardMaterial({ color: 0xf1e3bf, roughness: 0.85 })

    for (const mat of [this.leafMat, this.leafLightMat, this.leafDarkMat]) {
      this.leafMaterials.push({ mat, base: mat.color.clone() })
    }

    this.soilMaterial = new THREE.MeshStandardMaterial({
      color: 0x6d4c34,
      roughness: 1,
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
    })

    this.soilSurfaceMaterial = new THREE.MeshStandardMaterial({
      color: 0x5d422e,
      roughness: 1,
    })
  }

  private buildBase() {
    // zemin pedi
    const pad = new THREE.Mesh(
      new THREE.CircleGeometry(3.1, 64),
      new THREE.MeshStandardMaterial({
        color: 0xf1e8d3,
        roughness: 1,
        transparent: true,
        opacity: 0.95,
        alphaMap: makeRadialTexture(),
        depthWrite: false,
      }),
    )
    pad.rotation.x = -Math.PI / 2
    pad.position.y = 0.001
    pad.receiveShadow = true
    this.scene.add(pad)

    // tabak
    const saucer = new THREE.Mesh(
      new THREE.CylinderGeometry(1.3, 1.38, 0.15, 72),
      new THREE.MeshStandardMaterial({ color: 0xc98a6b, roughness: 0.9 }),
    )
    saucer.position.y = 0.075
    saucer.castShadow = true
    saucer.receiveShadow = true
    this.scene.add(saucer)

    const saucerRim = new THREE.Mesh(
      new THREE.CylinderGeometry(1.38, 1.33, 0.06, 72),
      new THREE.MeshStandardMaterial({ color: 0xd69b7b, roughness: 0.85 }),
    )
    saucerRim.position.y = 0.16
    saucerRim.receiveShadow = true
    this.scene.add(saucerRim)

    // kesitli saksı: ön yüz açık, kökler görünsün
    const start = Math.PI * 0.556
    const length = (Math.PI * 4) / 3
    const profile = [
      new THREE.Vector2(0.03, 0.14),
      new THREE.Vector2(0.64, 0.14),
      new THREE.Vector2(0.67, 0.2),
      new THREE.Vector2(0.66, 0.34),
      new THREE.Vector2(0.75, 0.78),
      new THREE.Vector2(0.88, 1.12),
      new THREE.Vector2(0.96, 1.25),
      new THREE.Vector2(1.0, 1.31),
      new THREE.Vector2(0.965, 1.36),
      new THREE.Vector2(0.91, 1.345),
      new THREE.Vector2(0.885, 1.3),
    ]
    const pot = new THREE.Mesh(
      new THREE.LatheGeometry(profile, 72, start, length),
      new THREE.MeshStandardMaterial({
        color: 0xd07a58,
        roughness: 0.82,
        side: THREE.DoubleSide,
      }),
    )
    pot.castShadow = true
    pot.receiveShadow = true
    this.scene.add(pot)

    // tam çember ağız kenarı: kesit hissi temiz kalsın
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.978, 0.03, 12, 96),
      new THREE.MeshStandardMaterial({ color: 0xe08f6c, roughness: 0.75 }),
    )
    rim.rotation.x = Math.PI / 2
    rim.position.y = 1.355
    rim.castShadow = true
    this.scene.add(rim)

    // dekoratif açık renk bant
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.874, 0.855, 0.08, 72, 1, true, start, length),
      new THREE.MeshStandardMaterial({
        color: 0xf7dfc4,
        roughness: 0.9,
        side: THREE.DoubleSide,
      }),
    )
    band.position.y = 1.0
    this.scene.add(band)

    /*
     * Toprak: saksının iç yüzeyini takip eden, kesiti düz kapatılmış bir dolgu.
     * Saksı profili en üstte (0.885, 1.30) noktasında biter; toprak da orada
     * duvarın hemen içinde durur ve ağız halkasının (y ≈ 1.355) altına kadar
     * yükselir. Böylece üstte ne boşluk ne de dışa taşma olur.
     *
     *   saksı (r, y) → toprak (r, y)
     *   (0.67, 0.20) → (0.659, 0.20)
     *   (0.66, 0.34) → (0.649, 0.34)
     *   (0.75, 0.78) → (0.739, 0.78)
     *   (0.88, 1.12) → (0.869, 1.12)
     *   (0.885, 1.30) → (0.874, 1.32)
     */
    const soilProfile: [number, number][] = [
      [0, 0.2],
      [0.659, 0.2],
      [0.649, 0.34],
      [0.739, 0.78],
      [0.869, 1.12],
      [0.872, 1.25],
      [0.874, 1.32],
      // ağız halkasının hemen altında, hafifçe içe kıvrılan toprak sırtı
      [0.869, 1.338],
      [0.86, 1.344],
    ]
    const soilTopY = 1.344
    const soilTopR = 0.869
    // Kesit yüzeyleri saksının kesit düzlemleriyle tam aynı açıda olmalı;
    // böylece ne çentik kalır ne de toprak saksı duvarının dışına taşar.
    const soilStart = start
    const soilLength = length

    const soil = new THREE.Mesh(
      new THREE.LatheGeometry(
        soilProfile.map(([r, y]) => new THREE.Vector2(r, y)),
        96,
        soilStart,
        soilLength,
      ),
      this.soilMaterial,
    )
    soil.receiveShadow = true
    soil.renderOrder = 2
    this.scene.add(soil)

    // Kesit yüzleri: toprağın iki açık ucunu kapatan düzlemler (kökler görünürken de okunur kalır).
    const soilFace = new THREE.Shape()
    soilFace.moveTo(soilProfile[0][0], soilProfile[0][1])
    for (const [r, y] of soilProfile.slice(1)) soilFace.lineTo(r, y)
    soilFace.lineTo(0, soilTopY)
    soilFace.closePath()
    const soilFaceGeo = new THREE.ShapeGeometry(soilFace, 24)
    for (const phi of [soilStart, soilStart + soilLength]) {
      const face = new THREE.Mesh(soilFaceGeo, this.soilMaterial)
      // Şekil XY düzleminde (x = yarıçap, y = yükseklik). LatheGeometry φ açısında
      // (sin φ, y, cos φ) noktası üretir; yani geometrik yön 90° − φ'dir. Y ekseni
      // etrafında φ − 90° döndürmek şeklin x eksenini o yöne getirir.
      face.rotation.y = phi - Math.PI / 2
      face.renderOrder = 2
      face.receiveShadow = true
      this.scene.add(face)
    }

    /*
     * Toprak yüzeyi: tam daire. Gövde kesitli kalır (kökler yandan görünür),
     * ama üst yüzey 360° kapanır; böylece kesit açıklığından bakıldığında
     * gökyüzü/arka plan görünmez ve ağız ile toprak arasında boşluk kalmaz.
     */
    const surface = new THREE.Mesh(
      new THREE.CircleGeometry(soilTopR, 96),
      this.soilSurfaceMaterial,
    )
    surface.rotation.x = -Math.PI / 2
    surface.position.y = soilTopY
    surface.receiveShadow = true
    surface.renderOrder = 2
    this.scene.add(surface)

    // toprak yumruları ve çakıllar: yüzey tam daire olduğu için her yöne dağılabilir
    const lumpMat = new THREE.MeshStandardMaterial({ color: 0x543a29, roughness: 1 })
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + rnd(i + 11) * 0.35
      const r = 0.32 + rnd(i + 3) * 0.46
      const lump = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.05 + rnd(i) * 0.045, 0),
        lumpMat,
      )
      lump.position.set(Math.cos(a) * r, 1.353, Math.sin(a) * r)
      lump.scale.y = 0.55
      lump.rotation.set(rnd(i) * 3, rnd(i + 9) * 3, 0)
      this.scene.add(lump)
    }
    const pebbleMat = new THREE.MeshStandardMaterial({ color: 0x9a8a72, roughness: 0.9 })
    for (let i = 0; i < 5; i++) {
      const a = rnd(i + 20) * Math.PI * 2
      const r = 0.48 + rnd(i + 40) * 0.32
      const pebble = new THREE.Mesh(new THREE.DodecahedronGeometry(0.045, 0), pebbleMat)
      pebble.position.set(Math.cos(a) * r, 1.357, Math.sin(a) * r)
      pebble.scale.set(1, 0.7, 1.2)
      this.scene.add(pebble)
    }

    // yumuşak gölge zemini
    const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.ShadowMaterial())
    shadowPlane.rotation.x = -Math.PI / 2
    shadowPlane.position.y = 0.004
    shadowPlane.receiveShadow = true
    this.scene.add(shadowPlane)
  }

  private buildTools() {
    // sulama kabı
    this.can = new THREE.Group()
    const canBodyMat = new THREE.MeshStandardMaterial({ color: 0x7cc9a6, roughness: 0.55 })
    const canDarkMat = new THREE.MeshStandardMaterial({ color: 0x4f9b7b, roughness: 0.6 })
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.23, 0.32, 24), canBodyMat)
    body.castShadow = true
    this.can.add(body)
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.05, 24), canDarkMat)
    lid.position.y = 0.175
    this.can.add(lid)
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.06, 0.48, 16), canBodyMat)
    spout.position.set(-0.32, 0.05, 0)
    spout.rotation.z = 1.1
    spout.castShadow = true
    this.can.add(spout)
    const spoutTip = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.035, 0.1, 16), canDarkMat)
    spoutTip.position.set(-0.52, 0.15, 0)
    spoutTip.rotation.z = 1.1
    this.can.add(spoutTip)
    const handle = new THREE.Mesh(
      new THREE.TorusGeometry(0.145, 0.028, 8, 24, Math.PI),
      canDarkMat,
    )
    handle.position.set(0.2, 0.06, 0)
    handle.rotation.set(Math.PI / 2, 0, Math.PI / 2)
    this.can.add(handle)
    const spoutCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.07, 0.02, 16),
      canDarkMat,
    )
    spoutCap.position.set(-0.57, 0.21, 0)
    spoutCap.rotation.z = 1.1
    this.can.add(spoutCap)
    this.pourPoint.position.set(-0.62, 0.26, 0)
    this.can.add(this.pourPoint)
    this.can.scale.setScalar(0.85)
    this.can.visible = false
    this.scene.add(this.can)

    // gübre şişesi (çocuklar için sevimli bir serpme kabı)
    this.sack = new THREE.Group()
    const bottleMat = new THREE.MeshStandardMaterial({ color: 0xe0b464, roughness: 0.55 })
    const bottleDark = new THREE.MeshStandardMaterial({ color: 0x8f6a33, roughness: 0.7 })
    const capMat = new THREE.MeshStandardMaterial({ color: 0x6fa34b, roughness: 0.6 })
    const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.185, 0.34, 22), bottleMat)
    bottle.position.y = 0.03
    bottle.castShadow = true
    this.sack.add(bottle)
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), bottleMat)
    shoulder.position.y = 0.2
    this.sack.add(shoulder)
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.11, 18), bottleDark)
    neck.position.y = 0.29
    this.sack.add(neck)
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.09, 0.09, 18), capMat)
    cap.position.y = 0.37
    cap.castShadow = true
    this.sack.add(cap)
    // serpme delikleri
    const holeMat = new THREE.MeshStandardMaterial({ color: 0x40592f, roughness: 0.9 })
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2
      const hole = new THREE.Mesh(new THREE.CircleGeometry(0.016, 8), holeMat)
      hole.rotation.x = -Math.PI / 2
      hole.position.set(Math.cos(a) * 0.05, 0.416, Math.sin(a) * 0.05)
      this.sack.add(hole)
    }
    // etiket
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.184, 0.184, 0.13, 24, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x6fa34b, roughness: 0.8, side: THREE.DoubleSide }),
    )
    band.position.y = 0.02
    this.sack.add(band)
    const labelLeaf = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xf2fbdf, roughness: 0.85 }),
    )
    labelLeaf.scale.set(1, 0.6, 0.18)
    labelLeaf.position.set(0, 0.02, 0.181)
    labelLeaf.rotation.z = 0.4
    this.sack.add(labelLeaf)
    this.sackPoint.position.set(0, 0.44, 0)
    this.sack.add(this.sackPoint)
    this.sack.scale.setScalar(1)
    this.sack.visible = false
    this.scene.add(this.sack)
  }

  private setupPollen() {
    const count = 26
    const positions = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      const a = rnd(i + 1) * Math.PI * 2
      const r = 1.2 + rnd(i + 30) * 1.9
      positions[i * 3] = Math.cos(a) * r
      positions[i * 3 + 1] = 0.9 + rnd(i + 60) * 2.1
      positions[i * 3 + 2] = Math.sin(a) * r * 0.6
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    const mat = new THREE.PointsMaterial({
      color: 0xffd98a,
      size: 0.065,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      map: makeRadialTexture(),
    })
    this.pollen = new THREE.Points(geo, mat)
    this.scene.add(this.pollen)
  }

  /* ---------- kamusal API ---------- */

  setPlant(plantId: PlantId | null, stage: number, progress: number) {
    this.progress = progress
    if (plantId === this.plantId && stage === this.stage) return
    const stageChanged = stage !== this.stage
    this.plantId = plantId
    this.stage = stage
    this.rebuild()
    this.appear = 0.15
    if (stageChanged) {
      this.frameDistance = 4.45 + stage * 0.13
      this.frameTargetY = 1.4 + stage * 0.1
      this.autoFrame = true
      if (this.firstFrame) {
        this.firstFrame = false
        this.applyFrame()
      }
    }
  }

  private onUserInteract = () => {
    this.autoFrame = false
    this.frameDir = null
  }

  /** Mevcut kadraj hedefini anında uygula (yumuşak geçiş olmadan). */
  private applyFrame() {
    const dir = this.frameDir
      ? this.frameDir.clone()
      : new THREE.Vector3(2.55, 2.75 - 1.42, 3.9).normalize()
    const targetY = this.frameTargetY + (this.narrowFrame ? 0.1 : 0)
    this.controls.target.set(0, targetY, 0)
    this.camera.position.copy(this.controls.target).addScaledVector(dir, this.desiredDistance())
    this.controls.update()
  }

  /** Kamerayı varsayılan açıya ve kadraja yumuşakça geri getir. */
  resetView() {
    this.frameDistance = 4.45 + this.stage * 0.13
    this.frameTargetY = 1.4 + this.stage * 0.1
    this.frameDir = new THREE.Vector3(2.55, 2.75 - 1.42, 3.9).normalize()
    this.autoFrame = true
  }

  setHealth(health: number) {
    if (Math.abs(health - this.health) < 0.5) return
    this.health = health
    const stress = clamp((82 - health) / 82, 0, 1) * 0.85
    const dry = new THREE.Color(0xbfa14b)
    for (const { mat, base } of this.leafMaterials) {
      mat.color.copy(base).lerp(dry, stress)
    }
    this.stemMat.color.set(0x4f9840).lerp(dry, stress * 0.45)
  }

  setRootsVisible(visible: boolean) {
    this.soilTargetOpacity = visible ? 0.08 : 0.94
  }

  water() {
    if (this.pour) return
    this.pour = { kind: 'water', time: 0, spawnTimer: 0 }
    this.can.visible = true
  }

  fertilize() {
    if (this.pour) return
    this.pour = { kind: 'fertilizer', time: 0, spawnTimer: 0 }
    this.sack.visible = true
  }

  dispose() {
    this.disposed = true
    cancelAnimationFrame(this.raf)
    this.observer.disconnect()
    this.controls.removeEventListener('start', this.onUserInteract)
    this.controls.dispose()
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
        obj.geometry?.dispose()
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
        for (const m of mats) {
          if (m instanceof THREE.Material) {
            const map = (m as THREE.MeshStandardMaterial).map
            map?.dispose()
            m.dispose()
          }
        }
      }
    })
    this.timer.dispose()
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }

  /* ---------- bitki inşası ---------- */

  private clearGroup(group: THREE.Group) {
    for (const child of [...group.children]) {
      group.remove(child)
      child.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose()
        }
      })
    }
  }

  private rebuild() {
    this.clearGroup(this.plantTop)
    this.clearGroup(this.rootsGroup)
    if (!this.plantId) return
    this.buildRoots(this.rootsGroup, this.stage)
    const top = this.buildTop(this.plantId, this.stage)
    const matureScale =
      this.plantId === 'sunflower' ? 1.18 : this.plantId === 'tomato' ? 1.5 : 1.45
    const grow = this.stage <= 1 ? 1.15 : this.stage === 2 ? 1.5 : matureScale
    top.scale.setScalar(grow)
    this.plantTop.add(top)
    this.appear = 0
    this.setHealth(this.health)
  }

  private leaf(parent: THREE.Object3D, opts: LeafOptions) {
    const pivot = new THREE.Group()
    pivot.position.set(opts.x ?? 0, opts.y, opts.z ?? 0)
    pivot.rotation.y = opts.angle
    const tiltGroup = new THREE.Group()
    tiltGroup.rotation.x = opts.tilt ?? 0.28
    const mat =
      opts.color === undefined
        ? this.leafMat
        : opts.color === 1
          ? this.leafLightMat
          : opts.color === 2
            ? this.leafDarkMat
            : this.leafMat
    const leaflets = opts.leaflets ?? 0
    if (leaflets > 0) {
      const layout = leaflets === 5 ? PINNATE_LAYOUT : TRIFOLIATE_LAYOUT
      // yaprakçıkları taşıyan eksen (rachis)
      const rachis = opts.length * (leaflets === 5 ? 0.8 : 0.62)
      const stalk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.008, 0.011, rachis, 6),
        this.stemMat,
      )
      stalk.rotation.x = Math.PI / 2
      stalk.position.z = rachis / 2
      stalk.castShadow = true
      tiltGroup.add(stalk)
      for (const [at, side, scale] of layout) {
        const sub = new THREE.Group()
        sub.position.z = rachis * at
        sub.rotation.y = side
        const subTilt = new THREE.Group()
        // yan yaprakçıklar hafifçe aşağı, uçtaki daha dik dursun
        subTilt.rotation.x = 0.1 + Math.abs(side) * 0.1
        const mesh = new THREE.Mesh(
          leafGeometry(
            opts.length * 0.6 * scale,
            opts.width * 0.58 * scale,
            opts.curl ?? 0.2,
          ),
          mat,
        )
        mesh.castShadow = true
        subTilt.add(mesh)
        sub.add(subTilt)
        tiltGroup.add(sub)
      }
    } else {
      const mesh = new THREE.Mesh(leafGeometry(opts.length, opts.width, opts.curl), mat)
      mesh.castShadow = true
      tiltGroup.add(mesh)
    }
    pivot.add(tiltGroup)
    parent.add(pivot)
    return pivot
  }

  private stem(
    parent: THREE.Object3D,
    points: [number, number, number][],
    radius: number,
    mat: THREE.Material = this.stemMat,
  ) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)))
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 28, radius, 8, false), mat)
    mesh.castShadow = true
    parent.add(mesh)
    return mesh
  }

  private branch(parent: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3, radius = 0.018) {
    const mid = from.clone().lerp(to, 0.5)
    mid.x += (rnd(from.x + to.y) - 0.5) * 0.1
    const curve = new THREE.CatmullRomCurve3([from, mid, to])
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, radius, 6, false), this.stemMat)
    mesh.castShadow = true
    parent.add(mesh)
    return { mesh, curve }
  }

  /**
   * Küçük beş taç yapraklı çiçek. Yapraklar düz disk değil, hafif kadeh
   * biçiminde açılır; `face` çiçeğin baktığı yönü belirler.
   */
  private flower(
    parent: THREE.Object3D,
    at: THREE.Vector3,
    face: THREE.Vector3,
    radius: number,
    petalMat: THREE.Material,
    coreMat: THREE.Material,
    petalCount = 5,
  ) {
    const g = new THREE.Group()
    g.position.copy(at)
    const up = new THREE.Vector3(0, 0, 1)
    g.quaternion.setFromUnitVectors(up, face.clone().normalize())

    const petalGeo = new THREE.SphereGeometry(radius, 12, 8)
    const cup = radius * 0.55
    for (let p = 0; p < petalCount; p++) {
      const a = (p / petalCount) * Math.PI * 2
      const petal = new THREE.Mesh(petalGeo, petalMat)
      petal.scale.set(1.75, 0.36, 1)
      petal.position.set(Math.cos(a) * radius * 0.8, Math.sin(a) * radius * 0.8, cup)
      // uzun eksen dışa bakar, hafifçe yukarı kıvrılarak kadeh oluşturur
      petal.rotation.set(0, -0.5, a)
      petal.castShadow = true
      g.add(petal)
    }
    const core = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.55, 10, 8), coreMat)
    core.position.z = cup + radius * 0.18
    core.scale.z = 0.6
    g.add(core)
    parent.add(g)
    return g
  }

  private buildRoots(parent: THREE.Group, stage: number) {
    if (stage < 1) return
    const depths = [0, 0.42, 0.56, 0.7, 0.75, 0.8]
    const depth = depths[Math.min(stage, 5)]

    const mainPts: THREE.Vector3[] = [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.02, -depth * 0.28, 0.03),
      new THREE.Vector3(-0.04, -depth * 0.62, -0.02),
      new THREE.Vector3(0.05, -depth, 0.02),
    ]
    const mainCurve = new THREE.CatmullRomCurve3(mainPts)
    const main = new THREE.Mesh(
      new THREE.TubeGeometry(mainCurve, 32, 0.018, 6, false),
      this.rootMat,
    )
    main.castShadow = true
    parent.add(main)

    const count = 4 + stage * 2
    for (let i = 0; i < count; i++) {
      const t = 0.16 + (i / count) * 0.78
      const start = mainCurve.getPoint(t)
      const angle = i * 2.399 + rnd(i) * 0.8
      const len = 0.16 + rnd(i + 7) * 0.16 + stage * 0.012
      const spread = 0.8 + rnd(i + 4) * 0.35
      const end = new THREE.Vector3(
        start.x + Math.cos(angle) * len * spread,
        Math.max(-depth * 1.02, start.y - len * (0.5 + rnd(i + 2) * 0.6)),
        start.z + Math.sin(angle) * len * spread,
      )
      const mid = start.clone().lerp(end, 0.55)
      mid.x += Math.cos(angle + 0.4) * len * 0.18
      mid.z += Math.sin(angle + 0.4) * len * 0.18
      const curve = new THREE.CatmullRomCurve3([start, mid, end])
      const root = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 12, 0.009 - i * 0.0004, 4, false),
        this.rootMat,
      )
      parent.add(root)
    }
  }

  private buildTop(plantId: PlantId, stage: number) {
    const g = new THREE.Group()

    if (stage === 0) {
      const mound = new THREE.Mesh(
        new THREE.SphereGeometry(0.2, 20, 12),
        this.soilSurfaceMaterial.clone(),
      )
      mound.scale.set(1, 0.32, 1)
      mound.position.y = 0.01
      mound.receiveShadow = true
      g.add(mound)

      if (plantId === 'bean') {
        const seed = new THREE.Mesh(
          new THREE.SphereGeometry(0.105, 20, 14),
          new THREE.MeshStandardMaterial({ color: 0x9b5f3c, roughness: 0.6 }),
        )
        seed.scale.set(1.3, 0.82, 0.75)
        seed.position.set(0, 0.085, 0)
        seed.rotation.z = 0.35
        seed.castShadow = true
        g.add(seed)
        const hilum = new THREE.Mesh(
          new THREE.SphereGeometry(0.035, 12, 8),
          new THREE.MeshStandardMaterial({ color: 0xe6c9a3, roughness: 0.8 }),
        )
        hilum.scale.set(1, 1.5, 0.35)
        hilum.position.set(0.025, 0.09, 0.075)
        hilum.rotation.z = 0.35
        g.add(hilum)
      } else if (plantId === 'sunflower') {
        const seed = new THREE.Mesh(
          new THREE.SphereGeometry(0.085, 18, 12),
          new THREE.MeshStandardMaterial({ color: 0x5b4a3b, roughness: 0.55 }),
        )
        seed.scale.set(0.62, 1.3, 0.5)
        seed.position.set(0, 0.11, 0)
        seed.rotation.z = -0.3
        seed.castShadow = true
        g.add(seed)
        const stripe = new THREE.Mesh(
          new THREE.BoxGeometry(0.018, 0.15, 0.01),
          new THREE.MeshStandardMaterial({ color: 0xe4d4b4, roughness: 0.7 }),
        )
        stripe.position.set(0.02, 0.115, 0.043)
        stripe.rotation.set(0, 0, -0.3)
        g.add(stripe)
      } else {
        const seedMat = new THREE.MeshStandardMaterial({
          color: 0xefe2bd,
          roughness: 0.55,
        })
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2
          const seed = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), seedMat)
          seed.scale.set(1, 0.55, 0.8)
          seed.position.set(Math.cos(a) * 0.11, 0.055 + rnd(i) * 0.015, Math.sin(a) * 0.11)
          seed.rotation.y = a
          seed.castShadow = true
          g.add(seed)
        }
      }
      return g
    }

    if (stage === 1) {
      // çatlamış tohum kabuğu
      const shellMat = new THREE.MeshStandardMaterial({
        color: plantId === 'sunflower' ? 0x5b4a3b : plantId === 'bean' ? 0x9b5f3c : 0xe6d6b0,
        roughness: 0.65,
      })
      const shellSize = plantId === 'bean' ? 0.1 : 0.07
      for (const dir of [-1, 1]) {
        const half = new THREE.Mesh(new THREE.SphereGeometry(shellSize, 14, 10), shellMat)
        half.scale.set(1.15, 0.7, 0.8)
        half.position.set(dir * 0.075, 0.05, 0)
        half.rotation.z = dir * 0.55
        half.castShadow = true
        g.add(half)
      }
      // toprağı delip çıkan sürgün: önce kanca gibi kıvrılır
      const shootMat = new THREE.MeshStandardMaterial({ color: 0x9ecb74, roughness: 0.7 })
      const sprout = new THREE.Group()
      this.stem(sprout, [
        [0, 0.02, 0],
        [0.015, 0.1, 0.005],
        [0.05, 0.17, 0.01],
        [0.085, 0.2, 0.015],
      ], 0.019)
      // kancanın ucundaki küçük kıvrık uç
      const hook = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 10), shootMat)
      hook.scale.set(1, 0.7, 0.9)
      hook.position.set(0.1, 0.195, 0.017)
      sprout.add(hook)
      g.add(sprout)
      return g
    }

    if (stage === 2) {
      const heights = { bean: 0.3, sunflower: 0.34, tomato: 0.24 }
      const h = heights[plantId]
      this.stem(g, [
        [0, 0, 0],
        [0.01, h * 0.55, 0.01],
        [0, h, 0],
      ], 0.022)
      const coty =
        plantId === 'bean'
          ? { len: 0.23, wid: 0.12 }
          : plantId === 'sunflower'
            ? { len: 0.15, wid: 0.09 }
            : { len: 0.12, wid: 0.075 }
      // kotiledonlar: gövdenin ucunda sağa ve sola açılan iki tohum yaprağı
      for (const dir of [-1, 1]) {
        this.leaf(g, {
          y: h - 0.02,
          angle: (dir * Math.PI) / 2,
          length: coty.len * 1.12,
          width: coty.wid * 0.82,
          // yataya yakın durur, uçları hafifçe aşağı sarkar
          tilt: 0.16,
          color: 1,
          x: dir * 0.014,
          curl: -0.12,
        })
      }
      // henüz açılmamış tepe tomurcuğu
      const tip = new THREE.Mesh(
        new THREE.SphereGeometry(0.019, 10, 8),
        new THREE.MeshStandardMaterial({ color: 0x8bc46b, roughness: 0.7 }),
      )
      tip.scale.set(0.85, 1.25, 0.85)
      tip.position.y = h + 0.012
      g.add(tip)
      return g
    }

    if (plantId === 'bean') this.buildBean(g, stage)
    else if (plantId === 'sunflower') this.buildSunflower(g, stage)
    else this.buildTomato(g, stage)
    return g
  }

  private buildBean(g: THREE.Group, stage: number) {
    const top = stage >= 5 ? 1.2 : stage >= 4 ? 1.12 : 0.86
    const pts: [number, number, number][] = [
      [0, 0, 0],
      [0.035, top * 0.32, 0.02],
      [-0.045, top * 0.62, -0.02],
      [0.02, top * 0.86, 0.01],
      [0, top, 0],
    ]
    this.stem(g, pts, 0.026)
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)))

    // Üçlü bileşik yapraklar gövde boyunca sarmal (altın açı) dizilir.
    const nodes = stage >= 4 ? 5 : 4
    for (let i = 0; i < nodes; i++) {
      const t = 0.2 + (i / Math.max(1, nodes - 1)) * 0.64
      const p = curve.getPoint(t)
      const angle = i * 2.399 + 0.45
      this.leaf(g, {
        x: p.x,
        y: p.y,
        z: p.z,
        angle,
        length: 0.29 + (i / nodes) * 0.05 + rnd(i) * 0.02,
        width: 0.185,
        tilt: 0.28 + (i % 2) * 0.12,
        color: i % 2 === 0 ? 1 : undefined,
        curl: 0.12,
        leaflets: 3,
      })
    }

    // yan sürgünler: uçlarında birer yaprak
    const shoots: { from: THREE.Vector3; to: THREE.Vector3; angle: number }[] = []
    for (let i = 0; i < 2; i++) {
      const from = curve.getPoint(0.42 + i * 0.24)
      const angle = i * 2.4 + 2.2
      const to = from
        .clone()
        .add(new THREE.Vector3(Math.cos(angle) * 0.21, 0.15, Math.sin(angle) * 0.21))
      this.branch(g, from, to, 0.008)
      this.leaf(g, {
        x: to.x,
        y: to.y,
        z: to.z,
        angle: angle + 0.2,
        length: 0.22,
        width: 0.14,
        tilt: 0.34,
        color: 1,
        curl: 0.12,
        leaflets: 3,
      })
      shoots.push({ from, to, angle })
    }

    if (stage >= 4) {
      const flowerMat = new THREE.MeshStandardMaterial({ color: 0xf7f0fb, roughness: 0.5 })
      const flowerCoreMat = new THREE.MeshStandardMaterial({
        color: 0xb28bc9,
        roughness: 0.6,
      })
      const flowerAt: { anchor: THREE.Vector3; angle: number }[] = [
        { anchor: curve.getPoint(0.58), angle: 1.1 },
        ...shoots.map((s) => ({ anchor: s.to, angle: s.angle })),
      ]
      flowerAt.forEach((item, i) => {
        const anchor = item.anchor.clone()
        const angle = item.angle
        // çiçek sapı dışa ve yukarı uzanır, çiçek yaprak koltuğundan dışarı bakar
        const head = anchor
          .clone()
          .add(new THREE.Vector3(Math.cos(angle) * 0.1, 0.11 + i * 0.015, Math.sin(angle) * 0.1))
        this.branch(g, anchor, head, 0.005)
        const face = new THREE.Vector3(Math.cos(angle) * 0.85, 0.55, Math.sin(angle) * 0.85)
        this.flower(g, head, face, 0.055, flowerMat, flowerCoreMat)
      })
    }

    if (stage >= 5) {
      const podMat = new THREE.MeshStandardMaterial({ color: 0x8cbe52, roughness: 0.5 })
      const tipMat = new THREE.MeshStandardMaterial({ color: 0x6d9a3c, roughness: 0.6 })
      const up = new THREE.Vector3(0, 1, 0)
      for (let i = 0; i < 3; i++) {
        const anchor = curve.getPoint(0.4 + i * 0.17)
        const angle = i * 2.399 + 0.7
        const base = anchor
          .clone()
          .add(new THREE.Vector3(Math.cos(angle) * 0.06, 0.02, Math.sin(angle) * 0.06))
        this.branch(g, anchor, base, 0.006)
        const pod = new THREE.Group()
        pod.position.copy(base)
        // bakla dışa ve aşağı doğru sarkar
        const dir = new THREE.Vector3(Math.cos(angle) * 0.8, -0.6, Math.sin(angle) * 0.8).normalize()
        pod.quaternion.setFromUnitVectors(up, dir)
        const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.28, 6, 14), podMat)
        body.position.y = 0.2
        body.scale.set(1, 1, 0.66)
        body.castShadow = true
        pod.add(body)
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.11, 10), tipMat)
        tip.position.y = 0.42
        pod.add(tip)
        for (let b = 0; b < 3; b++) {
          const bean = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 9), podMat)
          bean.scale.set(0.6, 1.05, 1)
          bean.position.set(0, 0.11 + b * 0.085, 0.04)
          pod.add(bean)
        }
        g.add(pod)
      }
    }
  }

  private buildSunflower(g: THREE.Group, stage: number) {
    const top = stage >= 5 ? 1.5 : stage >= 4 ? 1.42 : 1.02
    const pts: [number, number, number][] = [
      [0, 0, 0],
      [0.03, top * 0.3, 0.02],
      [-0.04, top * 0.62, -0.02],
      [0.02, top * 0.85, 0.01],
      [0, top, 0],
    ]
    this.stem(g, pts, 0.04)
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)))

    const leaves = stage >= 4 ? 8 : 6
    for (let i = 0; i < leaves; i++) {
      const t = 0.14 + (i / Math.max(1, leaves - 1)) * 0.66
      const p = curve.getPoint(t)
      const lower = 1 - i / Math.max(1, leaves - 1)
      const angle = i * 2.399 + 0.55
      this.leaf(g, {
        x: p.x,
        y: p.y,
        z: p.z,
        angle,
        // alt yapraklar daha büyük, üsttekiler küçülür
        length: 0.38 + lower * 0.16,
        width: 0.23 + lower * 0.04,
        // alt yapraklar daha çok sarkar
        tilt: 0.18 + (i / Math.max(1, leaves - 1)) * 0.14,
        color: i % 2 === 0 ? 1 : undefined,
        curl: 0.24,
      })
    }

    const budY = top
    if (stage === 4) {
      // Çiçeklenme: taç yapraklar tam açık, merkezde tüp çiçekler.
      const head = this.makeSunflowerHead(0.38, 1, 0.15)
      head.position.set(0, budY + 0.05, 0.03)
      head.rotation.x = -0.2
      g.add(head)
    }

    if (stage >= 5) {
      // Tohumlar olgunlaştı: tabla ağırlaşır, baş öne eğilir.
      const head = this.makeSunflowerHead(0.42, 0.95, 1)
      head.position.set(0, budY + 0.02, 0.06)
      head.rotation.x = -0.52
      g.add(head)
    }
  }

  /**
   * Ayçiçeği tablası.
   * @param bloom 0 = tomurcuk, 1 = tam açmış taç yapraklar.
   * @param seedy 0 = sarı tüp çiçekler, 1 = kahverengi olgun tohumlar.
   */
  private makeSunflowerHead(radius: number, bloom: number, seedy: number) {
    const head = new THREE.Group()
    const m = clamp(bloom)
    const sd = clamp(seedy)

    // yeşil çanak
    const backMat = new THREE.MeshStandardMaterial({ color: 0x5f9c42, roughness: 0.72 })
    const back = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * lerp(0.6, 0.74, m), radius * 0.5, 0.1, 40),
      backMat,
    )
    back.rotation.x = Math.PI / 2
    back.position.z = -0.045
    back.castShadow = true
    head.add(back)

    // sepaller: tomurcukta daha belirgin, olgunda arkada kalır
    const sepalGeo = petalGeometry(radius * lerp(0.44, 0.32, m), radius * 0.11)
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2
      const sepal = new THREE.Mesh(sepalGeo, backMat)
      sepal.position.z = lerp(0.01, -0.075, m)
      sepal.rotation.z = a - Math.PI / 2
      sepal.rotation.x = lerp(0.25, 0.05, m)
      head.add(sepal)
    }

    // taç yapraklar: olgunlaştıkça tam açılır
    const petalGeo = petalGeometry(radius * lerp(0.52, 0.68, m), radius * lerp(0.13, 0.16, m))
    const petalMatA = new THREE.MeshStandardMaterial({
      color: 0xf9d24a,
      roughness: 0.42,
      side: THREE.DoubleSide,
    })
    const petalMatB = new THREE.MeshStandardMaterial({
      color: 0xf0bb2e,
      roughness: 0.46,
      side: THREE.DoubleSide,
    })
    for (let row = 0; row < 2; row++) {
      const count = 16
      const ring = radius * lerp(0.54, 0.64, m)
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + row * 0.2
        const petal = new THREE.Mesh(petalGeo, row === 0 ? petalMatA : petalMatB)
        petal.scale.setScalar(row === 0 ? 1 : 0.86)
        petal.position.set(
          Math.cos(a) * ring,
          Math.sin(a) * ring,
          row * 0.012 + lerp(0.055, 0.008, m),
        )
        petal.rotation.z = a - Math.PI / 2
        // tomurcukta yapraklar hafifçe öne kıvrık, olgunda düz
        petal.rotation.x = lerp(-0.3, 0, m)
        petal.castShadow = true
        head.add(petal)
      }
    }

    // merkez: önce yeşil-sarı küçük tüp çiçekler, sonra kahverengi tohum diski
    const discRadius = radius * lerp(0.52, 0.6, m)
    const discMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0xd8c25c).lerp(new THREE.Color(0x6d4520), sd),
      roughness: 0.9,
    })
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(discRadius, discRadius * 0.96, 0.09, 48),
      discMat,
    )
    disc.rotation.x = Math.PI / 2
    disc.position.z = 0.026
    head.add(disc)

    const dotGeo = new THREE.SphereGeometry(lerp(0.03, 0.018, sd), 6, 5)
    const dotMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0xe6cf7c).lerp(new THREE.Color(0x8a6034), sd),
      roughness: 0.9,
    })
    const count = 130
    const inst = new THREE.InstancedMesh(dotGeo, dotMat, count)
    const dummy = new THREE.Object3D()
    for (let i = 0; i < count; i++) {
      const r = discRadius * 0.94 * Math.sqrt((i + 0.5) / count)
      const a = i * 2.39996
      dummy.position.set(Math.cos(a) * r, Math.sin(a) * r, 0.062 + sd * 0.012)
      dummy.scale.set(1, 1, 0.6)
      dummy.rotation.set(0, 0, 0)
      dummy.updateMatrix()
      inst.setMatrixAt(i, dummy.matrix)
    }
    head.add(inst)
    return head
  }

  private buildTomato(g: THREE.Group, stage: number) {
    const top = stage >= 5 ? 1.16 : stage >= 4 ? 1.08 : 0.86
    const pts: [number, number, number][] = [
      [0, 0, 0],
      [0.03, top * 0.3, 0.02],
      [-0.03, top * 0.6, -0.02],
      [0.02, top * 0.88, 0.01],
      [0, top, 0],
    ]
    this.stem(g, pts, 0.03)
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)))

    // Tüysü (5 yaprakçıklı) yapraklar gövde boyunca sarmal dizilir.
    const leafCount = stage >= 4 ? 7 : 6
    for (let i = 0; i < leafCount; i++) {
      const t = 0.18 + (i / Math.max(1, leafCount - 1)) * 0.7
      const p = curve.getPoint(t)
      const angle = i * 2.399 + 0.3
      const upper = i / Math.max(1, leafCount - 1)
      this.leaf(g, {
        x: p.x,
        y: p.y,
        z: p.z,
        angle,
        length: 0.27 - upper * 0.05,
        width: 0.12,
        tilt: 0.24 + (i % 3) * 0.09,
        color: i % 3 === 0 ? 2 : i % 3 === 1 ? 1 : undefined,
        curl: 0.34,
        leaflets: 5,
      })
    }

    // meyve salkımlarını taşıyan yan dallar
    const shoots: { from: THREE.Vector3; to: THREE.Vector3; angle: number }[] = []
    for (let b = 0; b < 4; b++) {
      const from = curve.getPoint(0.3 + b * 0.16)
      const angle = b * 1.9 + 0.9
      const to = from
        .clone()
        .add(new THREE.Vector3(Math.cos(angle) * 0.26, 0.05, Math.sin(angle) * 0.26))
      this.branch(g, from, to, 0.012)
      this.leaf(g, {
        x: to.x,
        y: to.y,
        z: to.z,
        angle: angle + 0.25,
        length: 0.24,
        width: 0.11,
        tilt: 0.3,
        color: 1,
        curl: 0.34,
        leaflets: 5,
      })
      shoots.push({ from, to, angle })
    }

    if (stage >= 4) {
      const flowerMat = new THREE.MeshStandardMaterial({
        color: 0xf7d33f,
        roughness: 0.5,
      })
      const coreMat = new THREE.MeshStandardMaterial({ color: 0xd9a520, roughness: 0.6 })
      // salkım: kısa bir sap üzerinde yan yana dizilmiş çiçekler
      for (let t = 0; t < 3; t++) {
        const shoot = shoots[t]
        const dir = new THREE.Vector3(Math.cos(shoot.angle), 0.42, Math.sin(shoot.angle)).normalize()
        for (let f = 0; f < 3; f++) {
          const along = 0.06 + f * 0.068
          const at = shoot.to.clone().addScaledVector(dir, along)
          if (f > 0) {
            const prev = shoot.to.clone().addScaledVector(dir, along - 0.068)
            this.branch(g, prev, at, 0.005)
          } else {
            this.branch(g, shoot.to, at, 0.006)
          }
          // çiçekler dışa ve hafifçe yukarı bakar; polen rüzgârla dökülsün
          const face = new THREE.Vector3(
            Math.cos(shoot.angle + (f - 1) * 0.5) * 0.75,
            0.45,
            Math.sin(shoot.angle + (f - 1) * 0.5) * 0.75,
          )
          this.flower(g, at, face, 0.026, flowerMat, coreMat)
        }
      }
    }

    if (stage >= 5) {
      const tomatoMat = new THREE.MeshStandardMaterial({
        color: 0xe2452f,
        roughness: 0.35,
      })
      const tomatoDark = new THREE.MeshStandardMaterial({
        color: 0xc73a26,
        roughness: 0.4,
      })
      const calyxMat = new THREE.MeshStandardMaterial({ color: 0x4f8f38, roughness: 0.7 })
      // her dalın ucunda sapıyla sarkan bir meyve
      for (let i = 0; i < shoots.length; i++) {
        const shoot = shoots[i]
        const hang = shoot.to
          .clone()
          .add(new THREE.Vector3(Math.cos(shoot.angle) * 0.05, -0.11, Math.sin(shoot.angle) * 0.05))
        this.branch(g, shoot.to, hang, 0.006)
        const r = 0.095 + rnd(i + 3) * 0.03
        const cluster = new THREE.Group()
        cluster.position.copy(hang)
        const tomato = new THREE.Mesh(
          new THREE.SphereGeometry(r, 22, 18),
          i % 2 === 0 ? tomatoMat : tomatoDark,
        )
        tomato.position.y = -r * 0.9
        tomato.scale.set(1, 0.88, 1)
        tomato.castShadow = true
        cluster.add(tomato)
        for (let c = 0; c < 5; c++) {
          const a = (c / 5) * Math.PI * 2
          const leaflet = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.1, 6), calyxMat)
          leaflet.position.set(
            Math.cos(a) * 0.045,
            -r * 0.9 + r * 0.8,
            Math.sin(a) * 0.045,
          )
          leaflet.rotation.set(Math.cos(a) * 0.8, 0, Math.sin(a) * 0.8)
          cluster.add(leaflet)
        }
        g.add(cluster)
      }
      // gövdenin alt kısmında bir salkım daha
      const lowAnchor = curve.getPoint(0.36)
      const lowHang = lowAnchor.clone().add(new THREE.Vector3(0.16, -0.1, -0.1))
      this.branch(g, lowAnchor, lowHang, 0.006)
      const low = new THREE.Mesh(new THREE.SphereGeometry(0.09, 20, 16), tomatoMat)
      low.position.copy(lowHang).add(new THREE.Vector3(0, -0.08, 0))
      low.scale.set(1, 0.88, 1)
      low.castShadow = true
      g.add(low)
    }
  }

  /* ---------- animasyon ---------- */

  private spawnDroplet() {
    const pos = new THREE.Vector3()
    this.pourPoint.getWorldPosition(pos)
    const mesh = new THREE.Mesh(this.dropletGeometry, this.dropletMaterial)
    mesh.position.copy(pos)
    const target = new THREE.Vector3(0.1, 1.35, 0.08)
    const dir = target.clone().sub(pos).normalize().multiplyScalar(1.15)
    this.particles.push({
      mesh,
      velocity: dir.add(new THREE.Vector3((rnd(pos.x + this.particles.length) - 0.5) * 0.35, 0, (rnd(pos.z) - 0.5) * 0.3)),
      landed: false,
      life: 3,
    })
    this.scene.add(mesh)
  }

  private spawnPellet() {
    const pos = new THREE.Vector3()
    this.sackPoint.getWorldPosition(pos)
    const mesh = new THREE.Mesh(this.pelletGeometry, this.pelletMaterial)
    mesh.position.copy(pos)
    this.particles.push({
      mesh,
      velocity: new THREE.Vector3(
        0.3 + (rnd(pos.x + this.particles.length) - 0.5) * 0.45,
        0.35,
        (rnd(pos.z + 2) - 0.5) * 0.35,
      ),
      landed: false,
      life: 3,
    })
    this.scene.add(mesh)
  }

  private spawnRipple(position: THREE.Vector3) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0x8ed3f2,
      transparent: true,
      opacity: 0.7,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
    const mesh = new THREE.Mesh(this.rippleGeometry, mat)
    mesh.rotation.x = -Math.PI / 2
    mesh.position.copy(position)
    mesh.position.y = 1.348
    this.scene.add(mesh)
    this.ripples.push({ mesh, life: 0 })
  }

  private updatePour(dt: number) {
    if (!this.pour) return
    this.pour.time += dt
    const t = this.pour.time
    const isWater = this.pour.kind === 'water'
    const tool = isWater ? this.can : this.sack

    const startPos = isWater
      ? new THREE.Vector3(2.4, 3.0, 1.9)
      : new THREE.Vector3(-2.3, 2.95, 1.8)
    const endPos = isWater
      ? new THREE.Vector3(1.3, 2.5, 0.8)
      : new THREE.Vector3(-1.05, 2.4, 0.62)

    if (t < 0.35) {
      const k = smooth(t / 0.35)
      tool.position.lerpVectors(startPos, endPos, k)
      tool.rotation.z = isWater ? lerp(0, 0.1, k) : lerp(0, -0.1, k)
    } else if (t < 1.5) {
      tool.position.copy(endPos)
      const tilt = smooth(clamp((t - 0.35) / 0.25))
      tool.rotation.z = isWater ? lerp(0.1, 0.85, tilt) : lerp(-0.1, -0.5, tilt)
      if (tilt > 0.5) {
        this.pour.spawnTimer -= dt
        if (this.pour.spawnTimer <= 0) {
          this.pour.spawnTimer = isWater ? 0.045 : 0.09
          if (isWater) this.spawnDroplet()
          else this.spawnPellet()
        }
      }
    } else if (t < 1.85) {
      tool.position.copy(endPos)
      const k = smooth((t - 1.5) / 0.35)
      tool.rotation.z = isWater ? lerp(0.85, 0.1, k) : lerp(-0.5, -0.1, k)
    } else {
      const k = smooth(clamp((t - 1.85) / 0.35))
      tool.position.lerpVectors(endPos, startPos, k)
      tool.rotation.z = isWater ? lerp(0.1, 0, k) : lerp(-0.1, 0, k)
      if (t > 2.2) {
        tool.visible = false
        this.pour = null
        return
      }
    }

    if (isWater) {
      this.soilMaterial.color.lerp(new THREE.Color(0x3d2a1c), dt * 0.8)
      this.soilSurfaceMaterial.color.lerp(new THREE.Color(0x35241a), dt * 0.8)
    }
  }

  private updateParticles(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]
      if (!p.landed) {
        p.velocity.y -= 8.5 * dt
        p.mesh.position.addScaledVector(p.velocity, dt)
        if (p.mesh.position.y <= 1.348) {
          p.mesh.position.y = 1.348
          if (p.mesh.material === this.dropletMaterial) {
            this.spawnRipple(p.mesh.position)
            this.scene.remove(p.mesh)
            this.particles.splice(i, 1)
            continue
          }
          p.landed = true
          p.life = 2.4
        }
      } else {
        p.life -= dt
        if (p.life < 0.6) {
          p.mesh.scale.setScalar(Math.max(0.01, p.life / 0.6))
        }
        if (p.life <= 0) {
          this.scene.remove(p.mesh)
          this.particles.splice(i, 1)
        }
      }
    }

    if (this.pour?.kind !== 'water') {
      this.soilMaterial.color.lerp(new THREE.Color(0x5b3f2d), dt * 0.35)
      this.soilSurfaceMaterial.color.lerp(new THREE.Color(0x4a3324), dt * 0.35)
    }

    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i]
      r.life += dt
      const k = r.life / 0.65
      r.mesh.scale.setScalar(1 + k * 3.2)
      ;(r.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.65 * (1 - k))
      if (k >= 1) {
        this.scene.remove(r.mesh)
        ;(r.mesh.material as THREE.MeshBasicMaterial).dispose()
        this.ripples.splice(i, 1)
      }
    }
  }

  private animate = () => {
    if (this.disposed) return
    this.raf = requestAnimationFrame(this.animate)
    this.timer.update()
    const dt = Math.min(this.timer.getDelta(), 0.05)
    const t = this.timer.getElapsed()

    if (this.autoFrame) {
      const dir = this.frameDir
        ? this.frameDir.clone()
        : this.camera.position.clone().sub(this.controls.target).normalize()
      const distance = this.desiredDistance()
      const targetY = this.frameTargetY + (this.narrowFrame ? 0.1 : 0)
      const desired = this.controls.target.clone().addScaledVector(dir, distance)
      const k = Math.min(1, dt * 2.4)
      this.camera.position.lerp(desired, k)
      this.controls.target.y = lerp(this.controls.target.y, targetY, k)
      if (
        this.camera.position.distanceTo(desired) < 0.02 &&
        Math.abs(this.controls.target.y - targetY) < 0.01
      ) {
        this.autoFrame = false
        this.frameDir = null
      }
    }
    this.controls.update()

    // büyüme ölçeği
    this.appear = clamp(this.appear + dt * 1.6)
    const pop = 0.72 + smooth(this.appear) * 0.28
    const stageGrow = 0.94 + (this.progress / 1) * 0.06
    const s = pop * stageGrow
    this.plantTop.scale.setScalar(s)
    this.rootsGroup.scale.setScalar(0.94 + this.progress * 0.06)

    // hafif salınım
    const calmFactor = this.calm ? 0.25 : 1
    const sway = (0.012 + (1 - this.health / 100) * 0.01) * calmFactor
    this.swayGroup.rotation.z = Math.sin(t * 0.9) * sway
    this.swayGroup.rotation.x = Math.cos(t * 0.7) * sway * 0.6

    // toprak saydamlığı
    this.soilMaterial.opacity = lerp(this.soilMaterial.opacity, this.soilTargetOpacity, dt * 4)

    if (this.pollen) {
      this.pollen.rotation.y = t * 0.035 * calmFactor
      this.pollen.position.y = Math.sin(t * 0.4) * 0.08 * calmFactor
    }

    this.updatePour(dt)
    this.updateParticles(dt)

    this.renderer.render(this.scene, this.camera)
  }

  /**
   * Dikey (dar) ekranlarda dikey görüş açısı sabit kaldığı için saksı yatayda
   * taşar. Kadrajı hem genişliğe hem yüksekliğe sığdıracak mesafeyi hesapla.
   */
  private desiredDistance() {
    const base = this.frameDistance * (this.narrowFrame ? 1.02 : 1)
    if (!this.narrowFrame) return base
    const halfFov = THREE.MathUtils.degToRad(this.camera.fov) / 2
    const tan = Math.tan(halfFov)
    const fitWidth = 1.85 / (tan * Math.max(0.35, this.camera.aspect))
    const fitHeight = 2.35 / tan
    return Math.min(this.controls.maxDistance - 0.2, Math.max(base, fitWidth, fitHeight))
  }

  private resize() {
    const w = this.container.clientWidth
    const h = this.container.clientHeight
    if (w === 0 || h === 0) return
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.narrowFrame = this.camera.aspect < 1.05
    this.camera.fov = this.camera.aspect < 0.92 ? 44 : 38
    this.camera.updateProjectionMatrix()
  }
}
