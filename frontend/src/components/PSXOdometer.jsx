import { useEffect, useRef } from 'react'
import gsap from 'gsap'

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']

function DigitDrum({ digit, delay = 0 }) {
  const trackRef = useRef(null)

  useEffect(() => {
    if (!trackRef.current) return
    gsap.to(trackRef.current, {
      yPercent: -Number(digit) * 10,
      duration: 0.62,
      delay,
      ease: 'power3.out',
      overwrite: 'auto',
    })
  }, [digit, delay])

  return (
    <span
      className="inline-block overflow-hidden align-bottom relative"
      style={{ height: '1.15em', lineHeight: '1.15em', width: '0.64em' }}
    >
      <span
        ref={trackRef}
        className="flex flex-col text-center will-change-transform"
        style={{ lineHeight: '1.15em' }}
      >
        {DIGITS.map((d) => (
          <span key={d} style={{ height: '1.15em', lineHeight: '1.15em' }}>
            {d}
          </span>
        ))}
      </span>
    </span>
  )
}

/**
 * PSXOdometer
 * Renders each numerical digit as an independent rolling vertical 0-9 drum
 * with slashed zeros (JetBrains Mono) and non-digit symbols inline.
 */
export default function PSXOdometer({
  value,
  decimals = 1,
  prefix = '',
  suffix = '',
  padDigits = 0,
  className = '',
}) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return (
      <span className={`font-code slashed-zero inline-flex items-baseline ${className}`}>
        N/A
      </span>
    )
  }

  const num = Number(value)
  const sign = num < 0 ? '-' : ''
  const absFixed = Math.abs(num).toFixed(decimals)
  const [intPartRaw, decPart] = absFixed.split('.')
  const intPart = padDigits > 0 ? intPartRaw.padStart(padDigits, '0') : intPartRaw
  const formatted = decPart !== undefined ? `${sign}${intPart}.${decPart}` : `${sign}${intPart}`

  const chars = `${prefix}${formatted}${suffix}`.split('')
  let digitIndex = 0

  return (
    <span
      className={`font-code slashed-zero inline-flex items-baseline select-none ${className}`}
      aria-label={`${prefix}${formatted}${suffix}`}
    >
      {chars.map((ch, idx) => {
        if (ch >= '0' && ch <= '9') {
          const stagger = digitIndex * 0.032
          digitIndex += 1
          return <DigitDrum key={`pos-${idx}`} digit={ch} delay={stagger} />
        }
        return (
          <span
            key={`sym-${idx}-${ch}`}
            className="inline-block"
            style={{ lineHeight: '1.15em' }}
          >
            {ch === ' ' ? '\u00A0' : ch}
          </span>
        )
      })}
    </span>
  )
}
