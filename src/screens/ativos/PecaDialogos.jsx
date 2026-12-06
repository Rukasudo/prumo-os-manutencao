// Cadastro de peça e movimentação manual de estoque (só gestor).
import { useState } from 'react'
import { useStore } from '../../lib/store.jsx'
import { Dialogo, Campo } from '../../ui/kit.jsx'
import { dec } from '../../lib/format.js'
import { validaPeca, validaAjuste, parseNum } from './regras.js'

const UNIDADES = ['un', 'jg', 'par', 'cx', 'm', 'L', 'kg']
const MOTIVOS = ['Compra recebida', 'Correção de inventário', 'Consumo sem OS', 'Perda ou avaria', 'Devolução ao fornecedor']
export const qtdTexto = (q) => dec(q, Number.isInteger(q) ? 0 : 2)

export function PecaDialogo({ peca, onClose }) {
  const { state, act, avisar } = useStore()
  const nova = !peca
  const [f, setF] = useState(() => ({
    codigo: peca?.codigo || '', nome: peca?.nome || '', unidade: peca?.unidade || 'un', local: peca?.local || '',
    minimo: peca ? qtdTexto(peca.minimo) : '', custo: peca ? dec(peca.custo, 2) : '', qtd: '0', h1: !!peca?.h1,
  }))
  const [erros, setErros] = useState({})
  const set = (patch) => setF((x) => ({ ...x, ...patch }))
  const locais = [...new Set(state.pecas.map((p) => p.local).filter(Boolean))]

  function salvar(e) {
    e.preventDefault()
    const er = validaPeca({ ...f, id: peca?.id }, state.pecas, nova)
    setErros(er)
    if (Object.keys(er).length) return
    const dados = {
      ...(peca ? { id: peca.id } : { qtd: parseNum(f.qtd) }), codigo: f.codigo.trim().toUpperCase(), nome: f.nome.trim(), unidade: f.unidade,
      local: f.local.trim(), minimo: parseNum(f.minimo), custo: parseNum(f.custo), h1: f.h1,
    }
    act('peca/salvar', { dados })
    avisar(nova ? `${dados.codigo} cadastrada` : `${dados.codigo} atualizada`)
    onClose()
  }

  return (
    <Dialogo titulo={nova ? 'Nova peça' : `Editar ${peca.codigo}`} onClose={onClose} largo
      rodape={<><button type="button" className="btn" onClick={onClose}>Cancelar</button><button type="submit" form="form-peca" className="btn primary">Salvar peça</button></>}>
      <form id="form-peca" className="at-form" onSubmit={salvar} noValidate>
        <Campo rotulo="Código" erro={erros.codigo}>{(id) => <input id={id} className="input mono" value={f.codigo} aria-invalid={!!erros.codigo} onChange={(e) => set({ codigo: e.target.value.toUpperCase() })} />}</Campo>
        <Campo rotulo="Nome" erro={erros.nome}>{(id) => <input id={id} className="input" value={f.nome} aria-invalid={!!erros.nome} onChange={(e) => set({ nome: e.target.value })} />}</Campo>
        <Campo rotulo="Unidade" erro={erros.unidade}>{(id) => <select id={id} className="select" value={f.unidade} onChange={(e) => set({ unidade: e.target.value })}>{UNIDADES.map((u) => <option key={u} value={u}>{u}</option>)}</select>}</Campo>
        <Campo rotulo="Local no almoxarifado">{(id) => <><input id={id} className="input" list="at-locais" value={f.local} onChange={(e) => set({ local: e.target.value })} /><datalist id="at-locais">{locais.map((l) => <option key={l} value={l} />)}</datalist></>}</Campo>
        <Campo rotulo={`Estoque mínimo (${f.unidade})`} dica="Ao chegar nele, a peça entra em Para repor" erro={erros.minimo}>{(id) => <input id={id} className="input num" inputMode="decimal" value={f.minimo} aria-invalid={!!erros.minimo} onChange={(e) => set({ minimo: e.target.value })} />}</Campo>
        <Campo rotulo="Custo unitário (R$)" erro={erros.custo}>{(id) => <input id={id} className="input num" inputMode="decimal" value={f.custo} aria-invalid={!!erros.custo} onChange={(e) => set({ custo: e.target.value })} />}</Campo>
        {nova ? <Campo rotulo={`Quantidade inicial (${f.unidade})`} erro={erros.qtd}>{(id) => <input id={id} className="input num" inputMode="decimal" value={f.qtd} aria-invalid={!!erros.qtd} onChange={(e) => set({ qtd: e.target.value })} />}</Campo> : null}
        <label className="check at-span"><input type="checkbox" checked={f.h1} onChange={(e) => set({ h1: e.target.checked })} /><span>Lubrificante grau alimentício NSF H1<br /><span className="faint">Aparece no dossiê H1 dos ativos onde for aplicado</span></span></label>
        {!nova ? <p className="faint at-span">A quantidade em estoque muda só por entrada ou saída, para ficar registrada.</p> : null}
      </form>
    </Dialogo>
  )
}

export function AjusteDialogo({ peca, onClose }) {
  const { act, avisar } = useStore()
  const [tipo, setTipo] = useState('entrada')
  const [qtd, setQtd] = useState('')
  const [motivo, setMotivo] = useState('')
  const [erros, setErros] = useState({})
  const q = parseNum(qtd)
  const depois = Number.isFinite(q) && q > 0 ? +(peca.qtd + (tipo === 'entrada' ? q : -q)).toFixed(3) : null

  function salvar(e) {
    e.preventDefault()
    const er = validaAjuste(peca, tipo, qtd, motivo)
    setErros(er)
    if (Object.keys(er).length) return
    act('peca/ajustar', { id: peca.id, delta: tipo === 'entrada' ? q : -q, motivo: motivo.trim() })
    avisar(`${tipo === 'entrada' ? 'Entrada' : 'Saída'} de ${qtdTexto(q)} ${peca.unidade} · ${peca.codigo}`)
    onClose()
  }

  return (
    <Dialogo titulo={`Movimentar ${peca.codigo}`} onClose={onClose}
      rodape={<><button type="button" className="btn" onClick={onClose}>Cancelar</button><button type="submit" form="form-ajuste" className="btn primary">Registrar {tipo === 'entrada' ? 'entrada' : 'saída'}</button></>}>
      <form id="form-ajuste" className="stack" onSubmit={salvar} noValidate>
        <p className="muted">{peca.nome} · em estoque <b className="num">{qtdTexto(peca.qtd)} {peca.unidade}</b></p>
        <div className="seg" role="group" aria-label="Tipo de movimento">
          <button type="button" aria-pressed={tipo === 'entrada'} onClick={() => setTipo('entrada')}>Entrada</button>
          <button type="button" aria-pressed={tipo === 'saida'} onClick={() => setTipo('saida')}>Saída</button>
        </div>
        <Campo rotulo={`Quantidade (${peca.unidade})`} erro={erros.qtd} dica={depois != null && depois >= 0 ? `O estoque passa de ${qtdTexto(peca.qtd)} para ${qtdTexto(depois)} ${peca.unidade}` : undefined}>
          {(id) => <input id={id} className="input num" inputMode="decimal" value={qtd} aria-invalid={!!erros.qtd} onChange={(e) => setQtd(e.target.value)} />}
        </Campo>
        <Campo rotulo="Motivo" erro={erros.motivo}>
          {(id) => <><input id={id} className="input" list="at-motivos" value={motivo} aria-invalid={!!erros.motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ex.: Compra recebida, NF 4512" /><datalist id="at-motivos">{MOTIVOS.map((m) => <option key={m} value={m} />)}</datalist></>}
        </Campo>
      </form>
    </Dialogo>
  )
}
