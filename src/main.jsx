import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/ibm-plex-sans/400.css'
import '@fontsource/ibm-plex-sans/500.css'
import '@fontsource/ibm-plex-sans/600.css'
import '@fontsource/ibm-plex-mono/400.css'
import './styles/app.css'
import { StoreProvider } from './lib/store.jsx'
import App from './App.jsx'
import ErroTela from './ui/ErroTela.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErroTela>
      <StoreProvider>
        <App />
      </StoreProvider>
    </ErroTela>
  </StrictMode>,
)

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').then((reg) => {
    // Versão nova instalada e esperando: avisa e deixa o usuário escolher a hora de atualizar.
    const avisa = (sw) => {
      if (!sw || !navigator.serviceWorker.controller || document.getElementById('nova-versao')) return
      const b = Object.assign(document.createElement('div'), { id: 'nova-versao', className: 'toast', role: 'status' })
      b.append('Nova versão disponível. ')
      const bt = Object.assign(document.createElement('button'), { className: 'btn sm', textContent: 'Atualizar', onclick: () => sw.postMessage('SKIP_WAITING') })
      b.append(bt); document.body.append(b)
    }
    if (reg.waiting) avisa(reg.waiting)
    reg.addEventListener('updatefound', () => { const n = reg.installing; n?.addEventListener('statechange', () => { if (n.state === 'installed') avisa(n) }) })
    let recarregou = false
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (!recarregou) { recarregou = true; location.reload() } })
  }).catch(() => {}))
}
