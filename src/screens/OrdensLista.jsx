import { useMemo, useState } from 'react'
import { Plus, Search } from 'lucide-react'
import { useStore } from '../lib/store.jsx'
import { ir, useQuery } from '../lib/router.js'
import { PageHead, Tabs, StatusPill, Prio, Avatar, Vazio } from '../ui/kit.jsx'
import { PRIORIDADES, STATUS_ABERTOS, TIPOS, numeroOS, tempoApontado } from '../domain/model.js'
import { prazoOS, atrasada } from '../domain/kpis.js'
import { dataHora, duracao, relativo, int } from '../lib/format.js'

const PASSO = 40

const ABAS = {
  abertas: { nome: 'Abertas', f: (o) => STATUS_ABERTOS.includes(o.status) },
  triagem: { nome: 'Triagem', f: (o) => o.status === 'solicitada' },
  execucao: { nome: 'Em execução', f: (o) => o.status === 'em_execucao' },
  espera: { nome: 'Espera e liberação', f: (o) => o.status === 'em_espera' || o.status === 'aguardando_liberacao' },
  atrasadas: { nome: 'Atrasadas', f: null },
  concluidas: { nome: 'Concluídas', f: (o) => o.status === 'concluida' || o.status === 'encerrada' },
  todas: { nome: 'Todas', f: () => true },
}

export default function OrdensLista() {
  const { state, agora } = useStore()
  const [q, setQ] = useQuery()
  const [limite, setLimite] = useState(PASSO)
  const papel = state.sessao.papel
  const nomeSessao = state.sessao.nome.split(' · ')[0]
  const base = useMemo(() => (papel === 'solicitante' ? state.os.filter((o) => o.solicitante.split(' · ')[0] === nomeSessao) : state.os), [state.os, papel, nomeSessao])

  const abaId = q.aba && ABAS[q.aba] ? q.aba : papel === 'solicitante' ? 'todas' : 'abertas'
  const filtrado = useMemo(() => {
    const aba = ABAS[abaId]
    const busca = (q.q || '').trim().toLowerCase()
    return base.filter((o) => {
      if (abaId === 'atrasadas' ? !atrasada(o, state.config, agora) : !aba.f(o)) return false
      if (q.setor && o.setorId !== q.setor) return false
      if (q.prio && o.prioridade !== q.prio) return false
      if (q.tipo && o.tipo !== q.tipo) return false
      if (q.tec && (q.tec === 'sem' ? o.tecnicoId : o.tecnicoId !== q.tec)) return false
      if (q.ativo && o.ativoId !== q.ativo) return false
      if (busca) {
        const at = state.ativos.find((a) => a.id === o.ativoId)
        const txt = `${numeroOS(o.numero)} ${o.numero} ${o.titulo} ${at?.tag} ${at?.nome} ${o.solicitante}`.toLowerCase()
        if (!txt.includes(busca)) return false
      }
      return true
    }).sort((a, b) => {
      if (abaId === 'concluidas' || abaId === 'todas') return Date.parse(b.abertaEm) - Date.parse(a.abertaEm)
      return PRIORIDADES[a.prioridade].ordem - PRIORIDADES[b.prioridade].ordem || prazoOS(a, state.config) - prazoOS(b, state.config)
    })
  }, [base, abaId, q, state.config, state.ativos, agora])

  const contar = (id) => base.filter((o) => (id === 'atrasadas' ? atrasada(o, state.config, agora) : ABAS[id].f(o))).length
  const abas = Object.keys(ABAS).filter((id) => (id === 'triagem' ? papel === 'gestor' : true)).map((id) => ({ id, nome: ABAS[id].nome, n: id === 'todas' ? undefined : contar(id) }))
  const tec = (id) => state.tecnicos.find((t) => t.id === id)
  const ativo = (id) => state.ativos.find((a) => a.id === id)
  const filtroAtivo = q.ativo ? ativo(q.ativo) : null
  const titulo = papel === 'solicitante' ? 'Meus chamados' : 'Ordens de serviço'
  const temFiltro = Object.keys(q).some((k) => k !== 'aba')

  return (
    <div className="page">
      <PageHead
        titulo={titulo}
        sub={papel === 'solicitante' ? 'Acompanhe os chamados que você abriu e libere o equipamento depois do serviço.' : filtroAtivo ? `Filtrado por ${filtroAtivo.tag} · ${filtroAtivo.nome}` : `${state.meta.planta} · ${int(contar('abertas'))} abertas, ${int(contar('atrasadas'))} atrasadas`}
      >
        <a className="btn primary" href="#/os/nova"><Plus aria-hidden="true" />{papel === 'solicitante' ? 'Abrir chamado' : 'Nova OS'}</a>
      </PageHead>
      <Tabs itens={abas} valor={abaId} onChange={(id) => { setLimite(PASSO); setQ({ aba: id }) }} rotulo="Filtrar por situação" />
      <div className="toolbar">
        <div className="grow" style={{ position: 'relative', maxWidth: 320 }}>
          <Search aria-hidden="true" style={{ position: 'absolute', left: 10, top: 9, width: 16, height: 16, color: 'var(--muted)' }} />
          <input className="input q" style={{ paddingLeft: 34 }} type="search" placeholder="Número, título ou TAG" aria-label="Buscar na lista" value={q.q || ''} onChange={(e) => setQ({ q: e.target.value })} />
        </div>
        <select className="select hide-sm" aria-label="Setor" value={q.setor || ''} onChange={(e) => setQ({ setor: e.target.value })}>
          <option value="">Todos os setores</option>{state.setores.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
        </select>
        <select className="select hide-sm" aria-label="Prioridade" value={q.prio || ''} onChange={(e) => setQ({ prio: e.target.value })}>
          <option value="">Toda prioridade</option>{Object.entries(PRIORIDADES).map(([k, v]) => <option key={k} value={k}>{v.nome}</option>)}
        </select>
        <select className="select hide-sm" aria-label="Tipo" value={q.tipo || ''} onChange={(e) => setQ({ tipo: e.target.value })}>
          <option value="">Todo tipo</option>{Object.entries(TIPOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        {papel !== 'solicitante' ? (
          <select className="select hide-sm" aria-label="Técnico" value={q.tec || ''} onChange={(e) => setQ({ tec: e.target.value })}>
            <option value="">Todos os técnicos</option><option value="sem">Sem técnico</option>{state.tecnicos.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
          </select>
        ) : null}
        <span className="count-label" aria-live="polite">{int(filtrado.length)} OS</span>
        {temFiltro ? <button className="btn ghost sm" onClick={() => setQ({ q: '', setor: '', prio: '', tipo: '', tec: '', ativo: '' })}>Limpar filtros</button> : null}
      </div>

      {filtrado.length === 0 ? (
        <Vazio titulo={abaId === 'atrasadas' ? 'Nenhuma OS atrasada' : 'Nenhuma OS nesta visão'}>
          {temFiltro ? 'Tente limpar os filtros.' : 'Quando houver uma OS ela aparece aqui.'}
        </Vazio>
      ) : (
        <table className="t" aria-label="Lista de ordens de serviço">
          <thead>
            <tr>
              <th style={{ width: 84 }}>OS</th><th>Serviço</th><th className="hide-sm" style={{ width: 100 }}>Prioridade</th><th style={{ width: 160 }}>Situação</th>
              <th className="hide-sm hide-md" style={{ width: 190 }}>Responsável</th><th className="r hide-sm" style={{ width: 130 }}>Prazo</th><th className="r hide-sm hide-md" style={{ width: 96 }}>Tempo</th>
            </tr>
          </thead>
          <tbody>
            {filtrado.slice(0, limite).map((o) => {
              const at = ativo(o.ativoId)
              const atras = atrasada(o, state.config, agora)
              const prazo = prazoOS(o, state.config)
              const t = tec(o.tecnicoId)
              const final = !STATUS_ABERTOS.includes(o.status)
              const gasto = tempoApontado(o, agora)
              return (
                <tr key={o.id} className={atras ? 'late' : ''} onClick={() => ir(`/os/${o.id}`)}>
                  <td><a className="mono" href={`#/os/${o.id}`} onClick={(e) => e.stopPropagation()}>{numeroOS(o.numero)}</a></td>
                  <td>
                    <div className="two">
                      <b>{o.titulo}</b>
                      <span><span className="mono">{at?.tag}</span> · {state.setores.find((s) => s.id === o.setorId)?.nome} · {TIPOS[o.tipo]}{o.parada && !o.parada.fim ? ' · linha parada' : ''}</span>
                    </div>
                  </td>
                  <td className="hide-sm"><Prio p={o.prioridade} /></td>
                  <td><StatusPill status={o.status} /></td>
                  <td className="hide-sm hide-md">{t ? <span className="row"><Avatar nome={t.nome} sm /><span>{t.nome}</span></span> : <span className="faint">{o.status === 'solicitada' ? 'Aguardando triagem' : 'Sem técnico'}</span>}</td>
                  <td className="r hide-sm nowrap">
                    {final ? <span className="muted">{o.concluidaEm ? dataHora(Date.parse(o.concluidaEm)) : '—'}</span>
                      : <span className={atras ? '' : 'muted'} style={atras ? { color: 'var(--negative)', fontWeight: 500 } : undefined}>{atras ? `atrasada ${relativo(prazo, agora).replace('há ', '')}` : relativo(prazo, agora)}</span>}
                  </td>
                  <td className="r hide-sm hide-md nowrap">{gasto ? duracao(gasto) : <span className="faint">—</span>}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
      {filtrado.length > limite ? (
        <div style={{ textAlign: 'center', marginTop: 16 }}>
          <button className="btn" onClick={() => setLimite((l) => l + PASSO)}>Mostrar mais ({int(filtrado.length - limite)} restantes)</button>
        </div>
      ) : null}
    </div>
  )
}
