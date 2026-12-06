import { describe, it, expect } from 'vitest'
import { criarEstado } from './seed.js'
import { osParaSapJson, osParaSapCsv } from '../lib/sap.js'

const AGORA = Date.parse('2026-12-01T12:00:00Z')
describe('SAP', () => {
  const s = criarEstado(AGORA)
  it('JSON tem uma ordem por OS, texto curto ≤ 40 e prioridade 1-4', () => {
    const j = JSON.parse(osParaSapJson(s, AGORA))
    expect(j.ordens.length).toBe(s.os.length)
    for (const o of j.ordens) { expect(o.MaintenanceOrderDesc.length).toBeLessThanOrEqual(40); expect(['1', '2', '3', '4']).toContain(o.MaintenancePriority) }
  })
  it('CSV tem cabeçalho + linhas e filtra por ids', () => {
    expect(osParaSapCsv(s, AGORA).split('\r\n').length).toBe(s.os.length + 1)
    expect(osParaSapCsv(s, AGORA, { ids: [s.os[0].id] }).split('\r\n').length).toBe(2)
  })
})
