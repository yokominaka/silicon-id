import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'

const STATUS_STAGES = [
  { pct: 18, addr: '0x80010A20', msg: 'PARSING BUS & REGISTER TOKENS...' },
  { pct: 44, addr: '0x80014C88', msg: 'COMPUTING SILICON RATIOS [TMU/ROP]...' },
  { pct: 75, addr: '0x80019F10', msg: 'TRAVERSING 300 ENTROPY TREES...' },
  { pct: 100, addr: '0x8001FF00', msg: 'LOCKING VENDOR SIGNATURE...' },
]

/**
 * RE1LoaderBay
 * Resident Evil 1 (PSX 1996) inspired recessed Bio-Telemetry loading bay:
 * - Quantized ECG bio-scope pulse waveform
 * - 16-segment stepped Fuchsia -> Acid Lime block bar
 */
export default function RE1LoaderBay() {
  const pulseRef = useRef(null)
  const [activeBlocks, setActiveBlocks] = useState(2)
  const [stageIdx, setStageIdx] = useState(0)

  useEffect(() => {
    const state = { blocks: 1 }
    const tl = gsap.timeline()

    tl.to(state, {
      blocks: 16,
      duration: 0.66,
      ease: 'steps(15)',
      onUpdate: () => {
        const b = Math.max(1, Math.min(16, Math.round(state.blocks)))
        setActiveBlocks(b)
        const sIdx = Math.min(3, Math.floor(((b - 1) / 16) * 4))
        setStageIdx(sIdx)
      },
    })

    if (pulseRef.current) {
      gsap.fromTo(
        pulseRef.current,
        { xPercent: -50 },
        {
          xPercent: 0,
          duration: 0.55,
          ease: 'steps(12)',
          repeat: -1,
        }
      )
    }

    return () => {
      tl.kill()
    }
  }, [])

  const stage = STATUS_STAGES[stageIdx] || STATUS_STAGES[0]
  const pct = Math.round((activeBlocks / 16) * 100)

  return (
    <section
      aria-live="polite"
      className="border border-[#CFF367] bg-[#021B10] p-4 space-y-4 psx-dither-panel"
    >
      {/* Top RE1 Status Header */}
      <div className="flex items-center justify-between border-b border-[#135E3D] pb-2">
        <div className="flex items-center gap-2">
          <span className="inline-block w-2.5 h-2.5 bg-[#D72F92] psx-blink" />
          <span className="font-display text-xs tracking-wider text-[#D72F92]">
            CONDITION // SCANNING
          </span>
        </div>
        <span className="font-code slashed-zero text-xs text-[#CFF367]">
          MEM {stage.addr}
        </span>
      </div>

      {/* Recessed RE1 ECG Oscilloscope Chamber */}
      <div className="relative h-20 border border-[#135E3D] bg-[#01120A] overflow-hidden psx-scanlines">
        {/* Background scope grid */}
        <div
          className="absolute inset-0 opacity-25"
          style={{
            backgroundImage:
              'linear-gradient(to right, #135E3D 1px, transparent 1px), linear-gradient(to bottom, #135E3D 1px, transparent 1px)',
            backgroundSize: '16px 16px',
          }}
        />

        {/* Scrolling PSX ECG Waveform (doubled width for seamless loop) */}
        <svg
          ref={pulseRef}
          viewBox="0 0 600 80"
          preserveAspectRatio="none"
          className="absolute inset-y-0 left-0 w-[200%] h-full"
          shapeRendering="crispEdges"
        >
          <polyline
            fill="none"
            stroke="#D72F92"
            strokeWidth="3"
            opacity="0.35"
            points="0,44 55,44 65,34 75,50 86,12 98,68 110,26 122,44 210,44 222,36 232,48 242,14 254,66 266,28 278,44 365,44 375,34 385,50 396,12 408,68 420,26 432,44 510,44 522,36 532,48 542,14 554,66 566,28 578,44 600,44"
          />
          <polyline
            fill="none"
            stroke="#CFF367"
            strokeWidth="2"
            points="0,42 55,42 65,32 75,48 86,10 98,66 110,24 122,42 210,42 222,34 232,46 242,12 254,64 266,26 278,42 365,42 375,32 385,48 396,10 408,66 420,24 432,42 510,42 522,34 532,46 542,12 554,64 566,26 578,42 600,42"
          />
        </svg>

        <div className="absolute top-1.5 left-2 font-code slashed-zero text-[10px] text-[#89AA38]">
          BIO-TELEMETRY // RF-300
        </div>
        <div className="absolute bottom-1.5 right-2 font-code slashed-zero text-xs font-bold text-[#CFF367]">
          {String(pct).padStart(3, '0')}%
        </div>
      </div>

      {/* 16-Block Segmented PSX Loading Bar (Fuchsia -> Lime transition) */}
      <div>
        <div className="grid grid-cols-16 gap-1 p-1.5 border border-[#CFF367] bg-[#01120A]">
          {Array.from({ length: 16 }).map((_, idx) => {
            const filled = idx < activeBlocks
            const isHazardZone = idx < 6
            const bg = !filled
              ? 'bg-[#062919]'
              : isHazardZone
              ? 'bg-[#D72F92]'
              : 'bg-[#CFF367]'
            return <div key={idx} className={`h-4 ${bg} border border-[#021B10]`} />
          })}
        </div>

        <div className="flex items-center justify-between mt-2 font-code slashed-zero text-xs">
          <span className="text-[#CFF367]">{stage.msg}</span>
          <span className="text-[#D72F92]">[{String(activeBlocks).padStart(2, '0')}/16]</span>
        </div>
      </div>
    </section>
  )
}
