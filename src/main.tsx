import { createRoot } from 'react-dom/client'
// Fonts are bundled with the site (no request to Google Fonts)
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/source-serif-4/600.css'
import App from './App'
import './index.css'
createRoot(document.getElementById('root')!).render(<App />)
