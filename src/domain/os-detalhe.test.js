import { describe, it, expect } from 'vitest'
import { criarEstado } from './seed.js'
import {
  acoesOS, ehDoSolicitante, nomeSolicitante, minutosEntre, custoOS, validaLancamento, validaUsoPeca,
  dimensoesFoto, textoEvento, linhaDoTempo,
} from './model.js'

const AGORA = Date.parse('2026-12-06T15:00:00Z')
const H = 3600000
const s = criarEstado(AGORA)
const os = (id) => s.os.find((o) => o.id === id)

describe('detalhe da OS: quem é dono do chamado', () => {
  it('compara só o nome, sem o setor', () => {
    expect(nomeSolicitante('Bruno Teixeira · Produção')).toBe('Bruno Teixeira')
    expect(ehDoSolicitante(os('seed-open-1'), 'Bruno Teixeira')).toBe(true)
    expect(ehDoSolicitante(os('seed-open-1'), 'Camila Rocha')).toBe(false)
    expect(ehDoSolicitante(os('seed-open-1'), '')).toBe(false)
  })
})

describe('detalhe da OS: ações por perfil', () => {
  const ids = (o, p, dono) => acoesOS(o, p, dono).map((a) => a.id)
  it('gestor faz triagem e cancela; técnico não age em chamado', () => {
    expect(ids(os('seed-open-6'), 'gestor')).toEqual(['triar', 'cancelar'])
    expect(ids(os('seed-open-6'), 'tecnico')).toEqual([])
  })
  it('solicitante só age no próprio chamado', () => {
    expect(ids(os('seed-open-6'), 'solicitante', true)).toEqual(['cancelar'])
    expect(ids(os('seed-open-6'), 'solicitante', false)).toEqual([])
    expect(ids(os('seed-open-3'), 'solicitante', true)).toEqual(['liberar', 'devolver'])
  })
  it('técnico: iniciar, entregar, esperar; não libera nem encerra', () => {
    expect(ids(os('seed-open-4'), 'tecnico')).toEqual(['iniciar'])
    expect(ids(os('seed-open-1'), 'tecnico')).toEqual(['entregar', 'esperar'])
    expect(ids(os('seed-open-3'), 'tecnico')).toEqual([])
    expect(ids({ status: 'concluida' }, 'tecnico')).toEqual([])
    expect(ids({ status: 'concluida' }, 'gestor')).toEqual(['encerrar', 'reabrir'])
    expect(ids({ status: 'encerrada' }, 'gestor')).toEqual([])
  })
})

describe('detalhe da OS: tempo e custo', () => {
  it('minutos entre instantes, com fim aberto até agora', () => {
    expect(minutosEntre(new Date(AGORA - 190 * 60000).toISOString(), null, AGORA)).toBe(190)
    expect(minutosEntre('x', null, AGORA)).toBe(0)
  })
  it('custo: mão de obra × tarifa + peças, total somado das parcelas', () => {
    const o = { apontamentos: [{ inicio: new Date(AGORA - 90 * 60000).toISOString(), fim: new Date(AGORA).toISOString() }], pecasUsadas: [{ qtd: 2, custoUnit: 48.9 }, { qtd: 1.5, custoUnit: 74 }] }
    const c = custoOS(o, 72, AGORA)
    expect(c.minutos).toBe(90)
    expect(c.maoDeObra).toBe(108)
    expect(c.pecas).toBe(208.8)
    expect(c.total).toBe(316.8)
  })
  it('valida lançamento manual', () => {
    expect(validaLancamento(AGORA - H, AGORA - 2 * H, AGORA)).toMatch(/depois do início/)
    expect(validaLancamento(AGORA, AGORA + 2 * H, AGORA)).toMatch(/futuro/)
    expect(validaLancamento(AGORA - 20 * H, AGORA, AGORA)).toMatch(/16 h/)
    expect(validaLancamento(NaN, AGORA, AGORA)).toMatch(/Informe/)
    expect(validaLancamento(AGORA - 2 * H, AGORA - H, AGORA)).toBeNull()
  })
})

describe('detalhe da OS: peças e fotos', () => {
  const rol = { qtd: 14, unidade: 'un' }
  const oleo = { qtd: 2.5, unidade: 'L' }
  it('valida saldo e quantidade', () => {
    expect(validaUsoPeca(null, 1)).toMatch(/Escolha/)
    expect(validaUsoPeca(rol, 0)).toMatch(/maior que zero/)
    expect(validaUsoPeca(rol, 1.5)).toMatch(/inteiro/)
    expect(validaUsoPeca(rol, 15)).toBe('Saldo insuficiente: 14 un em estoque')
    expect(validaUsoPeca(oleo, 3)).toBe('Saldo insuficiente: 2,5 L em estoque')
    expect(validaUsoPeca(oleo, 1.5)).toBeNull()
  })
  it('redimensiona para no máximo 1024 px sem ampliar', () => {
    expect(dimensoesFoto(4032, 3024)).toEqual({ w: 1024, h: 768 })
    expect(dimensoesFoto(3000, 4000)).toEqual({ w: 768, h: 1024 })
    expect(dimensoesFoto(800, 600)).toEqual({ w: 800, h: 600 })
    expect(dimensoesFoto(0, 600)).toEqual({ w: 0, h: 0 })
  })
})

describe('detalhe da OS: histórico', () => {
  it('traduz status, assinaturas e campos', () => {
    expect(textoEvento({ evento: 'Status: em_execucao → aguardando_liberacao' }).evento).toBe('Status: Em execução → Aguardando liberação')
    expect(textoEvento({ evento: 'Assinatura (solicitante)' }).evento).toBe('Assinatura de liberação')
    expect(textoEvento({ evento: 'OS editada', detalhe: 'causa, acao' }).detalhe).toBe('causa, serviço realizado')
  })
  it('junta comentários e eventos, mais recente primeiro', () => {
    const o = {
      historico: [{ em: '2026-12-06T10:00:00Z', por: 'A', evento: 'OS criada' }, { em: '2026-12-06T12:00:00Z', por: 'B', evento: 'Atribuída' }],
      comentarios: [{ id: 'c1', em: '2026-12-06T11:00:00Z', por: 'C', texto: 'Peça pedida' }],
    }
    expect(linhaDoTempo(o).map((x) => x.evento)).toEqual(['Atribuída', 'Comentário', 'OS criada'])
  })
})
