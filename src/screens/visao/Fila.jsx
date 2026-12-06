// Fila crítica: as OS abertas mais pendentes, com a ação que cada uma pede.
import { StatusPill, Avatar } from '../../ui/kit.jsx'
import { numeroOS, PRIORIDADES } from '../../domain/model.js'
import { duracao } from '../../lib/format.js'

export default function Fila({ fila, state, agora, onAcao }) {
  return (
    <section className="card vg-card" aria-labelledby="vg-fila-h">
      <div className="card-h">
        <h2 id="vg-fila-h">Fila crítica</h2>
        <a className="sub vg-link" href="#/os">Ver todas as {fila.total} abertas</a>
      </div>
      {fila.linhas.length ? (
        <ul className="vg-rows vg-fila">
          {fila.linhas.map(({ os, prazo, atrasada }) => {
            const ativo = state.ativos.find((a) => a.id === os.ativoId)
            const tec = state.tecnicos.find((t) => t.id === os.tecnicoId)
            const acao = os.status === 'solicitada' ? 'triagem' : !os.tecnicoId ? 'atribuir' : null
            return (
              <li key={os.id}>
                <div className="vg-two">
                  <a href={`#/os/${os.id}`} className="vg-fila-t">
                    <span className={`prio ${os.prioridade}`} title={`Prioridade ${PRIORIDADES[os.prioridade]?.nome}`}><i aria-hidden="true" /><span className="sr">Prioridade {PRIORIDADES[os.prioridade]?.nome}</span></span>
                    <span className="tag">{ativo?.tag || '—'}</span> <span className="vg-ell">{os.titulo}</span>
                  </a>
                  <span className="vg-meta">
                    <StatusPill status={os.status} />
                    <span className={`num${atrasada ? ' vg-neg' : ''}`}>{!Number.isFinite(prazo) ? 'sem prazo' : atrasada ? `atrasada ${duracao((agora - prazo) / 60000)}` : `vence em ${duracao((prazo - agora) / 60000)}`}</span>
                    <span className="vg-resp">{tec ? <><Avatar nome={tec.nome} sm />{tec.nome.split(' ')[0]}</> : 'sem técnico'}</span>
                  </span>
                </div>
                <div className="vg-acao">
                  {acao ? <button type="button" className="btn sm" onClick={() => onAcao(os, acao)}>{acao === 'triagem' ? 'Triagem' : 'Atribuir'}</button> : null}
                </div>
              </li>
            )
          })}
        </ul>
      ) : (
        <div className="card-b"><p className="vg-vazio">Nenhuma OS aberta agora. Chamados novos aparecem aqui para triagem.</p></div>
      )}
    </section>
  )
}
