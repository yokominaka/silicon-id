/**
 * Postel's Law Frontend Parser & Canonicalizer
 * "Be liberal in what you accept, be conservative in what you send."
 */

const NULL_TOKENS = new Set(['', 'none', 'null', 'nan', 'n/a', 'na', '-', '--', 'shared', 'system'])

export function parseGeneralNumber(raw) {
  if (raw === null || raw === undefined) return { value: null, hint: null }
  const s = String(raw).trim()
  if (NULL_TOKENS.has(s.toLowerCase())) return { value: null, hint: s ? 'NULL' : null }

  const cleaned = s.replace(/,/g, '').replace(/_/g, '')
  const match = cleaned.match(/[-+]?\d*\.?\d+/)
  if (!match) return { value: null, error: 'Unrecognized numeric input' }

  const num = Number(match[0])
  if (Number.isNaN(num) || num < 0) return { value: null, error: 'Must be >= 0' }

  const changed = String(num) !== s
  return { value: num, hint: changed ? `→ ${num}` : null }
}

export function parseVramGb(raw) {
  if (raw === null || raw === undefined) return { value: null, hint: null }
  const s = String(raw).trim()
  const low = s.toLowerCase()
  if (NULL_TOKENS.has(low) || low.includes('shared')) {
    return { value: null, hint: s ? '→ SHARED (NULL)' : null }
  }

  const base = parseGeneralNumber(s)
  if (base.error || base.value === null) return base

  let val = base.value
  let unitConverted = false
  if (low.includes('tb')) {
    val = Number((val * 1000).toFixed(6))
    unitConverted = true
  } else if (low.includes('mb')) {
    val = Number((val / 1000).toFixed(6))
    unitConverted = true
  } else if (low.includes('kb')) {
    val = Number((val / 1_000_000).toFixed(6))
    unitConverted = true
  }

  const changed = unitConverted || String(val) !== s
  return { value: val, hint: changed ? `→ ${val} GB` : null }
}

export function parseClockMhz(raw) {
  if (raw === null || raw === undefined) return { value: null, hint: null }
  const s = String(raw).trim()
  const low = s.toLowerCase()
  if (NULL_TOKENS.has(low)) return { value: null, hint: s ? '→ NULL' : null }

  const base = parseGeneralNumber(s)
  if (base.error || base.value === null) return base

  let val = base.value
  let unitConverted = false
  if (low.includes('ghz')) {
    val = Number((val * 1000).toFixed(2))
    unitConverted = true
  } else if (low.includes('khz')) {
    val = Number((val / 1000).toFixed(3))
    unitConverted = true
  }

  const changed = unitConverted || String(val) !== s
  return { value: val, hint: changed ? `→ ${val} MHz` : null }
}

export function normalizeBusString(raw, knownBuses = []) {
  const s = String(raw ?? '').trim().replace(/\s+/g, ' ')
  if (!s) return { value: 'PCIe 4.0 x16', hint: '→ DEFAULT PCIe 4.0 x16' }

  const low = s.toLowerCase()
  if (['igp', 'integrated', 'onboard', 'soc'].includes(low)) {
    return { value: 'IGP', hint: s !== 'IGP' ? '→ IGP' : null }
  }
  if (['ring bus', 'ringbus', 'ring'].includes(low)) {
    return { value: 'Ring Bus', hint: s !== 'Ring Bus' ? '→ Ring Bus' : null }
  }
  if (low === 'pci') return { value: 'PCI', hint: s !== 'PCI' ? '→ PCI' : null }
  if (low === 'pci-x' || low === 'pcix') {
    return { value: 'PCI-X', hint: s !== 'PCI-X' ? '→ PCI-X' : null }
  }

  const pcie = low.match(/^(?:pci-?e|gen)\s*(\d+(?:\.\d+)?)(?:\s*(?:x\s*(\d+)|(\d+)\s*x))?$/)
  if (pcie) {
    const gen = pcie[1].includes('.') ? pcie[1] : `${pcie[1]}.0`
    const lanes = pcie[2] || pcie[3] || '16'
    const canon = `PCIe ${gen} x${lanes}`
    return { value: canon, hint: canon !== s ? `→ ${canon}` : null }
  }

  const agp = low.match(/^agp(?:\s*(pro))?\s*(?:x?\s*(\d+)\s*x?)?$/)
  if (agp) {
    const pro = agp[1] ? ' Pro' : ''
    const rate = agp[2] || '8'
    const canon = `AGP${pro} ${rate}x`
    return { value: canon, hint: canon !== s ? `→ ${canon}` : null }
  }

  const matchKnown = knownBuses.find((b) => b.toLowerCase() === low)
  if (matchKnown) {
    return { value: matchKnown, hint: matchKnown !== s ? `→ ${matchKnown}` : null }
  }
  return { value: s, hint: null }
}

export function normalizeMemTypeString(raw, knownMemTypes = []) {
  const s = String(raw ?? '').trim().replace(/\s+/g, ' ')
  if (!s) return { value: 'GDDR6', hint: '→ DEFAULT GDDR6' }

  const compact = s.toLowerCase().replace(/[-\s]/g, '')
  const aliases = {
    shared: 'System Shared',
    systemshared: 'System Shared',
    systemram: 'System Shared',
    system: 'System Shared',
    igp: 'System Shared',
    edram: 'eDRAM',
    hbm2e: 'HBM2e',
    hbm3e: 'HBM3e',
    gddr5x: 'GDDR5X',
    gddr6x: 'GDDR6X',
    lpddr4x: 'LPDDR4X',
    lpddr5x: 'LPDDR5X',
  }

  if (aliases[compact]) {
    const canon = aliases[compact]
    return { value: canon, hint: canon !== s ? `→ ${canon}` : null }
  }

  const matchKnown = knownMemTypes.find((m) => m.toLowerCase().replace(/\s+/g, '') === compact)
  if (matchKnown) {
    return { value: matchKnown, hint: matchKnown !== s ? `→ ${matchKnown}` : null }
  }

  if (/^(g?ddr|lpddr|hbm|sdr|vram|sgram|cdram|edo|fpm)/.test(compact)) {
    const canon = s.toUpperCase().replace(/\s+/g, '')
    return { value: canon, hint: canon !== s ? `→ ${canon}` : null }
  }
  return { value: s, hint: null }
}

export function buildCanonicalPayload(formData, shaderEra, presetMeta, options) {
  const isIgp = formData.igp === 'Yes'
  const yearParsed = parseGeneralNumber(formData.releaseYear)
  const memSizeParsed = isIgp ? { value: null } : parseVramGb(formData.memSize)
  const busWidthParsed = isIgp ? { value: null } : parseGeneralNumber(formData.memBusWidth)
  const gpuClockParsed = parseClockMhz(formData.gpuClock)
  const memClockParsed = isIgp ? { value: null } : parseClockMhz(formData.memClock)

  const unifiedParsed =
    shaderEra === 'unified' ? parseGeneralNumber(formData.unifiedShader) : { value: null }
  const pixelParsed =
    shaderEra === 'legacy' ? parseGeneralNumber(formData.pixelShader) : { value: null }
  const vertexParsed =
    shaderEra === 'legacy' ? parseGeneralNumber(formData.vertexShader) : { value: null }

  const tmuParsed = parseGeneralNumber(formData.tmu)
  const ropParsed = parseGeneralNumber(formData.rop)
  const busNorm = normalizeBusString(formData.bus, options?.bus_options)
  const memNorm = isIgp
    ? { value: 'System Shared' }
    : normalizeMemTypeString(formData.memType, options?.mem_type_options)

  // Postel fallback defaults if user left required core clocks/TMU/ROP blank
  const gpuClock = gpuClockParsed.value ?? 1000
  const tmu = tmuParsed.value ?? 64
  const rop = ropParsed.value ?? 32

  return {
    releaseYear: yearParsed.value,
    memSize: memSizeParsed.value,
    memBusWidth: busWidthParsed.value,
    gpuClock,
    memClock: memClockParsed.value,
    unifiedShader: unifiedParsed.value,
    tmu,
    rop,
    pixelShader: pixelParsed.value,
    vertexShader: vertexParsed.value,
    igp: isIgp ? 'Yes' : 'No',
    bus: busNorm.value,
    memType: memNorm.value,
    productName: presetMeta?.productName || 'CUSTOM_SILICON',
    actualManufacturer: presetMeta?.actualManufacturer || null,
  }
}
