import { describe, it, expect } from 'vitest'
import { criarEstado } from './seed.js'
import { achado, quadroTurno, filaCritica, comparativo, tomDelta, resumoTecnicos, pecasNoMinimo, atrasada } from './kpis.js'
import { osParaCsv, validaBackup, COLUNAS_CSV } from '../lib/exportar.js'

const AGORA = Date.parse('2026-12-06T15:00:00Z')
const H = 3600000
const base = () => criarEstado(AGORA)

describe('achado', () => {
  it('lista os equipamentos parados do mais antigo ao mais novo e conta urgentes, atrasadas e triagem', () => {
    const s = base()
    const a = achado(s, { agora: AGORA })
    expect(a.paradas.map((p) => p.ativo.tag)).toEqual(['DET-001', 'ENV-001'])
    expect(a.paradas[0].minutos).toBeCloseTo(300, 5)
    expect(a.paradas[1].minutos).toBeCloseTo(192, 5)
    expect(a.urgentes).toBe(2)
    expect(a.triagem).toBe(2)
    expect(a.atrasadas).toBe(s.os.filter((o) => atrasada(o, s.config, AGORA)).length)
  })
  it('sem nada aberto devolve zeros', () => {
    const s = { ...base(), os: [] }
    expect(achado(s, { agora: AGORA })).toEqual({ paradas: [], urgentes: 0, atrasadas: 0, triagem: 0 })
  })
})

describe('quadroTurno', () => {
  it('põe quem está em OS urgente primeiro, com o tempo do apontamento aberto, e os livres no fim', () => {
    const q = quadroTurno(base(), { agora: AGORA })
    expect(q).toHaveLength(6)
    expect(q[0].tecnico.id).toBe('tc-rafael')
    expect(q[0].atual.os.id).toBe('seed-open-1')
    expect(q[0].atual.minutos).toBeCloseTo(132, 5)
    const livres = q.filter((l) => !l.atual && !l.naFila).map((l) => l.tecnico.id)
    expect(livres.sort()).toEqual(['tc-diego', 'tc-paulo'])
    expect(q.slice(-2).every((l) => !l.atual && !l.naFila)).toBe(true)
    // a OS aguardando liberação não está na fila da técnica (depende da qualidade)
    expect(q.find((l) => l.tecnico.id === 'tc-luciana').proximas.map((o) => o.id)).toEqual(['seed-open-8'])
  })
  it('ignora técnico desativado', () => {
    const s = base()
    s.tecnicos = s.tecnicos.map((t) => (t.id === 'tc-paulo' ? { ...t, ativo: false } : t))
    expect(quadroTurno(s, { agora: AGORA }).some((l) => l.tecnico.id === 'tc-paulo')).toBe(false)
  })
})

describe('filaCritica', () => {
  it('urgentes e atrasadas vêm antes e o total conta todas as abertas', () => {
    const s = base()
    const f = filaCritica(s, { agora: AGORA, limite: 6 })
    expect(f.linhas).toHaveLength(6)
    expect(f.total).toBe(s.os.filter((o) => ['solicitada', 'aberta', 'em_execucao', 'em_espera', 'aguardando_liberacao'].includes(o.status)).length)
    const pesos = f.linhas.map((l) => (l.os.prioridade === 'urgente' || l.atrasada ? 0 : 1))
    expect([...pesos].sort()).toEqual(pesos)
    expect(f.linhas[0].os.prioridade).toBe('urgente')
  })
})

describe('comparativo e tomDelta', () => {
  it('calcula a janela anterior deslocada 30 dias', () => {
    const c = comparativo(base(), { agora: AGORA })
    expect(c.anterior.ate).toBe(AGORA - 30 * 24 * H)
    expect(c.atual.de).toBe(c.anterior.ate)
  })
  it('a cor diz bom ou ruim, não subiu ou desceu; zero é neutro', () => {
    expect(tomDelta(0.5, 'alta')).toBe('bom')
    expect(tomDelta(0.5, 'baixa')).toBe('ruim')
    expect(tomDelta(-0.5, 'baixa')).toBe('bom')
    expect(tomDelta(0, 'alta')).toBe('neutro')
    expect(tomDelta(null, 'alta')).toBe('neutro')
  })
})

describe('resumoTecnicos e peças', () => {
  it('conta OS abertas por técnico e horas só dentro da janela', () => {
    const r = resumoTecnicos(base(), { agora: AGORA })
    expect(r['tc-diego'].abertas).toBe(0)
    expect(r['tc-rafael'].abertas).toBeGreaterThanOrEqual(1)
    expect(r['tc-rafael'].horas).toBeGreaterThan(2.2 - 1e-9)
    for (const v of Object.values(r)) expect(v.horas).toBeGreaterThanOrEqual(0)
  })
  it('peças no mínimo usam a mesma regra do menu (qtd ≤ mínimo)', () => {
    const s = base()
    expect(pecasNoMinimo(s).length).toBe(s.pecas.filter((p) => p.qtd <= p.minimo).length)
    expect(pecasNoMinimo(s)[0].id).toBe('pc-ventilador')
  })
})

describe('CSV das OS', () => {
  it('tem BOM, ponto e vírgula, uma linha por OS e custo que fecha', () => {
    const s = base()
    const csv = osParaCsv(s, AGORA)
    expect(csv.charCodeAt(0)).toBe(0xfeff)
    const linhas = csv.slice(1).trim().split('\r\n')
    expect(linhas).toHaveLength(s.os.length + 1)
    expect(linhas[0].split(';')).toEqual(COLUNAS_CSV)
    const i = COLUNAS_CSV.indexOf.bind(COLUNAS_CSV)
    for (const l of linhas.slice(1)) {
      const c = l.split(';')
      if (c.length !== COLUNAS_CSV.length) continue // causa/ação com ';' vêm entre aspas
      const n = (x) => Number(x.replace(',', '.'))
      expect(n(c[i('Custo total (R$)')])).toBeCloseTo(n(c[i('Mão de obra (R$)')]) + n(c[i('Peças (R$)')]), 2)
      expect(c[i('Aberta em')]).toMatch(/^\d{4}-\d{2}-\d{2}T/)
    }
  })
  it('escapa aspas e neutraliza fórmula', () => {
    const s = base()
    s.os = [{ ...s.os[0], titulo: '=HYPERLINK("x")', acao: 'troca; teste' }]
    const linha = osParaCsv(s, AGORA).split('\r\n')[1]
    expect(linha).toContain(`"'=HYPERLINK(""x"")"`)
    expect(linha).toContain('"troca; teste"')
  })
})

describe('validaBackup', () => {
  it('aceita o próprio estado e resume o que entra', () => {
    const s = base()
    const v = validaBackup(JSON.parse(JSON.stringify(s)))
    expect(v.ok).toBe(true)
    expect(v.resumo.os).toBe(s.os.length)
    expect(v.resumo.empresa).toBe('Vale Verde Alimentos')
  })
  it('recusa versão errada, listas faltando e lixo', () => {
    expect(validaBackup(null).ok).toBe(false)
    expect(validaBackup([]).ok).toBe(false)
    const s = JSON.parse(JSON.stringify(base()))
    expect(validaBackup({ ...s, v: 2 }).erros[0]).toMatch(/versão/i)
    const { os, ...semOs } = s
    expect(validaBackup(semOs).erros).toContain('Falta a lista "os".')
    expect(validaBackup({ ...s, os: [{ id: 1 }] }).ok).toBe(false)
  })
})
