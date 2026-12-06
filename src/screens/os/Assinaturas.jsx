// Assinaturas: técnico (entrega do serviço) e quem libera o equipamento (produção ou qualidade).
// O traço é feito com dedo, caneta ou mouse (Pointer Events) e gravado como PNG.
import { useEffect, useRef, useState } from 'react'
import { Eraser } from 'lucide-react'
import { useStore } from '../../lib/store.jsx'
import { Secao, dataHoraCompleta } from './comum.jsx'

const SLOTS = {
  tecnico: { nome: 'Técnico responsável', ajuda: 'Declara o serviço executado conforme o checklist.' },
  solicitante: { nome: 'Liberação do equipamento', ajuda: 'Produção ou qualidade: equipamento inspecionado, limpo e liberado para produzir.' },
}

export default function Assinaturas({ o, pode, mostrar = ['tecnico', 'solicitante'], id = 'sec-assinaturas' }) {
  const feitas = mostrar.filter((q) => o.assinaturas?.[q]).length
  return (
    <Secao id={id} titulo="Assinaturas" sub={`${feitas} de ${mostrar.length}`}>
      <div className="os-assins">
        {mostrar.map((q) => <Slot key={q} o={o} quem={q} pode={pode(q)} />)}
      </div>
    </Secao>
  )
}

function Slot({ o, quem, pode }) {
  const { state, act, avisar } = useStore()
  const a = o.assinaturas?.[quem]
  const [refazer, setRefazer] = useState(false)
  const cfg = SLOTS[quem]
  return (
    <div className="os-assin">
      <h3>{cfg.nome}</h3>
      <p className="os-ajuda">{cfg.ajuda}</p>
      {a && !refazer ? (
        <>
          <img src={a.dataUrl} alt={`Assinatura de ${a.nome}`} />
          <p className="os-assin-n"><b>{a.nome}</b><span className="os-quem">{dataHoraCompleta(Date.parse(a.em))}</span></p>
          {pode ? <button type="button" className="btn os-noprint" onClick={() => setRefazer(true)}>Assinar de novo</button> : null}
        </>
      ) : pode ? (
        <Pad nome={state.sessao.nome} onOk={(dataUrl) => { act('os/assinar', { id: o.id, quem, dataUrl }); setRefazer(false); avisar('Assinatura registrada') }} onCancelar={a ? () => setRefazer(false) : null} rotulo={cfg.nome} />
      ) : (
        <div className="os-assin-vazio"><span>Pendente</span></div>
      )}
    </div>
  )
}

function Pad({ nome, onOk, onCancelar, rotulo }) {
  const ref = useRef(null)
  const [tracou, setTracou] = useState(false)
  const [erro, setErro] = useState('')
  // Canvas na resolução real da tela (nítido em celular) e traço de 2,2 px.
  useEffect(() => {
    const c = ref.current
    const k = window.devicePixelRatio || 1
    c.width = Math.round(c.clientWidth * k)
    c.height = Math.round(c.clientHeight * k)
    const g = c.getContext('2d')
    if (!g) return // sem canvas 2D (ambiente de teste)
    g.scale(k, k)
    g.lineWidth = 2.2; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#131715'
  }, [])
  const ponto = (e) => { const r = ref.current.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] }
  const down = (e) => {
    e.preventDefault()
    ref.current.setPointerCapture(e.pointerId)
    const g = ref.current.getContext('2d')
    const [x, y] = ponto(e)
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + 0.1, y + 0.1); g.stroke()
    ref.current.dataset.on = '1'
  }
  const move = (e) => {
    if (ref.current.dataset.on !== '1') return
    const g = ref.current.getContext('2d')
    const [x, y] = ponto(e)
    g.lineTo(x, y); g.stroke()
    if (!tracou) { setTracou(true); setErro('') }
  }
  const up = () => { ref.current.dataset.on = '' }
  const limpar = () => {
    const c = ref.current
    c.getContext('2d').clearRect(0, 0, c.width, c.height)
    setTracou(false)
  }
  return (
    <div className="os-form os-pad">
      <canvas ref={ref} role="img" aria-label={`Área de assinatura: ${rotulo}. Desenhe com o dedo, a caneta ou o mouse.`}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={up} />
      <p className="os-quem">Assinando como <b>{nome}</b></p>
      {erro ? <span className="os-erro" role="alert">{erro}</span> : null}
      <div className="os-linha-form">
        <button type="button" className="btn" onClick={() => (tracou ? onOk(ref.current.toDataURL('image/png')) : setErro('Assine na área acima antes de confirmar'))}>Confirmar assinatura</button>
        <button type="button" className="btn ghost" onClick={limpar}><Eraser aria-hidden="true" />Limpar</button>
        {onCancelar ? <button type="button" className="btn ghost" onClick={onCancelar}>Manter a anterior</button> : null}
      </div>
    </div>
  )
}
