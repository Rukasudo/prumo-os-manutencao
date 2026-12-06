// Visão geral do gestor. A pergunta: "o que está parado ou atrasado agora, e quem está cuidando?"
// Grade: uma calha de 24px (--gap) nas duas direções; linhas em 7fr + 5fr para que os cartões de cada linha
// fechem nas mesmas bordas (folha de 1204px − 2×24 de padding = 1156 = 660 + 24 + 472 a 1440px).
import { useMemo, useState } from 'react'
import { AlertTriangle, CircleCheck, Plus } from 'lucide-react'
import { useStore } from '../lib/store.jsx'
import { PageHead } from '../ui/kit.jsx'
import { STATUS } from '../domain/model.js'
import { achado, quadroTurno, filaCritica, comparativo, tomDelta, serieSemanal, rankingParadas, pecasNoMinimo } from '../domain/kpis.js'
import { dec, int, duracao, hora, sinal } from '../lib/format.js'
import Quadro from './visao/Quadro.jsx'
import Fila from './visao/Fila.jsx'
import Composicao from './visao/Composicao.jsx'
import Atribuir from './visao/Atribuir.jsx'
import { Semanal, Ranking } from './visao/Graficos.jsx'
import '../styles/visao.css'

const plural = (n, um, varios) => `${int(n)} ${n === 1 ? um : varios}`

// Delta a partir dos valores como aparecem na tela (já arredondados); a cor diz bom ou ruim.
function Delta({ atual, anterior, casas = 1, unidade, melhor }) {
  if (atual == null || anterior == null) return <p className="d">sem dado 30 dias antes</p>
  const f = 10 ** casas
  const dif = (Math.round(atual * f) - Math.round(anterior * f)) / f
  if (dif === 0) return <p className="d">igual a 30 dias antes</p>
  const tom = tomDelta(dif, melhor)
  return <p className={`d num${tom === 'bom' ? ' good' : tom === 'ruim' ? ' bad' : ''}`}>{sinal(dif, (x) => dec(x, casas))}{unidade} vs 30 dias antes</p>
}

function Achado({ a }) {
  const resto = [
    plural(a.urgentes, 'OS urgente', 'OS urgentes'),
    plural(a.atrasadas, 'atrasada', 'atrasadas'),
    a.triagem ? `${plural(a.triagem, 'chamado aguarda', 'chamados aguardam')} triagem` : null,
  ].filter(Boolean).join(' · ')
  const [p, ...outras] = a.paradas
  if (p) {
    return (
      <div className="finding bad vg-finding" role="status">
        <AlertTriangle aria-hidden="true" />
        <div className="grow">
          <b>{p.ativo?.nome || 'Equipamento'} ({p.ativo?.tag || '—'}) em parada há {duracao(p.minutos)}, {STATUS[p.os.status]?.nome.toLowerCase()}</b>
          <p className="num">{outras.map((o) => `${o.ativo?.tag || '—'} em parada há ${duracao(o.minutos)} · `).join('')}{resto}</p>
        </div>
        <a className="btn sm" href={`#/os/${p.os.id}`}>Ver OS</a>
      </div>
    )
  }
  if (a.atrasadas || a.urgentes || a.triagem) {
    return (
      <div className="finding vg-finding" role="status">
        <AlertTriangle aria-hidden="true" />
        <div className="grow"><b>Nenhum equipamento parado agora</b><p className="num">{resto}</p></div>
        <a className="btn sm" href="#/os">Ver OS</a>
      </div>
    )
  }
  return (
    <div className="finding vg-finding vg-ok" role="status">
      <CircleCheck aria-hidden="true" />
      <div className="grow"><b>Nada parado, urgente ou atrasado agora</b><p>As OS abertas estão dentro do prazo do SLA.</p></div>
    </div>
  )
}

export default function Visao() {
  const { state, agora } = useStore()
  const [acao, setAcao] = useState(null) // { os, modo }
  const v = useMemo(() => ({
    achado: achado(state, { agora }),
    quadro: quadroTurno(state, { agora }),
    fila: filaCritica(state, { agora, limite: 6 }),
    cmp: comparativo(state, { agora, dias: 30 }),
    serie: serieSemanal(state, { agora, semanas: 8 }),
    ranking: rankingParadas(state, { agora, dias: 30, limite: 5 }),
    pecas: pecasNoMinimo(state),
  }), [state, agora])
  const { atual: i, anterior: ant } = v.cmp
  const pctN = (x) => (x == null ? null : x * 100)
  // Mesmo recorte do MTBF em indicadores(): corretivas com parada em ativo classe A iniciadas na janela.
  const criticos = new Set(state.ativos.filter((a) => a.criticidade === 'A').map((a) => a.id))
  const falhasCrit = state.os.filter((o) => o.tipo === 'corretiva' && o.parada && criticos.has(o.ativoId) && Date.parse(o.parada.inicio) >= i.de && Date.parse(o.parada.inicio) < i.ate).length

  return (
    <div className="page vg">
      <PageHead titulo="Visão geral" sub={<>{state.meta.empresa} · {state.meta.planta} · <span className="num">atualizado às {hora(agora)}</span></>}>
        <a className="btn" href="#/os/nova"><Plus aria-hidden="true" />Nova OS</a>
      </PageHead>

      <Achado a={v.achado} />

      <div className="kpis vg-kpis" style={{ '--cols': 6 }}>
        <div className="kpi">
          <p className="l">OS abertas</p>
          <p className="v num">{int(i.abertas)}</p>
          <p className="d num">{plural(v.achado.triagem, 'aguarda', 'aguardam')} triagem</p>
          <p className="d">retrato de agora</p>
        </div>
        <div className="kpi">
          <p className="l">Atrasadas</p>
          <p className="v num">{int(i.atrasadas)}</p>
          <p className="d">prazo do SLA vencido</p>
          <p className="d">retrato de agora</p>
        </div>
        <div className="kpi">
          <p className="l" title="Ativos de criticidade A, sobre as horas programadas de produção">Disponibilidade · 30 dias</p>
          <p className="v num">{i.disponibilidade == null ? '—' : <>{dec(i.disponibilidade * 100, 1)}<small>%</small></>}</p>
          <p className="d num">{i.disponibilidade == null ? 'nenhum ativo classe A' : `críticos: ${dec(i.horasParada, 1)} h parados`}</p>
          <Delta atual={pctN(i.disponibilidade)} anterior={pctN(ant.disponibilidade)} unidade=" p.p." melhor="alta" />
        </div>
        <div className="kpi">
          <p className="l" title="Tempo médio de reparo das corretivas concluídas (tempo apontado, sem a espera por peça)">MTTR · 30 dias</p>
          <p className="v num">{i.mttr == null ? '—' : <>{dec(i.mttr, 1)}<small>h</small></>}</p>
          <p className="d num">{i.mttr == null ? 'nenhum reparo concluído' : plural(i.corretivasConcluidas, 'reparo concluído', 'reparos concluídos')}</p>
          <Delta atual={i.mttr} anterior={ant.mttr} unidade=" h" melhor="baixa" />
        </div>
        <div className="kpi">
          <p className="l" title="Tempo médio entre falhas dos ativos críticos: horas operando ÷ falhas com parada">MTBF · 30 dias</p>
          <p className="v num">{i.mtbf == null ? '—' : <>{int(i.mtbf)}<small>h</small></>}</p>
          <p className="d num">{i.mtbf == null ? 'sem falha nos críticos' : `${plural(falhasCrit, 'falha', 'falhas')} nos críticos`}</p>
          <Delta atual={i.mtbf} anterior={ant.mtbf} casas={0} unidade=" h" melhor="alta" />
        </div>
        <div className="kpi">
          <p className="l" title="Preventivas concluídas ÷ preventivas que venceram no período (PPM)">Preventivas · 30 dias</p>
          <p className="v num">{i.ppm.taxa == null ? '—' : <>{dec(i.ppm.taxa * 100, 0)}<small>%</small></>}</p>
          <p className="d num">{i.ppm.taxa == null ? 'nenhuma venceu no período' : `${int(i.ppm.feitas)} de ${int(i.ppm.programadas)} · ${dec(i.ppm.taxaNoPrazo * 100, 0)}% no prazo`}</p>
          <Delta atual={pctN(i.ppm.taxa)} anterior={pctN(ant.ppm.taxa)} casas={0} unidade=" p.p." melhor="alta" />
        </div>
      </div>

      <div className="grid cols-7-5 vg-row">
        <Quadro linhas={v.quadro} state={state} agoraTxt={`agora, ${hora(agora)}`} />
        <Fila fila={v.fila} state={state} agora={agora} onAcao={(os, modo) => setAcao({ os, modo })} />
      </div>

      <div className="grid cols-7-5 vg-row">
        <Semanal serie={v.serie} />
        <Ranking ranking={v.ranking} />
      </div>

      <Composicao ind={i} state={state} agora={agora} pecas={v.pecas} />

      {acao ? <Atribuir os={acao.os} modo={acao.modo} onClose={() => setAcao(null)} /> : null}
    </div>
  )
}
