import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

// Load jQuery globally first
import './jquery-global'

// Load MathQuill CSS and JS files
import 'mathquill/build/mathquill.css'
import 'mathquill/build/mathquill.js'

// Load KaTeX stylesheet for confirmed static equations rendering
import 'katex/dist/katex.min.css'

import './index.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
