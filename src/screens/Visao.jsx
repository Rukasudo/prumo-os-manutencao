// Visão geral do gestor. A pergunta: "o que está parado ou atrasado agora, e quem está cuidando?"
// Grade: uma calha de 24px (--gap) nas duas direções; linhas em 7fr + 5fr para que os cartões de cada linha
// fechem nas mesmas bordas (folha de 1204px − 2×24 de padding = 1156 = 660 + 24 + 472 a 1440px).
import { useMemo, useState } from 'react'
import { ClipboardList, AlarmClock, Gauge, Wrench, Timer, CalendarCheck } from 'lucide-react'
import { AlertTriangle, CircleCheck, Plus } from 'lucide-react'
import { useStore } from '../lib/store.jsx'
import { Tabs, PageHead } from '../ui/kit.jsx'
import { STATUS } from '../domain/model.js'
import { achado, quadroTurno, filaCritica, comparativo, tomDelta, serieSemanal, rankingParadas } from '../domain/kpis.js'
import { dec, int, duracao, hora, sinal } from '../lib/format.js'
import Quadro from './visao/Quadro.jsx'
import Fila from './visao/Fila.jsx'
import Atribuir from './visao/Atribuir.jsx'
import { Semanal, Ranking, Metas, Situacao } from './visao/Graficos.jsx'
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
  const [aba, setAba] = useState('agora')
  const [acao, setAcao] = useState(null) // { os, modo }
  const v = useMemo(() => ({
    achado: achado(state, { agora }),
    quadro: quadroTurno(state, { agora }),
    fila: filaCritica(state, { agora, limite: 6 }),
    cmp: comparativo(state, { agora, dias: 30 }),
    serie: serieSemanal(state, { agora, semanas: 8 }),
    ranking: rankingParadas(state, { agora, dias: 30, limite: 5 }),
  }), [state, agora])
  const { atual: i, anterior: ant } = v.cmp
  const pctN = (x) => (x == null ? null : x * 100)

  return (
    <div className="page vg">
      <PageHead titulo="Visão geral" sub={<span className="num">Indicadores dos últimos 30 dias · atualizado às {hora(agora)}</span>}>
        <a className="btn" href="#/os/nova"><Plus aria-hidden="true" />Nova OS</a>
      </PageHead>

      <Achado a={v.achado} />

      <div className="kpis vg-kpis" style={{ '--cols': 6 }}>
        <div className="kpi">
          <p className="l"><ClipboardList aria-hidden="true" />OS abertas</p>
          <p className="v num">{int(i.abertas)}</p>
          <p className="d num">{v.achado.triagem ? `${v.achado.triagem} na triagem` : ' '}</p>
        </div>
        <div className="kpi neg">
          <p className="l"><AlarmClock aria-hidden="true" />Atrasadas</p>
          <p className="v num">{int(i.atrasadas)}</p>
          <p className="d">&nbsp;</p>
        </div>
        <div className="kpi">
          <p className="l" title="Ativos de criticidade A, sobre as horas programadas de produção"><Gauge aria-hidden="true" />Disponibilidade</p>
          <p className="v num">{i.disponibilidade == null ? '—' : <>{dec(i.disponibilidade * 100, 1)}<small>%</small></>}</p>
          <Delta atual={pctN(i.disponibilidade)} anterior={pctN(ant.disponibilidade)} unidade=" p.p." melhor="alta" />
        </div>
        <div className="kpi">
          <p className="l" title="Tempo médio de reparo das corretivas concluídas (tempo apontado, sem a espera por peça)"><Wrench aria-hidden="true" />MTTR</p>
          <p className="v num">{i.mttr == null ? '—' : <>{dec(i.mttr, 1)}<small>h</small></>}</p>
          <Delta atual={i.mttr} anterior={ant.mttr} unidade=" h" melhor="baixa" />
        </div>
        <div className="kpi">
          <p className="l" title="Tempo médio entre falhas dos ativos críticos: horas operando ÷ falhas com parada"><Timer aria-hidden="true" />MTBF</p>
          <p className="v num">{i.mtbf == null ? '—' : <>{int(i.mtbf)}<small>h</small></>}</p>
          <Delta atual={i.mtbf} anterior={ant.mtbf} casas={0} unidade=" h" melhor="alta" />
        </div>
        <div className="kpi">
          <p className="l" title="Preventivas concluídas ÷ preventivas que venceram no período (PPM)"><CalendarCheck aria-hidden="true" />Preventivas</p>
          <p className="v num">{i.ppm.taxa == null ? '—' : <>{dec(i.ppm.taxa * 100, 0)}<small>%</small></>}</p>
          <Delta atual={pctN(i.ppm.taxa)} anterior={pctN(ant.ppm.taxa)} casas={0} unidade=" p.p." melhor="alta" />
        </div>
      </div>

      <Tabs rotulo="Visões" valor={aba} onChange={setAba} itens={[{ id: 'agora', nome: 'Agora' }, { id: 'tendencias', nome: 'Tendências' }]} />

      {aba === 'agora' ? (
      <div className="grid cols-7-5 vg-row">
        <Quadro linhas={v.quadro} state={state} agoraTxt={`agora, ${hora(agora)}`} />
        <Fila fila={v.fila} state={state} agora={agora} onAcao={(os, modo) => setAcao({ os, modo })} />
      </div>

      ) : (
        <>
          <div className="grid cols-7-5 vg-row"><Semanal serie={v.serie} /><Ranking ranking={v.ranking} /></div>
          <div className="grid cols-7-5 vg-row"><Metas ind={i} /><Situacao state={state} /></div>
        </>
      )}


      {acao ? <Atribuir os={acao.os} modo={acao.modo} onClose={() => setAcao(null)} /> : null}
    </div>
  )
}
