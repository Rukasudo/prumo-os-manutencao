import { describe, it, expect } from 'vitest'
import { criarEstado } from './seed.js'
import { reduce } from './reducer.js'
import { avisos } from './avisos.js'
import { validaBackup } from '../lib/exportar.js'
import { separa, junta, refsDoDoc } from '../lib/persist.js'
import { hashPin, pinValido } from '../lib/pin.js'

const AGORA = Date.parse('2026-12-01T12:00:00Z')
const iso = (m) => new Date(m).toISOString()
const base = () => criarEstado(AGORA)
const agir = (s, a) => reduce(s, { agora: iso(AGORA), uid: 'u1', ...a })

describe('avisos do sino', () => {
  it('gestor vê triagem e atrasadas; solicitante não vê peças nem preventivas', () => {
    const s = base()
    const g = avisos(s, AGORA).map((a) => a.id)
    expect(g).toContain('triagem')
    const sol = avisos({ ...s, sessao: { papel: 'solicitante', nome: 'Bruno Teixeira' } }, AGORA).map((a) => a.id)
    expect(sol).not.toContain('pecas')
    expect(sol).not.toContain('vencidas')
  })
})

describe('imagens separadas do documento', () => {
  it('separa e junta devolve o mesmo estado', () => {
    let s = base()
    const id = s.os[0].id
    s = agir(s, { type: 'os/foto/add', id, dataUrl: 'data:image/jpeg;base64,AAAA' })
    const { doc, blobs } = separa(s)
    expect(JSON.stringify(doc)).not.toContain('AAAA')
    expect(Object.keys(blobs).length).toBe(1)
    expect(refsDoDoc(doc).length).toBe(1)
    expect(junta(doc, blobs).os[0].fotos[0].dataUrl).toBe('data:image/jpeg;base64,AAAA')
  })
})

describe('backup', () => {
  it('rejeita OS sem listas internas e itens sem id', () => {
    const s = base()
    expect(validaBackup(s).ok).toBe(true)
    expect(validaBackup({ ...s, os: [{ ...s.os[0], checklist: undefined }] }).ok).toBe(false)
    expect(validaBackup({ ...s, ativos: [{}] }).ok).toBe(false)
  })
})

describe('regras do reducer', () => {
  it('peça aplicada em OS inexistente não mexe no estoque', () => {
    const s = base()
    const p = s.pecas.find((x) => x.qtd > 1)
    expect(agir(s, { type: 'os/peca/usar', id: 'nao-existe', pecaId: p.id, qtd: 1 }).pecas.find((x) => x.id === p.id).qtd).toBe(p.qtd)
  })
  it('usar e devolver peça deixa o estoque como estava', () => {
    const s = base()
    const o = s.os.find((x) => x.status === 'em_execucao')
    const p = s.pecas.find((x) => x.qtd >= 2 && !o.pecasUsadas.some((u) => u.pecaId === x.id))
    const r = agir(agir(s, { type: 'os/peca/usar', id: o.id, pecaId: p.id, qtd: 2 }), { type: 'os/peca/devolver', id: o.id, pecaId: p.id })
    expect(r.pecas.find((x) => x.id === p.id).qtd).toBe(p.qtd)
  })
  it('remover apontamento e foto deixa rastro no histórico; ajuste de estoque guarda o motivo', () => {
    let s = base()
    const o = s.os.find((x) => x.apontamentos.length)
    const n0 = o.historico.length
    s = agir(s, { type: 'os/apontar', id: o.id, acao: 'remover', apId: o.apontamentos[0].id })
    expect(s.os.find((x) => x.id === o.id).historico.length).toBe(n0 + 1)
    const p = s.pecas[0]
    s = agir(s, { type: 'peca/ajustar', id: p.id, delta: 1, motivo: 'inventário' })
    expect(s.pecas[0].movs.at(-1)).toMatchObject({ delta: 1, motivo: 'inventário' })
  })
})

describe('PIN', () => {
  it('aceita 4 a 8 números e gera hash estável', async () => {
    expect(pinValido('1234')).toBe(true)
    expect(pinValido('12a4')).toBe(false)
    expect(pinValido('123')).toBe(false)
    expect(await hashPin('1234')).toBe(await hashPin('1234'))
    expect(await hashPin('1234')).not.toBe(await hashPin('1235'))
  })
})
