import { useCallback, useMemo, useState } from 'react'
import { Plus, Search } from 'lucide-react'
import { useStore } from '../lib/store.jsx'
import { ir, useQuery } from '../lib/router.js'
import { PageHead, Vazio } from '../ui/kit.jsx'
import { CRITICIDADES, STATUS_ATIVO, STATUS_ABERTOS } from '../domain/model.js'
import { resumoAtivo, statusAtivo } from '../domain/kpis.js'
import { int, pct } from '../lib/format.js'
import { StatusAtivo, Crit, Nada } from './ativos/comum.jsx'
import AtivoDialogo from './ativos/AtivoDialogo.jsx'
import '../styles/ativos.css'

export default function Ativos() {
  const { state, agora } = useStore()
  const [q, setQ] = useQuery()
  const [novo, setNovo] = useState(false)
  const fechar = useCallback(() => setNovo(false), [])
  const gestor = state.sessao.papel === 'gestor'
  const setor = (id) => state.setores.find((s) => s.id === id)?.nome

  // Linhas com os números já calculados (OS abertas e disponibilidade de 90 dias por ativo).
  const linhas = useMemo(() => state.ativos.map((a) => ({
    a,
    st: statusAtivo(state, a),
    abertas: state.os.filter((o) => o.ativoId === a.id && STATUS_ABERTOS.includes(o.status)).length,
    disp: resumoAtivo(state, a.id, { agora, dias: 90 }).disponibilidade,
  })).sort((x, y) => x.a.tag.localeCompare(y.a.tag)), [state, agora])

  const busca = (q.q || '').trim().toLowerCase()
  const filtrado = linhas.filter(({ a, st }) => {
    if (q.setor && a.setorId !== q.setor) return false
    if (q.crit && a.criticidade !== q.crit) return false
    if (q.status && st !== q.status) return false
    if (busca && !`${a.tag} ${a.nome} ${a.fabricante} ${a.modelo} ${a.serie}`.toLowerCase().includes(busca)) return false
    return true
  })
  const temFiltro = !!(q.q || q.setor || q.crit || q.status)
  const fora = linhas.filter((l) => l.st !== 'operando').length

  return (
    <div className="page at-page">
      <PageHead titulo={state.sessao.papel === 'solicitante' ? 'Equipamentos' : 'Ativos'}
        sub={`${int(linhas.length)} equipamentos · ${int(fora)} fora de operação agora`}>
        {gestor ? <button type="button" className="btn primary" onClick={() => setNovo(true)}><Plus aria-hidden="true" />Novo ativo</button> : null}
      </PageHead>

      <div className="toolbar">
        <div className="grow at-busca">
          <Search aria-hidden="true" />
          <input className="input q" type="search" placeholder="TAG, nome, fabricante ou série" aria-label="Buscar ativo" value={q.q || ''} onChange={(e) => setQ({ q: e.target.value })} />
        </div>
        <select className="select" aria-label="Setor" value={q.setor || ''} onChange={(e) => setQ({ setor: e.target.value })}>
          <option value="">Todos os setores</option>{state.setores.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
        </select>
        <select className="select" aria-label="Criticidade" value={q.crit || ''} onChange={(e) => setQ({ crit: e.target.value })}>
          <option value="">Toda criticidade</option>{Object.entries(CRITICIDADES).map(([k, v]) => <option key={k} value={k}>{v.nome}</option>)}
        </select>
        <select className="select" aria-label="Situação" value={q.status || ''} onChange={(e) => setQ({ status: e.target.value })}>
          <option value="">Toda situação</option>{Object.entries(STATUS_ATIVO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <span className="count-label" aria-live="polite">{int(filtrado.length)} de {int(linhas.length)} ativos</span>
        {temFiltro ? <button type="button" className="btn ghost sm" onClick={() => setQ({ q: '', setor: '', crit: '', status: '' })}>Limpar filtros</button> : null}
      </div>

      {filtrado.length === 0 ? (
        <Vazio titulo="Nenhum ativo nesta busca">{temFiltro ? 'Tente limpar os filtros.' : gestor ? 'Cadastre o primeiro equipamento em Novo ativo.' : 'O gestor ainda não cadastrou equipamentos.'}</Vazio>
      ) : (
        <table className="t at-tabela" aria-label="Lista de ativos">
          <thead>
            <tr>
              <th className="hide-sm at-c-tag">TAG</th><th>Equipamento</th><th className="hide-sm at-c-setor">Setor</th>
              <th className="hide-sm at-c-crit">Crit.</th><th className="at-c-status">Situação</th>
              <th className="r hide-sm at-c-n">OS abertas</th><th className="r hide-sm at-c-disp">Disp. 90 dias</th>
            </tr>
          </thead>
          <tbody>
            {filtrado.map(({ a, st, abertas, disp }) => (
              <tr key={a.id} onClick={() => ir(`/ativos/${a.id}`)}>
                <td className="hide-sm"><a className="tag" href={`#/ativos/${a.id}`} onClick={(e) => e.stopPropagation()}>{a.tag}</a></td>
                <td>
                  <div className="two">
                    <b><span className="at-so-sm mono">{a.tag} </span>{a.nome}</b>
                    <span className="hide-sm">{[a.fabricante, a.modelo].filter(Boolean).join(' · ') || '—'}</span>
                    <span className="at-so-sm">{setor(a.setorId)} · Crit. {a.criticidade} · {int(abertas)} OS {abertas === 1 ? 'aberta' : 'abertas'} · {disp == null ? '—' : pct(disp, 1)}</span>
                  </div>
                </td>
                <td className="hide-sm"><span className="at-ellip">{setor(a.setorId) || '—'}</span></td>
                <td className="hide-sm"><Crit c={a.criticidade} /></td>
                <td><StatusAtivo status={st} /></td>
                <td className="r hide-sm">{int(abertas)}</td>
                <td className="r hide-sm">{disp == null ? <Nada /> : pct(disp, 1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="at-nota">Criticidade: <b>A</b> {CRITICIDADES.A.ajuda.toLowerCase()}; <b>B</b> {CRITICIDADES.B.ajuda.toLowerCase()}; <b>C</b> {CRITICIDADES.C.ajuda.toLowerCase()}. Disponibilidade = 1 − horas de parada ÷ {int(90 * state.config.horasPlanejadasDia)} h programadas nos últimos 90 dias.</p>
      {novo ? <AtivoDialogo onClose={fechar} /> : null}
    </div>
  )
}
