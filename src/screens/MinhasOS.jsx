import { useStore } from '../lib/store.jsx'
import { PageHead, StatusPill, Prio, Vazio } from '../ui/kit.jsx'
import { PRIORIDADES, numeroOS, tempoApontado } from '../domain/model.js'
import { prazoOS, atrasada } from '../domain/kpis.js'
import { duracao, relativo, dataHora } from '../lib/format.js'

// Tela do técnico no celular: o que está em andamento, o que vem a seguir e o que dá para puxar.
export default function MinhasOS() {
  const { state, agora, act, avisar } = useStore()
  const eu = state.sessao.tecnicoId
  const ativo = (id) => state.ativos.find((a) => a.id === id)
  const ordena = (a, b) => PRIORIDADES[a.prioridade].ordem - PRIORIDADES[b.prioridade].ordem || prazoOS(a, state.config) - prazoOS(b, state.config)
  const minhas = state.os.filter((o) => o.tecnicoId === eu)
  const andamento = minhas.filter((o) => o.status === 'em_execucao').sort(ordena)
  const proximas = minhas.filter((o) => o.status === 'aberta').sort(ordena)
  const espera = minhas.filter((o) => o.status === 'em_espera' || o.status === 'aguardando_liberacao').sort(ordena)
  const hojeInicio = new Date(agora).setHours(0, 0, 0, 0)
  const feitasHoje = minhas.filter((o) => ['concluida', 'encerrada'].includes(o.status) && Date.parse(o.concluidaEm) >= hojeInicio)
  const livres = state.os.filter((o) => !o.tecnicoId && o.status === 'aberta').sort(ordena)
  const eu_ = state.tecnicos.find((t) => t.id === eu)

  const Linha = ({ o, acao }) => {
    const at = ativo(o.ativoId)
    const atras = atrasada(o, state.config, agora)
    const gasto = tempoApontado(o, agora)
    return (
      <div className="os-linha" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', gap: 8, alignItems: 'center', padding: '14px 0', borderBottom: '1px solid var(--rule)' }}>
        <a href={`#/os/${o.id}`} style={{ minWidth: 0, display: 'grid', gap: 4 }}>
          <b style={{ fontWeight: 500, fontSize: 15, lineHeight: '20px' }}>{o.titulo}</b>
          <span className="muted" style={{ fontSize: 13 }}><span className="mono">{at?.tag}</span> · {numeroOS(o.numero)} · <Prio p={o.prioridade} /></span>
          <span style={{ fontSize: 13, color: atras ? 'var(--negative)' : 'var(--muted)', fontWeight: atras ? 500 : 400 }}>
            {o.status === 'em_execucao' ? `Em execução · ${duracao(gasto)} apontados` : atras ? `Atrasada ${relativo(prazoOS(o, state.config), agora).replace('há ', '')}` : `Prazo ${relativo(prazoOS(o, state.config), agora)}`}
            {o.parada && !o.parada.fim ? ' · linha parada' : ''}
          </span>
        </a>
        <div>{acao}</div>
      </div>
    )
  }
  const Bloco = ({ titulo, itens, vazio, acao }) => (
    <section className="card" style={{ marginBottom: 16 }}>
      <div className="card-h"><h2>{titulo}</h2><span className="count-label">{itens.length}</span></div>
      <div className="card-b" style={{ paddingTop: 4, paddingBottom: itens.length ? 4 : 14 }}>
        {itens.length ? itens.map((o) => <Linha key={o.id} o={o} acao={acao?.(o)} />) : <p className="muted">{vazio}</p>}
      </div>
    </section>
  )

  return (
    <div className="page" style={{ maxWidth: 760 }}>
      <PageHead titulo="Minhas OS" sub={`${eu_?.nome} · ${eu_?.funcao} · ${eu_?.turno}`}>
        <a className="btn primary" href="#/os/nova">Nova OS</a>
      </PageHead>
      <Bloco titulo="Em andamento" itens={andamento} vazio="Nenhuma OS em execução agora." acao={(o) => <a className="btn sm" href={`#/os/${o.id}`}>Continuar</a>} />
      <Bloco titulo="Para fazer" itens={proximas} vazio="Nada na fila. Veja se há OS livres abaixo." acao={(o) => <a className="btn sm primary" href={`#/os/${o.id}`}>Abrir</a>} />
      <Bloco titulo="Em espera ou aguardando liberação" itens={espera} vazio="Nenhuma OS parada por peça ou liberação." acao={(o) => <StatusPill status={o.status} />} />
      <Bloco titulo="Livres para puxar" itens={livres} vazio="Todas as OS abertas já têm técnico."
        acao={(o) => <button className="btn sm" onClick={() => { act('os/atribuir', { id: o.id, tecnicoId: eu }); avisar(`${numeroOS(o.numero)} atribuída a você`) }}>Pegar</button>} />
      <section className="card">
        <div className="card-h"><h2>Concluídas hoje</h2><span className="count-label">{feitasHoje.length}</span></div>
        <div className="card-b">
          {feitasHoje.length ? feitasHoje.map((o) => <div key={o.id} className="row" style={{ justifyContent: 'space-between', padding: '8px 0' }}><a href={`#/os/${o.id}`}>{o.titulo}</a><span className="muted nowrap">{dataHora(Date.parse(o.concluidaEm))}</span></div>)
            : <Vazio titulo="Ainda nada hoje">As OS que você concluir aparecem aqui.</Vazio>}
        </div>
      </section>
    </div>
  )
}
