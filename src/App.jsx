import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { LayoutDashboard, ClipboardList, Boxes, CalendarClock, Package, Users, Settings, Plug, Wrench, PlusCircle, Menu, Search, Inbox, X, Bell, Camera, OctagonAlert, AlarmClock, ClipboardCheck } from 'lucide-react'
import { useStore, useGravacao } from './lib/store.jsx'
import { avisos as calcAvisos } from './domain/avisos.js'
import { reduzirImagem } from './lib/imagem.js'
import { hashPin } from './lib/pin.js'
import { useRota, casa, ir } from './lib/router.js'
import { PAPEIS } from './domain/model.js'
import { Marca, Avatar, Dialogo, Campo } from './ui/kit.jsx'

const carregadores = []
const tela = (f) => { carregadores.push(f); return lazy(f) }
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
  const { state } = useStore()
  const gravacao = useGravacao()
  const [perfil, setPerfil] = useState(false)
  const { path } = useRota()
  const papel = state.sessao.papel
  const cont = contagens(state)
  const ativo = (p) => (p === '/' ? path === '/' : p === '/os' ? path === '/os' || (path.startsWith('/os/') && path !== '/os/nova') : path === p || path.startsWith(p + '/'))
  return (
    <aside className="sidebar" aria-label="Navegação principal">
      <div className="brand"><Marca /><div><b>Prumo</b></div>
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
        <button type="button" className="who" onClick={() => setPerfil(true)} aria-label="Editar perfil">
          <Avatar nome={state.sessao.nome} foto={state.sessao.foto} />
          <div><b>{state.sessao.nome}</b><span>{state.sessao.cargo || PAPEIS[papel].curto}</span></div>
          <i className={`dot ${gravacao === 'erro' ? 'bad' : gravacao === 'salvando' ? 'warn' : 'ok'}`} title={gravacao === 'erro' ? 'Sem gravar no aparelho' : gravacao === 'salvando' ? 'Salvando…' : 'Salvo neste aparelho'} style={{ marginLeft: 'auto' }} />
        </button>
      </div>
      {perfil ? <Perfil fechar={() => { setPerfil(false); fechar() }} /> : null}
    </aside>
  )
}

function Perfil({ fechar }) {
  const { state, act } = useStore()
  const s = state.sessao
  const [nome, setNome] = useState(s.nome)
  const [cargo, setCargo] = useState(s.cargo || '')
  const [foto, setFoto] = useState(s.foto || null)
  const [papel, setPapel] = useState(s.papel)
  const [tec, setTec] = useState(s.tecnicoId || state.tecnicos[0]?.id)
  const [pin, setPin] = useState('')
  const [erro, setErro] = useState('')
  const travado = !!state.config.pinHash
  const trocaPerfil = papel !== s.papel || (papel === 'tecnico' && tec !== s.tecnicoId)
  const nomes = { gestor: 'Marina Alves', tecnico: state.tecnicos.find((x) => x.id === tec)?.nome, solicitante: 'Bruno Teixeira' }
  const salvar = async () => {
    if (travado && trocaPerfil && (await hashPin(pin)) !== state.config.pinHash) return setErro('PIN incorreto.')
    const mudouPapel = papel !== s.papel
    act('sessao/set', { patch: { nome: nome.trim() || s.nome, cargo: cargo.trim(), foto, papel, tecnicoId: papel === 'tecnico' ? tec : null } })
    if (mudouPapel) ir(INICIO[papel])
    fechar()
  }
  return (
    <Dialogo titulo="Seu perfil" onClose={fechar} rodape={<><button className="btn" onClick={fechar}>Cancelar</button><button className="btn primary" onClick={salvar} disabled={!nome.trim()}>Salvar</button></>}>
      <div className="stack">
        <div className="row" style={{ gap: 12 }}>
          <Avatar nome={nome || s.nome} foto={foto} />
          <label className="btn sm"><Camera aria-hidden="true" />Foto<input type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) setFoto(await reduzirImagem(f, 160, 0.8).catch(() => foto)) }} /></label>
          {foto ? <button className="btn ghost sm" onClick={() => setFoto(null)}>Remover</button> : null}
        </div>
        <Campo rotulo="Nome" htmlFor="pf-nome">{(id) => <input id={id} className="input" disabled={travado && s.papel !== 'gestor'} value={nome} onChange={(e) => setNome(e.target.value)} maxLength={60} />}</Campo>
        <Campo rotulo="Cargo" htmlFor="pf-cargo">{(id) => <input id={id} className="input" value={cargo} onChange={(e) => setCargo(e.target.value)} maxLength={60} placeholder={PAPEIS[papel].curto} />}</Campo>
        <Campo rotulo="Ver o sistema como" htmlFor="pf-papel" dica="Demonstração: troca o que cada perfil enxerga.">
          {(id) => <select id={id} className="select" value={papel} onChange={(e) => { setPapel(e.target.value); setNome(nomes[e.target.value] || nome) }}>{Object.entries(PAPEIS).map(([k, v]) => <option key={k} value={k}>{v.nome}</option>)}</select>}
        </Campo>
        {papel === 'tecnico' ? (
          <Campo rotulo="Técnico" htmlFor="pf-tec">{(id) => <select id={id} className="select" value={tec} onChange={(e) => { setTec(e.target.value); setNome(state.tecnicos.find((x) => x.id === e.target.value)?.nome || nome) }}>{state.tecnicos.filter((t) => t.ativo !== false).map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}</select>}</Campo>
        ) : null}
        {s.papel === 'gestor' ? <a className="btn sm" href="#/config" onClick={fechar}>Abrir configurações</a> : null}
        {travado && trocaPerfil ? (
          <Campo rotulo="PIN do gestor" htmlFor="pf-pin" erro={erro}>{(id) => <input id={id} className="input" type="password" inputMode="numeric" autoComplete="off" maxLength={8} value={pin} onChange={(e) => { setPin(e.target.value); setErro('') }} />}</Campo>
        ) : null}
      </div>
    </Dialogo>
  )
}

const ICONE_AVISO = { parada: OctagonAlert, minhas: Wrench, liberar: ClipboardCheck, triagem: Inbox, atrasadas: AlarmClock, vencidas: CalendarClock, pecas: Package }

function Sino() {
  const { state, agora } = useStore()
  const [aberto, setAberto] = useState(false)
  const ref = useRef(null)
  const lista = calcAvisos(state, agora)
  useEffect(() => {
    if (!aberto) return
    const fora = (e) => { if (!ref.current?.contains(e.target)) setAberto(false) }
    const esc = (e) => { if (e.key === 'Escape') setAberto(false) }
    document.addEventListener('mousedown', fora); document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', fora); document.removeEventListener('keydown', esc) }
  }, [aberto])
  return (
    <div className="bell" ref={ref}>
      <button type="button" className="btn ghost sm" aria-label={`Notificações${lista.length ? `, ${lista.length}` : ''}`} aria-expanded={aberto} onClick={() => setAberto((v) => !v)}>
        <Bell aria-hidden="true" />{lista.length ? <span className="bell-n">{lista.length}</span> : null}
      </button>
      {aberto ? (
        <div className="bell-pop" role="dialog" aria-label="Notificações">
          {lista.length === 0 ? <p className="bell-vazio">Tudo em dia.</p> : lista.map((a) => {
            const Ic = ICONE_AVISO[a.ic] || Bell
            return <a key={a.id} href={`#${a.href}`} className={a.tom} onClick={() => setAberto(false)}><Ic aria-hidden="true" />{a.texto}</a>
          })}
        </div>
      ) : null}
    </div>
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

function BottomNav({ papel, cont, abrirMenu }) {
  const { path } = useRota()
  const itens = {
    gestor: [['/', 'Visão', LayoutDashboard], ['/os', 'OS', ClipboardList, 'triagem'], ['/ativos', 'Ativos', Boxes], ['/preventivas', 'Preventivas', CalendarClock]],
    tecnico: [['/minhas', 'Minhas', Wrench, 'minhas'], ['/os', 'Todas', ClipboardList], ['/os/nova', 'Nova', PlusCircle], ['/ativos', 'Ativos', Boxes]],
    solicitante: [['/os/nova', 'Abrir', PlusCircle], ['/os', 'Chamados', Inbox], ['/ativos', 'Equip.', Boxes]],
  }[papel]
  return (
    <nav className="bottomnav" style={{ '--n': itens.length + 1 }} aria-label="Navegação">
      {itens.map(([p, nome, Ic, n]) => <a key={p} href={`#${p}`} aria-current={(p === '/' ? path === '/' : path === p || (p !== '/os/nova' && path.startsWith(p + '/'))) ? 'page' : undefined}><Ic aria-hidden="true" />{nome}{n && cont[n] ? ` (${cont[n]})` : ''}</a>)}
      <button type="button" onClick={abrirMenu} aria-label="Abrir menu completo"><Menu aria-hidden="true" />Menu</button>
    </nav>
  )
}

// Depois do primeiro desenho, baixa as outras telas em segundo plano: sem o "Carregando…" ao trocar de tela.
const ocioso = window.requestIdleCallback || ((f) => setTimeout(f, 800))

export default function App() {
  const { state } = useStore()
  const { path } = useRota()
  const [menu, setMenu] = useState(false)
  const papel = state.sessao.papel
  const achada = ROTAS.map(([p, C]) => [casa(p, path), C]).find(([m]) => m)
  const Tela = achada?.[1]
  const sheet = useRef(null)
  useEffect(() => { ocioso(() => carregadores.forEach((c) => c())) }, [])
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
        <Sino />
      </header>
      <main className="sheet" ref={sheet} id="conteudo">
        <Suspense fallback={<div className="page" role="status">Carregando…</div>}>
          {Tela ? <Tela params={achada[0]} /> : <div className="page"><h1>Página não encontrada</h1><p className="muted" style={{ marginTop: 8 }}><a href="#/" style={{ textDecoration: 'underline' }}>Voltar ao início</a></p></div>}
        </Suspense>
      </main>
      <BottomNav papel={papel} cont={cont} abrirMenu={() => setMenu(true)} />
      <Avisos />
    </div>
  )
}
