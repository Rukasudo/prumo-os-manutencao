// Peças pequenas das telas de ativos, preventivas e peças.
import { CRITICIDADES, STATUS_ATIVO, custoPecas, custoMaoDeObra } from '../../domain/model.js'

const TOM_ATIVO = { operando: 'ok', parado: 'bad', manutencao: 'warn' }

export function StatusAtivo({ status }) {
  return <span className="at-status"><i className={`dot ${TOM_ATIVO[status] || ''}`} aria-hidden="true" />{STATUS_ATIVO[status] || status}</span>
}

// Letra da criticidade com a explicação para leitor de tela e no toque longo (title).
export function Crit({ c }) {
  return <span className="at-crit" title={CRITICIDADES[c]?.nome + ': ' + CRITICIDADES[c]?.ajuda}>{c}<span className="sr"> ({CRITICIDADES[c]?.ajuda})</span></span>
}

export const Nada = () => <span className="faint">—</span>

export function Kpi({ rotulo, valor, unidade, detalhe }) {
  return (
    <div className="kpi">
      <div className="l">{rotulo}</div>
      <div className="v">{valor == null ? <span className="faint">—</span> : valor}{valor != null && unidade ? <small>{unidade}</small> : null}</div>
      {detalhe ? <div className="d">{detalhe}</div> : null}
    </div>
  )
}

const dias = (n) => `${n} ${n === 1 ? 'dia' : 'dias'}`
export function textoVencimento(sit) {
  if (sit.chave === 'pausado') return 'Pausado'
  if (sit.dias < 0) return `Vencido há ${dias(-sit.dias)}`
  if (sit.dias === 0) return 'Vence hoje'
  return `Vence em ${dias(sit.dias)}`
}
export const periodicidade = (n) => (n === 1 ? 'Diária' : n === 7 ? 'Semanal' : n === 15 ? 'Quinzenal' : n === 30 ? 'Mensal' : n === 90 ? 'Trimestral' : n === 180 ? 'Semestral' : n === 365 ? 'Anual' : `A cada ${n} dias`)

export const custoOS = (o, tarifa, agora) => custoMaoDeObra(o, tarifa, agora) + custoPecas(o)
