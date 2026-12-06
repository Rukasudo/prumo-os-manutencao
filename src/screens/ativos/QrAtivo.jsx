// QR do ativo: aponta para #/a/<TAG> neste mesmo endereço. Etiqueta de impressão em A6 (portal no body).
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import QRCode from 'qrcode'

export const linkQr = (tag) => `${location.origin}${location.pathname}#/a/${encodeURIComponent(tag)}`

export function useQrSvg(texto) {
  const [svg, setSvg] = useState('')
  useEffect(() => {
    let vivo = true
    QRCode.toString(texto, { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#131715', light: '#ffffff' } })
      .then((s) => { if (vivo) setSvg(s) })
      .catch(() => { if (vivo) setSvg('') })
    return () => { vivo = false }
  }, [texto])
  return svg
}

// O SVG vem da biblioteca qrcode a partir de um texto nosso (o link), não de entrada do usuário em HTML.
export const QrImg = ({ svg, rotulo, className = 'at-qrimg' }) => <div className={className} role="img" aria-label={rotulo} dangerouslySetInnerHTML={{ __html: svg }} />

export function imprimirEtiqueta() {
  const fim = () => { document.body.classList.remove('at-imprimindo'); window.removeEventListener('afterprint', fim) }
  document.body.classList.add('at-imprimindo')
  window.addEventListener('afterprint', fim)
  window.print()
}

export function Etiqueta({ ativo, setor, svg, empresa }) {
  return createPortal(
    <div className="at-etiqueta" aria-hidden="true">
      <div className="at-etq-qr" dangerouslySetInnerHTML={{ __html: svg }} />
      <div className="at-etq-tag">{ativo.tag}</div>
      <div className="at-etq-nome">{ativo.nome}</div>
      <div className="at-etq-meta">{setor} · Criticidade {ativo.criticidade}</div>
      <div className="at-etq-rodape">Escaneie para abrir chamado ou ver o histórico<br />{empresa}</div>
    </div>,
    document.body,
  )
}
