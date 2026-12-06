// Peças aplicadas na OS: baixa do estoque com busca e saldo validado, custo unitário e total, devolução.
import { useCallback, useMemo, useState } from 'react'
import { Plus, Search } from 'lucide-react'
import { useStore } from '../../lib/store.jsx'
import { validaUsoPeca } from '../../domain/model.js'
import { brl, dec } from '../../lib/format.js'
import { Dialogo, Campo } from '../../ui/kit.jsx'
import { Secao } from './comum.jsx'

const qtdTexto = (q, un) => `${un === 'un' ? q : dec(q, Number.isInteger(q) ? 0 : 1)} ${un}`
const H1 = () => <span className="pill positive os-chip" title="Lubrificante grau alimentício NSF H1 (contato incidental)">H1 grau alimentício</span>

export default function PecasOS({ o, pode, verCusto }) {
  const { state, act, avisar } = useStore()
  const [abrir, setAbrir] = useState(false)
  const fechar = useCallback(() => setAbrir(false), [])
  const usadas = (o.pecasUsadas || []).map((u) => ({ ...u, p: state.pecas.find((x) => x.id === u.pecaId) }))
  const total = usadas.reduce((s, u) => s + Math.round(u.qtd * u.custoUnit * 100) / 100, 0)
  return (
    <Secao id="sec-pecas" titulo="Peças" sub={usadas.length ? `${usadas.length} ${usadas.length === 1 ? 'item' : 'itens'}${verCusto ? ` · ${brl(total)}` : ''}` : 'Nenhuma aplicada'}
      acao={pode ? <button type="button" className="btn os-noprint" onClick={() => setAbrir(true)}><Plus aria-hidden="true" />Adicionar peça</button> : null}>
      {usadas.length ? (
        <ul className="os-rows">
          {usadas.map((u) => (
            <li key={u.pecaId} className="os-linha">
              <div className="grow">
                <b>{u.p?.nome || 'Peça removida do cadastro'}{u.p?.h1 ? <H1 /> : null}</b>
                <span><span className="mono">{u.p?.codigo || '—'}</span> · {qtdTexto(u.qtd, u.p?.unidade || 'un')}{verCusto ? ` × ${brl(u.custoUnit)}` : ''}</span>
              </div>
              {verCusto ? <span className="v">{brl(Math.round(u.qtd * u.custoUnit * 100) / 100)}</span> : <span className="v">{qtdTexto(u.qtd, u.p?.unidade || 'un')}</span>}
              {pode ? (
                <button type="button" className="btn ghost sm os-noprint" onClick={() => { act('os/peca/devolver', { id: o.id, pecaId: u.pecaId }); avisar(`${qtdTexto(u.qtd, u.p?.unidade || 'un')} devolvidos ao estoque`) }}
                  aria-label={`Devolver ao estoque: ${u.p?.nome || 'peça'}`}>Devolver</button>
              ) : null}
            </li>
          ))}
          {verCusto ? <li className="os-linha os-total"><div className="grow"><b>Total em peças</b></div><span className="v">{brl(total)}</span></li> : null}
        </ul>
      ) : <p className="os-vazio">Nenhuma peça aplicada nesta OS.</p>}
      {abrir ? <AdicionarPeca o={o} onClose={fechar} /> : null}
    </Secao>
  )
}

function AdicionarPeca({ o, onClose }) {
  const { state, act, avisar } = useStore()
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(null)
  const [qtd, setQtd] = useState('1')
  const [erro, setErro] = useState('')
  const lista = useMemo(() => {
    const t = q.trim().toLowerCase()
    return state.pecas.filter((p) => !t || p.nome.toLowerCase().includes(t) || p.codigo.toLowerCase().includes(t)).slice(0, 30)
  }, [q, state.pecas])
  const peca = state.pecas.find((p) => p.id === sel)
  const aplicar = () => {
    const n = Number(String(qtd).replace(',', '.'))
    const er = validaUsoPeca(peca, n)
    if (er) { setErro(er); return }
    act('os/peca/usar', { id: o.id, pecaId: peca.id, qtd: n })
    avisar(`${qtdTexto(n, peca.unidade)} de ${peca.nome} aplicados`)
    onClose()
  }
  return (
    <Dialogo titulo="Adicionar peça do estoque" onClose={onClose} largo rodape={<>
      <button type="button" className="btn" onClick={onClose}>Voltar</button>
      <button type="button" className="btn primary" onClick={aplicar}>Aplicar peça</button>
    </>}>
      <div className="os-busca">
        <Search aria-hidden="true" />
        <input className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nome ou código" aria-label="Buscar peça por nome ou código" />
      </div>
      <fieldset className="os-opcoes os-pecas-lista">
        <legend className="sr">Peça</legend>
        {lista.length ? lista.map((p) => (
          <label key={p.id} className={p.qtd <= 0 ? 'sem' : ''}>
            <input type="radio" name="peca" value={p.id} checked={sel === p.id} disabled={p.qtd <= 0} onChange={() => { setSel(p.id); setErro('') }} />
            <span className="grow">
              <span className="os-peca-n">{p.nome}{p.h1 ? <H1 /> : null}</span>
              <span className="os-quem"><span className="mono">{p.codigo}</span> · {p.qtd <= 0 ? 'Sem estoque' : `${qtdTexto(p.qtd, p.unidade)} em estoque`} · {p.local}</span>
            </span>
            <span className="v">{brl(p.custo)}<span className="os-quem">por {p.unidade}</span></span>
          </label>
        )) : <p className="os-vazio">Nenhuma peça encontrada para "{q}".</p>}
      </fieldset>
      <Campo rotulo={peca ? `Quantidade (${peca.unidade})` : 'Quantidade'} erro={erro}
        dica={peca ? `Saldo: ${qtdTexto(peca.qtd, peca.unidade)}. Total: ${brl(Math.round((Number(String(qtd).replace(',', '.')) || 0) * peca.custo * 100) / 100)}` : 'Escolha a peça na lista'}>
        {(id) => <input id={id} className="input os-qtd" inputMode="decimal" value={qtd} onChange={(e) => { setQtd(e.target.value); setErro('') }} />}
      </Campo>
    </Dialogo>
  )
}
