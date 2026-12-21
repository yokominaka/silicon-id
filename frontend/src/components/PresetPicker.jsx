import { useMemo, useRef, useState } from 'react'
import Fuse from 'fuse.js'
import gsap from 'gsap'

function HighlightedText({ text, indices }) {
  if (!indices || indices.length === 0) return <>{text}</>
  const parts = []
  let lastIdx = 0
  indices.forEach(([start, end], i) => {
    if (start > lastIdx) {
      parts.push(<span key={`n-${i}`}>{text.slice(lastIdx, start)}</span>)
    }
    parts.push(
      <mark key={`m-${i}`} className="bg-[#D72F92] text-[#021B10] font-bold px-0.5">
        {text.slice(start, end + 1)}
      </mark>
    )
    lastIdx = end + 1
  })
  if (lastIdx < text.length) {
    parts.push(<span key="tail">{text.slice(lastIdx)}</span>)
  }
  return <>{parts}</>
}

export default function PresetPicker({ testGpus, selectedId, onSelectPreset }) {
  const [query, setQuery] = useState('')
  const [vendorFilter, setVendorFilter] = useState('ALL')
  const [kbdIdx, setKbdIdx] = useState(0)
  const listRef = useRef(null)

  const vendors = useMemo(() => {
    const uniq = new Set(testGpus.map((g) => g.actualManufacturer))
    return ['ALL', ...Array.from(uniq).sort()]
  }, [testGpus])

  const pool = useMemo(() => {
    if (vendorFilter === 'ALL') return testGpus
    return testGpus.filter((g) => g.actualManufacturer === vendorFilter)
  }, [testGpus, vendorFilter])

  const searchIndex = useMemo(() => {
    return new Fuse(pool, {
      keys: [
        { name: 'productName', weight: 0.5 },
        { name: 'gpuChip', weight: 0.25 },
        { name: 'actualManufacturer', weight: 0.15 },
        { name: 'specs.memType', weight: 0.05 },
        { name: 'tag', weight: 0.05 },
      ],
      threshold: 0.38,
      ignoreLocation: true,
      includeMatches: true,
      minMatchCharLength: 1,
    })
  }, [pool])

  const results = useMemo(() => {
    const q = query.trim()
    if (!q) {
      return pool.slice(0, 50).map((item) => ({ item, matches: [] }))
    }
    return searchIndex.search(q, { limit: 50 })
  }, [searchIndex, pool, query])

  function triggerHop(el) {
    if (!el) return
    gsap.fromTo(
      el,
      { y: -5, x: 4 },
      { y: 0, x: 0, duration: 0.2, ease: 'back.out(2.8)', overwrite: 'auto' }
    )
  }

  function handlePick(preset, e) {
    if (e?.currentTarget) {
      triggerHop(e.currentTarget)
    }
    onSelectPreset(preset)
  }

  function handleSearchKeyDown(e) {
    if (results.length === 0) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setKbdIdx((prev) => Math.min(results.length - 1, prev + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setKbdIdx((prev) => Math.max(0, prev - 1))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      const picked = results[kbdIdx]?.item
      if (picked) {
        const rowEl = listRef.current?.querySelector(`[data-row-idx="${kbdIdx}"]`)
        triggerHop(rowEl)
        onSelectPreset(picked)
      }
    }
  }

  return (
    <section data-tour="archive" className="border border-[#135E3D] bg-[#032617]">
      {/* Neo-Swiss Section Header */}
      <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-[#135E3D] bg-[#021B10]">
        <div className="flex items-baseline gap-2.5">
          <span className="font-code slashed-zero text-xs text-[#D72F92] font-bold">01</span>
          <h2 className="font-display text-sm tracking-wider uppercase text-[#CFF367]">
            SILICON ARCHIVE
          </h2>
        </div>
        <span className="font-code slashed-zero text-xs text-[#89AA38]">
          [{testGpus.length} GPUS]
        </span>
      </div>

      <div className="p-3 space-y-2.5 bg-[#032617]">
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <input
              id="archive-search-query"
              name="archiveSearchQuery"
              aria-label="Search GPU archive"
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setKbdIdx(0)
              }}
              onKeyDown={handleSearchKeyDown}
              placeholder="Search GPU name, chip (AD102, Navi), or year..."
              className="w-full border border-[#CFF367] bg-[#021B10] text-[#CFF367] placeholder-[#5A7D4C] px-3 py-2 text-xs font-code slashed-zero focus:outline-none focus:border-[#D72F92]"
            />
          </div>

          <select
            id="archive-vendor-filter"
            name="archiveVendorFilter"
            aria-label="Filter archive by manufacturer"
            value={vendorFilter}
            onChange={(e) => {
              setVendorFilter(e.target.value)
              setKbdIdx(0)
            }}
            className="border border-[#CFF367] bg-[#021B10] text-[#CFF367] px-3 py-2 text-xs font-code slashed-zero focus:outline-none focus:border-[#D72F92]"
          >
            {vendors.map((v) => (
              <option key={v} value={v}>
                {v === 'ALL' ? 'VENDOR // ALL (8)' : `VENDOR // ${v}`}
              </option>
            ))}
          </select>
        </div>

        <div
          ref={listRef}
          className="border border-[#135E3D] bg-[#021B10] max-h-56 overflow-y-auto divide-y divide-[#0A3B24]"
        >
          {results.length === 0 ? (
            <div className="p-4 text-xs font-code slashed-zero text-[#D72F92]">
              0x00 // NO MATCHES FOUND IN ARCHIVE.
            </div>
          ) : (
            results.map(({ item: preset, matches }, idx) => {
              const active = selectedId === preset.id
              const kbdActive = idx === kbdIdx
              const nameMatch = matches?.find((m) => m.key === 'productName')?.indices
              const chipMatch = matches?.find((m) => m.key === 'gpuChip')?.indices

              return (
                <button
                  key={preset.id}
                  data-row-idx={idx}
                  type="button"
                  onClick={(e) => handlePick(preset, e)}
                  onMouseEnter={() => setKbdIdx(idx)}
                  className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between gap-2 transition-colors ${
                    active
                      ? 'bg-[#CFF367] text-[#021B10] font-bold'
                      : kbdActive
                      ? 'bg-[#074228] text-[#CFF367]'
                      : 'text-[#CFF367] hover:bg-[#063822]'
                  }`}
                >
                  <div className="min-w-0 flex items-center gap-2">
                    <span className="font-code text-[#D72F92] w-3 shrink-0">
                      {active || kbdActive ? '▶' : ''}
                    </span>
                    <span className="font-swiss font-semibold truncate">
                      <HighlightedText text={preset.productName} indices={nameMatch} />
                    </span>
                    <span
                      className={`font-code slashed-zero text-[11px] shrink-0 ${
                        active ? 'text-[#04321E]' : 'text-[#89AA38]'
                      }`}
                    >
                      [<HighlightedText text={preset.gpuChip} indices={chipMatch} /> ·{' '}
                      {preset.specs.releaseYear ?? 'N/A'}]
                    </span>
                  </div>

                  <span
                    className={`font-code slashed-zero text-[11px] px-1.5 py-0.5 border shrink-0 ${
                      active
                        ? 'border-[#021B10] bg-[#021B10] text-[#CFF367]'
                        : 'border-[#135E3D] text-[#CFF367]'
                    }`}
                  >
                    {preset.actualManufacturer}
                  </span>
                </button>
              )
            })
          )}
        </div>
      </div>
    </section>
  )
}
