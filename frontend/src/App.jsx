import { useEffect, useState } from 'react'
import gsap from 'gsap'
import PresetPicker from './components/PresetPicker.jsx'
import SpecsForm from './components/SpecsForm.jsx'
import ResultsPanel from './components/ResultsPanel.jsx'
import WalkthroughOverlay from './components/WalkthroughOverlay.jsx'
import { buildCanonicalPayload } from './utils/postel.js'

const INITIAL_FORM = {
  releaseYear: '2025',
  memSize: '32 GB',
  memBusWidth: '512',
  gpuClock: '2017',
  memClock: '1750',
  unifiedShader: '21760',
  tmu: '680',
  rop: '176',
  pixelShader: '',
  vertexShader: '',
  igp: 'No',
  bus: 'PCIe 5.0 x16',
  memType: 'GDDR7',
}

const MIN_RE1_LOAD_MS = 680
const TOUR_STORAGE_KEY = 'psx_silicon_id_walkthrough_seen_v1'

export default function App() {
  const [apiError, setApiError] = useState(null)
  const [options, setOptions] = useState({
    bus_options: [],
    mem_type_options: [],
    igp_options: ['No', 'Yes'],
  })
  const [testGpus, setTestGpus] = useState([])

  const [selectedPresetId, setSelectedPresetId] = useState(null)
  const [presetMeta, setPresetMeta] = useState(null)
  const [formData, setFormData] = useState(INITIAL_FORM)
  const [shaderEra, setShaderEra] = useState('unified')

  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)
  const [predError, setPredError] = useState(null)

  const [tourOpen, setTourOpen] = useState(() => {
    try {
      return !localStorage.getItem(TOUR_STORAGE_KEY)
    } catch {
      return true
    }
  })

  function handleCloseTour() {
    setTourOpen(false)
    try {
      localStorage.setItem(TOUR_STORAGE_KEY, '1')
    } catch {
      // Ignore storage restrictions
    }
  }

  function handleOpenTour(e) {
    if (e?.currentTarget) {
      gsap.fromTo(
        e.currentTarget,
        { y: -4 },
        { y: 0, duration: 0.18, ease: 'back.out(3)', overwrite: 'auto' }
      )
    }
    setTourOpen(true)
  }

  useEffect(() => {
    async function loadInitialData() {
      try {
        const [optsRes, presetsRes] = await Promise.all([
          fetch('/api/options'),
          fetch('/api/presets'),
        ])
        if (!optsRes.ok || !presetsRes.ok) {
          throw new Error('Backend returned a non-OK status.')
        }
        const optsData = await optsRes.json()
        const presetsData = await presetsRes.json()
        setOptions(optsData)
        setTestGpus(presetsData.test_gpus || [])
      } catch (err) {
        setApiError(
          `BACKEND_OFFLINE // Start FastAPI on port 8000 (${err.message})`
        )
      }
    }
    loadInitialData()
  }, [])

  async function runPrediction(payload) {
    setLoading(true)
    setPredError(null)
    const started = performance.now()
    try {
      const res = await fetch('/api/predict', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      const elapsed = performance.now() - started
      if (elapsed < MIN_RE1_LOAD_MS) {
        await new Promise((r) => setTimeout(r, MIN_RE1_LOAD_MS - elapsed))
      }
      if (!res.ok) {
        throw new Error(data.detail || 'Prediction request failed.')
      }
      setResult(data)
    } catch (err) {
      setPredError(err.message)
      setResult(null)
    } finally {
      setLoading(false)
    }
  }

  function handleSelectPreset(preset) {
    const s = preset.specs
    const nextEra =
      s.unifiedShader !== null && s.unifiedShader !== undefined ? 'unified' : 'legacy'
    const nextForm = {
      releaseYear: s.releaseYear ?? '',
      memSize: s.memSize ?? '',
      memBusWidth: s.memBusWidth ?? '',
      gpuClock: s.gpuClock ?? '',
      memClock: s.memClock ?? '',
      unifiedShader: s.unifiedShader ?? '',
      tmu: s.tmu ?? '',
      rop: s.rop ?? '',
      pixelShader: s.pixelShader ?? '',
      vertexShader: s.vertexShader ?? '',
      igp: s.igp ?? 'No',
      bus: s.bus ?? '',
      memType: s.memType ?? '',
    }
    const meta = {
      productName: preset.productName,
      actualManufacturer: preset.actualManufacturer,
    }
    setSelectedPresetId(preset.id)
    setPresetMeta(meta)
    setShaderEra(nextEra)
    setFormData(nextForm)
    runPrediction(buildCanonicalPayload(nextForm, nextEra, meta, options))
  }

  function handleFieldChange(field, value) {
    if (presetMeta) {
      setPresetMeta(null)
      setSelectedPresetId(null)
    }
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  function handleIgpChange(val) {
    if (presetMeta) {
      setPresetMeta(null)
      setSelectedPresetId(null)
    }
    setFormData((prev) => ({
      ...prev,
      igp: val,
      memType:
        val === 'Yes'
          ? 'System Shared'
          : prev.memType === 'System Shared'
          ? 'GDDR6'
          : prev.memType,
      bus: val === 'Yes' && String(prev.bus).toLowerCase().startsWith('pcie') ? 'IGP' : prev.bus,
    }))
  }

  function handleShaderEraChange(nextEra) {
    if (presetMeta) {
      setPresetMeta(null)
      setSelectedPresetId(null)
    }
    setShaderEra(nextEra)
  }

  function handleReset() {
    setSelectedPresetId(null)
    setPresetMeta(null)
    setShaderEra('unified')
    setFormData({
      releaseYear: '',
      memSize: '',
      memBusWidth: '',
      gpuClock: '',
      memClock: '',
      unifiedShader: '',
      tmu: '',
      rop: '',
      pixelShader: '',
      vertexShader: '',
      igp: 'No',
      bus: '',
      memType: '',
    })
    setResult(null)
    setPredError(null)
  }

  function handleSubmit(e) {
    e.preventDefault()
    runPrediction(buildCanonicalPayload(formData, shaderEra, presetMeta, options))
  }

  return (
    <div className="min-h-screen max-w-7xl mx-auto px-4 sm:px-6 py-6">
      <WalkthroughOverlay open={tourOpen} onClose={handleCloseTour} />

      {/* Stark Neo-Swiss Masthead + Walkthrough Trigger (?) */}
      <header className="border-t-2 border-b border-[#CFF367] py-4 mb-6 flex items-center justify-between gap-4">
        <h1 className="font-display text-2xl sm:text-4xl text-[#CFF367] tracking-tight leading-none">
          SILICON <span className="text-[#D72F92]">//</span> IDENTIFIER
        </h1>

        <button
          type="button"
          onClick={handleOpenTour}
          title="Replay Walkthrough"
          aria-label="Open interactive walkthrough"
          className="w-10 h-10 flex items-center justify-center font-display text-lg psx-btn shrink-0"
        >
          ?
        </button>
      </header>

      {apiError && (
        <div className="mb-5 p-3 border-2 border-[#D72F92] bg-[#021B10] font-code slashed-zero text-xs text-[#D72F92]">
          {apiError}
        </div>
      )}

      {/* Exposed Neo-Swiss Two-Column Grid */}
      <main className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-5">
          <PresetPicker
            testGpus={testGpus}
            selectedId={selectedPresetId}
            onSelectPreset={handleSelectPreset}
          />
          <SpecsForm
            formData={formData}
            shaderEra={shaderEra}
            options={options}
            presetMeta={presetMeta}
            loading={loading}
            onFieldChange={handleFieldChange}
            onIgpChange={handleIgpChange}
            onShaderEraChange={handleShaderEraChange}
            onSubmit={handleSubmit}
            onReset={handleReset}
          />
        </div>

        <div className="lg:col-span-5 lg:sticky lg:top-6">
          <ResultsPanel
            result={result}
            error={predError}
            loading={loading}
            currentClock={formData.gpuClock}
          />
        </div>
      </main>
    </div>
  )
}
