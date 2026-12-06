// Histórico imutável da OS (eventos do reducer + comentários), mais recente primeiro.
import { useState } from 'react'
import { useStore } from '../../lib/store.jsx'
import { linhaDoTempo } from '../../domain/model.js'
import { relativo } from '../../lib/format.js'
import { Secao, dataHoraCompleta } from './comum.jsx'

export default function Historico({ o, podeComentar }) {
  const { act, agora, avisar } = useStore()
  const [txt, setTxt] = useState('')
  const [erro, setErro] = useState('')
  const linhas = linhaDoTempo(o)
  const enviar = (e) => {
    e.preventDefault()
    if (!txt.trim()) { setErro('Escreva o comentário antes de enviar'); return }
    act('os/comentar', { id: o.id, texto: txt })
    setTxt(''); setErro('')
    avisar('Comentário registrado')
  }
  return (
    <Secao id="sec-historico" titulo="Histórico" sub={`${linhas.length} ${linhas.length === 1 ? 'registro' : 'registros'}`}>
      {podeComentar ? (
        <form className="os-form os-comentar" onSubmit={enviar}>
          <label className="label" htmlFor={`coment-${o.id}`}>Novo comentário</label>
          <textarea id={`coment-${o.id}`} className="textarea" value={txt} onChange={(e) => { setTxt(e.target.value); setErro('') }} placeholder="Ex.: peça chega amanhã às 8 h pelo fornecedor" />
          {erro ? <span className="os-erro" role="alert">{erro}</span> : null}
          <button type="submit" className="btn">Comentar</button>
        </form>
      ) : null}
      <ol className="os-tl">
        {linhas.map((l) => (
          <li key={l.id} className={l.tipo === 'comentario' ? 'com' : ''}>
            <span className="os-tl-ev">{l.evento}{l.tipo !== 'comentario' && l.detalhe ? <span className="muted"> · {l.detalhe}</span> : null}</span>
            {l.tipo === 'comentario' ? <p className="os-tl-c">{l.detalhe}</p> : null}
            <span className="os-quem">{l.por || 'Sistema'} · <time dateTime={l.em} title={relativo(Date.parse(l.em), agora)}>{dataHoraCompleta(Date.parse(l.em))}</time></span>
          </li>
        ))}
      </ol>
    </Secao>
  )
}
