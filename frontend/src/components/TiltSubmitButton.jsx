import { useEffect, useRef } from 'react'
import gsap from 'gsap'

/**
 * TiltSubmitButton
 * Smooth 3D perspective lift & tilt powered by GSAP quickTo, paired with a
 * counter-shifting Electric Fuchsia pixel block shadow and tactile press snap.
 */
export default function TiltSubmitButton({ loading, children }) {
  const wrapRef = useRef(null)
  const btnRef = useRef(null)
  const shadowRef = useRef(null)
  const quickRefs = useRef({})

  useEffect(() => {
    const btn = btnRef.current
    const shadow = shadowRef.current
    if (!btn || !shadow) return

    gsap.set(btn, { transformPerspective: 650, transformOrigin: 'center center' })

    quickRefs.current = {
      rotX: gsap.quickTo(btn, 'rotationX', { duration: 0.22, ease: 'power3.out' }),
      rotY: gsap.quickTo(btn, 'rotationY', { duration: 0.22, ease: 'power3.out' }),
      y: gsap.quickTo(btn, 'y', { duration: 0.18, ease: 'power3.out' }),
      scaleX: gsap.quickTo(btn, 'scaleX', { duration: 0.2, ease: 'power2.out' }),
      scaleY: gsap.quickTo(btn, 'scaleY', { duration: 0.2, ease: 'power2.out' }),
      shX: gsap.quickTo(shadow, 'x', { duration: 0.22, ease: 'power3.out' }),
      shY: gsap.quickTo(shadow, 'y', { duration: 0.22, ease: 'power3.out' }),
    }
  }, [])

  function handlePointerMove(e) {
    if (loading || !wrapRef.current) return
    const rect = wrapRef.current.getBoundingClientRect()
    const nx = (e.clientX - rect.left) / rect.width - 0.5 // -0.5 .. 0.5
    const ny = (e.clientY - rect.top) / rect.height - 0.5

    const q = quickRefs.current
    q.rotX?.(-ny * 13)
    q.rotY?.(nx * 15)
    q.y?.(-4)
    q.scaleX?.(1.014)
    q.scaleY?.(1.014)
    q.shX?.(5 - nx * 6)
    q.shY?.(6 - ny * 5)
  }

  function handlePointerLeave() {
    const q = quickRefs.current
    q.rotX?.(0)
    q.rotY?.(0)
    q.y?.(0)
    q.scaleX?.(1)
    q.scaleY?.(1)
    q.shX?.(5)
    q.shY?.(5)
  }

  function handlePointerDown() {
    if (loading) return
    const q = quickRefs.current
    q.rotX?.(0)
    q.rotY?.(0)
    q.y?.(4)
    q.scaleX?.(0.992)
    q.scaleY?.(0.992)
    q.shX?.(1)
    q.shY?.(1)
  }

  function handlePointerUp() {
    if (loading) return
    const q = quickRefs.current
    q.y?.(-3)
    q.scaleX?.(1.01)
    q.scaleY?.(1.01)
    q.shX?.(5)
    q.shY?.(6)
  }

  return (
    <div
      ref={wrapRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      className="relative w-full pt-1 pb-1.5"
    >
      {/* Hard-edged Electric Fuchsia offset block shadow */}
      <div
        ref={shadowRef}
        aria-hidden="true"
        className="absolute inset-x-0 top-1 bottom-1.5 bg-[#D72F92] pointer-events-none"
        style={{ transform: 'translate(5px, 5px)' }}
      />

      <button
        ref={btnRef}
        type="submit"
        disabled={loading}
        className="relative w-full py-3.5 px-5 border-2 border-[#CFF367] bg-[#CFF367] text-[#021B10] font-display text-sm sm:text-base tracking-wider uppercase flex items-center justify-between disabled:opacity-60 will-change-transform"
      >
        <span className="flex items-center gap-2 font-bold">
          <span>▶</span>
          <span>{children}</span>
        </span>
        <span className="font-code slashed-zero text-xs font-bold px-2 py-0.5 bg-[#021B10] text-[#CFF367] border border-[#021B10]">
          {loading ? 'BUSY // 0x01' : 'EXEC // 0x00'}
        </span>
      </button>
    </div>
  )
}
