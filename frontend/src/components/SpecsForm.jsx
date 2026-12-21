import gsap from 'gsap'
import ScrambleText from './ScrambleText.jsx'
import TiltSubmitButton from './TiltSubmitButton.jsx'
import {
  normalizeBusString,
  normalizeMemTypeString,
  parseClockMhz,
  parseGeneralNumber,
  parseVramGb,
} from '../utils/postel.js'

function PostelField({
  fieldId,
  label,
  codeTag,
  value,
  onChange,
  placeholder,
  hint,
  error,
  disabled = false,
  listId,
}) {
  return (
    <div className="flex flex-col">
      <div className="flex items-baseline justify-between mb-1">
        <label
          htmlFor={fieldId}
          className="font-swiss text-xs font-bold uppercase tracking-wide text-[#CFF367]"
        >
          {label}
        </label>
        <span className="font-code slashed-zero text-[10px] text-[#89AA38]">{codeTag}</span>
      </div>

      <input
        id={fieldId}
        name={fieldId}
        type="text"
        list={listId}
        disabled={disabled}
        value={disabled ? '' : value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`w-full border px-2.5 py-2 text-xs font-code slashed-zero bg-[#021B10] text-[#CFF367] placeholder-[#4B6E3F] focus:outline-none ${
          disabled
            ? 'border-[#0D4029] bg-[#01140B] text-[#4B6E3F] cursor-not-allowed'
            : error
            ? 'border-[#D72F92]'
            : 'border-[#135E3D] focus:border-[#CFF367]'
        }`}
      />

      <div className="min-h-[15px] mt-0.5 font-code slashed-zero text-[10px]">
        {!disabled && error ? (
          <span className="text-[#D72F92]">! {error}</span>
        ) : !disabled && hint ? (
          <span className="text-[#D72F92]">{hint}</span>
        ) : null}
      </div>
    </div>
  )
}

export default function SpecsForm({
  formData,
  shaderEra,
  options,
  presetMeta,
  loading,
  onFieldChange,
  onIgpChange,
  onShaderEraChange,
  onSubmit,
  onReset,
}) {
  const isIgp = formData.igp === 'Yes'

  function hopButton(e, callback) {
    gsap.fromTo(
      e.currentTarget,
      { y: -4 },
      { y: 0, duration: 0.18, ease: 'back.out(3)', overwrite: 'auto' }
    )
    callback()
  }

  // Live Postel normalization hints
  const yearCheck = parseGeneralNumber(formData.releaseYear)
  const gpuClkCheck = parseClockMhz(formData.gpuClock)
  const memClkCheck = parseClockMhz(formData.memClock)
  const vramCheck = parseVramGb(formData.memSize)
  const widthCheck = parseGeneralNumber(formData.memBusWidth)
  const tmuCheck = parseGeneralNumber(formData.tmu)
  const ropCheck = parseGeneralNumber(formData.rop)
  const uniCheck = parseGeneralNumber(formData.unifiedShader)
  const pixCheck = parseGeneralNumber(formData.pixelShader)
  const vtxCheck = parseGeneralNumber(formData.vertexShader)
  const busCheck = normalizeBusString(formData.bus, options.bus_options)
  const memTypeCheck = normalizeMemTypeString(formData.memType, options.mem_type_options)

  return (
    <section data-tour="specs" className="border border-[#135E3D] bg-[#032617]">
      {/* Neo-Swiss Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-[#135E3D] bg-[#021B10]">
        <div className="flex items-baseline gap-2.5">
          <span className="font-code slashed-zero text-xs text-[#D72F92] font-bold">02</span>
          <h2 className="font-display text-sm tracking-wider uppercase text-[#CFF367]">
            HARDWARE REGISTER INPUT
          </h2>
        </div>

        <div className="flex items-center gap-3">
          <span className="font-code slashed-zero text-[11px] text-[#89AA38] hidden sm:inline">
            MODE //{' '}
            <ScrambleText
              text={shaderEra === 'unified' ? 'UNIFIED_DX10+' : 'LEGACY_FIXED_PIPE'}
              duration={0.32}
              className="text-[#CFF367]"
            />
          </span>
          <button
            type="button"
            onClick={(e) => hopButton(e, onReset)}
            className="px-2.5 py-1 text-xs font-code slashed-zero psx-btn"
          >
            CLR // 0x00
          </button>
        </div>
      </div>

      {/* Loaded Preset Strip (only shown when a GPU from archive is active) */}
      {presetMeta && (
        <div className="px-4 py-2 border-b border-[#135E3D] bg-[#021B10]/70 font-code slashed-zero text-xs text-[#CFF367]">
          LOADED: <span className="font-bold text-[#D72F92]">{presetMeta.productName}</span>{' '}
          [ACTUAL: {presetMeta.actualManufacturer}]
        </div>
      )}

      <form onSubmit={onSubmit} className="p-4 space-y-5">
        {/* Hardware Mode Toggles with Selection Hop */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-4 border-b border-[#135E3D]">
          <div>
            <span className="block font-swiss text-xs font-bold uppercase tracking-wide text-[#89AA38] mb-1.5">
              Memory Architecture
            </span>
            <div className="grid grid-cols-2 gap-2 font-code slashed-zero text-xs">
              <button
                type="button"
                onClick={(e) => hopButton(e, () => onIgpChange('No'))}
                className={`py-2 px-2.5 psx-btn ${formData.igp === 'No' ? 'psx-btn-active' : ''}`}
              >
                {formData.igp === 'No' ? '▶ ' : ''}DISCRETE
              </button>
              <button
                type="button"
                onClick={(e) => hopButton(e, () => onIgpChange('Yes'))}
                className={`py-2 px-2.5 psx-btn ${formData.igp === 'Yes' ? 'psx-btn-active' : ''}`}
              >
                {formData.igp === 'Yes' ? '▶ ' : ''}IGP_SHARED
              </button>
            </div>
          </div>

          <div>
            <span className="block font-swiss text-xs font-bold uppercase tracking-wide text-[#89AA38] mb-1.5">
              Shader Pipeline Era
            </span>
            <div className="grid grid-cols-2 gap-2 font-code slashed-zero text-xs">
              <button
                type="button"
                onClick={(e) => hopButton(e, () => onShaderEraChange('unified'))}
                className={`py-2 px-2.5 psx-btn ${shaderEra === 'unified' ? 'psx-btn-active' : ''}`}
              >
                {shaderEra === 'unified' ? '▶ ' : ''}UNIFIED (06+)
              </button>
              <button
                type="button"
                onClick={(e) => hopButton(e, () => onShaderEraChange('legacy'))}
                className={`py-2 px-2.5 psx-btn ${shaderEra === 'legacy' ? 'psx-btn-active' : ''}`}
              >
                {shaderEra === 'legacy' ? '▶ ' : ''}LEGACY (&lt;06)
              </button>
            </div>
          </div>
        </div>

        {/* Row 1: Core Clocks, Year, TMU, ROP */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <PostelField
            fieldId="spec-releaseYear"
            label="Release Year"
            codeTag="OPT"
            value={formData.releaseYear}
            onChange={(v) => onFieldChange('releaseYear', v)}
            placeholder="2025 or blank"
            hint={yearCheck.hint}
            error={yearCheck.error}
          />
          <PostelField
            fieldId="spec-gpuClock"
            label="GPU Clock"
            codeTag="MHZ/GHZ"
            value={formData.gpuClock}
            onChange={(v) => onFieldChange('gpuClock', v)}
            placeholder="2017 or 2.0 GHz"
            hint={gpuClkCheck.hint}
            error={gpuClkCheck.error}
          />
          <PostelField
            fieldId="spec-tmu"
            label="TMU Count"
            codeTag="TEX"
            value={formData.tmu}
            onChange={(v) => onFieldChange('tmu', v)}
            placeholder="e.g. 256"
            hint={tmuCheck.hint}
            error={tmuCheck.error}
          />
          <PostelField
            fieldId="spec-rop"
            label="ROP Count"
            codeTag="RAST"
            value={formData.rop}
            onChange={(v) => onFieldChange('rop', v)}
            placeholder="e.g. 128"
            hint={ropCheck.hint}
            error={ropCheck.error}
          />
        </div>

        {/* Row 2: Era-Appropriate Shader Inputs */}
        <div className="pt-1 border-t border-[#135E3D]">
          {shaderEra === 'unified' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <PostelField
                fieldId="spec-unifiedShader"
                label="Unified Shaders"
                codeTag="ALU_0x01"
                value={formData.unifiedShader}
                onChange={(v) => onFieldChange('unifiedShader', v)}
                placeholder="e.g. 21,760"
                hint={uniCheck.hint}
                error={uniCheck.error}
              />
              <div className="flex items-center px-3 py-2 border border-[#0D4029] bg-[#021B10]/60 font-code slashed-zero text-[11px] text-[#89AA38]">
                PIXEL/VERTEX REGISTERS AUTO-ZEROED IN UNIFIED ERA.
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 pt-2">
              <PostelField
                fieldId="spec-pixelShader"
                label="Pixel Shaders"
                codeTag="FRAG_0x02"
                value={formData.pixelShader}
                onChange={(v) => onFieldChange('pixelShader', v)}
                placeholder="e.g. 4"
                hint={pixCheck.hint}
                error={pixCheck.error}
              />
              <PostelField
                fieldId="spec-vertexShader"
                label="Vertex Shaders"
                codeTag="VTX_0x03"
                value={formData.vertexShader}
                onChange={(v) => onFieldChange('vertexShader', v)}
                placeholder="e.g. 2"
                hint={vtxCheck.hint}
                error={vtxCheck.error}
              />
            </div>
          )}
        </div>

        {/* Row 3: VRAM & Bus */}
        <div className="pt-3 border-t border-[#135E3D] space-y-3">
          {isIgp && (
            <div className="px-3 py-2 border border-[#D72F92] bg-[#021B10] font-code slashed-zero text-xs text-[#CFF367]">
              IGP_SHARED ACTIVE // DEDICATED VRAM REGISTERS ROUTED TO STRUCTURAL_ZERO BRANCH.
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <PostelField
              fieldId="spec-memSize"
              label="VRAM Capacity"
              codeTag="GB/MB"
              disabled={isIgp}
              value={formData.memSize}
              onChange={(v) => onFieldChange('memSize', v)}
              placeholder={isIgp ? 'SHARED' : '16 GB or 512 MB'}
              hint={vramCheck.hint}
              error={vramCheck.error}
            />
            <PostelField
              fieldId="spec-memBusWidth"
              label="Memory Bus"
              codeTag="BITS"
              disabled={isIgp}
              value={formData.memBusWidth}
              onChange={(v) => onFieldChange('memBusWidth', v)}
              placeholder={isIgp ? 'SHARED' : '256-bit'}
              hint={widthCheck.hint}
              error={widthCheck.error}
            />
            <PostelField
              fieldId="spec-memClock"
              label="Memory Clock"
              codeTag="MHZ/GHZ"
              disabled={isIgp}
              value={formData.memClock}
              onChange={(v) => onFieldChange('memClock', v)}
              placeholder={isIgp ? 'SHARED' : '2250 MHz'}
              hint={memClkCheck.hint}
              error={memClkCheck.error}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <PostelField
              fieldId="spec-bus"
              label="Host Bus Interface"
              codeTag="BUS_STR"
              listId="psx-bus-options"
              value={formData.bus}
              onChange={(v) => onFieldChange('bus', v)}
              placeholder="PCIe 5.0 x16 or pcie5"
              hint={busCheck.hint}
            />
            <PostelField
              fieldId="spec-memType"
              label="Memory Technology"
              codeTag="DRAM_TYPE"
              listId="psx-memtype-options"
              disabled={isIgp}
              value={isIgp ? 'System Shared' : formData.memType}
              onChange={(v) => onFieldChange('memType', v)}
              placeholder="GDDR6, GDDR7, HBM2e..."
              hint={!isIgp ? memTypeCheck.hint : null}
            />
            <datalist id="psx-bus-options">
              {options.bus_options.map((b) => (
                <option key={b} value={b} />
              ))}
            </datalist>
            <datalist id="psx-memtype-options">
              {options.mem_type_options.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          </div>
        </div>

        {/* 3D Lift & Tilt Submit Trigger */}
        <div data-tour="execute">
          <TiltSubmitButton loading={loading}>
            {loading ? 'SCANNING DIE TELEMETRY...' : 'EXECUTE SILICON CLASSIFIER'}
          </TiltSubmitButton>
        </div>
      </form>
    </section>
  )
}
