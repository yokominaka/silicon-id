import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

// Self-hosted pixel headline fallback + slashed-zero technical monospace
import '@fontsource/silkscreen/400.css'
import '@fontsource/silkscreen/700.css'
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/600.css'
import '@fontsource/jetbrains-mono/700.css'

import './index.css'
import App from './App.jsx'

// Inject Adobe Fonts (Typekit) kit for LoRes 21 OT if configured
const adobeKitId = import.meta.env.VITE_ADOBE_KIT_ID
if (adobeKitId && typeof document !== 'undefined') {
  const link = document.createElement('link')
  link.rel = 'stylesheet'
  link.href = `https://use.typekit.net/${adobeKitId}.css`
  document.head.appendChild(link)
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
