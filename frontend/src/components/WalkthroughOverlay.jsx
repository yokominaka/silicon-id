import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import ScrambleText from './ScrambleText.jsx'

const TOUR_STEPS = [
  {
    target: 'archive',
    code: '01 / 05',
    title: 'SILICON ARCHIVE',
    body: 'Search 517 unseen GPUs by name, chip, or year. Click any row or press Enter to load its specs.',
  },
  {
    target: 'specs',
    code: '02 / 05',
    title: 'REGISTER INPUT',
    body: 'Enter custom specs or tweak a loaded card. Units and shorthand like 512 MB, 2.4 GHz, or pcie5 convert automatically.',
  },
  {
    target: 'execute',
    code: '03 / 05',
    title: 'EXECUTE SCAN',
    body: 'Trigger the classifier to launch the telemetry scan and lock the vendor signature.',
  },
  {
    target: 'viewport',
    code: '04 / 05',
    title: 'PSX 3D DIE',
    body: 'Low-poly 240x136 GPU card with PS1 vertex snap. Spin tracks clock speed; core shifts Fuchsia on close calls.',
  },
  {
    target: 'results',
    code: '05 / 05',
    title: 'ODOMETER TELEMETRY',
    body: 'Inspect rolling probabilities across all 8 vendors, lead margin, entropy, and derived silicon ratios.',
  },
]

export default function WalkthroughOverlay({ open, onClose }) {
  const [stepIdx, setStepIdx] = useState(0)
  const [rect, setRect] = useState(null)
  const cardRef = useRef(null)
  const frameRef = useRef(null)

  const step = TOUR_STEPS[stepIdx]
  const isLast = stepIdx === TOUR_STEPS.length - 1

  useEffect(() => {
    if (open) {
      setStepIdx(0)
    }
  }, [open])

  // Measure target element & keep spotlight aligned on resize/scroll
  useEffect(() => {
    if (!open) return

    function updatePosition() {
      const el = document.querySelector(`[data-tour="${step.target}"]`)
      if (!el) {
        setRect(null)
        return
      }
      const r = el.getBoundingClientRect()
      setRect({
        top: r.top,
        left: r.left,
        width: r.width,
        height: r.height,
      })
    }

    const el = document.querySelector(`[data-tour="${step.target}"]`)
    if (el) {
      el.scrollIntoView({ behavior: 'auto', block: 'center' })
    }

    const rafId = requestAnimationFrame(() => {
      updatePosition()
    })
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)

    return () => {
      cancelAnimationFrame(rafId)
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
    }
  }, [open, step.target])

  // Snappy PSX hop animation on each step transition
  useEffect(() => {
    if (!open) return
    if (cardRef.current) {
      gsap.fromTo(
        cardRef.current,
        { y: -8, opacity: 0.75 },
        { y: 0, opacity: 1, duration: 0.22, ease: 'back.out(2.4)', overwrite: 'auto' }
      )
    }
    if (frameRef.current) {
      gsap.fromTo(
        frameRef.current,
        { scaleX: 1.02, scaleY: 1.02 },
        { scaleX: 1, scaleY: 1, duration: 0.2, ease: 'power2.out', overwrite: 'auto' }
      )
    }
  }, [open, stepIdx])

  // Keyboard navigation (Escape, ArrowRight, ArrowLeft)
  useEffect(() => {
    if (!open) return
    function onKey(e) {
      if (e.key === 'Escape') {
        onClose()
      } else if (e.key === 'ArrowRight' || e.key === 'Enter') {
        e.preventDefault()
        if (isLast) onClose()
        else setStepIdx((s) => s + 1)
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        setStepIdx((s) => Math.max(0, s - 1))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, isLast, onClose])

  if (!open) return null

  const pad = 6
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800
  const cardW = Math.min(360, vw - 24)

  // Place briefing card neatly near the spotlight without covering it
  let cardStyle = {
    top: '50%',
    left: '50%',
    transform: 'translate(-50%, -50%)',
    width: `${cardW}px`,
  }

  if (rect) {
    const spaceRight = vw - (rect.left + rect.width)
    const spaceLeft = rect.left
    const spaceBelow = vh - (rect.top + rect.height)
    const spaceAbove = rect.top

    if (spaceRight >= cardW + 28) {
      cardStyle = {
        top: `${Math.max(16, Math.min(vh - 230, rect.top))}px`,
        left: `${rect.left + rect.width + 16}px`,
        width: `${cardW}px`,
      }
    } else if (spaceLeft >= cardW + 28) {
      cardStyle = {
        top: `${Math.max(16, Math.min(vh - 230, rect.top))}px`,
        left: `${Math.max(12, rect.left - cardW - 16)}px`,
        width: `${cardW}px`,
      }
    } else if (spaceBelow >= 210) {
      cardStyle = {
        top: `${rect.top + rect.height + 14}px`,
        left: `${Math.max(12, Math.min(vw - cardW - 12, rect.left))}px`,
        width: `${cardW}px`,
      }
    } else if (spaceAbove >= 210) {
      cardStyle = {
        top: `${Math.max(16, rect.top - 210)}px`,
        left: `${Math.max(12, Math.min(vw - cardW - 12, rect.left))}px`,
        width: `${cardW}px`,
      }
    } else {
      cardStyle = {
        bottom: '20px',
        right: '20px',
        width: `${cardW}px`,
      }
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="System Walkthrough"
      className="fixed inset-0 z-50"
    >
      {/* Click-outside backdrop — only dims when no spotlight rect exists; otherwise box-shadow creates a crystal-clear cutout */}
      <div
        onClick={onClose}
        className={`fixed inset-0 ${rect ? 'bg-transparent' : 'bg-[#021B10]/80'}`}
      />

      {/* Crisp PSX Spotlight Cutout Frame (bright, unobstructed interior!) */}
      {rect && (
        <div
          ref={frameRef}
          className="fixed pointer-events-none border-2 border-[#CFF367]"
          style={{
            top: `${rect.top - pad}px`,
            left: `${rect.left - pad}px`,
            width: `${rect.width + pad * 2}px`,
            height: `${rect.height + pad * 2}px`,
            boxShadow: '0 0 0 9999px rgba(2, 27, 16, 0.80), 4px 4px 0px #D72F92',
          }}
        >
          {/* Fuchsia PSX corner ticks */}
          <span className="absolute -top-1 -left-1 w-2.5 h-2.5 bg-[#D72F92]" />
          <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-[#D72F92]" />
          <span className="absolute -bottom-1 -left-1 w-2.5 h-2.5 bg-[#D72F92]" />
          <span className="absolute -bottom-1 -right-1 w-2.5 h-2.5 bg-[#D72F92]" />
        </div>
      )}

      {/* Neo-Swiss PSX Briefing Card */}
      <div
        ref={cardRef}
        style={cardStyle}
        className="fixed z-10 border-2 border-[#CFF367] bg-[#021B10] shadow-[6px_6px_0px_#D72F92] psx-dither-panel"
      >
        <div className="flex items-center justify-between px-3.5 py-2 border-b border-[#135E3D] bg-[#04321E]">
          <span className="font-code slashed-zero text-xs font-bold text-[#D72F92]">
            BRIEFING // {step.code}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="font-code slashed-zero text-xs text-[#89AA38] hover:text-[#CFF367] px-1"
          >
            [ESC]
          </button>
        </div>

        <div className="p-4 space-y-2.5">
          <h3 className="font-display text-base text-[#CFF367] tracking-wide">
            <ScrambleText text={step.title} duration={0.28} />
          </h3>
          <p className="font-swiss text-sm text-[#CFF367]/90 leading-snug">
            {step.body}
          </p>

          {/* 5-Block Step Progress Bar */}
          <div className="grid grid-cols-5 gap-1 pt-1">
            {TOUR_STEPS.map((s, idx) => (
              <div
                key={s.code}
                className={`h-1.5 ${
                  idx < stepIdx
                    ? 'bg-[#D72F92]'
                    : idx === stepIdx
                    ? 'bg-[#CFF367]'
                    : 'bg-[#0B3D25]'
                }`}
              />
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-t border-[#135E3D] bg-[#01140B] font-code slashed-zero text-xs">
          <button
            type="button"
            onClick={onClose}
            className="text-[#89AA38] hover:text-[#D72F92] px-1.5 py-1"
          >
            SKIP
          </button>

          <div className="flex items-center gap-2">
            {stepIdx > 0 && (
              <button
                type="button"
                onClick={() => setStepIdx((s) => s - 1)}
                className="px-2.5 py-1 psx-btn"
              >
                ◀ BACK
              </button>
            )}
            <button
              type="button"
              onClick={() => (isLast ? onClose() : setStepIdx((s) => s + 1))}
              className="px-3 py-1 psx-btn psx-btn-active"
            >
              {isLast ? 'DONE ▶' : 'NEXT ▶'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
