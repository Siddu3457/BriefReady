import { createRoot } from 'react-dom/client'
// Inter is bundled with the site: no request to a font CDN
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import App from './App'
import './index.css'
createRoot(document.getElementById('root')!).render(<App />)
