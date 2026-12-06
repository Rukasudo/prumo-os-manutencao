// Composição da manutenção: quanto foi planejado, o que espera liberação higiênica e o estoque no mínimo.
import { numeroOS, pendenciasLiberacao } from '../../domain/model.js'
import { dec, int, relativo } from '../../lib/format.js'

const REFERENCIA = 0.85 // "classe mundial" para % de manutenção planejada (docs/pesquisa-dominio.md §2)
// Quando o serviço foi entregue: o último evento que levou a OS para "aguardando liberação".
const entregueEm = (o) => Date.parse([...(o.historico || [])].reverse().find((h) => h.evento?.endsWith('→ aguardando_liberacao'))?.em) || null
function faltas(higiene, assinatura) {
  const itens = [higiene ? `${higiene} ${higiene === 1 ? 'item' : 'itens'} de higiene` : null, assinatura ? 'a assinatura' : null].filter(Boolean)
  return itens.length ? `falta${higiene > 1 ? 'm' : ''} ${itens.join(' e ')}` : 'pronta para liberar'
}

export default function Composicao({ ind, state, agora, pecas }) {
  const planejadas = ind.horasPorTipo.preventiva + ind.horasPorTipo.inspecao
  const total = Object.values(ind.horasPorTipo).reduce((a, b) => a + b, 0)
  const liberacao = state.os.filter((o) => o.status === 'aguardando_liberacao')
    .sort((a, b) => (entregueEm(a) || 0) - (entregueEm(b) || 0))
  const pct = ind.planejada
  return (
    <section className="card vg-card" aria-labelledby="vg-comp-h">
      <div className="card-h"><h2 id="vg-comp-h">Composição da manutenção</h2><span className="sub">últimos 30 dias e agora</span></div>
      <div className="vg-comp">
        <div className="vg-comp-c">
          <h3>Manutenção planejada</h3>
          <p className="vg-fig num">{pct == null ? '—' : dec(pct * 100, 0)}<small>{pct == null ? '' : '% das horas'}</small></p>
          {pct == null ? <p className="muted">Sem horas apontadas nos últimos 30 dias.</p> : (
            <>
              <div className="vg-meta-bar" role="img" aria-label={`${dec(pct * 100, 0)}% planejada; referência 85%`}>
                <div className="bar-track"><div className="bar-fill" style={{ width: `${pct * 100}%` }} /></div>
                <i style={{ left: `${REFERENCIA * 100}%` }} aria-hidden="true" />
              </div>
              <p className="muted num">{dec(planejadas, 1)} h em preventiva e inspeção de {dec(total, 1)} h apontadas. Referência de classe mundial: 85% ou mais{pct < REFERENCIA ? `, faltam ${dec((REFERENCIA - pct) * 100, 0)} pontos` : ', atingida'}.</p>
            </>
          )}
        </div>
        <div className="vg-comp-c">
          <h3>Aguardando liberação <span className="num muted">{int(liberacao.length)}</span></h3>
          {liberacao.length ? (
            <ul className="vg-mini">
              {liberacao.slice(0, 3).map((o) => {
                const ativo = state.ativos.find((a) => a.id === o.ativoId)
                const p = pendenciasLiberacao(o)
                const assinatura = !o.assinaturas?.solicitante
                return (
                  <li key={o.id}>
                    <a href={`#/os/${o.id}`}><span className="tag">{ativo?.tag || '—'}</span> <span className="mono">{numeroOS(o.numero)}</span></a>
                    <span className="muted">{faltas(p.length - (assinatura ? 1 : 0), assinatura)}{entregueEm(o) ? ` · entregue ${relativo(entregueEm(o), agora)}` : ''}</span>
                  </li>
                )
              })}
              {liberacao.length > 3 ? <li><a className="vg-link" href="#/os">+{liberacao.length - 3} esperando liberação</a></li> : null}
            </ul>
          ) : <p className="muted">Nenhum serviço esperando a liberação da produção ou da qualidade.</p>}
        </div>
        <div className="vg-comp-c">
          <h3>Peças no mínimo <span className="num muted">{int(pecas.length)}</span></h3>
          {pecas.length ? (
            <ul className="vg-mini">
              {pecas.slice(0, 3).map((p) => (
                <li key={p.id}>
                  <span className="vg-ell">{p.nome}</span>
                  <span className="muted num">{int(p.qtd)} {p.unidade} em estoque, mínimo {int(p.minimo)}</span>
                </li>
              ))}
              <li><a className="vg-link" href="#/pecas">{pecas.length > 3 ? `Ver as ${pecas.length} no estoque` : 'Ver estoque'}</a></li>
            </ul>
          ) : <p className="muted">Todo o estoque acima do mínimo.</p>}
        </div>
      </div>
    </section>
  )
}
