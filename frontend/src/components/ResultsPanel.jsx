import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import PSXOdometer from './PSXOdometer.jsx'
import ScrambleText from './ScrambleText.jsx'
import RE1LoaderBay from './RE1LoaderBay.jsx'
import PSXDieViewport from './PSXDieViewport.jsx'

export default function ResultsPanel({ result, error, loading, currentClock }) {
  const topRowRef = useRef(null)

  // Selection hop on the #1 winning manufacturer row when prediction resolves
  useEffect(() => {
    if (!loading && result && topRowRef.current) {
      gsap.fromTo(
        topRowRef.current,
        { x: 10, y: -4 },
        { x: 0, y: 0, duration: 0.28, ease: 'back.out(2.6)' }
      )
    }
  }, [loading, result])

  const activeVendor = loading
    ? 'SCAN'
    : result?.predicted_manufacturer || 'IDLE'
  const activeTier = result?.confidence_tier || 'LOCKED'

  return (
    <div className="space-y-4">
      {/* Low-Poly 240x136 Vertex-Jittered PSX 3D GPU Die Viewport */}
      <div data-tour="viewport">
        <PSXDieViewport
          gpuClock={result?.canonical_input?.gpuClock ?? currentClock}
          confidenceTier={activeTier}
          loading={loading}
          vendor={activeVendor}
        />
      </div>

      <div data-tour="results">
      {loading ? (
        <RE1LoaderBay />
      ) : error ? (
        <section className="border-2 border-[#D72F92] bg-[#021B10] p-4 space-y-2">
          <div className="font-display text-xs text-[#D72F92] tracking-wider">
            FAULT // PIPELINE EXCEPTION
          </div>
          <p className="font-code slashed-zero text-xs text-[#CFF367]">{error}</p>
        </section>
      ) : !result ? (
        <section className="border border-[#135E3D] bg-[#032617] p-5 space-y-3 psx-dither-panel">
          <div className="flex items-baseline gap-2.5 border-b border-[#135E3D] pb-2">
            <span className="font-code slashed-zero text-xs text-[#D72F92] font-bold">03</span>
            <h2 className="font-display text-sm tracking-wider uppercase text-[#CFF367]">
              TELEMETRY STANDBY
            </h2>
          </div>
          <p className="font-swiss text-sm text-[#CFF367]/85 leading-relaxed">
            Select an archive preset on the left or input custom silicon specifications, then trigger{' '}
            <span className="font-code slashed-zero text-[#D72F92]">EXECUTE</span> to engage the 300-tree
            Random Forest classifier.
          </p>
        </section>
      ) : (
        <section className="border border-[#CFF367] bg-[#032617] divide-y divide-[#135E3D]">
          {/* Neo-Swiss Verdict Header */}
          <div className="p-4 bg-[#021B10] psx-dither-panel">
            <div className="flex items-center justify-between text-[11px] font-code slashed-zero text-[#89AA38] mb-1">
              <span>03 // VERDICT [{result.product_name}]</span>
              <span
                className={
                  result.confidence_tier === 'LOCKED'
                    ? 'text-[#CFF367] font-bold'
                    : 'text-[#D72F92] font-bold'
                }
              >
                STATUS:{result.confidence_tier}
              </span>
            </div>

            <div className="flex items-baseline justify-between gap-3 mt-1">
              <h2 className="font-display text-2xl sm:text-3xl text-[#CFF367] tracking-tight">
                <ScrambleText text={result.predicted_manufacturer} duration={0.4} />
              </h2>
              <div className="text-2xl sm:text-3xl font-bold text-[#CFF367]">
                <PSXOdometer value={result.confidence * 100} decimals={1} suffix="%" />
              </div>
            </div>

            {/* Preset Ground Truth Verification Strip */}
            {result.actual_manufacturer && (
              <div
                className={`mt-3 px-3 py-1.5 border font-code slashed-zero text-xs flex items-center justify-between ${
                  result.is_correct
                    ? 'border-[#CFF367] bg-[#04321E] text-[#CFF367]'
                    : 'border-[#D72F92] bg-[#1F0716] text-[#D72F92]'
                }`}
              >
                <span>ACTUAL_VENDOR // {result.actual_manufacturer}</span>
                <span className="font-bold">
                  {result.is_correct ? 'MATCH [0x01]' : 'DRIFT / MISS [0x00]'}
                </span>
              </div>
            )}
          </div>

          {/* 3-Cell Swiss Confidence Margin & Entropy Strip (Rolling Odometers) */}
          <div className="grid grid-cols-3 divide-x divide-[#135E3D] bg-[#021B10]">
            <div className="p-3">
              <div className="font-swiss text-[10px] uppercase tracking-wider text-[#89AA38]">
                Runner-Up (#2)
              </div>
              <div className="font-swiss font-bold text-sm text-[#CFF367] mt-0.5 truncate">
                {result.runner_up_manufacturer}
              </div>
              <div className="text-xs text-[#D72F92]">
                <PSXOdometer value={result.runner_up_probability * 100} decimals={1} suffix="%" />
              </div>
            </div>

            <div className="p-3">
              <div className="font-swiss text-[10px] uppercase tracking-wider text-[#89AA38]">
                Lead Margin
              </div>
              <div className="text-base font-bold text-[#CFF367] mt-0.5">
                <PSXOdometer
                  value={result.confidence_margin * 100}
                  decimals={1}
                  prefix="+"
                  suffix="%"
                />
              </div>
              <div className="font-code slashed-zero text-[10px] text-[#89AA38]">
                {result.confidence_margin < 0.15 ? 'BORDERLINE' : 'DECISIVE'}
              </div>
            </div>

            <div className="p-3">
              <div className="font-swiss text-[10px] uppercase tracking-wider text-[#89AA38]">
                Entropy
              </div>
              <div className="text-base font-bold text-[#CFF367] mt-0.5">
                <PSXOdometer value={result.normalized_entropy * 100} decimals={1} suffix="%" />
              </div>
              <div className="font-code slashed-zero text-[10px] text-[#89AA38]">00.0% = PURE</div>
            </div>
          </div>

          {/* 8-Vendor Probability Odometer Matrix (Stepped PSX Bars) */}
          <div className="p-4 space-y-2.5 bg-[#032617]">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xs uppercase tracking-wider text-[#CFF367]">
                8-VENDOR PROBABILITY MATRIX
              </h3>
              <span className="font-code slashed-zero text-[10px] text-[#89AA38]">RF_TREES=300</span>
            </div>

            <div className="space-y-2">
              {result.probabilities.map((item, idx) => {
                const isTop = idx === 0
                const isRunnerUp = idx === 1
                const segmentsFilled = Math.round(item.probability * 20)

                return (
                  <div
                    key={item.manufacturer}
                    ref={isTop ? topRowRef : null}
                    className={`p-2 border ${
                      isTop
                        ? 'border-[#CFF367] bg-[#021B10]'
                        : 'border-[#0D442B] bg-[#021B10]/55'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="flex items-center gap-1.5 font-swiss font-bold">
                        <span className="font-code slashed-zero text-[11px] text-[#89AA38]">
                          0{idx + 1}
                        </span>
                        {isTop && <span className="text-[#D72F92] font-code">▶</span>}
                        <span className={isTop ? 'text-[#CFF367]' : 'text-[#CFF367]/80'}>
                          {item.manufacturer}
                        </span>
                      </span>

                      <PSXOdometer
                        value={item.probability * 100}
                        decimals={1}
                        padDigits={2}
                        suffix="%"
                        className={`text-xs font-bold ${
                          isTop
                            ? 'text-[#CFF367]'
                            : isRunnerUp
                            ? 'text-[#D72F92]'
                            : 'text-[#89AA38]'
                        }`}
                      />
                    </div>

                    {/* 20-Segment Quantized PSX Probability Bar */}
                    <div className="grid grid-cols-20 gap-0.5 h-2.5 bg-[#01120A] p-0.5 border border-[#0D442B]">
                      {Array.from({ length: 20 }).map((_, sIdx) => {
                        const on = sIdx < segmentsFilled
                        const cellColor = !on
                          ? 'bg-[#052617]'
                          : isTop
                          ? 'bg-[#CFF367]'
                          : isRunnerUp
                          ? 'bg-[#D72F92]'
                          : 'bg-[#2C7A56]'
                        return <div key={sIdx} className={cellColor} />
                      })}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Live Derived Silicon Physics Ratios (Custom Transformer Readout) */}
          {result.derived_silicon && (
            <div className="p-4 bg-[#021B10] space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xs uppercase tracking-wider text-[#CFF367]">
                  DERIVED SILICON RATIOS
                </h3>
                <span className="font-code slashed-zero text-[10px] text-[#D72F92]">
                  {result.derived_silicon.architecture_era} // {result.derived_silicon.bus_family}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-px bg-[#135E3D] border border-[#135E3D]">
                <div className="bg-[#032617] p-2.5">
                  <div className="font-swiss text-[10px] uppercase text-[#89AA38]">
                    Shaders / TMU
                  </div>
                  <div className="text-sm font-bold text-[#CFF367] mt-0.5">
                    <PSXOdometer
                      value={result.derived_silicon.shaders_per_tmu}
                      decimals={1}
                      suffix="x"
                    />
                  </div>
                </div>

                <div className="bg-[#032617] p-2.5">
                  <div className="font-swiss text-[10px] uppercase text-[#89AA38]">TMU / ROP</div>
                  <div className="text-sm font-bold text-[#CFF367] mt-0.5">
                    <PSXOdometer
                      value={result.derived_silicon.tmu_per_rop}
                      decimals={2}
                      suffix="x"
                    />
                  </div>
                </div>

                <div className="bg-[#032617] p-2.5">
                  <div className="font-swiss text-[10px] uppercase text-[#89AA38]">
                    Pixel Fillrate
                  </div>
                  <div className="text-sm font-bold text-[#CFF367] mt-0.5">
                    <PSXOdometer
                      value={result.derived_silicon.pixel_fillrate_gpix}
                      decimals={1}
                      suffix=" GP/s"
                    />
                  </div>
                </div>

                <div className="bg-[#032617] p-2.5">
                  <div className="font-swiss text-[10px] uppercase text-[#89AA38]">
                    Texture Fillrate
                  </div>
                  <div className="text-sm font-bold text-[#CFF367] mt-0.5">
                    <PSXOdometer
                      value={result.derived_silicon.texture_fillrate_gtex}
                      decimals={1}
                      suffix=" GT/s"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Pipeline Diagnostic Flags */}
          {result.pipeline_notes && result.pipeline_notes.length > 0 && (
            <div className="p-3 bg-[#021B10] psx-bayer-strip space-y-1">
              {result.pipeline_notes.map((note, idx) => (
                <div
                  key={idx}
                  className="font-code slashed-zero text-[11px] text-[#CFF367] flex items-start gap-1.5"
                >
                  <span className="text-[#D72F92]">■</span>
                  <span>{note}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
      </div>
    </div>
  )
}
