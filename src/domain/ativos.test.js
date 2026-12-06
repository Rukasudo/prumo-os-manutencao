import { describe, it, expect } from 'vitest'
import { criarEstado } from './seed.js'
import { reduce } from './reducer.js'
import { paradaPorMes, horasParada, precisaRepor, sugestaoCompra, valorEstoque } from './kpis.js'
import { gerarPreventivas, gerarPreventivaDoPlano, osAbertaDoPlano } from './preventiva.js'
import { validaAtivo, validaPeca, validaPlano, validaAjuste, parseNum } from '../screens/ativos/regras.js'

const AGORA = Date.parse('2026-12-06T15:00:00Z')
// Estado como o app abre: seed + preventivas geradas automaticamente.
const base = () => { const s = criarEstado(AGORA); return reduce(s, { type: 'plano/gerar', novas: gerarPreventivas(s, AGORA, 'auto') }) }

describe('gerarPreventivaDoPlano', () => {
  it('gera a OS de um plano em dia e não duplica', () => {
    const s = base()
    const emDia = s.planos.find((p) => p.id === 'pl-chl-pres') // 11 dias de 30: fora da antecedência
    expect(osAbertaDoPlano(s, emDia.id)).toBeUndefined()
    const novas = gerarPreventivaDoPlano(s, emDia.id, AGORA, 'x')
    expect(novas).toHaveLength(1)
    expect(novas[0]).toMatchObject({ planoId: emDia.id, tipo: 'preventiva', status: 'aberta', numero: s.seq.os + 1 })
    const s2 = reduce(s, { type: 'plano/gerar', novas })
    expect(osAbertaDoPlano(s2, emDia.id)?.id).toBe(novas[0].id)
    expect(gerarPreventivaDoPlano(s2, emDia.id, AGORA, 'y')).toEqual([])
  })
  it('não gera para plano pausado', () => {
    const s = base()
    const p = { ...s.planos.find((x) => x.id === 'pl-chl-pres'), ativo: false }
    expect(gerarPreventivaDoPlano({ ...s, planos: [p] }, p.id, AGORA, 'z')).toEqual([])
  })
})

describe('paradaPorMes', () => {
  it('soma por mês igual à parada total da janela', () => {
    const s = base()
    const meses = paradaPorMes(s, 'at-env1', { agora: AGORA, meses: 6 })
    expect(meses).toHaveLength(6)
    expect(meses.at(-1).ate).toBe(AGORA)
    const total = s.os.filter((o) => o.ativoId === 'at-env1').reduce((t, o) => t + horasParada(o, meses[0].de, AGORA, AGORA), 0)
    expect(meses.reduce((t, m) => t + m.horas, 0)).toBeCloseTo(total, 6)
    expect(meses.at(-1).horas).toBeGreaterThan(0) // envasadora parada agora
  })
})

describe('estoque', () => {
  it('repor, sugestão de compra e valor', () => {
    expect(precisaRepor({ qtd: 2, minimo: 2 })).toBe(true)
    expect(precisaRepor({ qtd: 3, minimo: 2 })).toBe(false)
    expect(precisaRepor({ qtd: 0, minimo: 0 })).toBe(false)
    expect(sugestaoCompra({ qtd: 0, minimo: 1 })).toBe(2)
    expect(sugestaoCompra({ qtd: 1.5, minimo: 2 })).toBe(2.5)
    expect(sugestaoCompra({ qtd: 9, minimo: 2 })).toBe(0)
    expect(valorEstoque([{ qtd: 2, custo: 10.5 }, { qtd: 0, custo: 99 }])).toBe(21)
  })
})

describe('validações de cadastro', () => {
  const ativos = [{ id: 'a1', tag: 'MIS-001' }]
  it('TAG no formato LLL-000 e única', () => {
    const ok = { tag: 'mis-002', nome: 'X', setorId: 's', criticidade: 'A' }
    expect(validaAtivo(ok, ativos, '2026-12-06')).toEqual({})
    expect(validaAtivo({ ...ok, tag: 'MIS-001' }, ativos, '2026-12-06').tag).toMatch(/já está em uso/)
    expect(validaAtivo({ ...ok, tag: 'MIS-001', id: 'a1' }, ativos, '2026-12-06')).toEqual({})
    expect(validaAtivo({ ...ok, tag: 'MI-01' }, ativos, '2026-12-06').tag).toBeTruthy()
    expect(validaAtivo({ ...ok, instalacao: '2027-01-01' }, ativos, '2026-12-06').instalacao).toBeTruthy()
    expect(Object.keys(validaAtivo({}, ativos, '2026-12-06'))).toEqual(['tag', 'nome', 'setorId', 'criticidade'])
  })
  it('peça com código único e números válidos', () => {
    const pecas = [{ id: 'p1', codigo: 'RL-6204' }]
    expect(validaPeca({ codigo: 'rl-6204', nome: 'a', unidade: 'un', minimo: '1', custo: '2,50', qtd: '0' }, pecas, true).codigo).toBeTruthy()
    expect(validaPeca({ codigo: 'RL-6205', nome: 'a', unidade: 'un', minimo: '1', custo: '2,50', qtd: '0' }, pecas, true)).toEqual({})
    expect(validaPeca({ codigo: 'X', nome: 'a', unidade: 'un', minimo: '-1', custo: '', qtd: '' }, pecas, true)).toHaveProperty('minimo')
  })
  it('ajuste não deixa sair mais que o estoque', () => {
    const p = { qtd: 3, unidade: 'un' }
    expect(validaAjuste(p, 'saida', '4', 'Perda')).toHaveProperty('qtd')
    expect(validaAjuste(p, 'saida', '3', 'Perda')).toEqual({})
    expect(validaAjuste(p, 'entrada', '0', '')).toEqual({ qtd: expect.any(String), motivo: expect.any(String) })
  })
  it('plano exige tarefa e números inteiros', () => {
    const ok = { ativoId: 'a', titulo: 't', periodicidadeDias: '30', duracaoMin: '60', tarefas: ['x'], ultima: '2026-12-01' }
    expect(validaPlano(ok, '2026-12-06')).toEqual({})
    expect(validaPlano({ ...ok, tarefas: [' '], periodicidadeDias: '2,5' }, '2026-12-06')).toEqual({ tarefas: expect.any(String), periodicidadeDias: expect.any(String) })
  })
  it('parseNum aceita vírgula e milhar pt-BR', () => {
    expect(parseNum('1.234,5')).toBe(1234.5)
    expect(parseNum('2.5')).toBe(2.5)
    expect(Number.isNaN(parseNum(''))).toBe(true)
  })
})

describe('statusAtivo', () => {
  it('OS aberta com linha parada manda na situação do ativo', async () => {
    const { statusAtivo } = await import('./kpis.js')
    const s = base()
    const at = (id) => s.ativos.find((a) => a.id === id)
    expect(statusAtivo(s, at('at-env1'))).toBe('manutencao') // em execução com parada aberta
    expect(statusAtivo(s, at('at-det1'))).toBe('parado') // aguardando liberação, parada aberta
    expect(statusAtivo(s, at('at-chl1'))).toBe('operando')
  })
})
