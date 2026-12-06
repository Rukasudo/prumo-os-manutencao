// Notificações do sino: o que pede ação de quem está usando. Puro; cada item vira uma linha com link.
import { STATUS_ABERTOS } from './model.js'
import { atrasada } from './kpis.js'
import { situacaoPlano } from './preventiva.js'
import { precisaRepor } from './kpis.js'

const n = (k, um, varios) => `${k} ${k === 1 ? um : varios}`

export function avisos(state, agora) {
  const { papel, tecnicoId, nome } = state.sessao
  const abertas = state.os.filter((o) => STATUS_ABERTOS.includes(o.status))
  const lista = []
  const add = (id, tom, texto, href, ic) => lista.push({ id, tom, texto, href, ic })

  const paradas = abertas.filter((o) => o.parada && !o.parada.fim)
  if (paradas.length) add('parada', 'neg', n(paradas.length, 'linha parada', 'linhas paradas'), paradas.length === 1 ? `/os/${paradas[0].id}` : '/os?aba=abertas', 'parada')

  if (papel === 'tecnico') {
    const minhas = abertas.filter((o) => o.tecnicoId === tecnicoId && o.status === 'aberta')
    if (minhas.length) add('minhas', 'info', n(minhas.length, 'OS esperando você', 'OS esperando você'), '/minhas', 'minhas')
  }
  if (papel === 'solicitante') {
    const lib = abertas.filter((o) => o.status === 'aguardando_liberacao' && o.solicitante === nome)
    if (lib.length) add('liberar', 'warn', n(lib.length, 'OS para você liberar', 'OS para você liberar'), `/os/${lib[0].id}`, 'liberar')
  }
  if (papel === 'gestor') {
    const tri = abertas.filter((o) => o.status === 'solicitada')
    if (tri.length) add('triagem', 'warn', n(tri.length, 'chamado para triar', 'chamados para triar'), '/os?aba=triagem', 'triagem')
  }
  const atr = abertas.filter((o) => atrasada(o, state.config, agora))
  if (atr.length) add('atrasadas', 'neg', n(atr.length, 'OS atrasada', 'OS atrasadas'), '/os?aba=atrasadas', 'atrasadas')
  if (papel !== 'solicitante') {
    const venc = state.planos.filter((p) => situacaoPlano(p, agora).chave === 'vencido')
    if (venc.length) add('vencidas', 'warn', n(venc.length, 'preventiva vencida', 'preventivas vencidas'), '/preventivas', 'vencidas')
    const rep = state.pecas.filter(precisaRepor)
    if (rep.length) add('pecas', 'info', n(rep.length, 'peça para repor', 'peças para repor'), '/pecas', 'pecas')
  }
  return lista
}
