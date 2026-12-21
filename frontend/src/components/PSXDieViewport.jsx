import { useEffect, useRef } from 'react'
import * as THREE from 'three'

/**
 * PSXDieViewport
 * Low-poly 3D GPU Accelerator Card rendered at authentic PS1 internal resolution (256x144)
 * upscaled with nearest-neighbor pixelation and a custom GLSL integer vertex-snapping shader
 * that reproduces 1996 PlayStation 1 GTE geometry jitter & moody compressed lighting.
 */
export default function PSXDieViewport({ gpuClock = 1800, confidenceTier = 'LOCKED', loading = false, vendor = 'IDLE' }) {
  const canvasRef = useRef(null)
  const stateRef = useRef({ speed: 1, accentHex: 0xcff367 })

  useEffect(() => {
    const clk = Number(gpuClock) || 1200
    const normSpeed = Math.max(0.45, Math.min(2.8, clk / 1100))
    const useFuchsia = loading || confidenceTier === 'CAUTION' || confidenceTier === 'CONTESTED'
    stateRef.current.speed = loading ? 3.2 : normSpeed
    stateRef.current.accentHex = useFuchsia ? 0xd72f92 : 0xcff367
  }, [gpuClock, confidenceTier, loading])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    // Internal PS1 low-res framebuffer (upscaled via CSS pixelated)
    const INTERNAL_W = 240
    const INTERNAL_H = 136

    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: 'low-power',
    })
    renderer.setSize(INTERNAL_W, INTERNAL_H, false)
    renderer.setPixelRatio(1)
    renderer.setClearColor(0x021b10, 1)

    const scene = new THREE.Scene()
    scene.fog = new THREE.Fog(0x021b10, 4.2, 8.5)

    const camera = new THREE.PerspectiveCamera(36, INTERNAL_W / INTERNAL_H, 0.1, 20)
    camera.position.set(0, 1.55, 4.35)
    camera.lookAt(0, -0.05, 0)

    // Inject PS1 GTE Integer Clip-Space Vertex Snapping ("Geometry Jitter")
    function makePSXMaterial(colorHex, emissiveHex = 0x000000, flatShading = true) {
      const mat = new THREE.MeshLambertMaterial({
        color: colorHex,
        emissive: emissiveHex,
        flatShading,
      })
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uSnapGrid = { value: new THREE.Vector2(68.0, 46.0) }
        shader.vertexShader =
          'uniform vec2 uSnapGrid;\n' +
          shader.vertexShader.replace(
            '#include <project_vertex>',
            `
            #include <project_vertex>
            // Authentic PS1 GTE integer vertex snapping in screen space
            vec4 snapped = gl_Position;
            snapped.xyz = gl_Position.xyz / gl_Position.w;
            snapped.xy = floor(uSnapGrid * snapped.xy) / uSnapGrid;
            snapped.xyz *= gl_Position.w;
            gl_Position = snapped;
            `
          )
      }
      return mat
    }

    const cardGroup = new THREE.Group()

    // 1. Low-poly PCB Board
    const pcbMat = makePSXMaterial(0x07482c, 0x01140b)
    const pcb = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.11, 1.45, 2, 1, 2), pcbMat)
    cardGroup.add(pcb)

    // 2. PCIe / AGP Gold Edge Connector Strip
    const connectorMat = makePSXMaterial(0xcff367, 0x263308)
    const connector = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.08, 0.16), connectorMat)
    connector.position.set(-0.2, -0.07, 0.78)
    cardGroup.add(connector)

    // 3. Rear I/O Bracket
    const bracketMat = makePSXMaterial(0x1b6e49, 0x021b10)
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.52, 1.56), bracketMat)
    bracket.position.set(-1.31, 0.14, 0)
    cardGroup.add(bracket)

    // 4. Central Ceramic GPU Substrate + Exposed Silicon Die Core
    const substrateMat = makePSXMaterial(0x032617, 0x01120a)
    const substrate = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.12, 0.82), substrateMat)
    substrate.position.set(0.05, 0.11, -0.04)
    cardGroup.add(substrate)

    const dieMat = makePSXMaterial(0xcff367, 0x3b4d10)
    const dieCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), dieMat)
    dieCore.scale.set(1.15, 0.55, 1.15)
    dieCore.position.set(0.05, 0.24, -0.04)
    cardGroup.add(dieCore)

    // 5. Four Surrounding Low-Poly VRAM Modules
    const vramMat = makePSXMaterial(0x0d5c3b, 0x021b10)
    const vramOffsets = [
      [-0.64, -0.34],
      [-0.64, 0.26],
      [0.74, -0.34],
      [0.74, 0.26],
    ]
    vramOffsets.forEach(([ox, oz]) => {
      const chip = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 0.22), vramMat)
      chip.position.set(ox, 0.1, oz)
      cardGroup.add(chip)
    })

    // 6. Stepped Low-Poly Heatsink Fins on Right End
    const finMat = makePSXMaterial(0x135e3d, 0x021b10)
    for (let i = 0; i < 3; i += 1) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.26, 1.1), finMat)
      fin.position.set(0.98 + i * 0.12, 0.16, -0.02)
      cardGroup.add(fin)
    }

    // 7. Wireframe PSX Bounding Telemetry Cage
    const wireGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(2.62, 0.15, 1.5))
    const wireMat = new THREE.LineBasicMaterial({ color: 0xcff367, transparent: true, opacity: 0.45 })
    const wireCage = new THREE.LineSegments(wireGeo, wireMat)
    cardGroup.add(wireCage)

    cardGroup.rotation.x = 0.22
    scene.add(cardGroup)

    // Moody Compressed PSX Lighting
    const ambient = new THREE.AmbientLight(0x0c4a2e, 1.35)
    scene.add(ambient)

    const keyLight = new THREE.DirectionalLight(0xcff367, 2.2)
    keyLight.position.set(2.8, 4.0, 2.5)
    scene.add(keyLight)

    const rimLight = new THREE.DirectionalLight(0xd72f92, 1.75)
    rimLight.position.set(-3.2, -1.5, -2.2)
    scene.add(rimLight)

    let rafId = null
    let lastTime = performance.now()

    const animate = (now) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000)
      lastTime = now

      cardGroup.rotation.y += dt * 0.85 * stateRef.current.speed
      dieCore.rotation.y -= dt * 1.9 * stateRef.current.speed

      dieMat.color.setHex(stateRef.current.accentHex)
      wireMat.color.setHex(stateRef.current.accentHex)

      renderer.render(scene, camera)
      rafId = requestAnimationFrame(animate)
    }

    rafId = requestAnimationFrame(animate)

    return () => {
      if (rafId) cancelAnimationFrame(rafId)
      renderer.dispose()
    }
  }, [])

  return (
    <div className="border border-[#135E3D] bg-[#021B10] relative overflow-hidden">
      <div className="flex items-center justify-between px-2.5 py-1 border-b border-[#135E3D] text-[10px] font-code slashed-zero">
        <span className="text-[#89AA38]">GTE // 240x136 VERTEX_SNAP</span>
        <span className="text-[#CFF367]">DIE [{vendor}]</span>
      </div>

      <div className="relative w-full h-32 bg-[#021B10]">
        <canvas
          ref={canvasRef}
          className="w-full h-full block"
          style={{ imageRendering: 'pixelated' }}
        />
        <div className="absolute inset-0 pointer-events-none psx-scanlines opacity-55" />
      </div>
    </div>
  )
}
