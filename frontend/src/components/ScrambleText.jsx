import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'

const GLYPHS = '0123456789ABCDEF/#*<>[]+='

/**
 * ScrambleText
 * Restrained PSX BIOS glyph scramble used strictly on high-signal verdict/mode transitions.
 */
export default function ScrambleText({ text, duration = 0.42, className = '' }) {
  const [display, setDisplay] = useState(text || '')
  const tweenRef = useRef(null)

  useEffect(() => {
    const target = String(text ?? '')
    if (tweenRef.current) {
      tweenRef.current.kill()
    }

    const state = { progress: 0 }
    tweenRef.current = gsap.to(state, {
      progress: 1,
      duration,
      ease: 'power2.out',
      onUpdate: () => {
        const lockCount = Math.floor(state.progress * target.length)
        let out = ''
        for (let i = 0; i < target.length; i += 1) {
          const ch = target[i]
          if (ch === ' ') {
            out += ' '
          } else if (i < lockCount) {
            out += ch
          } else {
            const glyphIdx = (i * 7 + Math.floor(state.progress * 29)) % GLYPHS.length
            out += GLYPHS[glyphIdx]
          }
        }
        setDisplay(out)
      },
      onComplete: () => {
        setDisplay(target)
      },
    })

    return () => {
      if (tweenRef.current) tweenRef.current.kill()
    }
  }, [text, duration])

  return <span className={className}>{display}</span>
}
