// Geração de OS preventivas a partir dos planos. Puro: devolve as OS novas, quem aplica é o reducer ('plano/gerar').
import { montaChecklist } from './reducer.js'

const D = 24 * 3600000

// Próximo vencimento: a última execução somada à periodicidade ("relógio flutuante": conta do dia em que foi feita).
export const proximoVencimento = (plano) => Date.parse(plano.ultimaExecucao) + plano.periodicidadeDias * D

export function situacaoPlano(plano, agora, antecedenciaDias = 7) {
  const venc = proximoVencimento(plano)
  const dias = Math.ceil((venc - agora) / D)
  if (!plano.ativo) return { chave: 'pausado', dias, venc }
  if (dias < 0) return { chave: 'vencido', dias, venc }
  if (dias <= antecedenciaDias) return { chave: 'proximo', dias, venc }
  return { chave: 'em_dia', dias, venc }
}

const abertaDoPlano = (state, planoId) => state.os.some((o) => o.planoId === planoId && ['solicitada', 'aberta', 'em_execucao', 'em_espera', 'aguardando_liberacao'].includes(o.status))

// Cria as OS dos planos que vencem dentro da antecedência e ainda não têm OS aberta.
export function gerarPreventivas(state, agoraMs, uidBase) {
  const agoraIso = new Date(agoraMs).toISOString()
  const antecedencia = state.config.antecedenciaPreventivaDias ?? 7
  const novas = []
  for (const p of state.planos) {
    if (!p.ativo || abertaDoPlano(state, p.id)) continue
    const sit = situacaoPlano(p, agoraMs, antecedencia)
    if (sit.chave !== 'vencido' && sit.chave !== 'proximo') continue
    const ativo = state.ativos.find((a) => a.id === p.ativoId)
    if (!ativo) continue
    const uid = `${uidBase}-p${novas.length}`
    const numero = state.seq.os + novas.length + 1
    novas.push({
      id: uid, numero, titulo: p.titulo, tipo: 'preventiva', prioridade: ativo.criticidade === 'A' ? 'alta' : 'media',
      status: 'aberta', ativoId: ativo.id, setorId: ativo.setorId, solicitante: 'Plano preventivo', descricao: p.descricao || '',
      causa: '', acao: '', tecnicoId: p.tecnicoId || null, abertaEm: agoraIso, prazo: new Date(sit.venc).toISOString(),
      iniciadaEm: null, concluidaEm: null, parada: null, planoId: p.id, estimativaMin: p.duracaoMin,
      apontamentos: [], esperas: [], pecasUsadas: [], fotos: [], comentarios: [],
      checklist: montaChecklist(p.tarefas || [], uid, { seguranca: p.exigeLoto !== false }),
      assinaturas: { tecnico: null, solicitante: null },
      historico: [{ em: agoraIso, por: 'Sistema', papel: 'sistema', evento: 'OS gerada pelo plano preventivo', detalhe: `${p.titulo} · a cada ${p.periodicidadeDias} dias` }],
    })
  }
  return novas
}

// OS ainda aberta de um plano (para não duplicar e para a tela apontar para ela), ou undefined.
export const osAbertaDoPlano = (state, planoId) => state.os.find((o) => o.planoId === planoId && ['solicitada', 'aberta', 'em_execucao', 'em_espera', 'aguardando_liberacao'].includes(o.status))

// "Gerar OS agora": a OS de um plano mesmo antes da antecedência. Reusa gerarPreventivas com antecedência
// infinita, então valem as mesmas regras (plano pausado, sem ativo ou com OS aberta não gera). Devolve [] ou [os].
export function gerarPreventivaDoPlano(state, planoId, agoraMs, uidBase) {
  const s = { ...state, planos: state.planos.filter((p) => p.id === planoId), config: { ...state.config, antecedenciaPreventivaDias: Infinity } }
  return gerarPreventivas(s, agoraMs, uidBase)
}
