// Quadro do turno: quem está em qual OS agora, há quanto tempo, e o que vem depois.
import { Avatar } from '../../ui/kit.jsx'
import { numeroOS, STATUS } from '../../domain/model.js'
import { duracao } from '../../lib/format.js'

const tagDe = (state, os) => state.ativos.find((a) => a.id === os.ativoId)?.tag || '—'

export default function Quadro({ linhas, state, agoraTxt }) {
  const emOS = linhas.filter((l) => l.atual).length
  const livres = linhas.filter((l) => !l.atual && !l.naFila).length
  return (
    <section className="card vg-card" aria-labelledby="vg-quadro-h">
      <div className="card-h">
        <h2 id="vg-quadro-h">Quadro do turno</h2>
        <span className="sub num">{agoraTxt} · {emOS} em OS · {livres} {livres === 1 ? 'disponível' : 'disponíveis'}</span>
      </div>
      {linhas.length ? (
        <ul className="vg-rows vg-quadro">
          {linhas.map(({ tecnico: t, atual, proximas, naFila }) => (
            <li key={t.id} className={atual?.os.prioridade === 'urgente' ? 'urgente' : undefined}>
              <div className="vg-quem">
                <Avatar nome={t.nome} />
                <div className="vg-two"><b>{t.nome}</b><span>{t.funcao} · {t.turno}</span></div>
              </div>
              <div className="vg-two vg-agora">
                {atual ? (
                  <>
                    <a href={`#/os/${atual.os.id}`}><span className="mono">{numeroOS(atual.os.numero)}</span> {atual.os.titulo}</a>
                    <span><span className="tag">{atual.ativo?.tag || "—"}</span> trabalhando há <span className="num">{duracao(atual.minutos)}</span>{atual.os.prioridade === 'urgente' ? <b className="vg-neg"> · urgente</b> : null}</span>
                  </>
                ) : naFila ? (
                  <><b className="vg-livre">Sem apontamento aberto</b><span>Livre para a próxima OS</span></>
                ) : (
                  <><b className="vg-livre">Disponível</b><span>Nenhuma OS atribuída</span></>
                )}
              </div>
              <div className="vg-two vg-prox">
                {proximas.length ? (
                  <>
                    {proximas.map((o) => (
                      <a key={o.id} href={`#/os/${o.id}`} className="vg-prox-i" title={o.titulo}>
                        <span className="mono">{numeroOS(o.numero)}</span> <span className="muted">{tagDe(state, o)}{o.status === 'em_espera' ? ` · ${STATUS.em_espera.nome.toLowerCase()}` : ''}</span>
                      </a>
                    ))}
                    {naFila > proximas.length ? <span>+{naFila - proximas.length} na fila</span> : null}
                  </>
                ) : <span>Fila vazia</span>}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="card-b"><p className="vg-vazio">Nenhum técnico ativo. Cadastre a equipe em <a href="#/equipe">Equipe</a> para acompanhar o turno.</p></div>
      )}
    </section>
  )
}
