// Corretivas × planejadas por semana (8 semanas) e ranking dos ativos que mais pararam (30 dias).
import { useEffect, useRef } from 'react'
import { Grafico } from '../../ui/kit.jsx' // também carrega window.Charts
import { dataCurta, dec, int } from '../../lib/format.js'

export function Semanal({ serie }) {
  const max = Math.max(1, ...serie.flatMap((s) => [s.corretivas, s.planejadas]))
  const passo = Math.max(1, Math.ceil(max / 4))
  // Ticks inteiros (contagem) com o topo acima do maior valor.
  const yTicks = Array.from({ length: Math.floor(max / passo) + 2 }, (_, i) => i * passo)
  const corr = serie.reduce((s, x) => s + x.corretivas, 0)
  const plan = serie.reduce((s, x) => s + x.planejadas, 0)
  const dados = {
    labels: serie.map((s) => dataCurta(s.de)),
    series: [{ name: 'Planejadas', values: serie.map((s) => s.planejadas) }, { name: 'Corretivas', values: serie.map((s) => s.corretivas) }],
    yTicks, height: 196, legend: '#vg-leg-semanal', format: int,
  }
  return (
    <section className="card vg-card" aria-labelledby="vg-sem-h">
      <div className="card-h">
        <div>
          <h2 id="vg-sem-h">Planejadas e corretivas por semana</h2>
          <p className="sub num">OS concluídas nas últimas 8 semanas: {int(plan)} planejadas, {int(corr)} corretivas</p>
        </div>
        <div id="vg-leg-semanal" className="vg-legenda" />
      </div>
      <div className="card-b">
        <Grafico tipo="line" dados={dados} altura={196} rotulo={`OS concluídas por semana nas últimas 8 semanas: ${plan} planejadas e ${corr} corretivas`} />
      </div>
    </section>
  )
}

function BarList({ rows, format }) {
  const el = useRef(null)
  const chave = JSON.stringify(rows)
  useEffect(() => { if (el.current && window.Charts) window.Charts.barList(el.current, rows, { format, thin: true }) }, [chave]) // eslint-disable-line react-hooks/exhaustive-deps
  return <div ref={el} className="vg-barlist" />
}

export function Ranking({ ranking }) {
  const total = ranking.reduce((s, r) => s + r.horas, 0)
  return (
    <section className="card vg-card" aria-labelledby="vg-rank-h">
      <div className="card-h">
        <div>
          <h2 id="vg-rank-h">Ativos que mais pararam</h2>
          <p className="sub num">Horas de parada nos últimos 30 dias{ranking.length ? ` · ${dec(total, 1)} h nos ${ranking.length} primeiros` : ''}</p>
        </div>
        <a className="sub vg-link" href="#/ativos">Ver ativos</a>
      </div>
      <div className="card-b">
        {ranking.length ? (
          <BarList rows={ranking.map((r) => ({ label: `${r.ativo.tag} · ${r.ativo.nome}`, value: r.horas }))} format={(v) => `${dec(v, 1)} h`} />
        ) : <p className="vg-vazio">Nenhuma parada registrada nos últimos 30 dias.</p>}
      </div>
    </section>
  )
}
