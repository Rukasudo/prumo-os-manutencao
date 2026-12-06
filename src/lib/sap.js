// Ponte com SAP PM (Plant Maintenance): gera, a partir das OS do Prumo, arquivos que um time SAP importa
// (JSON no formato de ordem de manutenção da API OData e CSV para carga em lote).
// Não abre conexão com servidor nenhum: o app é offline. Um conector ao vivo exige um middleware (ver docs/proposta-comercial.md).
// Os códigos abaixo são o padrão de mercado; cada cliente confirma os seus em Customizing (OIOA, OIOC).
import { tempoApontado, numeroOS } from '../domain/model.js'

export const TIPO_ORDEM_SAP = { corretiva: 'PM01', preventiva: 'PM02', inspecao: 'PM03', melhoria: 'PM04' }
export const PRIORIDADE_SAP = { urgente: '1', alta: '2', media: '3', baixa: '4' }
export const STATUS_SAP = {
  solicitada: 'Aviso criado (NOPR)', aberta: 'Ordem liberada (REL)', em_execucao: 'Em execução (REL, confirmação parcial)',
  em_espera: 'Aguardando material (MACM)', aguardando_liberacao: 'Execução concluída (PCNF)', concluida: 'Confirmada (CNF)', encerrada: 'Encerrada tecnicamente (TECO)', cancelada: 'Eliminada (DLFL)',
}

export const MAPA = [
  ['Ordem (OS-0001)', 'Ordem de manutenção (AUFNR)'],
  ['Tipo: corretiva / preventiva / inspeção / melhoria', 'Tipo de ordem PM01 / PM02 / PM03 / PM04'],
  ['Prioridade: urgente, alta, média, baixa', 'Prioridade 1, 2, 3, 4'],
  ['TAG do ativo (ENV-001)', 'Equipamento (EQUNR) ou local de instalação (TPLNR)'],
  ['Planta', 'Centro de planejamento (IWERK)'],
  ['Tempo apontado do técnico', 'Confirmação da operação (AFRU), horas reais'],
  ['Peças usadas', 'Movimento de mercadoria 261 (consumo para ordem)'],
  ['Chamado do solicitante', 'Aviso de manutenção M2 (QMEL)'],
]

const dataSap = (v) => { const d = v ? new Date(typeof v === 'number' ? v : Date.parse(v)) : null; return d && !Number.isNaN(d.getTime()) ? d.toISOString().slice(0, 10) : null }
const limpa = (s, n) => String(s || '').replace(/[\r\n]+/g, ' ').trim().slice(0, n)

// Texto curto de ordem no SAP tem 40 caracteres.
export function osParaSap(state, o, agora, centro = '1000') {
  const ativo = state.ativos.find((a) => a.id === o.ativoId)
  return {
    MaintenanceOrder: numeroOS(o.numero),
    MaintenanceOrderType: TIPO_ORDEM_SAP[o.tipo] || 'PM01',
    MaintenanceOrderDesc: limpa(o.titulo, 40),
    MaintenanceOrderLongText: limpa(o.descricao, 500),
    MaintenancePriority: PRIORIDADE_SAP[o.prioridade] || '3',
    MaintenancePlanningPlant: centro,
    Equipment: ativo?.tag || null,
    BasicStartDate: dataSap(o.abertaEm),
    BasicFinishDate: dataSap(o.prazo),
    SystemStatus: STATUS_SAP[o.status] || o.status,
    ActualWorkHours: Number((tempoApontado(o, agora) / 60).toFixed(2)),
    Components: (o.pecasUsadas || []).map((u) => {
      const p = state.pecas.find((x) => x.id === u.pecaId)
      return { Material: p?.codigo || u.pecaId, Quantity: u.qtd, Unit: p?.unidade || 'UN', MovementType: '261' }
    }),
  }
}

export function osParaSapJson(state, agora, { centro, ids } = {}) {
  const lista = state.os.filter((o) => !ids || ids.includes(o.id)).sort((a, b) => a.numero - b.numero)
  return JSON.stringify({ origem: 'Prumo', geradoEm: new Date(agora).toISOString(), ordens: lista.map((o) => osParaSap(state, o, agora, centro)) }, null, 2)
}

const cel = (v) => {
  let s = v == null ? '' : String(v)
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return /[;"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}
export function osParaSapCsv(state, agora, opc = {}) {
  const cab = ['AUFNR', 'AUART', 'KTEXT', 'PRIOK', 'IWERK', 'EQUNR', 'GSTRP', 'GLTRP', 'STATUS', 'HORAS_REAIS']
  const linhas = JSON.parse(osParaSapJson(state, agora, opc)).ordens.map((x) =>
    [x.MaintenanceOrder, x.MaintenanceOrderType, x.MaintenanceOrderDesc, x.MaintenancePriority, x.MaintenancePlanningPlant, x.Equipment, x.BasicStartDate, x.BasicFinishDate, x.SystemStatus, String(x.ActualWorkHours).replace('.', ',')].map(cel).join(';'))
  return '﻿' + [cab.join(';'), ...linhas].join('\r\n')
}
