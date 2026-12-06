// Checklist da OS em três grupos, na ordem do trabalho: segurança (LOTO) antes de mexer, tarefas, higiene e liberação.
import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { useStore } from '../../lib/store.jsx'
import { dataHora } from '../../lib/format.js'
import { Secao } from './comum.jsx'

const GRUPOS = [
  { tipo: 'seguranca', nome: 'Segurança (LOTO)', ajuda: 'Bloqueio e etiquetagem antes de intervir. Libera o início do serviço.' },
  { tipo: 'tarefa', nome: 'Tarefas', ajuda: 'O serviço em si. Todas marcadas para enviar à liberação.' },
  { tipo: 'higiene', nome: 'Higiene e liberação', ajuda: 'Controle de corpo estranho e limpeza antes de voltar a produzir.' },
]

export default function Checklist({ o, ativo, podeMarcar, podeAdicionar, podeRemover, grupos = ['seguranca', 'tarefa', 'higiene'], id = 'sec-checklist', titulo = 'Checklist' }) {
  const { act } = useStore()
  const itens = (o.checklist || []).filter((c) => grupos.includes(c.tipo))
  const feitos = itens.filter((c) => c.feito).length
  return (
    <Secao id={id} titulo={titulo} sub={`${feitos} de ${itens.length} marcados`}>
      {GRUPOS.filter((g) => grupos.includes(g.tipo)).map((g) => {
        const lista = itens.filter((c) => c.tipo === g.tipo)
        const pode = podeMarcar(g.tipo)
        return (
          <div className="os-grupo" key={g.tipo}>
            <div className="os-grupo-h">
              <h3>{g.nome}</h3>
              <span className="num muted">{lista.filter((c) => c.feito).length} de {lista.length}</span>
            </div>
            <p className="os-ajuda">{g.ajuda}</p>
            {g.tipo === 'seguranca' && ativo?.exigePermissao?.length ? (
              <p className="os-permissao"><b>Exige permissão de trabalho:</b> {ativo.exigePermissao.join(', ')}.</p>
            ) : null}
            {lista.length ? (
              <ul className="os-cks">
                {lista.map((c) => (
                  <li key={c.id} className="os-ck">
                    <label>
                      <input type="checkbox" checked={!!c.feito} disabled={!pode} onChange={(e) => act('os/check', { id: o.id, itemId: c.id, feito: e.target.checked })} />
                      <span className="os-ck-t">
                        <span>{c.texto}</span>
                        <span className="os-quem">{c.feito ? `${c.feitoPor || 'Sem registro de quem marcou'}${c.feitoEm ? ` · ${dataHora(Date.parse(c.feitoEm))}` : ''}` : 'Pendente'}</span>
                      </span>
                    </label>
                    {podeRemover && !c.feito && c.tipo === 'tarefa' ? (
                      <button type="button" className="btn ghost sm os-noprint" onClick={() => act('os/removeCheck', { id: o.id, itemId: c.id })} aria-label={`Remover o item: ${c.texto}`}><Trash2 /></button>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : <p className="os-vazio">Nenhum item neste grupo.</p>}
          </div>
        )
      })}
      {podeAdicionar ? <NovoItem o={o} grupos={grupos} /> : null}
    </Secao>
  )
}

function NovoItem({ o, grupos }) {
  const { act, avisar } = useStore()
  const [texto, setTexto] = useState('')
  const [tipo, setTipo] = useState('tarefa')
  const [erro, setErro] = useState('')
  const enviar = (e) => {
    e.preventDefault()
    if (!texto.trim()) { setErro('Escreva o item antes de adicionar'); return }
    act('os/addCheck', { id: o.id, texto, tipo })
    setTexto(''); setErro('')
    avisar('Item adicionado ao checklist')
  }
  return (
    <form className="os-form os-novo-item" onSubmit={enviar}>
      <label className="label" htmlFor={`novo-ck-${o.id}`}>Adicionar item</label>
      <div className="os-linha-form">
        <select className="select os-tipo" aria-label="Grupo do item" value={tipo} onChange={(e) => setTipo(e.target.value)}>
          {GRUPOS.filter((g) => grupos.includes(g.tipo)).map((g) => <option key={g.tipo} value={g.tipo}>{g.nome}</option>)}
        </select>
        <input id={`novo-ck-${o.id}`} className="input" value={texto} onChange={(e) => { setTexto(e.target.value); setErro('') }} placeholder="Ex.: Reapertar a proteção da correia" />
        <button type="submit" className="btn">Adicionar</button>
      </div>
      {erro ? <span className="os-erro" role="alert">{erro}</span> : null}
    </form>
  )
}
