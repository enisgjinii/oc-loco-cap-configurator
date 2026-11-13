import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js'
import { DecalGeometry } from 'three/examples/jsm/geometries/DecalGeometry.js'
import gsap from 'gsap'
import { emblemCanvas, frontCanvas } from './emblems'

/**
 * One WebGL canvas, one copy of the model, any number of views.
 *
 * Children are plain DOM elements carrying `data-angle="left" | "right" | "front"`.
 * Every frame each element's on-screen rectangle becomes a viewport of the shared canvas,
 * so layout (stacked, side by side, scrolling) is pure CSS and the 3D follows it.
 */

// 'hero' is free: it follows drag and the thumbnails. The others are fixed.
const ANGLES = { front: 0, back: Math.PI, left: Math.PI / 2, right: -Math.PI / 2 }
const CAP_WIDTH = 1.85
const CAP_LENGTH = 3 // longest dimension of the normalised model, in scene units
const TAU = Math.PI * 2
const reduceMotion =
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
const dur = (s) => (reduceMotion ? 0 : s)

const toTexture = (canvas) => {
  const t = new THREE.CanvasTexture(canvas)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

function shadowTexture() {
  const cv = document.createElement('canvas')
  cv.width = cv.height = 256
  const c = cv.getContext('2d')
  const g = c.createRadialGradient(128, 128, 0, 128, 128, 128)
  g.addColorStop(0, 'rgba(0,0,0,.38)')
  g.addColorStop(0.55, 'rgba(0,0,0,.12)')
  g.addColorStop(1, 'rgba(0,0,0,0)')
  c.fillStyle = g
  c.fillRect(0, 0, 256, 256)
  return new THREE.CanvasTexture(cv)
}

export default function CapViewer({ left, right, tint, hero, onGrab, className, children }) {
  const host = useRef(null)
  const canvasRef = useRef(null)
  const api = useRef({})
  const [status, setStatus] = useState('loading') // loading | ready | error
  const grabRef = useRef(onGrab)
  grabRef.current = onGrab

  useEffect(() => {
    const el = host.current
    let disposed = false
    let renderer
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvasRef.current, antialias: true, alpha: true })
    } catch (err) {
      console.error('WebGL unavailable', err)
      setStatus('error')
      return
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    renderer.setClearColor(0x000000, 0)

    const scene = new THREE.Scene()
    const pmrem = new THREE.PMREMGenerator(renderer)
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    scene.environmentIntensity = 0.4
    const key = new THREE.DirectionalLight(0xffffff, 1.1)
    key.position.set(3, 5, 4)
    scene.add(key)

    const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50)
    const pivot = new THREE.Group()
    const cap = new THREE.Group()
    pivot.add(cap)
    scene.add(pivot)

    // ---- state that must survive until the model arrives ----------------------------
    const colour = new THREE.Color(tint)
    const want = { left, right }
    const mats = {}
    const patches = { left: null, right: null }
    const spin = { v: 0 } // intro: views swing in from an offset angle
    const heroRot = { v: 0 }
    const heroTilt = { v: 0 }
    let crownMesh = null
    let crownBox = null
    let height = 1.7
    let ready = false

    const applyTint = () => {
      if (!mats.crown) return
      mats.crown.color.copy(colour)
      mats.brim.color.copy(colour)
      mats.stitch.color.copy(colour).offsetHSL(0, 0, 0.16) // tone-on-tone topstitch
    }

    // ---- decals: artwork projected onto the real crown surface ----------------------
    const ray = new THREE.Raycaster()
    const helper = new THREE.Object3D()
    const makeDecal = (originLocal, dirLocal, size, canvas) => {
      cap.updateWorldMatrix(true, true)
      const origin = cap.localToWorld(originLocal.clone())
      const dir = dirLocal.clone().transformDirection(cap.matrixWorld)
      ray.set(origin, dir)
      const hit = ray.intersectObject(crownMesh, false)[0]
      if (!hit) return null
      // Orient from the dome's centre outward: smoother than a single low-poly face normal.
      const mid = crownBox.getCenter(new THREE.Vector3())
      mid.y = crownBox.min.y + (crownBox.max.y - crownBox.min.y) * 0.15
      const normal = hit.point.clone().sub(cap.localToWorld(mid)).normalize()
      helper.position.copy(hit.point)
      helper.lookAt(hit.point.clone().add(normal))
      const geo = new DecalGeometry(crownMesh, hit.point, helper.rotation, size)
      geo.applyMatrix4(cap.matrixWorld.clone().invert()) // decals come back in world space
      const mat = new THREE.MeshStandardMaterial({
        map: toTexture(canvas),
        transparent: true,
        alphaTest: 0.02,
        roughness: 0.7,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        depthWrite: false,
      })
      const mesh = new THREE.Mesh(geo, mat)
      cap.add(mesh)
      return mesh
    }
    const disposeDecal = (mesh) => {
      cap.remove(mesh)
      mesh.geometry.dispose()
      mesh.material.map.dispose()
      mesh.material.dispose()
    }
    const sideDecal = (side, id) => {
      const sx = side === 'left' ? -1 : 1
      const c = crownBox.getCenter(new THREE.Vector3())
      const h = crownBox.getSize(new THREE.Vector3())
      const s = h.y * 0.4
      return makeDecal(
        new THREE.Vector3(sx * 6, crownBox.min.y + h.y * 0.56, c.z - h.z * 0.02),
        new THREE.Vector3(-sx, 0, 0),
        new THREE.Vector3(s, s, h.x * 0.4),
        emblemCanvas(id, 512),
      )
    }
    const setSide = (side, id) => {
      want[side] = id
      if (!ready) return
      const old = patches[side]
      patches[side] = null
      if (old) gsap.to(old.material, { opacity: 0, duration: dur(0.25), onComplete: () => disposeDecal(old) })
      if (id === 'none') return
      const mesh = sideDecal(side, id)
      if (!mesh) return
      mesh.material.opacity = 0
      gsap.to(mesh.material, { opacity: 1, duration: dur(0.6), delay: dur(0.15), ease: 'power2.out' })
      patches[side] = mesh
    }

    // ---- load the model -------------------------------------------------------------
    const draco = new DRACOLoader().setDecoderPath(`${import.meta.env.BASE_URL}draco/`)
    new GLTFLoader().setDRACOLoader(draco).load(
      `${import.meta.env.BASE_URL}cap.glb`,
      (gltf) => {
        if (disposed) return
        const model = gltf.scene
        const box = new THREE.Box3().setFromObject(model)
        const size = box.getSize(new THREE.Vector3())
        model.scale.multiplyScalar(CAP_LENGTH / Math.max(size.x, size.z))
        box.setFromObject(model)
        const centre = box.getCenter(new THREE.Vector3())
        model.position.set(-centre.x, -box.min.y, -centre.z) // sit on the floor, centred
        model.updateMatrixWorld(true)
        height = box.getSize(new THREE.Vector3()).y

        model.traverse((o) => {
          if (!o.isMesh) return
          const n = o.material.name
          if (n.startsWith('Cap Main')) {
            mats.crown = o.material
            crownMesh = o
          } else if (n.startsWith('Brim')) mats.brim = o.material
          else if (n.includes('Topstitch')) mats.stitch = o.material
        })
        if (!crownMesh || !mats.brim || !mats.stitch) {
          console.error('cap.glb is missing an expected material (Cap Main / Brim / Topstitch)')
          setStatus('error')
          return
        }
        crownBox = new THREE.Box3().setFromObject(crownMesh)
        cap.add(model)
        applyTint()

        const floor = new THREE.Mesh(
          new THREE.PlaneGeometry(2.3, 3.4),
          new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false }),
        )
        floor.rotation.x = -Math.PI / 2
        floor.position.y = 0.01
        cap.add(floor)

        ready = true
        const h = crownBox.getSize(new THREE.Vector3())
        const fw = h.x * 0.5
        makeDecal(
          new THREE.Vector3(0, crownBox.min.y + h.y * 0.7, 6),
          new THREE.Vector3(0, 0, -1),
          new THREE.Vector3(fw, fw * 0.65, h.z * 0.3),
          frontCanvas(),
        )
        setSide('left', want.left)
        setSide('right', want.right)

        spin.v = reduceMotion ? 0 : 1.4
        gsap.to(spin, { v: 0, duration: dur(2.2), ease: 'expo.out' })
        setStatus('ready')
      },
      undefined,
      (err) => {
        console.error('Could not load cap.glb', err)
        if (!disposed) setStatus('error')
      },
    )

    // ---- render: one viewport per [data-angle] element --------------------------------
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    const fit = (aspect, theta) => {
      // Frame the cap as it is actually turned: wide from the side, narrow head-on.
      const extent = Math.abs(Math.sin(theta)) * CAP_LENGTH + Math.abs(Math.cos(theta)) * CAP_WIDTH
      const dist = Math.max((extent * 1.2) / (2 * tan * aspect), (height * 1.6) / (2 * tan))
      const cy = height * 0.46
      camera.aspect = aspect
      camera.position.set(0, cy + dist * 0.2, dist)
      camera.lookAt(0, cy, 0)
      camera.updateProjectionMatrix()
    }
    let W = 0
    let H = 0
    const resize = () => {
      W = el.clientWidth
      H = el.clientHeight
      if (W && H) renderer.setSize(W, H, false)
    }
    const ro = new ResizeObserver(resize)
    ro.observe(el)
    resize()

    const render = () => {
      if (!ready || !W || !H) return
      const hostRect = el.getBoundingClientRect()
      renderer.setScissorTest(true)
      renderer.setViewport(0, 0, W, H)
      renderer.setScissor(0, 0, W, H)
      renderer.clear()
      el.querySelectorAll('[data-angle]').forEach((node) => {
        const r = node.getBoundingClientRect()
        const w = r.width
        const h = r.height
        if (w < 2 || h < 2) return
        const x = r.left - hostRect.left
        const y = hostRect.bottom - r.bottom
        renderer.setViewport(x, y, w, h)
        renderer.setScissor(x, y, w, h)
        const isHero = node.dataset.angle === 'hero'
        const theta = (isHero ? heroRot.v : (ANGLES[node.dataset.angle] ?? 0)) + spin.v
        fit(w / h, theta)
        pivot.rotation.y = theta
        pivot.rotation.x = isHero ? heroTilt.v : 0
        renderer.render(scene, camera)
      })
    }
    gsap.ticker.add(render)

    // ---- drag the hero view ----------------------------------------------------------
    let drag = null
    const onDown = (e) => {
      const t = e.target.closest?.('[data-angle="hero"]')
      if (!t || !ready) return
      gsap.killTweensOf([heroRot, heroTilt])
      drag = { x: e.clientX, y: e.clientY, a: heroRot.v, tilt: heroTilt.v }
      t.setPointerCapture(e.pointerId)
      grabRef.current?.()
    }
    const onMove = (e) => {
      if (!drag) return
      drag.a += (e.clientX - drag.x) * 0.009
      drag.tilt = THREE.MathUtils.clamp(drag.tilt + (e.clientY - drag.y) * 0.003, -0.25, 0.3)
      drag.x = e.clientX
      drag.y = e.clientY
      gsap.to(heroRot, { v: drag.a, duration: dur(0.4), ease: 'power3.out', overwrite: true })
      gsap.to(heroTilt, { v: drag.tilt, duration: dur(0.4), ease: 'power3.out', overwrite: true })
    }
    const onUp = () => { drag = null }
    el.addEventListener('pointerdown', onDown)
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerup', onUp)
    el.addEventListener('pointercancel', onUp)

    api.current = {
      setHero(angle) {
        const k = Math.round((heroRot.v - angle) / TAU) // shortest way round
        gsap.to(heroRot, { v: angle + k * TAU, duration: dur(1.1), ease: 'expo.inOut', overwrite: true })
        gsap.to(heroTilt, { v: 0, duration: dur(0.8), ease: 'power3.out', overwrite: true })
      },
      setTint(hex) {
        const c = new THREE.Color(hex)
        gsap.to(colour, { r: c.r, g: c.g, b: c.b, duration: dur(0.6), ease: 'power2.out', onUpdate: applyTint })
      },
      setSide,
    }

    return () => {
      disposed = true
      gsap.ticker.remove(render)
      gsap.killTweensOf([spin, colour, heroRot, heroTilt])
      el.removeEventListener('pointerdown', onDown)
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerup', onUp)
      el.removeEventListener('pointercancel', onUp)
      ro.disconnect()
      draco.dispose()
      renderer.dispose()
      pmrem.dispose()
      api.current = {}
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => { if (hero) api.current.setHero?.(hero.angle) }, [hero])
  useEffect(() => api.current.setTint?.(tint), [tint])
  useEffect(() => api.current.setSide?.('left', left), [left])
  useEffect(() => api.current.setSide?.('right', right), [right])

  return (
    <div ref={host} className={`viewer ${className ?? ''}`} data-status={status}>
      <canvas ref={canvasRef} className="viewer-canvas" aria-hidden="true" />
      {children}
      {status === 'error' && <p className="viewer-msg">3D preview unavailable on this device.</p>}
    </div>
  )
}
