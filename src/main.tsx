import { createRoot } from 'react-dom/client'
// Both typefaces are bundled with the site: no request to a font CDN
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/outfit/400.css'
import '@fontsource/outfit/500.css'
import '@fontsource/outfit/600.css'
import App from './App'
import { captureAuthError } from './lib/router'
import './index.css'
// Before the first render, so an error from an email link is shown on Sign in instead of being read as a page
captureAuthError()
createRoot(document.getElementById('root')!).render(<App />)
