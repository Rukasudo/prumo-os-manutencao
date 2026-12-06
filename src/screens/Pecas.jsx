import { useCallback, useMemo, useState } from 'react'
import { Plus, Pencil, ArrowDownUp, Search } from 'lucide-react'
import { useStore } from '../lib/store.jsx'
import { useQuery } from '../lib/router.js'
import { PageHead, Tabs, Vazio } from '../ui/kit.jsx'
import { precisaRepor, sugestaoCompra, valorEstoque } from '../domain/kpis.js'
import { brl, int } from '../lib/format.js'
import { Kpi } from './ativos/comum.jsx'
import { PecaDialogo, AjusteDialogo, qtdTexto } from './ativos/PecaDialogos.jsx'
import '../styles/ativos.css'

// Uma marca de situação por linha: zerada pesa mais que abaixo do mínimo.
function Selo({ p }) {
  if (p.qtd <= 0) return <span className="pill negative">Zerada</span>
  if (precisaRepor(p)) return <span className="pill warning">{p.qtd < p.minimo ? 'Abaixo do mínimo' : 'No mínimo'}</span>
  return null
}
const H1 = () => <span className="at-h1" title="Lubrificante grau alimentício NSF H1">H1</span>

export default function Pecas() {
  const { state } = useStore()
  const [q, setQ] = useQuery()
  const [aba, setAba] = useState('todas')
  const [dlg, setDlg] = useState(null) // { tipo: 'peca' | 'ajuste', peca }
  const fechar = useCallback(() => setDlg(null), [])
  const gestor = state.sessao.papel === 'gestor'

  const ordenadas = useMemo(() => [...state.pecas].sort((a, b) => a.codigo.localeCompare(b.codigo)), [state.pecas])
  const repor = ordenadas.filter(precisaRepor).sort((a, b) => a.qtd / a.minimo - b.qtd / b.minimo)
  const zeradas = ordenadas.filter((p) => p.qtd <= 0).length
  const busca = (q.q || '').trim().toLowerCase()
  const filtrado = ordenadas.filter((p) => {
    if (q.sit === 'repor' && !precisaRepor(p)) return false
    if (q.sit === 'h1' && !p.h1) return false
    if (q.local && p.local !== q.local) return false
    return !busca || `${p.codigo} ${p.nome} ${p.local}`.toLowerCase().includes(busca)
  })
  const locais = [...new Set(ordenadas.map((p) => p.local).filter(Boolean))].sort()
  const totalFiltrado = valorEstoque(filtrado)
  const custoRepor = repor.reduce((s, p) => s + sugestaoCompra(p) * p.custo, 0)
  const temFiltro = !!(q.q || q.sit || q.local)

  return (
    <div className="page at-page">
      <PageHead titulo="Peças" sub={`${int(ordenadas.length)} itens`}>
        {gestor ? <button type="button" className="btn primary" onClick={() => setDlg({ tipo: 'peca', peca: null })}><Plus aria-hidden="true" />Nova peça</button> : null}
      </PageHead>

      <div className="kpis at-kpis-3" aria-label="Indicadores de estoque">
        <Kpi rotulo="Itens para repor" valor={int(repor.length)} detalhe={repor.length ? `no mínimo ou abaixo, ${int(zeradas)} ${zeradas === 1 ? 'zerado' : 'zerados'}` : 'todos acima do mínimo'} />
        <Kpi rotulo="Valor em estoque" valor={brl(valorEstoque(ordenadas))} detalhe="soma de quantidade × custo unitário" />
        <Kpi rotulo="Compra sugerida" valor={brl(custoRepor)} detalhe={repor.length ? `para levar ${int(repor.length)} ${repor.length === 1 ? 'item' : 'itens'} ao dobro do mínimo` : 'nada a comprar agora'} />
      </div>

      {repor.length ? (
        <Tabs rotulo="Estoque" valor={aba} onChange={setAba} itens={[{ id: 'todas', nome: 'Todas' }, { id: 'repor', nome: 'Para repor', n: repor.length }]} />
      ) : null}

      {aba === 'repor' && repor.length ? (
        <section className="card at-repor" aria-labelledby="h-repor">
          <div className="card-h"><h2 id="h-repor">Para repor <span className="faint num">{repor.length}</span></h2><span className="sub">Sugestão = mínimo × 2 − quantidade</span></div>
          <div className="card-b">
            <table className="t at-tabela at-estatica" aria-labelledby="h-repor">
              <thead><tr><th className="hide-sm at-c-cod">Código</th><th>Peça</th><th className="r hide-sm at-c-q">Em estoque</th><th className="r hide-sm at-c-q">Mínimo</th><th className="r at-c-q">Comprar</th><th className="r hide-sm at-c-val">Custo estimado</th></tr></thead>
              <tbody>
                {repor.map((p) => (
                  <tr key={p.id}>
                    <td className="mono hide-sm">{p.codigo}</td>
                    <td><div className="two"><b><span className="at-so-sm mono">{p.codigo} </span>{p.nome}</b><span className="at-selos"><Selo p={p} /><span className="at-so-sm">{qtdTexto(p.qtd)} de mín. {qtdTexto(p.minimo)} {p.unidade} · {brl(sugestaoCompra(p) * p.custo)}</span></span></div></td>
                    <td className="r hide-sm nowrap">{qtdTexto(p.qtd)} <span className="faint">{p.unidade}</span></td>
                    <td className="r hide-sm nowrap">{qtdTexto(p.minimo)} <span className="faint">{p.unidade}</span></td>
                    <td className="r nowrap"><b className="at-forte">{qtdTexto(sugestaoCompra(p))}</b> <span className="faint">{p.unidade}</span></td>
                    <td className="r hide-sm nowrap">{brl(sugestaoCompra(p) * p.custo)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="at-total"><span>Total da compra sugerida</span><b className="num">{brl(custoRepor)}</b></p>
          </div>
        </section>
      ) : null}

      {aba === 'todas' || !repor.length ? <>
      <div className="toolbar">
        <div className="grow at-busca">
          <Search aria-hidden="true" />
          <input className="input q" type="search" placeholder="Código, nome ou local" aria-label="Buscar peça" value={q.q || ''} onChange={(e) => setQ({ q: e.target.value })} />
        </div>
        <select className="select" aria-label="Situação" value={q.sit || ''} onChange={(e) => setQ({ sit: e.target.value })}>
          <option value="">Todas as peças</option><option value="repor">Para repor</option><option value="h1">Lubrificantes H1</option>
        </select>
        <select className="select" aria-label="Local" value={q.local || ''} onChange={(e) => setQ({ local: e.target.value })}>
          <option value="">Todos os locais</option>{locais.map((l) => <option key={l} value={l}>{l}</option>)}
        </select>
        <span className="count-label" aria-live="polite">{int(filtrado.length)} de {int(ordenadas.length)} itens</span>
        {temFiltro ? <button type="button" className="btn ghost sm" onClick={() => setQ({ q: '', sit: '', local: '' })}>Limpar filtros</button> : null}
      </div>

      {filtrado.length === 0 ? <Vazio titulo="Nenhuma peça nesta busca">{temFiltro ? 'Tente limpar os filtros.' : gestor ? 'Cadastre a primeira em Nova peça.' : 'O gestor ainda não cadastrou peças.'}</Vazio> : (
        <table className="t at-tabela at-estatica" aria-label="Estoque de peças">
          <thead>
            <tr>
              <th className="hide-sm at-c-cod">Código</th><th>Peça</th><th className="hide-sm at-c-local">Local</th>
              <th className="r at-c-q">Quantidade</th><th className="r hide-sm at-c-q">Mínimo</th><th className="r hide-sm at-c-val">Custo unit.</th><th className="r hide-sm at-c-val">Valor em estoque</th>
              {gestor ? <th className="at-c-acao2"><span className="sr">Ações</span></th> : null}
            </tr>
          </thead>
          <tbody>
            {filtrado.map((p) => (
              <tr key={p.id}>
                <td className="mono hide-sm">{p.codigo}</td>
                <td>
                  <div className="two">
                    <b><span className="at-so-sm mono">{p.codigo} </span>{p.nome}</b>
                    <span className="at-selos">{p.h1 ? <H1 /> : null}<Selo p={p} /><span className="at-so-sm">{p.local || '—'} · mín. {qtdTexto(p.minimo)} · {brl(p.qtd * p.custo)}</span></span>
                  </div>
                </td>
                <td className="hide-sm"><span className="at-ellip">{p.local || '—'}</span></td>
                <td className="r nowrap">{qtdTexto(p.qtd)} <span className="faint">{p.unidade}</span></td>
                <td className="r hide-sm nowrap">{qtdTexto(p.minimo)} <span className="faint">{p.unidade}</span></td>
                <td className="r hide-sm nowrap">{brl(p.custo)}</td>
                <td className="r hide-sm nowrap">{brl(p.qtd * p.custo)}</td>
                {gestor ? (
                  <td className="at-acoes">
                    <button type="button" className="btn sm ghost" aria-label={`Entrada ou saída de ${p.codigo}`} title="Entrada ou saída" onClick={() => setDlg({ tipo: 'ajuste', peca: p })}><ArrowDownUp aria-hidden="true" /></button>
                    <button type="button" className="btn sm ghost" aria-label={`Editar ${p.codigo}`} title="Editar" onClick={() => setDlg({ tipo: 'peca', peca: p })}><Pencil aria-hidden="true" /></button>
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {filtrado.length ? <p className="at-total"><span>{temFiltro ? `Total dos ${int(filtrado.length)} itens filtrados` : `Total em estoque, ${int(filtrado.length)} itens`}</span><b className="num">{brl(totalFiltrado)}</b></p> : null}
      </> : null}
      {dlg?.tipo === 'peca' ? <PecaDialogo peca={dlg.peca} onClose={fechar} /> : null}
      {dlg?.tipo === 'ajuste' ? <AjusteDialogo peca={dlg.peca} onClose={fechar} /> : null}
    </div>
  )
}
