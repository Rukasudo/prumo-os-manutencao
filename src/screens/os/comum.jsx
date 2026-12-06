// Peças pequenas usadas pelos blocos da OS.

// Bloco da OS: cartão com título (alvo do "ir para" da navegação interna) e conteúdo.
export function Secao({ id, titulo, sub, acao, children }) {
  return (
    <section className="card os-sec" id={id} aria-labelledby={`${id}-h`}>
      <div className="card-h">
        <div className="os-sec-t">
          <h2 id={`${id}-h`} tabIndex={-1}>{titulo}</h2>
          {sub ? <span className="sub">{sub}</span> : null}
        </div>
        {acao}
      </div>
      <div className="card-b">{children}</div>
    </section>
  )
}

// Data com ano para registro de auditoria: "06/12/2026, 12:48".
const fmtCompleta = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
export const dataHoraCompleta = (ms) => (Number.isFinite(ms) ? fmtCompleta.format(ms) : '—')
