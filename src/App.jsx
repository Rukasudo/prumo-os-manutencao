import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { LayoutDashboard, ClipboardList, Boxes, CalendarClock, Package, Users, Settings, Plug, Wrench, PlusCircle, Menu, Search, Inbox, X } from 'lucide-react'
import { useStore } from './lib/store.jsx'
import { useRota, casa, ir } from './lib/router.js'
import { PAPEIS } from './domain/model.js'
import { Marca, Avatar } from './ui/kit.jsx'

const tela = (f) => lazy(f)
const Visao = tela(() => import('./screens/Visao.jsx'))
const MinhasOS = tela(() => import('./screens/MinhasOS.jsx'))
const OrdensLista = tela(() => import('./screens/OrdensLista.jsx'))
const OrdemNova = tela(() => import('./screens/OrdemNova.jsx'))
const OrdemDetalhe = tela(() => import('./screens/OrdemDetalhe.jsx'))
const Ativos = tela(() => import('./screens/Ativos.jsx'))
const AtivoDetalhe = tela(() => import('./screens/AtivoDetalhe.jsx'))
const AtivoQR = tela(() => import('./screens/AtivoQR.jsx'))
const Preventivas = tela(() => import('./screens/Preventivas.jsx'))
const Pecas = tela(() => import('./screens/Pecas.jsx'))
const Equipe = tela(() => import('./screens/Equipe.jsx'))
const Config = tela(() => import('./screens/Config.jsx'))
const FichaOS = tela(() => import('./screens/FichaOS.jsx'))
const Integracao = tela(() => import('./screens/Integracao.jsx'))

const ROTAS = [
  ['/', Visao], ['/minhas', MinhasOS], ['/os', OrdensLista], ['/os/nova', OrdemNova], ['/os/:id', OrdemDetalhe], ['/os/:id/ficha', FichaOS],
  ['/ativos', Ativos], ['/ativos/:id', AtivoDetalhe], ['/a/:tag', AtivoQR],
  ['/preventivas', Preventivas], ['/pecas', Pecas], ['/equipe', Equipe], ['/config', Config], ['/integracao', Integracao],
]

// Menu por perfil. "n" é a chave de uma contagem que pede ação.
const NAV = {
  gestor: [
    { g: null, itens: [['/', 'Visão geral', LayoutDashboard], ['/os', 'Ordens de serviço', ClipboardList, 'triagem'], ['/os/nova', 'Nova OS', PlusCircle]] },
    { g: 'Planejamento', itens: [['/preventivas', 'Preventivas', CalendarClock, 'vencidas'], ['/ativos', 'Ativos', Boxes], ['/pecas', 'Peças', Package, 'baixo']] },
    { g: 'Gestão', itens: [['/equipe', 'Equipe', Users], ['/integracao', 'Integração SAP', Plug], ['/config', 'Configurações', Settings]] },
  ],
  tecnico: [
    { g: null, itens: [['/minhas', 'Minhas OS', Wrench, 'minhas'], ['/os', 'Todas as OS', ClipboardList], ['/os/nova', 'Nova OS', PlusCircle]] },
    { g: 'Consulta', itens: [['/ativos', 'Ativos', Boxes], ['/pecas', 'Peças', Package]] },
  ],
  solicitante: [
    { g: null, itens: [['/os/nova', 'Abrir chamado', PlusCircle], ['/os', 'Meus chamados', Inbox]] },
    { g: 'Consulta', itens: [['/ativos', 'Equipamentos', Boxes]] },
  ],
}
const INICIO = { gestor: '/', tecnico: '/minhas', solicitante: '/os' }

function contagens(state) {
  const s = state.sessao
  return {
    triagem: state.os.filter((o) => o.status === 'solicitada').length,
    minhas: state.os.filter((o) => o.tecnicoId === s.tecnicoId && ['aberta', 'em_execucao', 'em_espera', 'aguardando_liberacao'].includes(o.status)).length,
    baixo: state.pecas.filter((p) => p.qtd <= p.minimo).length,
    vencidas: 0,
  }
}

function Menu_({ aberto, fechar }) {
  const { state, act, gravacao } = useStore()
  const { path } = useRota()
  const papel = state.sessao.papel
  const cont = contagens(state)
  const ativo = (p) => (p === '/' ? path === '/' : p === '/os' ? path === '/os' || (path.startsWith('/os/') && path !== '/os/nova') : path === p || path.startsWith(p + '/'))
  return (
    <aside className="sidebar" aria-label="Navegação principal">
      <div className="brand"><Marca /><div><b>Prumo</b><span>Ordens de serviço</span></div>
        <button className="btn ghost sm menu-btn" style={{ marginLeft: 'auto' }} onClick={fechar} aria-label="Fechar menu"><X /></button>
      </div>
      <div className="scope"><b>{state.meta.empresa}</b><span>{state.meta.planta}</span></div>
      <nav className="nav">
        {NAV[papel].map((g, i) => (
          <div key={i} style={{ display: 'contents' }}>
            {g.g ? <div className="nav-label">{g.g}</div> : null}
            {g.itens.map(([p, nome, Ic, n]) => (
              <a key={p} href={`#${p}`} aria-current={ativo(p) ? 'page' : undefined} onClick={fechar}>
                <Ic aria-hidden="true" />{nome}
                {n && cont[n] ? <span className="count" aria-label={`${cont[n]} pedem ação`}>{cont[n]}</span> : null}
              </a>
            ))}
          </div>
        ))}
      </nav>
      <div className="sidebar-foot">
        <label className="label" htmlFor="perfil" style={{ fontSize: 12, color: 'var(--muted)', fontWeight: 400 }}>Ver como (demonstração)</label>
        <select id="perfil" className="select" value={papel} onChange={(e) => {
          const novo = e.target.value
          const nomes = { gestor: 'Marina Alves', tecnico: state.tecnicos[0].nome, solicitante: 'Bruno Teixeira' }
          act('sessao/set', { patch: { papel: novo, nome: nomes[novo], tecnicoId: novo === 'tecnico' ? state.tecnicos[0].id : null } })
          ir(INICIO[novo]); fechar()
        }}>
          {Object.entries(PAPEIS).map(([k, v]) => <option key={k} value={k}>{v.nome}</option>)}
        </select>
        {papel === 'tecnico' ? (
          <select className="select" aria-label="Técnico" value={state.sessao.tecnicoId || ''} onChange={(e) => { const t = state.tecnicos.find((x) => x.id === e.target.value); act('sessao/set', { patch: { tecnicoId: t.id, nome: t.nome } }) }}>
            {state.tecnicos.filter((t) => t.ativo !== false).map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
          </select>
        ) : null}
        <div className="who"><Avatar nome={state.sessao.nome} /><div><b>{state.sessao.nome}</b><span>{PAPEIS[papel].curto}</span></div></div>
        <div className="status-chip" role="status"><i className={`dot ${gravacao === 'erro' ? 'bad' : gravacao === 'salvando' ? 'warn' : 'ok'}`} />{gravacao === 'erro' ? 'Sem gravar no aparelho' : gravacao === 'salvando' ? 'Salvando…' : 'Salvo neste aparelho'}</div>
      </div>
    </aside>
  )
}

function Busca() {
  const ref = useRef(null)
  useEffect(() => {
    const f = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); ref.current?.focus() } }
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  }, [])
  return (
    <form className="search" role="search" onSubmit={(e) => { e.preventDefault(); const q = ref.current.value.trim(); ir('/os', q ? { q } : undefined); ref.current.blur() }}>
      <Search aria-hidden="true" />
      <input ref={ref} type="search" placeholder="Buscar OS, equipamento ou TAG" aria-label="Buscar OS, equipamento ou TAG" />
      <kbd aria-hidden="true">Ctrl K</kbd>
    </form>
  )
}

function Avisos() {
  const { avisos } = useStore()
  return <div className="toasts" aria-live="polite">{avisos.map((a) => <div key={a.id} className={`toast ${a.tipo === 'erro' ? 'erro' : ''}`}>{a.texto}</div>)}</div>
}

function BottomNav({ papel, cont }) {
  const { path } = useRota()
  const itens = {
    gestor: [['/', 'Visão', LayoutDashboard], ['/os', 'OS', ClipboardList, 'triagem'], ['/ativos', 'Ativos', Boxes], ['/preventivas', 'Preventivas', CalendarClock]],
    tecnico: [['/minhas', 'Minhas', Wrench, 'minhas'], ['/os', 'Todas', ClipboardList], ['/os/nova', 'Nova', PlusCircle], ['/ativos', 'Ativos', Boxes]],
    solicitante: [['/os/nova', 'Abrir', PlusCircle], ['/os', 'Chamados', Inbox], ['/ativos', 'Equip.', Boxes]],
  }[papel]
  return (
    <nav className="bottomnav" style={{ '--n': itens.length }} aria-label="Navegação">
      {itens.map(([p, nome, Ic, n]) => <a key={p} href={`#${p}`} aria-current={(p === '/' ? path === '/' : path === p || (p !== '/os/nova' && path.startsWith(p + '/'))) ? 'page' : undefined}><Ic aria-hidden="true" />{nome}{n && cont[n] ? ` (${cont[n]})` : ''}</a>)}
    </nav>
  )
}

export default function App() {
  const { state } = useStore()
  const { path } = useRota()
  const [menu, setMenu] = useState(false)
  const papel = state.sessao.papel
  const achada = ROTAS.map(([p, C]) => [casa(p, path), C]).find(([m]) => m)
  const Tela = achada?.[1]
  const sheet = useRef(null)
  useEffect(() => { sheet.current?.scrollTo?.(0, 0) }, [path])
  // Perfis que não têm a tela inicial caem na deles.
  useEffect(() => { if (path === '/' && papel !== 'gestor') ir(INICIO[papel]) }, [path, papel])
  const cont = contagens(state)
  return (
    <div className="app" data-menu={menu ? '1' : '0'}>
      <Menu_ aberto={menu} fechar={() => setMenu(false)} />
      <header className="topbar">
        <button className="btn ghost sm menu-btn" onClick={() => setMenu(true)} aria-label="Abrir menu"><Menu /></button>
        <Busca />
        <span className="status-chip hide-sm"><i className="dot ok" />Funciona offline</span>
      </header>
      <main className="sheet" ref={sheet} id="conteudo">
        <Suspense fallback={<div className="page" role="status">Carregando…</div>}>
          {Tela ? <Tela params={achada[0]} /> : <div className="page"><h1>Página não encontrada</h1><p className="muted" style={{ marginTop: 8 }}><a href="#/" style={{ textDecoration: 'underline' }}>Voltar ao início</a></p></div>}
        </Suspense>
      </main>
      <BottomNav papel={papel} cont={cont} />
      <Avisos />
    </div>
  )
}
