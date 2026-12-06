// Reducer do Prumo. Puro: o relógio (a.agora, ISO) e os ids (a.uid) chegam na própria ação.
// Regras de negócio que mudam o estado moram aqui; a tela só decide quando chamar.
import {
  STATUS_ABERTOS, podeTransitar, pendenciasEntrega, pendenciasLiberacao, pendenciasInicio,
  CHECK_SEGURANCA_PADRAO, CHECK_HIGIENE_PADRAO, MOTIVOS_ESPERA as MOTIVOS,
} from './model.js'

export const VERSAO_DADOS = 1

const por = (s) => s.sessao?.nome || 'Sistema'
const evento = (s, a, texto, detalhe) => ({ em: a.agora, por: por(s), papel: s.sessao?.papel || 'sistema', evento: texto, ...(detalhe ? { detalhe } : {}) })
const mapOS = (s, id, fn) => ({ ...s, os: s.os.map((o) => (o.id === id ? fn(o) : o)) })
const mapAtivo = (s, id, fn) => ({ ...s, ativos: s.ativos.map((x) => (x.id === id ? fn(x) : x)) })
const fechaApontamentos = (o, agora) => ({ ...o, apontamentos: (o.apontamentos || []).map((p) => (p.fim ? p : { ...p, fim: agora })) })

// Checklist padrão de uma OS: segurança + tarefas do plano (se houver) + higiene e liberação.
export function montaChecklist(tarefas = [], uid, opts = {}) {
  const seg = opts.seguranca === false ? [] : CHECK_SEGURANCA_PADRAO
  const hig = opts.higiene === false ? [] : CHECK_HIGIENE_PADRAO
  let i = 0
  const item = (texto, tipo) => ({ id: `${uid}-c${i++}`, texto, tipo, feito: false })
  return [...seg.map((t) => item(t, 'seguranca')), ...tarefas.map((t) => item(t, 'tarefa')), ...hig.map((t) => item(t, 'higiene'))]
}

// Valida uma transição sem aplicá-la. Devolve { ok, motivos }.
export function validaTransicao(state, id, para, papel, agora = new Date().toISOString(), motivo = null) {
  const o = state.os.find((x) => x.id === id)
  if (!o) return { ok: false, motivos: ['OS não encontrada'] }
  if (!podeTransitar(o.status, para, papel)) return { ok: false, motivos: [`${papel === 'tecnico' ? 'Técnico' : papel === 'solicitante' ? 'Solicitante' : 'Gestor'} não pode mover de "${o.status}" para "${para}"`] }
  if (papel === 'tecnico' && para === 'em_execucao' && o.tecnicoId && state.sessao?.tecnicoId && o.tecnicoId !== state.sessao.tecnicoId) {
    return { ok: false, motivos: ['Esta OS está atribuída a outro técnico'] }
  }
  if (para === 'em_execucao' && o.status === 'aberta') {
    const p = pendenciasInicio(o)
    if (p.length) return { ok: false, motivos: p }
  }
  if (para === 'aberta' && o.status === 'solicitada' && !o.tecnicoId && !o.setorId) return { ok: false, motivos: ['Defina o setor antes de abrir'] }
  if (para === 'em_espera' && !motivo) return { ok: false, motivos: ['Informe o motivo da espera'] }
  if (para === 'aguardando_liberacao') {
    const p = pendenciasEntrega({ ...o, apontamentos: fechaApontamentos(o, agora).apontamentos })
    if (p.length) return { ok: false, motivos: p }
  }
  if (para === 'concluida' && o.status === 'aguardando_liberacao') {
    const p = pendenciasLiberacao(o)
    if (p.length) return { ok: false, motivos: p }
  }
  return { ok: true, motivos: [] }
}

export function reduce(s, a) {
  switch (a.type) {
    // ---------- Ordens de serviço ----------
    case 'os/criar': {
      const d = a.dados
      const n = s.seq.os + 1
      const solicitada = s.sessao?.papel === 'solicitante' && !a.forcaStatus
      const ativo = s.ativos.find((x) => x.id === d.ativoId)
      const o = {
        id: a.uid, numero: n, titulo: d.titulo.trim(), tipo: d.tipo || 'corretiva', prioridade: d.prioridade || 'media',
        status: a.forcaStatus || (solicitada ? 'solicitada' : 'aberta'),
        ativoId: d.ativoId, setorId: d.setorId || ativo?.setorId || null,
        solicitante: d.solicitante || s.sessao?.nome || '', descricao: d.descricao || '', causa: '', acao: '',
        tecnicoId: d.tecnicoId || null, abertaEm: a.agora, prazo: d.prazo || null, iniciadaEm: null, concluidaEm: null,
        parada: d.paradaLinha ? { inicio: d.paradaInicio || a.agora, fim: null } : null,
        planoId: d.planoId || null,
        apontamentos: [], esperas: [], pecasUsadas: [], fotos: d.fotos || [], comentarios: [],
        checklist: d.checklist || montaChecklist([], a.uid),
        assinaturas: { tecnico: null, solicitante: null },
        historico: [evento(s, a, solicitada ? 'Chamado aberto' : 'OS criada', d.paradaLinha ? 'Linha parada' : undefined)],
      }
      let ns = { ...s, os: [o, ...s.os], seq: { ...s.seq, os: n } }
      if (d.paradaLinha && ativo) ns = mapAtivo(ns, ativo.id, (x) => ({ ...x, status: 'parado' }))
      return ns
    }
    case 'os/atualizar': {
      const ch = Object.keys(a.patch).filter((k) => !['comentarios', 'historico'].includes(k))
      return mapOS(s, a.id, (o) => ({ ...o, ...a.patch, historico: [...o.historico, evento(s, a, 'OS editada', ch.join(', '))] }))
    }
    case 'os/atribuir': {
      const t = s.tecnicos.find((x) => x.id === a.tecnicoId)
      return mapOS(s, a.id, (o) => ({ ...o, tecnicoId: a.tecnicoId || null, historico: [...o.historico, evento(s, a, a.tecnicoId ? 'Atribuída' : 'Atribuição removida', t?.nome)] }))
    }
    case 'os/transitar': {
      const v = validaTransicao(s, a.id, a.para, s.sessao?.papel, a.agora, a.motivoEspera)
      if (!v.ok) return s
      const o0 = s.os.find((x) => x.id === a.id)
      let ns = mapOS(s, a.id, (o) => {
        let n = { ...o, status: a.para }
        if (a.para === 'em_execucao') {
          n.iniciadaEm = o.iniciadaEm || a.agora
          if (!n.tecnicoId && s.sessao?.tecnicoId) n.tecnicoId = s.sessao.tecnicoId
          if (n.tecnicoId && !(o.apontamentos || []).some((p) => !p.fim)) n.apontamentos = [...(o.apontamentos || []), { id: `${a.uid}-t`, tecnicoId: n.tecnicoId, inicio: a.agora, fim: null }]
        } else if (o.status === 'em_execucao') {
          n = fechaApontamentos(n, a.agora)
        }
        if (o.status === 'em_espera') n.esperas = (o.esperas || []).map((e) => (e.fim ? e : { ...e, fim: a.agora }))
        if (a.para === 'em_espera') n.esperas = [...(o.esperas || []), { motivo: a.motivoEspera, inicio: a.agora, fim: null }]
        if (a.para === 'concluida') {
          n.concluidaEm = a.agora
          if (n.parada && !n.parada.fim) n.parada = { ...n.parada, fim: a.agora }
        }
        if (a.para === 'em_execucao' && o.status === 'concluida') { n.concluidaEm = null; if (n.parada?.fim) n.parada = { ...n.parada, fim: null } }
        if (a.para === 'cancelada' && n.parada && !n.parada.fim) n.parada = { ...n.parada, fim: a.agora }
        if (a.para === 'cancelada' && o.status === 'em_espera') n.esperas = (n.esperas || []).map((e) => (e.fim ? e : { ...e, fim: a.agora }))
        n.historico = [...o.historico, evento(s, a, `Status: ${o.status} → ${a.para}`, a.motivoEspera ? MOTIVOS[a.motivoEspera] : a.motivo)]
        return n
      })
      const o = ns.os.find((x) => x.id === a.id)
      // Reflexo no ativo: parado/manutenção enquanto a linha está parada, volta a operar ao concluir.
      if (o0.ativoId) {
        if (a.para === 'em_execucao' && o.parada && !o.parada.fim) ns = mapAtivo(ns, o0.ativoId, (x) => ({ ...x, status: 'manutencao' }))
        if (['concluida', 'cancelada'].includes(a.para) && o0.parada) {
          const outraAberta = ns.os.some((x) => x.id !== o.id && x.ativoId === o0.ativoId && x.parada && !x.parada.fim && STATUS_ABERTOS.includes(x.status))
          if (!outraAberta) ns = mapAtivo(ns, o0.ativoId, (x) => ({ ...x, status: 'operando' }))
        }
        if (a.para === 'em_espera' && o.parada && !o.parada.fim) ns = mapAtivo(ns, o0.ativoId, (x) => ({ ...x, status: 'parado' }))
      }
      // Preventiva concluída zera o relógio do plano.
      if (a.para === 'concluida' && o.planoId) {
        const anterior = ns.planos.find((p) => p.id === o.planoId)?.ultimaExecucao ?? null
        ns = { ...ns, planos: ns.planos.map((p) => (p.id === o.planoId ? { ...p, ultimaExecucao: a.agora } : p)), os: ns.os.map((x) => (x.id === o.id ? { ...x, execAnteriorPlano: anterior } : x)) }
      }
      // Reabrir uma preventiva já concluída devolve ao plano a data da execução anterior.
      if (a.para === 'em_execucao' && o0.status === 'concluida' && o.planoId && o.execAnteriorPlano) {
        ns = { ...ns, planos: ns.planos.map((p) => (p.id === o.planoId ? { ...p, ultimaExecucao: o.execAnteriorPlano } : p)) }
      }
      return ns
    }
    case 'os/check':
      return mapOS(s, a.id, (o) => ({
        ...o,
        checklist: o.checklist.map((c) => (c.id === a.itemId ? { ...c, feito: a.feito, feitoPor: a.feito ? por(s) : null, feitoEm: a.feito ? a.agora : null } : c)),
        historico: [...o.historico, evento(s, a, a.feito ? 'Item marcado' : 'Item desmarcado', o.checklist.find((c) => c.id === a.itemId)?.texto)],
      }))
    case 'os/addCheck':
      return mapOS(s, a.id, (o) => ({ ...o, checklist: [...o.checklist, { id: a.uid, texto: a.texto.trim(), tipo: a.tipo || 'tarefa', feito: false }] }))
    case 'os/removeCheck':
      return mapOS(s, a.id, (o) => ({ ...o, checklist: o.checklist.filter((c) => c.id !== a.itemId), historico: [...o.historico, evento(s, a, 'Item removido do checklist', o.checklist.find((c) => c.id === a.itemId)?.texto)] }))
    case 'os/apontar': {
      const o0 = s.os.find((x) => x.id === a.id)
      if (!o0) return s
      if (a.acao === 'iniciar') {
        if ((o0.apontamentos || []).some((p) => !p.fim) || o0.status !== 'em_execucao') return s
        const tid = a.tecnicoId || o0.tecnicoId || s.sessao?.tecnicoId
        if (!tid) return s
        return mapOS(s, a.id, (o) => ({ ...o, apontamentos: [...o.apontamentos, { id: a.uid, tecnicoId: tid, inicio: a.agora, fim: null }] }))
      }
      if (a.acao === 'parar') return mapOS(s, a.id, (o) => fechaApontamentos(o, a.agora))
      if (a.acao === 'manual') {
        // Lançamento manual (esquecimento de apontar): início e fim em ISO, fim > início.
        if (!(Date.parse(a.fim) > Date.parse(a.inicio))) return s
        return mapOS(s, a.id, (o) => ({ ...o, apontamentos: [...o.apontamentos, { id: a.uid, tecnicoId: a.tecnicoId || o.tecnicoId, inicio: a.inicio, fim: a.fim, manual: true }], historico: [...o.historico, evento(s, a, 'Tempo lançado manualmente')] }))
      }
      if (a.acao === 'remover') return mapOS(s, a.id, (o) => ({ ...o, apontamentos: o.apontamentos.filter((p) => p.id !== a.apId), historico: [...o.historico, evento(s, a, 'Apontamento removido')] }))
      return s
    }
    case 'os/peca/usar': {
      const p = s.pecas.find((x) => x.id === a.pecaId)
      if (!p || !(a.qtd > 0) || p.qtd < a.qtd || !s.os.some((x) => x.id === a.id)) return s
      const ns = { ...s, pecas: s.pecas.map((x) => (x.id === p.id ? { ...x, qtd: +(x.qtd - a.qtd).toFixed(3) } : x)) }
      return mapOS(ns, a.id, (o) => {
        const ja = o.pecasUsadas.find((u) => u.pecaId === p.id)
        const usadas = ja ? o.pecasUsadas.map((u) => (u.pecaId === p.id ? { ...u, qtd: +(u.qtd + a.qtd).toFixed(3) } : u)) : [...o.pecasUsadas, { pecaId: p.id, qtd: a.qtd, custoUnit: p.custo }]
        return { ...o, pecasUsadas: usadas, historico: [...o.historico, evento(s, a, 'Peça aplicada', `${a.qtd} ${p.unidade} · ${p.nome}`)] }
      })
    }
    case 'os/peca/devolver': {
      const o = s.os.find((x) => x.id === a.id)
      const u = o?.pecasUsadas.find((x) => x.pecaId === a.pecaId)
      if (!u) return s
      const ns = { ...s, pecas: s.pecas.map((x) => (x.id === u.pecaId ? { ...x, qtd: +(x.qtd + u.qtd).toFixed(3) } : x)) }
      return mapOS(ns, a.id, (oo) => ({ ...oo, pecasUsadas: oo.pecasUsadas.filter((x) => x.pecaId !== a.pecaId), historico: [...oo.historico, evento(s, a, 'Peça devolvida ao estoque')] }))
    }
    case 'os/foto/add':
      return mapOS(s, a.id, (o) => ({ ...o, fotos: [...o.fotos, { id: a.uid, dataUrl: a.dataUrl, legenda: a.legenda || '', em: a.agora, por: por(s) }] }))
    case 'os/foto/remover':
      return mapOS(s, a.id, (o) => ({ ...o, fotos: o.fotos.filter((f) => f.id !== a.fotoId), historico: [...o.historico, evento(s, a, 'Foto removida')] }))
    case 'os/assinar':
      return mapOS(s, a.id, (o) => ({
        ...o, assinaturas: { ...o.assinaturas, [a.quem]: a.dataUrl ? { dataUrl: a.dataUrl, nome: por(s), em: a.agora } : null },
        historico: [...o.historico, evento(s, a, a.dataUrl ? `Assinatura (${a.quem})` : `Assinatura removida (${a.quem})`)],
      }))
    case 'os/comentar':
      return mapOS(s, a.id, (o) => ({ ...o, comentarios: [...o.comentarios, { id: a.uid, em: a.agora, por: por(s), papel: s.sessao?.papel, texto: a.texto.trim() }] }))
    // ---------- Ativos ----------
    case 'ativo/salvar': {
      const d = a.dados
      if (d.id) return mapAtivo(s, d.id, (x) => ({ ...x, ...d }))
      return { ...s, ativos: [...s.ativos, { status: 'operando', ...d, id: a.uid }] }
    }
    case 'ativo/remover':
      return s.os.some((o) => o.ativoId === a.id) ? s : { ...s, ativos: s.ativos.filter((x) => x.id !== a.id), planos: s.planos.filter((p) => p.ativoId !== a.id) }
    // ---------- Peças ----------
    case 'peca/salvar': {
      const d = a.dados
      if (d.id) return { ...s, pecas: s.pecas.map((x) => (x.id === d.id ? { ...x, ...d } : x)) }
      return { ...s, pecas: [...s.pecas, { ...d, id: a.uid }] }
    }
    case 'peca/ajustar': // entrada (+) ou saída (-) manual de estoque
      return { ...s, pecas: s.pecas.map((x) => (x.id === a.id ? { ...x, qtd: Math.max(0, +(x.qtd + a.delta).toFixed(3)), movs: [...(x.movs || []).slice(-49), { em: a.agora, por: por(s), delta: a.delta, motivo: a.motivo || '' }] } : x)) }
    case 'peca/remover':
      return s.os.some((o) => o.pecasUsadas.some((u) => u.pecaId === a.id)) ? s : { ...s, pecas: s.pecas.filter((x) => x.id !== a.id) }
    // ---------- Planos preventivos ----------
    case 'plano/salvar': {
      const d = a.dados
      if (d.id) return { ...s, planos: s.planos.map((p) => (p.id === d.id ? { ...p, ...d } : p)) }
      return { ...s, planos: [...s.planos, { ativo: true, ultimaExecucao: a.agora, ...d, id: a.uid }] }
    }
    case 'plano/remover':
      return { ...s, planos: s.planos.filter((p) => p.id !== a.id) }
    case 'plano/gerar': // OS já montadas por preventiva.js (puro); aqui só entram no estado
      return a.novas.length ? { ...s, os: [...a.novas, ...s.os], seq: { ...s.seq, os: s.seq.os + a.novas.length } } : s
    // ---------- Cadastros e configuração ----------
    case 'tecnico/salvar': {
      const d = a.dados
      if (d.id) return { ...s, tecnicos: s.tecnicos.map((t) => (t.id === d.id ? { ...t, ...d } : t)) }
      return { ...s, tecnicos: [...s.tecnicos, { ativo: true, ...d, id: a.uid }] }
    }
    case 'setor/salvar': {
      const d = a.dados
      if (d.id) return { ...s, setores: s.setores.map((t) => (t.id === d.id ? { ...t, ...d } : t)) }
      return { ...s, setores: [...s.setores, { ...d, id: a.uid }] }
    }
    case 'config/set':
      return { ...s, config: { ...s.config, ...a.patch } }
    case 'sessao/set':
      return { ...s, sessao: { ...s.sessao, ...a.patch } }
    case 'dados/substituir':
      return a.estado
    default:
      return s
  }
}
