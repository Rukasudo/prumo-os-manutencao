// Causa e serviço realizado: salvam ao sair do campo (os/atualizar), sem botão de salvar.
import { useStore } from '../../lib/store.jsx'
import { Secao } from './comum.jsx'

export default function CausaAcao({ o, pode }) {
  const corretiva = o.tipo === 'corretiva'
  return (
    <Secao id="sec-causa" titulo="Causa e ação">
      <div className="stack">
        <CampoTexto o={o} campo="causa" pode={pode}
          rotulo={corretiva ? 'Causa da falha (obrigatória na corretiva)' : 'Causa (opcional)'}
          dica="O que provocou a falha, não o sintoma. Ex.: atuador pneumático travado por falta de lubrificação."
          falta={corretiva && !String(o.causa || '').trim()} />
        <CampoTexto o={o} campo="acao" pode={pode} rotulo="Serviço realizado"
          dica="O que foi feito, peças trocadas e testes. Obrigatório para enviar à liberação."
          falta={!String(o.acao || '').trim()} />
      </div>
    </Secao>
  )
}

function CampoTexto({ o, campo, rotulo, dica, pode, falta }) {
  const { act, avisar } = useStore()
  const id = `os-${campo}`
  const valor = o[campo] || ''
  return (
    <div className="field">
      {pode ? <label htmlFor={id}>{rotulo}</label> : <span className="label">{rotulo}</span>}
      {pode ? (
        <>
          {/* key = valor salvo: o campo recomeça do que está gravado quando outra ação muda o texto */}
          <textarea key={valor} id={id} className="textarea os-tela" defaultValue={valor} aria-describedby={`${id}-d`}
            onBlur={(e) => {
              const novo = e.target.value.trim()
              if (novo === valor.trim()) return
              act('os/atualizar', { id: o.id, patch: { [campo]: novo } })
              avisar(`${campo === 'causa' ? 'Causa' : 'Serviço realizado'} salvo`)
            }} />
          <span className="hint" id={`${id}-d`}>{dica}{falta ? ' Ainda em branco.' : ''}</span>
        </>
      ) : null}
      <p className={`os-texto ${pode ? 'os-print-only' : ''}`}>{valor || '—'}</p>
    </div>
  )
}
