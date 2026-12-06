// Exportação e importação de dados: backup JSON, CSV das OS (Excel pt-BR) e validação de backup.
// As funções de texto são puras (testadas em domain/visao.test.js); só baixar() toca no navegador.
import { STATUS, TIPOS, PRIORIDADES, tempoApontado, custoPecas, numeroOS } from '../domain/model.js'
import { prazoOS, atrasada, horasParada } from '../domain/kpis.js'

export function baixar(nome, conteudo, tipo) {
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }))
  const a = Object.assign(document.createElement('a'), { href: url, download: nome })
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export const tamanhoKB = (state) => new Blob([JSON.stringify(state)]).size / 1024
export const contaFotos = (state) => state.os.reduce((s, o) => s + (o.fotos?.length || 0), 0)

// ---------- CSV ----------
const num = (v, d = 2) => (v == null || !Number.isFinite(v) ? '' : v.toFixed(d).replace('.', ','))
const iso = (v) => (v ? new Date(typeof v === 'number' ? v : Date.parse(v)).toISOString() : '')
// Aspas quando há separador, aspas ou quebra; apóstrofo antes de = + - @ para o Excel não executar fórmula.
function celula(v) {
  let s = v == null ? '' : String(v)
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return /[;"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export const COLUNAS_CSV = [
  'OS', 'Aberta em', 'Tipo', 'Prioridade', 'Status', 'Atrasada', 'TAG', 'Ativo', 'Setor', 'Título', 'Solicitante', 'Técnico',
  'Prazo', 'Iniciada em', 'Concluída em', 'Horas apontadas', 'Horas de parada', 'Mão de obra (R$)', 'Peças (R$)', 'Custo total (R$)', 'Causa', 'Serviço realizado',
]

export function osParaCsv(state, agora) {
  const cfg = state.config
  const linhas = [...state.os].sort((a, b) => a.numero - b.numero).map((o) => {
    const ativo = state.ativos.find((a) => a.id === o.ativoId)
    const setor = state.setores.find((s) => s.id === o.setorId)
    const tec = state.tecnicos.find((x) => x.id === o.tecnicoId)
    const horas = tempoApontado(o, agora) / 60
    // Arredonda cada parte em centavos antes de somar: o total do arquivo fecha com as colunas.
    const mo = Math.round(horas * cfg.tarifaHora * 100) / 100
    const pc = Math.round(custoPecas(o) * 100) / 100
    const prazo = prazoOS(o, cfg)
    return [
      numeroOS(o.numero), iso(o.abertaEm), TIPOS[o.tipo] || o.tipo, PRIORIDADES[o.prioridade]?.nome || o.prioridade, STATUS[o.status]?.nome || o.status,
      atrasada(o, cfg, agora) ? 'Sim' : 'Não', ativo?.tag || '', ativo?.nome || '', setor?.nome || '', o.titulo, o.solicitante, tec?.nome || '',
      Number.isFinite(prazo) ? iso(prazo) : '', iso(o.iniciadaEm), iso(o.concluidaEm),
      num(horas), num(horasParada(o, -Infinity, Infinity, agora)), num(mo), num(pc), num(mo + pc), o.causa, o.acao,
    ].map(celula).join(';')
  })
  return '﻿' + [COLUNAS_CSV.map(celula).join(';'), ...linhas].join('\r\n') + '\r\n'
}

// ---------- Backup ----------
const LISTAS = ['os', 'ativos', 'tecnicos', 'setores', 'pecas', 'planos']

// Confere formato e versão antes de substituir os dados. Devolve { ok, erros, resumo }.
export function validaBackup(doc) {
  const erros = []
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return { ok: false, erros: ['O arquivo não é um backup do Prumo (JSON sem objeto principal).'], resumo: null }
  if (doc.v !== 1) erros.push(doc.v == null ? 'O arquivo não informa a versão dos dados (campo "v").' : `Versão de dados ${String(doc.v)} não suportada: este aparelho lê a versão 1.`)
  for (const k of LISTAS) if (!Array.isArray(doc[k])) erros.push(`Falta a lista "${k}".`)
  if (!doc.config || typeof doc.config !== 'object') erros.push('Faltam as configurações ("config").')
  if (Array.isArray(doc.os)) {
    const ARR = ['checklist', 'historico', 'apontamentos', 'pecasUsadas', 'fotos', 'esperas', 'comentarios']
    const ruins = doc.os.filter((o) => !o || typeof o.id !== 'string' || !STATUS[o.status] || !Number.isFinite(o.numero) || ARR.some((k) => !Array.isArray(o[k])) || typeof o.assinaturas !== 'object' || !o.assinaturas).length
    if (ruins) erros.push(`${ruins} OS sem id, número, status ou listas internas válidas.`)
  }
  for (const k of ['ativos', 'tecnicos', 'setores', 'pecas', 'planos']) {
    if (Array.isArray(doc[k]) && doc[k].some((x) => !x || typeof x.id !== 'string')) erros.push(`Há itens sem id em "${k}".`)
  }
  if (doc.seq == null || !Number.isFinite(doc.seq.os)) erros.push('Falta o contador de OS ("seq").')
  if (erros.length) return { ok: false, erros, resumo: null }
  return {
    ok: true, erros: [],
    resumo: {
      empresa: doc.meta?.empresa || '', planta: doc.meta?.planta || '', demonstracao: !!doc.meta?.demonstracao,
      os: doc.os.length, ativos: doc.ativos.length, tecnicos: doc.tecnicos.length, setores: doc.setores.length,
      pecas: doc.pecas.length, planos: doc.planos.length, fotos: contaFotos(doc),
      ultimaAbertura: doc.os.reduce((m, o) => Math.max(m, Date.parse(o.abertaEm) || 0), 0) || null,
    },
  }
}
