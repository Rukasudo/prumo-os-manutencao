// Estado global do app: reducer puro + persistência em IndexedDB + relógio + avisos.
// Telas leem com useStore() e escrevem com act('os/transitar', { id, para }). O reducer valida as regras.
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { reduce } from '../domain/reducer.js'
import { criarEstado, CONFIG_PADRAO, SESSAO_PADRAO } from '../domain/seed.js'
import { gerarPreventivas } from '../domain/preventiva.js'
import { ler, gravarLote, lerChaves, apagarTudo } from './idb.js'
import { separa, refsDoDoc, junta } from './persist.js'

const Ctx = createContext(null)
const GravCtx = createContext('salvo')
export const useStore = () => useContext(Ctx)
// Estado de gravação fica fora do contexto principal: trocar 'salvando'↔'salvo' não re-renderiza as telas.
export const useGravacao = () => useContext(GravCtx)

let contador = 0
export const novoId = () => (globalThis.crypto?.randomUUID?.() ?? `id-${Date.now().toString(36)}-${(contador++).toString(36)}-${Math.random().toString(36).slice(2, 8)}`)

// Migrações do documento salvo (hoje só a versão 1). Se faltar campo novo, completa com padrão.
function normaliza(doc) {
  if (!doc || doc.v !== 1 || !Array.isArray(doc.os)) return null
  return { ...doc, config: { ...CONFIG_PADRAO, ...doc.config }, sessao: doc.sessao || SESSAO_PADRAO }
}

// Lê o documento e devolve o estado completo (com as imagens) e o conjunto de chaves de imagem já gravadas.
async function carrega() {
  const doc = await ler()
  if (!doc) return { estado: null, salvas: new Set() }
  const refs = refsDoDoc(doc)
  const blobs = refs.length ? await lerChaves(refs) : {}
  return { estado: normaliza(junta(doc, blobs)), salvas: new Set(refs) }
}

export function StoreProvider({ children }) {
  const [state, dispatch] = useReducer(reduce, null)
  const [pronto, setPronto] = useState(false)
  const [gravacao, setGravacao] = useState('salvo') // 'salvo' | 'salvando' | 'erro'
  const [agora, setAgora] = useState(() => Date.now())
  const [avisos, setAvisos] = useState([])
  const timer = useRef(null)
  const salvas = useRef(new Set())
  const deFora = useRef(false) // o estado veio de outra aba: não regravar
  const canal = useRef(null)

  // Carrega o documento (ou cria a demonstração) e já gera as preventivas que vencem.
  useEffect(() => {
    let vivo = true
    ;(async () => {
      let doc = null
      try { const c = await carrega(); doc = c.estado; salvas.current = c.salvas } catch { /* sem IndexedDB: segue só em memória */ }
      let s = doc || criarEstado(Date.now())
      const novas = gerarPreventivas(s, Date.now(), novoId())
      if (novas.length) s = reduce(s, { type: 'plano/gerar', novas })
      if (vivo) { dispatch({ type: 'dados/substituir', estado: s }); setPronto(true) }
      // Pede ao navegador para não apagar os dados do app quando faltar espaço.
      navigator.storage?.persist?.().catch(() => {})
    })()
    return () => { vivo = false }
  }, [])

  // Relógio de 60 s (cronômetros, atrasos). Pausa com a aba escondida.
  useEffect(() => {
    const t = setInterval(() => { if (!document.hidden) setAgora(Date.now()) }, 60000)
    return () => clearInterval(t)
  }, [])

  // Grava 600 ms depois da última mudança; só as imagens novas entram, o resto é um documento leve.
  useEffect(() => {
    if (!pronto || !state) return
    if (deFora.current) { deFora.current = false; return }
    clearTimeout(timer.current)
    setGravacao((g) => (g === 'salvando' ? g : 'salvando'))
    timer.current = setTimeout(() => {
      timer.current = null
      const { doc, blobs } = separa(state)
      const novas = Object.keys(blobs).filter((k) => !salvas.current.has(k))
      const velhas = [...salvas.current].filter((k) => !(k in blobs))
      gravarLote([['doc', doc], ...novas.map((k) => [k, blobs[k]])], velhas)
        .then(() => { novas.forEach((k) => salvas.current.add(k)); velhas.forEach((k) => salvas.current.delete(k)); setGravacao('salvo'); canal.current?.postMessage('salvo') })
        .catch(() => setGravacao('erro'))
    }, 600)
    return () => { clearTimeout(timer.current); timer.current = null }
  }, [state, pronto])

  // Outra aba do mesmo aparelho gravou: recarrega, em vez de gravar por cima e perder o trabalho dela.
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return
    const c = new BroadcastChannel('prumo')
    canal.current = c
    c.onmessage = async () => {
      if (timer.current) return // há mudança nossa ainda não gravada
      try { const r = await carrega(); if (r.estado) { salvas.current = r.salvas; deFora.current = true; dispatch({ type: 'dados/substituir', estado: r.estado }) } } catch { /* mantém o estado atual */ }
    }
    return () => { c.close(); canal.current = null }
  }, [])

  const avisar = useCallback((texto, tipo = 'ok') => {
    const id = novoId()
    setAvisos((a) => [...a.slice(-2), { id, texto, tipo }])
    setTimeout(() => setAvisos((a) => a.filter((x) => x.id !== id)), tipo === 'erro' ? 6000 : 3500)
  }, [])

  const act = useCallback((type, payload = {}) => {
    const agoraMs = Date.now()
    setAgora(agoraMs)
    dispatch({ type, agora: new Date(agoraMs).toISOString(), uid: novoId(), ...payload })
  }, [])

  const resetar = useCallback(async () => {
    try { await apagarTudo(); salvas.current = new Set() } catch { /* ignora */ }
    let s = criarEstado(Date.now())
    const novas = gerarPreventivas(s, Date.now(), novoId())
    if (novas.length) s = reduce(s, { type: 'plano/gerar', novas })
    dispatch({ type: 'dados/substituir', estado: s })
  }, [])

  const value = useMemo(() => ({ state, act, agora, avisos, avisar, resetar, pronto }), [state, act, agora, avisos, avisar, resetar, pronto])
  if (!pronto || !state) return <div className="boot" role="status">Carregando…</div>
  return <Ctx.Provider value={value}><GravCtx.Provider value={gravacao}>{children}</GravCtx.Provider></Ctx.Provider>
}
