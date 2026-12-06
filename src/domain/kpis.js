// Indicadores de manutenção. Funções puras sobre o estado: o "agora" é sempre parâmetro.
// Fórmulas (fontes em docs/pesquisa-dominio.md):
//   MTTR = tempo total de reparo ÷ nº de reparos (reparo = tempo apontado; a espera por peça fica de fora)
//   MTBF = horas de operação no período ÷ nº de falhas no período
//   Disponibilidade = 1 − horas de parada ÷ horas programadas dos ativos críticos (classe A)
//   % planejada = horas em preventiva e inspeção ÷ horas totais apontadas
//   PPM compliance = preventivas concluídas ÷ preventivas com prazo no período (e a versão "no prazo")
import { STATUS_ABERTOS, SLA_PADRAO, tempoApontado, custoPecas } from './model.js'

const H = 3600000
const D = 24 * H
const t = (iso) => (iso ? Date.parse(iso) : NaN)
const dentro = (x, de, ate) => Number.isFinite(x) && x >= de && x < ate

export const slaDe = (config) => ({ ...SLA_PADRAO, ...(config?.sla || {}) })

// Prazo de solução da OS: o informado ou abertura + SLA da prioridade.
export function prazoOS(os, config) {
  if (os.prazo) return t(os.prazo)
  return t(os.abertaEm) + slaDe(config)[os.prioridade].solucaoH * H
}

export const atrasada = (os, config, agora) => STATUS_ABERTOS.includes(os.status) && prazoOS(os, config) < agora

// Horas de parada de uma OS recortadas na janela [de, ate).
export function horasParada(os, de, ate, agora) {
  if (!os.parada) return 0
  const ini = Math.max(t(os.parada.inicio), de)
  const fim = Math.min(os.parada.fim ? t(os.parada.fim) : agora, ate)
  return fim > ini ? (fim - ini) / H : 0
}

export const horasReparo = (os, agora) => tempoApontado(os, agora) / 60

export function horasEstimadas(os, planos = []) {
  if (os.estimativaMin) return os.estimativaMin / 60
  const p = planos.find((x) => x.id === os.planoId)
  if (p?.duracaoMin) return p.duracaoMin / 60
  return { corretiva: 2, preventiva: 1.5, inspecao: 0.75, melhoria: 4 }[os.tipo] ?? 2
}

export function indicadores(state, { agora, dias = 30 }) {
  const ate = agora
  const de = agora - dias * D
  const cfg = state.config
  const os = state.os
  const concluidasNoPeriodo = os.filter((o) => dentro(t(o.concluidaEm), de, ate) && o.status !== 'cancelada')
  const corretivasConcluidas = concluidasNoPeriodo.filter((o) => o.tipo === 'corretiva')
  const falhas = os.filter((o) => o.tipo === 'corretiva' && o.parada && dentro(t(o.parada.inicio), de, ate))

  // MTTR: só corretivas concluídas no período, com tempo apontado.
  const reparos = corretivasConcluidas.map((o) => horasReparo(o, agora)).filter((h) => h > 0)
  const mttr = reparos.length ? reparos.reduce((a, b) => a + b, 0) / reparos.length : null

  // Disponibilidade e MTBF sobre os ativos críticos (classe A).
  const criticos = state.ativos.filter((a) => a.criticidade === 'A')
  const horasProg = criticos.length * dias * cfg.horasPlanejadasDia
  const paradaCriticos = os.filter((o) => criticos.some((a) => a.id === o.ativoId)).reduce((s, o) => s + horasParada(o, de, ate, agora), 0)
  // A parada é medida em tempo corrido; limitamos ao programado para não passar de 100% de indisponibilidade.
  const paradaLimitada = Math.min(paradaCriticos, horasProg)
  const disponibilidade = horasProg ? 1 - paradaLimitada / horasProg : null
  const falhasCriticas = falhas.filter((o) => criticos.some((a) => a.id === o.ativoId)).length
  const mtbf = falhasCriticas ? (horasProg - paradaLimitada) / falhasCriticas : null

  // Horas apontadas por tipo (todas as OS com apontamento dentro do período).
  const horasPorTipo = { corretiva: 0, preventiva: 0, inspecao: 0, melhoria: 0 }
  for (const o of os) {
    for (const a of o.apontamentos || []) {
      const ini = Math.max(t(a.inicio), de)
      const fim = Math.min(a.fim ? t(a.fim) : agora, ate)
      if (fim > ini) horasPorTipo[o.tipo] += (fim - ini) / H
    }
  }
  const horasTotais = Object.values(horasPorTipo).reduce((a, b) => a + b, 0)
  const planejada = horasTotais ? (horasPorTipo.preventiva + horasPorTipo.inspecao) / horasTotais : null

  // PPM compliance: preventivas com prazo no período.
  const prev = os.filter((o) => o.tipo === 'preventiva' && o.status !== 'cancelada' && dentro(prazoOS(o, cfg), de, ate))
  const feitas = prev.filter((o) => ['concluida', 'encerrada'].includes(o.status))
  const noPrazo = feitas.filter((o) => t(o.concluidaEm) <= prazoOS(o, cfg))
  const ppm = { programadas: prev.length, feitas: feitas.length, noPrazo: noPrazo.length,
    taxa: prev.length ? feitas.length / prev.length : null, taxaNoPrazo: prev.length ? noPrazo.length / prev.length : null }

  // Fila e atraso.
  const abertas = os.filter((o) => STATUS_ABERTOS.includes(o.status))
  const atrasadas = abertas.filter((o) => atrasada(o, cfg, agora))
  const urgentes = abertas.filter((o) => o.prioridade === 'urgente')

  // Backlog em semanas de capacidade (derivação: horas estimadas ÷ horas produtivas da equipe por semana).
  const tecnicosAtivos = state.tecnicos.filter((x) => x.ativo !== false).length
  const capacidadeSemana = tecnicosAtivos * cfg.horasProdutivasSemana
  const horasBacklog = abertas.filter((o) => o.status !== 'solicitada').reduce((s, o) => s + horasEstimadas(o, state.planos), 0)
  const backlogSemanas = capacidadeSemana ? horasBacklog / capacidadeSemana : null

  // SLA de resposta: das OS iniciadas no período, quantas começaram dentro do prazo de resposta da prioridade.
  const sla = slaDe(cfg)
  const iniciadas = os.filter((o) => dentro(t(o.iniciadaEm), de, ate))
  const respondidas = iniciadas.filter((o) => t(o.iniciadaEm) - t(o.abertaEm) <= sla[o.prioridade].respostaH * H)
  const slaResposta = iniciadas.length ? respondidas.length / iniciadas.length : null

  return {
    de, ate, dias,
    abertas: abertas.length, atrasadas: atrasadas.length, urgentes: urgentes.length,
    concluidas: concluidasNoPeriodo.length, corretivasConcluidas: corretivasConcluidas.length, falhas: falhas.length,
    mttr, mtbf, disponibilidade, horasParada: paradaLimitada, planejada, horasPorTipo, ppm,
    backlogSemanas, horasBacklog, slaResposta, iniciadas: iniciadas.length,
  }
}

// Janelas semanais (segunda a domingo não é necessário: usamos blocos de 7 dias terminando em "agora").
export function serieSemanal(state, { agora, semanas = 8 }) {
  const out = []
  for (let i = semanas - 1; i >= 0; i--) {
    const ate = agora - i * 7 * D
    const de = ate - 7 * D
    const nos = state.os.filter((o) => dentro(t(o.concluidaEm), de, ate) && o.status !== 'cancelada')
    out.push({
      de, ate,
      corretivas: nos.filter((o) => o.tipo === 'corretiva').length,
      planejadas: nos.filter((o) => o.tipo === 'preventiva' || o.tipo === 'inspecao').length,
      horasParada: state.os.reduce((s, o) => s + horasParada(o, de, ate, agora), 0),
    })
  }
  return out
}

// Custo e histórico por ativo no período (mão de obra pela tarifa + peças).
export function resumoAtivo(state, ativoId, { agora, dias = 90 }) {
  const de = agora - dias * D
  const lista = state.os.filter((o) => o.ativoId === ativoId)
  const noPeriodo = lista.filter((o) => dentro(t(o.abertaEm), de, agora + 1))
  const falhas = noPeriodo.filter((o) => o.tipo === 'corretiva')
  const horasP = lista.reduce((s, o) => s + horasParada(o, de, agora, agora), 0)
  const maoDeObra = noPeriodo.reduce((s, o) => s + (tempoApontado(o, agora) / 60) * state.config.tarifaHora, 0)
  const pecas = noPeriodo.reduce((s, o) => s + custoPecas(o), 0)
  const ativo = state.ativos.find((a) => a.id === ativoId)
  const horasProg = dias * state.config.horasPlanejadasDia
  const mtbf = falhas.length ? (horasProg - Math.min(horasP, horasProg)) / falhas.length : null
  const reparos = falhas.filter((o) => ['concluida', 'encerrada'].includes(o.status)).map((o) => tempoApontado(o, agora) / 60).filter((h) => h > 0)
  const mttr = reparos.length ? reparos.reduce((a, b) => a + b, 0) / reparos.length : null
  return {
    ativo, total: noPeriodo.length, falhas: falhas.length, horasParada: horasP, mttr, mtbf,
    disponibilidade: horasProg ? 1 - Math.min(horasP, horasProg) / horasProg : null,
    maoDeObra, pecas, custo: maoDeObra + pecas,
  }
}

// Ranking de ativos por horas de parada no período.
export function rankingParadas(state, { agora, dias = 30, limite = 5 }) {
  const de = agora - dias * D
  const por = new Map()
  for (const o of state.os) {
    const h = horasParada(o, de, agora, agora)
    if (h > 0) por.set(o.ativoId, (por.get(o.ativoId) || 0) + h)
  }
  return [...por.entries()]
    .map(([ativoId, horas]) => ({ ativo: state.ativos.find((a) => a.id === ativoId), horas }))
    .filter((x) => x.ativo)
    .sort((a, b) => b.horas - a.horas)
    .slice(0, limite)
}

// ---------- Visão geral do gestor e equipe (funções puras; o texto fica na tela) ----------
const ORDEM_PRIO = { urgente: 0, alta: 1, media: 2, baixa: 3 }
const abertasDe = (state) => state.os.filter((o) => STATUS_ABERTOS.includes(o.status))
const porPrioEPrazo = (cfg) => (a, b) => (ORDEM_PRIO[a.prioridade] - ORDEM_PRIO[b.prioridade]) || (prazoOS(a, cfg) - prazoOS(b, cfg))

// O achado: equipamentos parados agora (o mais antigo primeiro), urgentes, atrasadas e triagem.
export function achado(state, { agora }) {
  const abertas = abertasDe(state)
  const paradas = abertas
    .filter((o) => o.parada && !o.parada.fim && Number.isFinite(t(o.parada.inicio)))
    .map((o) => ({ os: o, ativo: state.ativos.find((a) => a.id === o.ativoId) || null, minutos: Math.max(0, (agora - t(o.parada.inicio)) / 60000) }))
    .sort((a, b) => b.minutos - a.minutos)
  return {
    paradas,
    urgentes: abertas.filter((o) => o.prioridade === 'urgente').length,
    atrasadas: abertas.filter((o) => atrasada(o, state.config, agora)).length,
    triagem: abertas.filter((o) => o.status === 'solicitada').length,
  }
}

// Quadro do turno: uma linha por técnico ativo com a OS em que está (apontamento aberto) e as próximas.
// Ordem: em OS urgente, em outra OS, com fila, disponível; dentro do grupo, pela próxima mais grave e pelo nome.
export function quadroTurno(state, { agora, proximas = 2 }) {
  const cfg = state.config
  const abertas = abertasDe(state)
  const linhas = state.tecnicos.filter((tc) => tc.ativo !== false).map((tc) => {
    let atual = null
    for (const o of abertas) {
      const ap = (o.apontamentos || []).find((a) => !a.fim && (a.tecnicoId || o.tecnicoId) === tc.id)
      if (ap && (!atual || t(ap.inicio) < atual.inicio)) atual = { os: o, inicio: t(ap.inicio), minutos: Math.max(0, (agora - t(ap.inicio)) / 60000) }
    }
    if (atual) atual.ativo = state.ativos.find((a) => a.id === atual.os.ativoId) || null
    // A fila do técnico: o que ainda depende dele (a liberação depende da produção/qualidade, então fica de fora).
    const fila = abertas
      .filter((o) => o.tecnicoId === tc.id && o !== atual?.os && ['aberta', 'em_execucao', 'em_espera'].includes(o.status))
      .sort(porPrioEPrazo(cfg))
    return { tecnico: tc, atual, proximas: fila.slice(0, proximas), naFila: fila.length }
  })
  const grupo = (l) => (l.atual ? (l.atual.os.prioridade === 'urgente' ? 0 : 1) : l.naFila ? 2 : 3)
  const prioFila = (l) => ORDEM_PRIO[(l.atual?.os || l.proximas[0])?.prioridade] ?? 9
  return linhas.sort((a, b) => grupo(a) - grupo(b) || prioFila(a) - prioFila(b) || a.tecnico.nome.localeCompare(b.tecnico.nome, 'pt-BR'))
}

// Fila crítica: OS abertas, urgentes e atrasadas primeiro, depois prioridade e prazo.
export function filaCritica(state, { agora, limite = 6 }) {
  const cfg = state.config
  const linhas = abertasDe(state).map((o) => ({ os: o, prazo: prazoOS(o, cfg), atrasada: atrasada(o, cfg, agora) }))
  const peso = (l) => (l.os.prioridade === 'urgente' && l.atrasada ? 0 : l.os.prioridade === 'urgente' ? 1 : l.atrasada ? 2 : 3)
  linhas.sort((a, b) => peso(a) - peso(b) || ORDEM_PRIO[a.os.prioridade] - ORDEM_PRIO[b.os.prioridade] || a.prazo - b.prazo)
  return { total: linhas.length, linhas: linhas.slice(0, limite) }
}

// Indicadores agora e nos 30 dias anteriores (mesma janela deslocada), para os deltas.
export function comparativo(state, { agora, dias = 30 }) {
  return { atual: indicadores(state, { agora, dias }), anterior: indicadores(state, { agora: agora - dias * D, dias }) }
}

// Tom de uma variação: diz se é bom ou ruim, não se subiu ou desceu. Zero ou sem base é neutro.
export function tomDelta(dif, melhorQuando) {
  if (dif == null || !Number.isFinite(dif) || dif === 0) return 'neutro'
  return (dif > 0) === (melhorQuando === 'alta') ? 'bom' : 'ruim'
}

// Resumo por técnico na janela: OS abertas atribuídas, horas apontadas por ele e MTTR das corretivas que ele concluiu.
export function resumoTecnicos(state, { agora, dias = 30 }) {
  const de = agora - dias * D
  const out = {}
  for (const tc of state.tecnicos) out[tc.id] = { abertas: 0, horas: 0, reparos: [] }
  for (const o of state.os) {
    const r = out[o.tecnicoId]
    if (r && STATUS_ABERTOS.includes(o.status)) r.abertas += 1
    for (const a of o.apontamentos || []) {
      const alvo = out[a.tecnicoId || o.tecnicoId]
      if (!alvo) continue
      const ini = Math.max(t(a.inicio), de)
      const fim = Math.min(a.fim ? t(a.fim) : agora, agora)
      if (fim > ini) alvo.horas += (fim - ini) / H
    }
    if (r && o.tipo === 'corretiva' && o.status !== 'cancelada' && dentro(t(o.concluidaEm), de, agora)) {
      const h = horasReparo(o, agora)
      if (h > 0) r.reparos.push(h)
    }
  }
  for (const id of Object.keys(out)) {
    const r = out[id]
    r.mttr = r.reparos.length ? r.reparos.reduce((a, b) => a + b, 0) / r.reparos.length : null
    r.corretivas = r.reparos.length
    delete r.reparos
  }
  return out
}

// Peças no estoque mínimo ou abaixo (mesma regra do contador do menu).
export const pecasNoMinimo = (state) => state.pecas.filter((p) => p.qtd <= p.minimo).sort((a, b) => a.qtd / (a.minimo || 1) - b.qtd / (b.minimo || 1))

// Horas de parada de um ativo por mês do calendário (hora local), dos últimos `meses` meses; o mês atual vai até agora.
export function paradaPorMes(state, ativoId, { agora, meses = 6 }) {
  const d = new Date(agora)
  const lista = state.os.filter((o) => o.ativoId === ativoId)
  const out = []
  for (let i = meses - 1; i >= 0; i--) {
    const de = new Date(d.getFullYear(), d.getMonth() - i, 1).getTime()
    const ate = Math.min(new Date(d.getFullYear(), d.getMonth() - i + 1, 1).getTime(), agora)
    out.push({ de, ate, horas: lista.reduce((s, o) => s + horasParada(o, de, ate, agora), 0) })
  }
  return out
}

// Estoque: repor quando a quantidade chega ao mínimo (mínimo 0 = item sem ponto de reposição).
export const precisaRepor = (p) => p.minimo > 0 && p.qtd <= p.minimo
// Sugestão de compra = mínimo × 2 − quantidade (volta ao dobro do mínimo).
export const sugestaoCompra = (p) => (precisaRepor(p) ? +Math.max(0, p.minimo * 2 - p.qtd).toFixed(3) : 0)
export const valorEstoque = (pecas) => pecas.reduce((s, p) => s + p.qtd * p.custo, 0)

// Situação do ativo vista pelas OS: uma OS aberta com parada sem fim manda (em execução = em manutenção, senão parado).
// Sem parada aberta vale o que está gravado no ativo (o gestor pode marcar à mão).
export function statusAtivo(state, ativo) {
  const paradas = state.os.filter((o) => o.ativoId === ativo.id && STATUS_ABERTOS.includes(o.status) && o.parada && !o.parada.fim)
  if (!paradas.length) return ativo.status
  return paradas.some((o) => o.status === 'em_execucao') ? 'manutencao' : 'parado'
}
