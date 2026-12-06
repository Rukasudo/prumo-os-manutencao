import { describe, it, expect } from 'vitest'
import { criarEstado } from './seed.js'
import { reduce, validaTransicao } from './reducer.js'
import { indicadores, prazoOS, atrasada, serieSemanal, resumoAtivo } from './kpis.js'
import { gerarPreventivas, situacaoPlano } from './preventiva.js'
import { tempoApontado, pendenciasEntrega, pendenciasLiberacao } from './model.js'

const AGORA = Date.parse('2026-12-06T15:00:00Z')
const iso = (ms) => new Date(ms).toISOString()
const dia = (n) => AGORA + n * 86400000
const base = () => criarEstado(AGORA)
const como = (s, papel, extra = {}) => ({ ...s, sessao: { ...s.sessao, papel, nome: papel === 'tecnico' ? 'Rafael Moreira' : 'Marina Alves', tecnicoId: papel === 'tecnico' ? 'tc-rafael' : null, ...extra } })
let n = 0
const act = (s, a) => reduce(s, { agora: iso(AGORA), uid: `t${++n}`, ...a })

describe('seed', () => {
  it('é determinístico e consistente', () => {
    const a = criarEstado(AGORA), b = criarEstado(AGORA)
    expect(JSON.stringify(a)).toBe(JSON.stringify(b))
    const numeros = a.os.map((o) => o.numero)
    expect(new Set(numeros).size).toBe(numeros.length)
    expect(a.seq.os).toBe(Math.max(...numeros))
    for (const o of a.os) {
      expect(a.ativos.some((x) => x.id === o.ativoId)).toBe(true)
      expect(a.setores.some((x) => x.id === o.setorId)).toBe(true)
      if (o.tecnicoId) expect(a.tecnicos.some((x) => x.id === o.tecnicoId)).toBe(true)
      for (const u of o.pecasUsadas) expect(a.pecas.some((x) => x.id === u.pecaId)).toBe(true)
    }
    for (const p of a.pecas) expect(p.qtd).toBeGreaterThanOrEqual(0)
  })
  it('tem o retrato de hoje: urgente em execução, espera, liberação e solicitadas', () => {
    const s = base()
    const st = (id) => s.os.find((o) => o.id === id).status
    expect(st('seed-open-1')).toBe('em_execucao')
    expect(st('seed-open-2')).toBe('em_espera')
    expect(st('seed-open-3')).toBe('aguardando_liberacao')
    expect(s.os.filter((o) => o.status === 'solicitada').length).toBe(2)
  })
})

describe('regras da OS', () => {
  it('solicitante abre chamado em "solicitada"; gestor cria já "aberta"', () => {
    const dados = { titulo: 'Barulho', ativoId: 'at-est1', prioridade: 'media', tipo: 'corretiva' }
    const s1 = act(como(base(), 'solicitante', { nome: 'Bruno' }), { type: 'os/criar', dados })
    expect(s1.os[0].status).toBe('solicitada')
    expect(s1.os[0].numero).toBe(base().seq.os + 1)
    const s2 = act(como(base(), 'gestor'), { type: 'os/criar', dados })
    expect(s2.os[0].status).toBe('aberta')
  })
  it('linha parada marca o ativo como parado e a conclusão devolve a operar', () => {
    let s = como(base(), 'gestor')
    s = act(s, { type: 'os/criar', dados: { titulo: 'Parou', ativoId: 'at-emp1', paradaLinha: true, prioridade: 'urgente' } })
    expect(s.ativos.find((a) => a.id === 'at-emp1').status).toBe('parado')
  })
  it('não inicia sem bloquear a energia (LOTO) e não conclui sem tempo, ação e causa', () => {
    let s = como(base(), 'tecnico')
    s = act(s, { type: 'os/criar', dados: { titulo: 'X', ativoId: 'at-emp1', tipo: 'corretiva' }, forcaStatus: 'aberta' })
    const id = s.os[0].id
    expect(validaTransicao(s, id, 'em_execucao', 'tecnico').ok).toBe(false)
    for (const c of s.os[0].checklist.filter((c) => c.tipo === 'seguranca')) s = act(s, { type: 'os/check', id, itemId: c.id, feito: true })
    s = act(s, { type: 'os/transitar', id, para: 'em_execucao' })
    expect(s.os[0].status).toBe('em_execucao')
    expect(s.os[0].apontamentos).toHaveLength(1)
    const v = validaTransicao(s, id, 'aguardando_liberacao', 'tecnico', iso(AGORA))
    expect(v.ok).toBe(false)
    expect(v.motivos.join(' ')).toMatch(/serviço realizado/)
    expect(v.motivos.join(' ')).toMatch(/causa/)
  })
  it('em espera exige motivo e fecha o apontamento; ao voltar, abre outro', () => {
    let s = como(base(), 'tecnico')
    const id = 'seed-open-1'
    expect(validaTransicao(s, id, 'em_espera', 'tecnico').ok).toBe(false)
    s = act(s, { type: 'os/transitar', id, para: 'em_espera', motivoEspera: 'peca' })
    const o = s.os.find((x) => x.id === id)
    expect(o.apontamentos.every((a) => a.fim)).toBe(true)
    expect(o.esperas.at(-1).motivo).toBe('peca')
    s = act(s, { type: 'os/transitar', id, para: 'em_execucao' })
    const o2 = s.os.find((x) => x.id === id)
    expect(o2.esperas.at(-1).fim).toBeTruthy()
    expect(o2.apontamentos.filter((a) => !a.fim)).toHaveLength(1)
  })
  it('liberação exige higiene e assinatura; técnico não libera', () => {
    let s = como(base(), 'gestor')
    const id = 'seed-open-3'
    const pend = pendenciasLiberacao(s.os.find((o) => o.id === id))
    expect(pend.length).toBe(4) // 3 itens de higiene + assinatura
    expect(validaTransicao(como(base(), 'tecnico'), id, 'concluida', 'tecnico').ok).toBe(false)
    for (const c of s.os.find((o) => o.id === id).checklist.filter((c) => c.tipo === 'higiene')) s = act(s, { type: 'os/check', id, itemId: c.id, feito: true })
    s = act(s, { type: 'os/assinar', id, quem: 'solicitante', dataUrl: 'data:image/png;base64,AAAA' })
    s = act(s, { type: 'os/transitar', id, para: 'concluida' })
    const o = s.os.find((x) => x.id === id)
    expect(o.status).toBe('concluida')
    expect(o.parada.fim).toBeTruthy()
    expect(s.ativos.find((a) => a.id === 'at-det1').status).toBe('operando')
  })
  it('peça: baixa o estoque, recusa saldo insuficiente e devolve', () => {
    let s = como(base(), 'tecnico')
    const antes = s.pecas.find((p) => p.id === 'pc-rol6204').qtd
    s = act(s, { type: 'os/peca/usar', id: 'seed-open-1', pecaId: 'pc-rol6204', qtd: 2 })
    expect(s.pecas.find((p) => p.id === 'pc-rol6204').qtd).toBe(antes - 2)
    const s2 = act(s, { type: 'os/peca/usar', id: 'seed-open-1', pecaId: 'pc-ventilador', qtd: 1 })
    expect(s2).toBe(s)
    s = act(s, { type: 'os/peca/devolver', id: 'seed-open-1', pecaId: 'pc-rol6204' })
    expect(s.pecas.find((p) => p.id === 'pc-rol6204').qtd).toBe(antes)
  })
  it('apontamento aberto conta até agora', () => {
    const o = { apontamentos: [{ inicio: iso(AGORA - 90 * 60000), fim: null }, { inicio: iso(AGORA - 5 * 3600000), fim: iso(AGORA - 4 * 3600000) }] }
    expect(tempoApontado(o, AGORA)).toBe(150)
    expect(pendenciasEntrega({ ...o, tipo: 'preventiva', checklist: [], acao: 'ok' })).toEqual([])
  })
})

describe('indicadores', () => {
  const s = base()
  const k = indicadores(s, { agora: AGORA, dias: 30 })
  it('fila: conta abertas, urgentes e atrasadas', () => {
    expect(k.abertas).toBe(s.os.filter((o) => ['solicitada', 'aberta', 'em_execucao', 'em_espera', 'aguardando_liberacao'].includes(o.status)).length)
    expect(k.urgentes).toBeGreaterThanOrEqual(2)
    expect(atrasada(s.os.find((o) => o.id === 'seed-open-4'), s.config, AGORA)).toBe(true)
    expect(prazoOS(s.os.find((o) => o.id === 'seed-open-5'), s.config)).toBeGreaterThan(AGORA)
  })
  it('MTTR, MTBF e disponibilidade ficam em faixas plausíveis', () => {
    expect(k.mttr).toBeGreaterThan(0.5)
    expect(k.mttr).toBeLessThan(6)
    expect(k.disponibilidade).toBeGreaterThan(0.9)
    expect(k.disponibilidade).toBeLessThanOrEqual(1)
    if (k.mtbf != null) expect(k.mtbf).toBeGreaterThan(20)
    expect(k.planejada).toBeGreaterThan(0)
    expect(k.planejada).toBeLessThan(1)
  })
  it('PPM compliance: feitas ≥ no prazo, taxas entre 0 e 1', () => {
    expect(k.ppm.feitas).toBeGreaterThanOrEqual(k.ppm.noPrazo)
    expect(k.ppm.taxa).toBeLessThanOrEqual(1)
    expect(k.ppm.taxaNoPrazo).toBeLessThanOrEqual(k.ppm.taxa)
  })
  it('série semanal tem 8 pontos e soma as concluídas do período', () => {
    const ser = serieSemanal(s, { agora: AGORA, semanas: 8 })
    expect(ser).toHaveLength(8)
    const soma = ser.reduce((t, x) => t + x.corretivas + x.planejadas, 0)
    const direto = indicadores(s, { agora: AGORA, dias: 56 })
    expect(soma).toBe(direto.concluidas - s.os.filter((o) => o.tipo === 'melhoria' && o.concluidaEm).length)
  })
  it('custo por ativo soma mão de obra e peças', () => {
    const r = resumoAtivo(s, 'at-env1', { agora: AGORA, dias: 90 })
    expect(r.custo).toBeCloseTo(r.maoDeObra + r.pecas, 6)
    expect(r.falhas).toBeGreaterThanOrEqual(1)
  })
})

describe('preventivas', () => {
  it('gera OS dos planos vencidos/próximos, sem duplicar', () => {
    const s = base()
    const novas = gerarPreventivas(s, AGORA, 'g1')
    expect(novas.length).toBeGreaterThan(0)
    for (const o of novas) {
      expect(o.tipo).toBe('preventiva')
      expect(o.status).toBe('aberta')
      expect(o.checklist.some((c) => c.tipo === 'seguranca')).toBe(true)
    }
    const s2 = reduce(s, { type: 'plano/gerar', novas })
    expect(s2.seq.os).toBe(s.seq.os + novas.length)
    expect(gerarPreventivas(s2, AGORA, 'g2')).toHaveLength(0)
  })
  it('classifica situação do plano', () => {
    const p = { ativo: true, periodicidadeDias: 30, ultimaExecucao: iso(dia(-35)) }
    expect(situacaoPlano(p, AGORA).chave).toBe('vencido')
    expect(situacaoPlano({ ...p, ultimaExecucao: iso(dia(-25)) }, AGORA).chave).toBe('proximo')
    expect(situacaoPlano({ ...p, ultimaExecucao: iso(dia(-5)) }, AGORA).chave).toBe('em_dia')
  })
  it('concluir a preventiva zera o relógio do plano', () => {
    let s = como(base(), 'gestor')
    const novas = gerarPreventivas(s, AGORA, 'g1')
    s = reduce(s, { type: 'plano/gerar', novas })
    const o = s.os[0]
    expect(o.planoId).toBeTruthy()
    // força a OS direto para "aguardando_liberacao" já validada e conclui
    s = { ...s, os: s.os.map((x) => (x.id === o.id ? { ...x, status: 'aguardando_liberacao', checklist: x.checklist.map((c) => ({ ...c, feito: true })), assinaturas: { tecnico: null, solicitante: { dataUrl: 'x' } } } : x)) }
    s = act(s, { type: 'os/transitar', id: o.id, para: 'concluida' })
    expect(s.planos.find((p) => p.id === o.planoId).ultimaExecucao).toBe(iso(AGORA))
  })
})
