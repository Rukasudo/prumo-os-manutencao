// Estado global do app: reducer puro + persistência em IndexedDB + relógio + avisos.
// Telas leem com useStore() e escrevem com act('os/transitar', { id, para }). O reducer valida as regras.
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { reduce } from '../domain/reducer.js'
import { criarEstado } from '../domain/seed.js'
import { gerarPreventivas } from '../domain/preventiva.js'
import { ler, gravar, apagar } from './idb.js'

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
  const base = criarEstado(Date.now())
  return { ...doc, config: { ...base.config, ...doc.config }, sessao: doc.sessao || base.sessao }
}

export function StoreProvider({ children }) {
  const [state, dispatch] = useReducer(reduce, null)
  const [pronto, setPronto] = useState(false)
  const [gravacao, setGravacao] = useState('salvo') // 'salvo' | 'salvando' | 'erro'
  const [agora, setAgora] = useState(() => Date.now())
  const [avisos, setAvisos] = useState([])
  const timer = useRef(null)

  // Carrega o documento (ou cria a demonstração) e já gera as preventivas que vencem.
  useEffect(() => {
    let vivo = true
    ;(async () => {
      let doc = null
      try { doc = normaliza(await ler()) } catch { /* sem IndexedDB: segue só em memória */ }
      let s = doc || criarEstado(Date.now())
      const novas = gerarPreventivas(s, Date.now(), novoId())
      if (novas.length) s = reduce(s, { type: 'plano/gerar', novas })
      if (vivo) { dispatch({ type: 'dados/substituir', estado: s }); setPronto(true) }
    })()
    return () => { vivo = false }
  }, [])

  // Relógio de 60 s (cronômetros, atrasos). Pausa com a aba escondida.
  useEffect(() => {
    const t = setInterval(() => { if (!document.hidden) setAgora(Date.now()) }, 60000)
    return () => clearInterval(t)
  }, [])

  // Grava 600 ms depois da última mudança.
  useEffect(() => {
    if (!pronto || !state) return
    clearTimeout(timer.current)
    setGravacao((g) => (g === 'salvando' ? g : 'salvando'))
    timer.current = setTimeout(() => { gravar(state).then(() => setGravacao('salvo')).catch(() => setGravacao('erro')) }, 600)
    return () => clearTimeout(timer.current)
  }, [state, pronto])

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
    try { await apagar() } catch { /* ignora */ }
    let s = criarEstado(Date.now())
    const novas = gerarPreventivas(s, Date.now(), novoId())
    if (novas.length) s = reduce(s, { type: 'plano/gerar', novas })
    dispatch({ type: 'dados/substituir', estado: s })
  }, [])

  const value = useMemo(() => ({ state, act, agora, avisos, avisar, resetar, pronto }), [state, act, agora, avisos, avisar, resetar, pronto])
  if (!pronto || !state) return <div className="boot" role="status">Carregando…</div>
  return <Ctx.Provider value={value}><GravCtx.Provider value={gravacao}>{children}</GravCtx.Provider></Ctx.Provider>
}

// Atalhos de leitura usados por várias telas.
export const useAtivo = (id) => useStore().state.ativos.find((a) => a.id === id)
export const usePapel = () => useStore().state.sessao.papel
