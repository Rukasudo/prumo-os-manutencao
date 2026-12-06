// PIN do gestor: trava a troca de perfil (quem é gestor, técnico ou solicitante). Guarda só o hash.
// shortcut: é uma trava local, não um login. Para vários usuários de verdade, trocar por conta com servidor.
export async function hashPin(pin) {
  const dados = new TextEncoder().encode(`prumo:${pin}`)
  if (!crypto?.subtle) return `x${[...dados].reduce((h, b) => (h * 31 + b) >>> 0, 7)}`
  const h = await crypto.subtle.digest('SHA-256', dados)
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('')
}
export const pinValido = (pin) => /^\d{4,8}$/.test(pin)
