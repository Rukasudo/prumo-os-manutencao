import { useCallback, useMemo, useRef, useState } from 'react'
import { Plus, Pencil } from 'lucide-react'
import { useStore, novoId } from '../lib/store.jsx'
import { PageHead, Vazio, Tabs } from '../ui/kit.jsx'
import { numeroOS } from '../domain/model.js'
import { indicadores } from '../domain/kpis.js'
import { situacaoPlano, osAbertaDoPlano, gerarPreventivaDoPlano } from '../domain/preventiva.js'
import { dataCurta, duracao, int, pct } from '../lib/format.js'
import { Kpi, Nada, textoVencimento, periodicidade } from './ativos/comum.jsx'
import PlanoDialogo from './ativos/PlanoDialogo.jsx'
import '../styles/ativos.css'

const GRUPOS = [
  ['vencido', 'Vencidos'],
  ['proximo', 'Próximos'],
  ['em_dia', 'Em dia'],
  ['pausado', 'Pausados'],
]

export default function Preventivas() {
  const { state, act, agora, avisar } = useStore()
  const [grupo, setGrupo] = useState(null)
  const [dlg, setDlg] = useState(null) // { plano } ou { plano: null } para novo
  const fechar = useCallback(() => setDlg(null), [])
  const gerados = useRef(new Set()) // evita OS duplicada num clique duplo antes de o estado voltar
  const gestor = state.sessao.papel === 'gestor'
  const antecedencia = state.config.antecedenciaPreventivaDias ?? 7

  const k = useMemo(() => indicadores(state, { agora, dias: 30 }), [state, agora])
  const linhas = useMemo(() => state.planos.map((p) => ({
    p, s: situacaoPlano(p, agora, antecedencia), ativo: state.ativos.find((a) => a.id === p.ativoId), os: osAbertaDoPlano(state, p.id),
  })).sort((a, b) => a.s.venc - b.s.venc), [state, agora, antecedencia])
  const comTecnico = state.planos.some((p) => p.tecnicoId) // coluna vazia em todas as linhas não aparece
  const conta = (chave) => linhas.filter((l) => l.s.chave === chave).length
  const grupoAtivo = grupo || (conta('vencido') ? 'vencido' : conta('proximo') ? 'proximo' : 'em_dia')
  const tec = (id) => state.tecnicos.find((t) => t.id === id)?.nome

  function gerar(p) {
    if (gerados.current.has(p.id)) return
    const novas = gerarPreventivaDoPlano(state, p.id, Date.now(), novoId())
    if (!novas.length) { avisar('Este plano já tem OS aberta ou está pausado', 'erro'); return }
    gerados.current.add(p.id)
    act('plano/gerar', { novas })
    avisar(`${numeroOS(novas[0].numero)} gerada: ${p.titulo}`)
  }

  return (
    <div className="page at-page">
      <PageHead titulo="Preventivas" sub={`${int(state.planos.length)} planos`}>
        {gestor ? <button type="button" className="btn primary" onClick={() => setDlg({ plano: null })}><Plus aria-hidden="true" />Novo plano</button> : null}
      </PageHead>

      <div className="kpis" aria-label="Indicadores de preventiva">
        <Kpi rotulo="PPM compliance" valor={k.ppm.taxa == null ? null : pct(k.ppm.taxa, 0)} detalhe={k.ppm.programadas ? `${int(k.ppm.feitas)} de ${int(k.ppm.programadas)} concluídas, 30 dias` : 'nenhuma programada em 30 dias'} />
        <Kpi rotulo="PPM no prazo" valor={k.ppm.taxaNoPrazo == null ? null : pct(k.ppm.taxaNoPrazo, 0)} detalhe={k.ppm.programadas ? `${int(k.ppm.noPrazo)} de ${int(k.ppm.programadas)} até o vencimento, 30 dias` : 'nenhuma programada em 30 dias'} />
        <Kpi rotulo="Planos vencidos" valor={int(conta('vencido'))} detalhe={conta('vencido') ? 'passaram do vencimento sem execução' : 'nenhum plano atrasado'} />
        <Kpi rotulo={`Próximos ${antecedencia} dias`} valor={int(conta('proximo'))} detalhe="planos que vencem nesta janela" />
      </div>

      {linhas.length === 0 ? <Vazio titulo="Nenhum plano preventivo">{gestor ? 'Crie o primeiro em Novo plano.' : 'O gestor ainda não cadastrou planos.'}</Vazio> : null}

      {linhas.length ? (
        <Tabs rotulo="Situação dos planos" valor={grupoAtivo} onChange={setGrupo}
          itens={GRUPOS.filter(([c]) => linhas.some((l) => l.s.chave === c)).map(([c, nome]) => ({ id: c, nome: c === 'proximo' ? `Próximos ${antecedencia} dias` : nome, n: conta(c) }))} />
      ) : null}

      {GRUPOS.filter(([c]) => c === grupoAtivo).map(([chave, nome]) => {
        const g = linhas.filter((l) => l.s.chave === chave)
        if (!g.length) return null
        const titulo = chave === 'proximo' ? `Próximos ${antecedencia} dias` : nome
        return (
          <section key={chave} className="at-grupo" aria-labelledby={`g-${chave}`}>
            <h2 id={`g-${chave}`} className="at-h2">{titulo} <span className="faint num">{g.length}</span></h2>
            <table className="t at-tabela at-estatica" aria-labelledby={`g-${chave}`}>
              <thead>
                <tr>
                  <th>Plano</th><th className="hide-sm at-c-per">Periodicidade</th>
                  <th className="r hide-sm at-c-ult">Última execução</th><th className="hide-sm at-c-venc">Vencimento</th>{comTecnico ? <th className="hide-sm at-c-tec">Técnico padrão</th> : null}
                  <th className="at-c-acao"><span className="sr">Ações</span></th>
                </tr>
              </thead>
              <tbody>
                {g.map(({ p, s, ativo, os }) => (
                  <tr key={p.id}>
                    <td>
                      <div className="two">
                        <b>{p.titulo}</b>
                        <span>
                          <span className={`at-so-sm at-venc ${s.chave}`}>{textoVencimento(s)} · </span>
                          {ativo ? <a className="mono at-link" href={`#/ativos/${ativo.id}`}>{ativo.tag}</a> : <span className="faint">sem ativo</span>}
                          {ativo ? <span className="hide-sm"> · {ativo.nome}</span> : null}
                          {p.exigeLoto !== false ? ' · LOTO' : ''}{p.exigeH1 ? ' · H1' : ''}
                          <span className="at-so-sm"> · {periodicidade(p.periodicidadeDias)} · {duracao(p.duracaoMin)}{tec(p.tecnicoId) ? ` · ${tec(p.tecnicoId)}` : ''}</span>
                        </span>
                      </div>
                    </td>
                    <td className="hide-sm"><span className="two"><span className="at-ink">{periodicidade(p.periodicidadeDias)}</span><span>{duracao(p.duracaoMin)} por execução</span></span></td>
                    <td className="r hide-sm nowrap">{p.ultimaExecucao ? dataCurta(Date.parse(p.ultimaExecucao)) : <Nada />}</td>
                    <td className="hide-sm"><span className="two"><span className={`at-venc ${s.chave}`}>{textoVencimento(s)}</span><span className="faint">{dataCurta(s.venc)}</span></span></td>
                    {comTecnico ? <td className="hide-sm"><span className="at-ellip">{tec(p.tecnicoId) || <Nada />}</span></td> : null}
                    <td className="at-acoes">
                      {os ? <a className="btn sm ghost at-link-os" href={`#/os/${os.id}`} title="OS já gerada e aberta">{numeroOS(os.numero)}<span className="hide-sm"> aberta</span></a>
                        : gestor && p.ativo !== false ? <button type="button" className="btn sm" onClick={() => gerar(p)}>Gerar OS agora</button> : null}
                      {gestor ? <button type="button" className="btn sm ghost" aria-label={`Editar plano ${p.titulo}`} onClick={() => setDlg({ plano: p })}><Pencil aria-hidden="true" /></button> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )
      })}
      <p className="at-nota">PPM compliance = preventivas concluídas ÷ preventivas com vencimento nos últimos 30 dias; a versão “no prazo” só conta as concluídas até o vencimento. O próximo vencimento conta a partir da última execução.</p>
      {dlg ? <PlanoDialogo plano={dlg.plano} onClose={fechar} /> : null}
    </div>
  )
}
