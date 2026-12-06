// Formatação pt-BR. Números sempre com separador, casas fixas por métrica, datas curtas e relativas.
const nf = (o) => new Intl.NumberFormat('pt-BR', o)
export const int = (v) => nf({ maximumFractionDigits: 0 }).format(v)
export const dec = (v, d = 1) => nf({ minimumFractionDigits: d, maximumFractionDigits: d }).format(v)
export const brl = (v) => nf({ style: 'currency', currency: 'BRL' }).format(v)
export const pct = (v, d = 0) => nf({ style: 'percent', minimumFractionDigits: d, maximumFractionDigits: d }).format(v)
export const sinal = (v, f = int) => (v > 0 ? '+' : v < 0 ? '−' : '') + f(Math.abs(v))

const dtf = (o) => new Intl.DateTimeFormat('pt-BR', o)
const pad = (n) => String(n).padStart(2, '0')
export const hora = (ms) => { const d = new Date(ms); return `${pad(d.getHours())}:${pad(d.getMinutes())}` }
export const dataCurta = (ms) => dtf({ day: '2-digit', month: 'short' }).format(ms).replace('.', '')
export const dataHora = (ms) => `${dataCurta(ms)}, ${hora(ms)}`
export const dataIso = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }
export const dataLonga = (ms) => dtf({ day: '2-digit', month: 'long', year: 'numeric' }).format(ms)

// Duração em minutos → "2 h 05 min", "45 min", "3 d 4 h".
export function duracao(min) {
  if (min == null || !Number.isFinite(min)) return '—'
  const m = Math.round(min)
  if (m < 60) return `${m} min`
  if (m < 60 * 24) return `${Math.floor(m / 60)} h ${pad(m % 60)} min`
  return `${Math.floor(m / 1440)} d ${Math.floor((m % 1440) / 60)} h`
}
export const horasEmTexto = (h) => duracao(h * 60)

// "há 25 min", "há 3 h", "ontem", "há 6 dias". Para o futuro: "em 2 h".
export function relativo(ms, agora = Date.now()) {
  const dif = ms - agora
  const abs = Math.abs(dif)
  const min = abs / 60000
  const txt = min < 1 ? 'agora' : min < 60 ? `${Math.round(min)} min` : min < 60 * 24 ? `${Math.floor(min / 60)} h` : `${Math.floor(min / 1440)} ${Math.floor(min / 1440) === 1 ? 'dia' : 'dias'}`
  if (txt === 'agora') return 'agora'
  return dif < 0 ? `há ${txt}` : `em ${txt}`
}

export const iniciais = (nome = '') => nome.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('')
