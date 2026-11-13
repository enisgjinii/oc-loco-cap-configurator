import '@fontsource-variable/inter'
import '@fontsource/unifrakturcook/700.css'
import './styles.css'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'

// The cap texture is drawn on a canvas, so the fonts must be ready before first paint.
const fonts = Promise.all([
  document.fonts.load('800 24px "Inter Variable"'),
  document.fonts.load('700 24px "UnifrakturCook"'),
]).catch(() => {})

fonts.then(() => createRoot(document.getElementById('root')).render(<App />))
