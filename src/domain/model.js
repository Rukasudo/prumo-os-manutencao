// Modelo de domínio do Prumo: constantes, máquina de estados da OS e permissões por perfil.
// Tudo aqui é puro (sem React, sem relógio global): o "agora" entra por parâmetro, o que deixa os testes exatos.

export const PAPEIS = {
  gestor: { nome: 'Gestor de manutenção', curto: 'Gestor' },
  tecnico: { nome: 'Técnico', curto: 'Técnico' },
  solicitante: { nome: 'Solicitante (produção)', curto: 'Solicitante' },
}

export const TIPOS = {
  corretiva: 'Corretiva',
  preventiva: 'Preventiva',
  inspecao: 'Inspeção',
  melhoria: 'Melhoria',
}

// Ordem = gravidade. Prazo de resposta e de solução em horas corridas (configurável em Configurações).
export const PRIORIDADES = {
  urgente: { nome: 'Urgente', ordem: 0, ajuda: 'Linha parada ou risco à segurança / ao alimento' },
  alta: { nome: 'Alta', ordem: 1, ajuda: 'Perda de produção ou ativo crítico degradado' },
  media: { nome: 'Média', ordem: 2, ajuda: 'Pode esperar o próximo planejamento' },
  baixa: { nome: 'Baixa', ordem: 3, ajuda: 'Conforto, ajuste ou melhoria' },
}

export const SLA_PADRAO = {
  urgente: { respostaH: 1, solucaoH: 8 },
  alta: { respostaH: 4, solucaoH: 24 },
  media: { respostaH: 24, solucaoH: 120 },
  baixa: { respostaH: 72, solucaoH: 336 },
}

export const STATUS = {
  solicitada: { nome: 'Solicitada', ajuda: 'Aguardando triagem do gestor' },
  aberta: { nome: 'Aberta', ajuda: 'Planejada, aguardando execução' },
  em_execucao: { nome: 'Em execução', ajuda: 'Técnico trabalhando' },
  em_espera: { nome: 'Em espera', ajuda: 'Parada com motivo: peça, liberação da produção ou terceiro' },
  aguardando_liberacao: { nome: 'Aguardando liberação', ajuda: 'Serviço feito; falta a liberação higiênica e a assinatura' },
  concluida: { nome: 'Concluída', ajuda: 'Equipamento liberado para produzir; aguardando validação de custos' },
  encerrada: { nome: 'Encerrada', ajuda: 'Custos conferidos e fechada' },
  cancelada: { nome: 'Cancelada', ajuda: 'Não será executada' },
}

export const MOTIVOS_ESPERA = {
  peca: 'Aguardando peça',
  producao: 'Aguardando liberação da produção',
  terceiro: 'Aguardando serviço de terceiro',
  outro: 'Outro motivo',
}

export const STATUS_ABERTOS = ['solicitada', 'aberta', 'em_execucao', 'em_espera', 'aguardando_liberacao']
export const STATUS_FINAIS = ['concluida', 'encerrada', 'cancelada']

// Transições permitidas e quem pode fazê-las. As regras de conteúdo (checklist, tempo, assinatura) ficam
// em pendenciasInicio / pendenciasEntrega / pendenciasLiberacao e são aplicadas por validaTransicao().
export const TRANSICOES = {
  solicitada: { aberta: ['gestor'], cancelada: ['gestor', 'solicitante'] },
  aberta: { em_execucao: ['gestor', 'tecnico'], cancelada: ['gestor'] },
  em_execucao: { em_espera: ['gestor', 'tecnico'], aberta: ['gestor', 'tecnico'], aguardando_liberacao: ['gestor', 'tecnico'] },
  em_espera: { em_execucao: ['gestor', 'tecnico'], cancelada: ['gestor'] },
  aguardando_liberacao: { concluida: ['gestor', 'solicitante'], em_execucao: ['gestor', 'solicitante'] },
  concluida: { encerrada: ['gestor'], em_execucao: ['gestor'] },
  encerrada: {},
  cancelada: {},
}

export const CRITICIDADES = {
  A: { nome: 'A · Crítico', ajuda: 'Se parar, para a linha ou compromete a segurança do alimento' },
  B: { nome: 'B · Importante', ajuda: 'Perda de capacidade, existe contorno' },
  C: { nome: 'C · Apoio', ajuda: 'Parada não afeta a produção no curto prazo' },
}

export const STATUS_ATIVO = {
  operando: 'Operando',
  parado: 'Parado',
  manutencao: 'Em manutenção',
}

// Tipos de item de checklist. "seguranca" e "higiene" bloqueiam a conclusão enquanto não forem marcados.
export const TIPOS_CHECK = {
  seguranca: 'Segurança',
  tarefa: 'Tarefa',
  higiene: 'Higiene e liberação',
}

export const CHECK_SEGURANCA_PADRAO = [
  'Energia bloqueada e etiquetada (LOTO) antes de intervir',
  'Ausência de tensão / pressão residual confirmada',
]
export const CHECK_HIGIENE_PADRAO = [
  'Ferramentas e peças contadas na saída (controle de corpo estranho)',
  'Área limpa e higienizada após o serviço',
  'Linha liberada pela qualidade para voltar a produzir',
]

export const temPapel = (papel, lista) => lista.includes(papel)

export const podeTransitar = (de, para, papel) => !!TRANSICOES[de]?.[para]?.includes(papel)

// Para entregar o serviço (em execução → aguardando liberação): tarefas feitas, ação descrita, tempo apontado.
export function pendenciasEntrega(os) {
  const out = []
  const tarefas = (os.checklist || []).filter((c) => c.tipo === 'tarefa' && !c.feito)
  if (tarefas.length) out.push(`${tarefas.length} ${tarefas.length === 1 ? 'tarefa' : 'tarefas'} do checklist sem marcar`)
  if (!String(os.acao || '').trim()) out.push('Descreva o serviço realizado')
  if (tempoApontado(os) <= 0) out.push('Aponte o tempo trabalhado')
  if (os.tipo === 'corretiva' && !String(os.causa || '').trim()) out.push('Informe a causa da falha')
  return out
}

// Para liberar o equipamento (aguardando liberação → concluída): higiene e liberação marcadas + assinatura de quem libera.
export function pendenciasLiberacao(os) {
  const out = (os.checklist || []).filter((c) => c.tipo === 'higiene' && !c.feito).map((c) => `Liberação: ${c.texto}`)
  if (!os.assinaturas?.solicitante) out.push('Falta a assinatura de quem libera o equipamento (produção ou qualidade)')
  return out
}

// Antes de iniciar: itens de segurança precisam estar marcados (bloqueio e etiquetagem antes de mexer).
export function pendenciasInicio(os) {
  return (os.checklist || []).filter((c) => c.tipo === 'seguranca' && !c.feito).map((c) => `Segurança: ${c.texto}`)
}

// Minutos apontados. Um apontamento aberto (sem fim) conta até "agora".
export function tempoApontado(os, agora = Date.now()) {
  let total = 0
  for (const a of os.apontamentos || []) {
    const ini = Date.parse(a.inicio)
    const fim = a.fim ? Date.parse(a.fim) : agora
    if (Number.isFinite(ini) && Number.isFinite(fim) && fim > ini) total += (fim - ini) / 60000
  }
  return Math.round(total)
}

export const custoPecas = (os) => (os.pecasUsadas || []).reduce((s, p) => s + p.qtd * p.custoUnit, 0)

// Custo de mão de obra pela tarifa horária configurada (R$/h por técnico-hora).
export const custoMaoDeObra = (os, tarifaHora, agora) => (tempoApontado(os, agora) / 60) * tarifaHora

export const numeroOS = (n) => `OS-${String(n).padStart(4, '0')}`

// ---------- Detalhe da OS (tela OrdemDetalhe) ----------

// "Bruno Teixeira · Produção" → "Bruno Teixeira". A OS é do solicitante quando o nome da sessão bate.
export const nomeSolicitante = (s = '') => String(s).split(' · ')[0].trim()
export const ehDoSolicitante = (os, nome) => !!String(nome || '').trim() && nomeSolicitante(os.solicitante) === String(nome).trim()

// Ações da barra principal por status. Só entram as que o perfil pode fazer; o solicitante só age nas próprias.
// "dialogo" diz o que perguntar antes (triagem, motivo da espera, motivo de cancelar/reabrir/devolver).
const ACOES_OS = {
  solicitada: [
    { id: 'triar', para: 'aberta', rotulo: 'Aceitar e abrir', primaria: true, dialogo: 'triagem' },
    { id: 'cancelar', para: 'cancelada', rotulo: 'Cancelar chamado', perigo: true, dialogo: 'motivo' },
  ],
  aberta: [
    { id: 'iniciar', para: 'em_execucao', rotulo: 'Iniciar serviço', primaria: true },
    { id: 'cancelar', para: 'cancelada', rotulo: 'Cancelar OS', perigo: true, dialogo: 'motivo' },
  ],
  em_execucao: [
    { id: 'entregar', para: 'aguardando_liberacao', rotulo: 'Enviar para liberação', primaria: true },
    { id: 'esperar', para: 'em_espera', rotulo: 'Colocar em espera', dialogo: 'espera' },
  ],
  em_espera: [
    { id: 'retomar', para: 'em_execucao', rotulo: 'Retomar serviço', primaria: true },
    { id: 'cancelar', para: 'cancelada', rotulo: 'Cancelar OS', perigo: true, dialogo: 'motivo' },
  ],
  aguardando_liberacao: [
    { id: 'liberar', para: 'concluida', rotulo: 'Liberar equipamento', primaria: true },
    { id: 'devolver', para: 'em_execucao', rotulo: 'Devolver para execução', dialogo: 'motivo' },
  ],
  concluida: [
    { id: 'encerrar', para: 'encerrada', rotulo: 'Encerrar OS', primaria: true },
    { id: 'reabrir', para: 'em_execucao', rotulo: 'Reabrir', dialogo: 'motivo' },
  ],
}
export function acoesOS(os, papel, dono = false) {
  if (papel === 'solicitante' && !dono) return []
  return (ACOES_OS[os.status] || []).filter((a) => podeTransitar(os.status, a.para, papel))
}

// Minutos entre dois instantes ISO; sem fim, conta até "agora".
export function minutosEntre(inicio, fim, agora) {
  const a = Date.parse(inicio)
  const b = fim ? Date.parse(fim) : agora
  return Number.isFinite(a) && Number.isFinite(b) && b > a ? Math.round((b - a) / 60000) : 0
}

const centavos = (v) => Math.round(v * 100) / 100
// Custo da OS em centavos exatos: cada parcela arredondada e o total somado delas (o total bate com as linhas).
export function custoOS(os, tarifaHora, agora) {
  const minutos = tempoApontado(os, agora)
  const maoDeObra = centavos((minutos / 60) * (tarifaHora || 0))
  const pecas = centavos((os.pecasUsadas || []).reduce((s, p) => s + centavos(p.qtd * p.custoUnit), 0))
  return { minutos, maoDeObra, pecas, total: centavos(maoDeObra + pecas) }
}

// Lançamento manual de tempo: devolve o erro em texto ou null.
export function validaLancamento(inicioMs, fimMs, agoraMs) {
  if (!Number.isFinite(inicioMs) || !Number.isFinite(fimMs)) return 'Informe a data, o início e o fim'
  if (fimMs <= inicioMs) return 'O fim precisa ser depois do início'
  if (fimMs > agoraMs + 60000) return 'Não é possível lançar tempo no futuro'
  if (fimMs - inicioMs > 16 * 3600000) return 'Lançamento acima de 16 h: divida em mais de um registro'
  return null
}

// Uso de peça do estoque: devolve o erro em texto ou null.
export function validaUsoPeca(peca, qtd) {
  if (!peca) return 'Escolha a peça'
  if (!(qtd > 0)) return 'Informe uma quantidade maior que zero'
  if (peca.unidade === 'un' && !Number.isInteger(qtd)) return 'Peça contada em unidade: use número inteiro'
  if (qtd > peca.qtd) return `Saldo insuficiente: ${String(peca.qtd).replace('.', ',')} ${peca.unidade} em estoque`
  return null
}

// Foto redimensionada para caber em max × max sem distorcer (nunca amplia).
export function dimensoesFoto(w, h, max = 1024) {
  if (!(w > 0) || !(h > 0)) return { w: 0, h: 0 }
  const k = Math.min(1, max / Math.max(w, h))
  return { w: Math.round(w * k), h: Math.round(h * k) }
}

const NOMES_CAMPO = { acao: 'serviço realizado', causa: 'causa', descricao: 'descrição', prioridade: 'prioridade', titulo: 'título', prazo: 'prazo' }
// Texto do histórico para gente: status por extenso, assinaturas e campos em português.
export function textoEvento(h) {
  let evento = String(h.evento || '')
  if (evento.startsWith('Status:')) evento = evento.replace(/[a-z_]+/g, (k) => STATUS[k]?.nome || k)
  evento = evento.replace('(tecnico)', 'do técnico').replace('(solicitante)', 'de liberação')
  let detalhe = h.detalhe || ''
  if (evento === 'OS editada' && detalhe) detalhe = detalhe.split(', ').map((k) => NOMES_CAMPO[k] || k).join(', ')
  return { evento, detalhe }
}

// Histórico + comentários numa linha do tempo única, mais recente primeiro (empate: o lançado depois vem antes).
export function linhaDoTempo(os) {
  const ev = (os.historico || []).map((h, i) => ({ id: `h${i}`, tipo: 'evento', em: h.em, por: h.por, ...textoEvento(h), i }))
  const cm = (os.comentarios || []).map((c, i) => ({ id: c.id, tipo: 'comentario', em: c.em, por: c.por, evento: 'Comentário', detalhe: c.texto, i: 1e6 + i }))
  return [...ev, ...cm].sort((a, b) => (Date.parse(b.em) || 0) - (Date.parse(a.em) || 0) || b.i - a.i)
}
