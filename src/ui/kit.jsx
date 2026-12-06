// Peças visuais compartilhadas. Classes de app.css; nada de estilo inline além de cor de pessoa e largura de barra.
import { useEffect, useRef, useId } from 'react'
import { X } from 'lucide-react'
import { STATUS, PRIORIDADES, TIPOS } from '../domain/model.js'
import { iniciais } from '../lib/format.js'

export function Marca({ size = 28 }) {
  // Prumo: um fio de prumo (linha vertical com o peso em losango) dentro de um círculo.
  return (
    <svg className="brand-mark" width={size} height={size} viewBox="0 0 28 28" role="img" aria-label="Prumo">
      <rect width="28" height="28" rx="8" fill="#0d6b57" />
      <path d="M14 5v9" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M14 14.2 18.2 19 14 23.8 9.8 19z" fill="#fff" />
    </svg>
  )
}

const TOM_STATUS = { solicitada: 'outline', aberta: '', em_execucao: 'accent', em_espera: 'warning', aguardando_liberacao: 'warning', concluida: 'positive', encerrada: '', cancelada: 'outline' }
export const StatusPill = ({ status }) => <span className={`pill ${TOM_STATUS[status] || ''}`}>{STATUS[status]?.nome || status}</span>
export const Prio = ({ p }) => <span className={`prio ${p}`}><i aria-hidden="true" />{PRIORIDADES[p]?.nome || p}</span>
export const TipoTexto = ({ t }) => <span>{TIPOS[t] || t}</span>

// Cada pessoa ganha um tom pálido estável (identidade, não dado).
const TONS = [[152, 40], [205, 55], [32, 60], [280, 30], [350, 45], [95, 35], [185, 45], [55, 55]]
export function Avatar({ nome = '', sm = false }) {
  let h = 0
  for (const c of nome) h = (h * 31 + c.charCodeAt(0)) >>> 0
  const [hue, sat] = TONS[h % TONS.length]
  return <span className={`avatar${sm ? ' sm' : ''}`} style={{ background: `hsl(${hue} ${sat}% 90%)`, color: `hsl(${hue} ${sat}% 24%)` }} aria-hidden="true">{iniciais(nome)}</span>
}

export function PageHead({ titulo, sub, children, crumb }) {
  return (
    <div className="page-head">
      <div>
        {crumb}
        <h1>{titulo}</h1>
        {sub ? <p className="sub">{sub}</p> : null}
      </div>
      {children ? <div className="actions">{children}</div> : null}
    </div>
  )
}

export function Tabs({ itens, valor, onChange, rotulo = 'Seções' }) {
  return (
    <div className="tabs" role="tablist" aria-label={rotulo}>
      {itens.map((i) => (
        <button key={i.id} role="tab" type="button" aria-selected={valor === i.id} onClick={() => onChange(i.id)}>
          {i.nome}{i.n != null ? <span className="n">{i.n}</span> : null}
        </button>
      ))}
    </div>
  )
}

export function Campo({ rotulo, dica, erro, children, htmlFor }) {
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={htmlFor || id}>{rotulo}</label>
      {typeof children === 'function' ? children(htmlFor || id) : children}
      {dica ? <span className="hint">{dica}</span> : null}
      {erro ? <span className="erro" role="alert">{erro}</span> : null}
    </div>
  )
}

export function Vazio({ titulo, children }) {
  return <div className="empty"><b>{titulo}</b>{children}</div>
}

// Diálogo acessível: foco preso, Esc fecha, no celular vira folha de baixo.
export function Dialogo({ titulo, onClose, children, rodape, largo = false }) {
  const ref = useRef(null)
  useEffect(() => {
    const anterior = document.activeElement
    const el = ref.current
    el?.querySelector('input, select, textarea, button:not([data-fechar])')?.focus()
    const tecla = (e) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'Tab') {
        const f = [...el.querySelectorAll('a[href], button:not(:disabled), input:not(:disabled), select, textarea, [tabindex]:not([tabindex="-1"])')]
        if (!f.length) return
        const a = f[0], z = f[f.length - 1]
        if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus() }
        else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus() }
      }
    }
    document.addEventListener('keydown', tecla)
    return () => { document.removeEventListener('keydown', tecla); anterior?.focus?.() }
  }, [onClose])
  return (
    <div className="scrim" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className={`dialog${largo ? ' wide' : ''}`} role="dialog" aria-modal="true" aria-label={titulo} ref={ref}>
        <div className="dialog-h"><h2>{titulo}</h2><button className="btn ghost sm" type="button" data-fechar onClick={onClose} aria-label="Fechar"><X /></button></div>
        <div className="dialog-b">{children}</div>
        {rodape ? <div className="dialog-f">{rodape}</div> : null}
      </div>
    </div>
  )
}

export function Pendencias({ itens }) {
  if (!itens?.length) return null
  return <ul className="pend">{itens.map((t) => <li key={t}>{t}</li>)}</ul>
}

// Envolve o Charts.* de charts.js (vanilla, SVG) num componente: redesenha quando os dados mudam.
// Uso: <Grafico tipo="line" dados={{ labels, series }} altura={180} rotulo="Corretivas por semana" />
import '../lib/charts.js' // define window.Charts (script clássico, sem export)
export function Grafico({ tipo, dados, altura = 180, rotulo, onLegenda }) {
  const el = useRef(null)
  const chave = JSON.stringify(dados)
  useEffect(() => {
    const raiz = el.current
    if (!raiz || !window.Charts) return
    raiz.innerHTML = ''
    const r = window.Charts[tipo](raiz, dados)
    if (onLegenda && r?.legend) onLegenda(r.legend)
  }, [tipo, chave]) // eslint-disable-line react-hooks/exhaustive-deps
  return <div ref={el} className="grafico" style={{ minHeight: altura }} role="img" aria-label={rotulo} />
}
