// Página que abre ao escanear o QR do equipamento. Tudo vem do aparelho (IndexedDB), então funciona offline.
import { History, PlusCircle } from 'lucide-react'
import { useStore } from '../lib/store.jsx'
import { StatusPill } from '../ui/kit.jsx'
import { STATUS_ABERTOS, numeroOS, CRITICIDADES } from '../domain/model.js'
import { relativo, dataCurta } from '../lib/format.js'
import { statusAtivo } from '../domain/kpis.js'
import { StatusAtivo } from './ativos/comum.jsx'
import '../styles/ativos.css'

function LinhaOS({ o, agora, fechada }) {
  return (
    <li>
      <a className="at-qr-os" href={`#/os/${o.id}`}>
        <span className="two">
          <b>{o.titulo}</b>
          <span><span className="mono">{numeroOS(o.numero)}</span> · {fechada && o.concluidaEm ? `concluída ${dataCurta(Date.parse(o.concluidaEm))}` : `aberta ${relativo(Date.parse(o.abertaEm), agora)}`}</span>
        </span>
        <StatusPill status={o.status} />
      </a>
    </li>
  )
}

export default function AtivoQR({ params }) {
  const { state, agora } = useStore()
  const tag = String(params.tag || '').trim().toUpperCase()
  const ativo = state.ativos.find((a) => String(a.tag).toUpperCase() === tag)

  if (!ativo) {
    return (
      <div className="page at-page at-qr">
        <p className="at-qr-tag mono">{tag || 'Sem TAG'}</p>
        <h1 className="at-qr-nome">Equipamento não encontrado</h1>
        <p className="muted">A etiqueta aponta para a TAG <b className="mono">{tag || '—'}</b>, que não está cadastrada neste aparelho. Confira a etiqueta ou procure o equipamento na lista.</p>
        <div className="at-qr-botoes">
          <a className="btn primary lg block" href="#/os/nova"><PlusCircle aria-hidden="true" />Abrir chamado sem TAG</a>
          <a className="btn lg block" href="#/ativos">Ver lista de equipamentos</a>
        </div>
      </div>
    )
  }

  const lista = state.os.filter((o) => o.ativoId === ativo.id).sort((a, b) => Date.parse(b.abertaEm) - Date.parse(a.abertaEm))
  const abertas = lista.filter((o) => STATUS_ABERTOS.includes(o.status))
  const ultimas = lista.filter((o) => !STATUS_ABERTOS.includes(o.status)).slice(0, 3)
  const setor = state.setores.find((s) => s.id === ativo.setorId)?.nome

  return (
    <div className="page at-page at-qr">
      <p className="at-qr-tag mono">{ativo.tag}</p>
      <h1 className="at-qr-nome">{ativo.nome}</h1>
      <p className="at-qr-meta"><StatusAtivo status={statusAtivo(state, ativo)} /><span className="muted">{setor} · {CRITICIDADES[ativo.criticidade]?.nome}</span></p>

      <div className="at-qr-botoes">
        <a className="btn primary lg block" href={`#/os/nova?ativo=${ativo.id}`}><PlusCircle aria-hidden="true" />Abrir chamado</a>
        <a className="btn lg block" href={`#/ativos/${ativo.id}`}><History aria-hidden="true" />Ver histórico</a>
      </div>

      <section aria-labelledby="qr-abertas">
        <h2 id="qr-abertas" className="at-qr-h2">OS abertas <span className="faint num">{abertas.length}</span></h2>
        {abertas.length ? <ul className="at-qr-lista">{abertas.map((o) => <LinhaOS key={o.id} o={o} agora={agora} />)}</ul>
          : <p className="at-qr-vazio">Nenhuma OS aberta. Se o equipamento tem problema, abra um chamado.</p>}
      </section>

      <section aria-labelledby="qr-ultimas">
        <h2 id="qr-ultimas" className="at-qr-h2">Últimas OS fechadas</h2>
        {ultimas.length ? <ul className="at-qr-lista">{ultimas.map((o) => <LinhaOS key={o.id} o={o} agora={agora} fechada />)}</ul>
          : <p className="at-qr-vazio">Nenhuma OS concluída ainda.</p>}
      </section>
    </div>
  )
}
