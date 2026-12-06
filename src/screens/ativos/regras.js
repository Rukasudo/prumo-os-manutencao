// Validação dos cadastros de ativo, plano e peça. Puro: recebe o formulário cru e devolve { campo: mensagem }.
export const TAG_RE = /^[A-Z]{3}-\d{3}$/
const DATA_RE = /^\d{4}-\d{2}-\d{2}$/

// Aceita "1.234,5", "2,5" e "2.5". Vazio vira NaN.
export function parseNum(v) {
  let s = String(v ?? '').trim().replace(/\s/g, '')
  if (!s) return NaN
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.')
  return Number(s)
}

const vazio = (v) => !String(v ?? '').trim()

export function validaAtivo(d, ativos, hoje) {
  const e = {}
  const tag = String(d.tag || '').trim().toUpperCase()
  if (!tag) e.tag = 'Informe a TAG'
  else if (!TAG_RE.test(tag)) e.tag = 'Use 3 letras, hífen e 3 números, como MIS-002'
  else if (ativos.some((a) => a.id !== d.id && String(a.tag).toUpperCase() === tag)) e.tag = `A TAG ${tag} já está em uso`
  if (vazio(d.nome)) e.nome = 'Informe o nome do equipamento'
  if (!d.setorId) e.setorId = 'Escolha o setor'
  if (!['A', 'B', 'C'].includes(d.criticidade)) e.criticidade = 'Escolha a criticidade'
  if (d.instalacao && (!DATA_RE.test(d.instalacao) || d.instalacao > hoje)) e.instalacao = 'Data inválida ou no futuro'
  return e
}

export function validaPeca(d, pecas, nova) {
  const e = {}
  const cod = String(d.codigo || '').trim().toUpperCase()
  if (!cod) e.codigo = 'Informe o código'
  else if (pecas.some((p) => p.id !== d.id && String(p.codigo).toUpperCase() === cod)) e.codigo = `O código ${cod} já está em uso`
  if (vazio(d.nome)) e.nome = 'Informe o nome da peça'
  if (vazio(d.unidade)) e.unidade = 'Escolha a unidade'
  const min = parseNum(d.minimo)
  if (!Number.isFinite(min) || min < 0) e.minimo = 'Mínimo deve ser 0 ou mais'
  const custo = parseNum(d.custo)
  if (!Number.isFinite(custo) || custo < 0) e.custo = 'Custo deve ser 0 ou mais'
  if (nova) {
    const q = parseNum(d.qtd)
    if (!Number.isFinite(q) || q < 0) e.qtd = 'Quantidade inicial deve ser 0 ou mais'
  }
  return e
}

export function validaAjuste(peca, tipo, qtd, motivo) {
  const e = {}
  const q = parseNum(qtd)
  if (!Number.isFinite(q) || q <= 0) e.qtd = 'Informe uma quantidade maior que zero'
  else if (tipo === 'saida' && q > peca.qtd) e.qtd = `Saída maior que o estoque (${String(peca.qtd).replace('.', ',')} ${peca.unidade})`
  if (vazio(motivo)) e.motivo = 'Informe o motivo'
  return e
}

export function validaPlano(d, hoje) {
  const e = {}
  if (!d.ativoId) e.ativoId = 'Escolha o ativo'
  if (vazio(d.titulo)) e.titulo = 'Informe o título do plano'
  const per = parseNum(d.periodicidadeDias)
  if (!Number.isInteger(per) || per < 1 || per > 3650) e.periodicidadeDias = 'Periodicidade em dias inteiros, de 1 a 3650'
  const dur = parseNum(d.duracaoMin)
  if (!Number.isInteger(dur) || dur < 1 || dur > 2880) e.duracaoMin = 'Duração em minutos inteiros, de 1 a 2880'
  if (!(d.tarefas || []).some((t) => !vazio(t))) e.tarefas = 'Inclua ao menos uma tarefa'
  if (!d.ultima || !DATA_RE.test(d.ultima) || d.ultima > hoje) e.ultima = 'Data inválida ou no futuro'
  return e
}
