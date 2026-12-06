// Roteador por hash (#/os/OS-0412): funciona em qualquer hospedagem estática e offline, sem configuração de servidor.
import { useEffect, useState, useCallback } from 'react'

const atual = () => {
  const h = window.location.hash.replace(/^#/, '') || '/'
  const [path, qs = ''] = h.split('?')
  return { path: path.replace(/\/+$/, '') || '/', query: Object.fromEntries(new URLSearchParams(qs)) }
}

export function useRota() {
  const [rota, setRota] = useState(atual)
  useEffect(() => {
    const f = () => setRota(atual())
    window.addEventListener('hashchange', f)
    return () => window.removeEventListener('hashchange', f)
  }, [])
  return rota
}

export const ir = (path, query) => {
  const qs = query ? '?' + new URLSearchParams(query).toString() : ''
  window.location.hash = path + qs
}

// Compara "/os/:id" com "/os/abc" e devolve os parâmetros, ou null.
export function casa(padrao, path) {
  const a = padrao.split('/').filter(Boolean)
  const b = path.split('/').filter(Boolean)
  if (a.length !== b.length) return null
  const p = {}
  for (let i = 0; i < a.length; i++) {
    if (a[i].startsWith(':')) p[a[i].slice(1)] = decodeURIComponent(b[i])
    else if (a[i] !== b[i]) return null
  }
  return p
}

// Atualiza só a query (filtros de lista) sem empilhar histórico.
export function useQuery() {
  const { path, query } = useRota()
  const set = useCallback((patch) => {
    const q = { ...atual().query, ...patch }
    for (const k of Object.keys(q)) if (q[k] === '' || q[k] == null) delete q[k]
    const qs = new URLSearchParams(q).toString()
    window.history.replaceState(null, '', `#${path}${qs ? '?' + qs : ''}`)
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  }, [path])
  return [query, set]
}
