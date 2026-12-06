// Dados de demonstração: uma fábrica de alimentos FICTÍCIA ("Vale Verde Alimentos", planta Campinas).
// Nenhum nome, TAG ou valor é de empresa real. Tudo é calculado a partir de "agora" (datas relativas), então a
// demonstração sempre parece atual. Gerador determinístico (mesma semente = mesmos dados) para os testes.
import { montaChecklist } from './reducer.js'

const H = 3600000
const D = 24 * H

function prng(seed) {
  let a = seed >>> 0
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

export const SETORES = [
  { id: 'st-massa', nome: 'Massa e mistura' },
  { id: 'st-forno', nome: 'Forneamento' },
  { id: 'st-proc', nome: 'Processo' },
  { id: 'st-emb', nome: 'Embalagem' },
  { id: 'st-util', nome: 'Utilidades' },
  { id: 'st-exp', nome: 'Câmaras e expedição' },
]

export const TECNICOS = [
  { id: 'tc-rafael', nome: 'Rafael Moreira', funcao: 'Mecânico industrial', turno: '1º turno', ativo: true },
  { id: 'tc-diego', nome: 'Diego Fernandes', funcao: 'Eletricista industrial', turno: '1º turno', ativo: true },
  { id: 'tc-tiago', nome: 'Tiago Nogueira', funcao: 'Frigorista e utilidades', turno: '1º turno', ativo: true },
  { id: 'tc-luciana', nome: 'Luciana Prado', funcao: 'Eletromecânica e automação', turno: '2º turno', ativo: true },
  { id: 'tc-anderson', nome: 'Anderson Silva', funcao: 'Mecânico industrial', turno: '2º turno', ativo: true },
  { id: 'tc-paulo', nome: 'Paulo Henrique Lima', funcao: 'Mecânico de plantão', turno: '3º turno', ativo: true },
]

const A = (id, tag, nome, setorId, criticidade, fab, modelo, meses, extra = {}) => ({ id, tag, nome, setorId, criticidade, fabricante: fab, modelo, serie: `${tag.replace('-', '')}-${2015 + (meses % 8)}`, instalacaoMeses: meses, status: 'operando', ...extra })
export const ATIVOS = [
  A('at-mis1', 'MIS-001', 'Misturadora espiral 250 kg', 'st-massa', 'A', 'Bertoli Máquinas', 'ME-250', 74),
  A('at-frn1', 'FRN-001', 'Forno túnel a gás 24 m', 'st-forno', 'A', 'Termoforno', 'FT-24G', 98, { exigePermissao: ['Gás', 'Trabalho a quente'] }),
  A('at-env1', 'ENV-001', 'Envasadora vertical linha 2', 'st-emb', 'A', 'Packline', 'VFFS-420', 41),
  A('at-env2', 'ENV-002', 'Envasadora vertical linha 1', 'st-emb', 'B', 'Packline', 'VFFS-320', 63),
  A('at-est1', 'EST-001', 'Esteira sanitária de saída do forno', 'st-forno', 'B', 'Transpol', 'ES-600', 52),
  A('at-cfr1', 'CFR-001', 'Câmara fria de resfriados', 'st-exp', 'A', 'Frigoterm', 'CF-120', 86),
  A('at-cmp1', 'CMP-001', 'Compressor de ar parafuso 30 cv', 'st-util', 'A', 'Atlas Ar', 'GA-30', 69, { exigePermissao: ['Pressão', 'Elétrica'] }),
  A('at-cal1', 'CAL-001', 'Caldeira a vapor 2 t/h', 'st-util', 'A', 'Aalborg Vapor', 'CV-2000', 110, { exigePermissao: ['NR-13', 'Gás'] }),
  A('at-det1', 'DET-001', 'Detector de metais', 'st-emb', 'A', 'Metalscan', 'MS-300', 33),
  A('at-hom1', 'HOM-001', 'Homogeneizador / pasteurizador', 'st-proc', 'A', 'Alfa Térmica', 'HP-3000', 77),
  A('at-tan1', 'TAN-001', 'Tanque de mistura encamisado 2.000 L', 'st-proc', 'B', 'Inoxfort', 'TM-2000', 90),
  A('at-chl1', 'CHL-001', 'Chiller de água gelada', 'st-util', 'B', 'Frigoterm', 'CH-60', 58),
  A('at-emp1', 'EMP-001', 'Paletizadora / strech', 'st-exp', 'C', 'Paletec', 'PS-1', 47),
]

const P = (id, codigo, nome, unidade, qtd, minimo, custo, extra = {}) => ({ id, codigo, nome, unidade, qtd, minimo, custo, local: extra.local || 'Almox. A', h1: !!extra.h1 })
export const PECAS = [
  P('pc-teflon', 'PT-0101', 'Fita de teflon para mordente (rolo)', 'un', 6, 3, 48.9),
  P('pc-rol6204', 'RL-6204', 'Rolamento 6204-2RS', 'un', 14, 6, 21.5),
  P('pc-correia', 'CR-B62', 'Correia em V B-62', 'un', 9, 6, 38.0),
  P('pc-filtro-oleo', 'FL-OL30', 'Filtro de óleo do compressor 30 cv', 'un', 2, 2, 186.0, { local: 'Almox. B' }),
  P('pc-filtro-ar', 'FL-AR30', 'Filtro de ar do compressor 30 cv', 'un', 3, 2, 142.0, { local: 'Almox. B' }),
  P('pc-solenoide', 'VS-24V', 'Válvula solenoide 24 Vcc 1/4"', 'un', 4, 2, 119.0),
  P('pc-retentor', 'RT-355', 'Retentor 35x52x7', 'un', 8, 4, 14.2),
  P('pc-oleoh1', 'OL-H1220', 'Óleo sintético H1 ISO VG 220 (litro)', 'L', 36, 20, 74.0, { h1: true, local: 'Lubrificantes' }),
  P('pc-graxah1', 'GX-H1', 'Graxa H1 para mancais (kg)', 'kg', 7, 4, 96.0, { h1: true, local: 'Lubrificantes' }),
  P('pc-juntas', 'KJ-HP30', 'Kit de juntas do pacote de placas', 'un', 1, 1, 2380.0, { local: 'Almox. B' }),
  P('pc-selo', 'SM-35', 'Selo mecânico 35 mm (agitador)', 'un', 1, 1, 1240.0, { local: 'Almox. B' }),
  P('pc-eletrodo', 'EG-IGN', 'Eletrodo de ignição do queimador', 'un', 3, 2, 164.0),
  P('pc-contator', 'CT-25A', 'Contator 25 A bobina 24 Vcc', 'un', 5, 3, 87.0),
  P('pc-fluido', 'FR-404', 'Fluido refrigerante R-404A (kg)', 'kg', 8, 5, 310.0, { local: 'Frio' }),
  P('pc-termopar', 'TP-K18', 'Termopar tipo K 1,8 m', 'un', 4, 2, 76.0),
  P('pc-foto', 'SF-DIF', 'Sensor fotoelétrico difuso M18', 'un', 5, 3, 112.0),
  P('pc-rolete', 'RO-GUI', 'Rolete de guia da esteira do forno', 'un', 2, 2, 235.0, { local: 'Almox. B' }),
  P('pc-indutivo', 'SI-M12', 'Sensor indutivo M12 PNP', 'un', 10, 5, 58.0),
  P('pc-disjuntor', 'DM-610', 'Disjuntor-motor 6–10 A', 'un', 3, 2, 163.0),
  P('pc-ventilador', 'VT-EVA', 'Motoventilador do evaporador (CFR)', 'un', 0, 1, 1890.0, { local: 'Frio' }),
]

// Planos preventivos. "ultimo" = dias desde a última execução (define o que está em dia, próximo ou vencido hoje).
const PL = (id, ativoId, titulo, periodicidadeDias, duracaoMin, ultimo, tarefas, extra = {}) => ({ id, ativoId, titulo, periodicidadeDias, duracaoMin, ultimo, tarefas, ativo: true, ...extra })
export const PLANOS = [
  PL('pl-mis-corr', 'at-mis1', 'Tensão e desgaste das correias', 30, 60, 22, ['Medir tensão das correias do conjunto', 'Verificar desgaste e trincas', 'Reapertar polias e proteções']),
  PL('pl-mis-lub', 'at-mis1', 'Lubrificação dos mancais com graxa H1', 15, 45, 9, ['Limpar os bicos graxeiros', 'Aplicar graxa H1 nos mancais do eixo', 'Registrar lote do lubrificante'], { exigeH1: true }),
  PL('pl-frn-queim', 'at-frn1', 'Limpeza dos queimadores', 30, 180, 33, ['Fechar o gás e despressurizar a linha', 'Desmontar e limpar bicos e eletrodos', 'Testar chama e estanqueidade'], { exigeLoto: true }),
  PL('pl-frn-esteira', 'at-frn1', 'Tensão e alinhamento da esteira', 7, 45, 4, ['Conferir alinhamento da manta', 'Ajustar tensão', 'Verificar roletes de guia']),
  PL('pl-frn-termo', 'at-frn1', 'Calibração dos termopares', 180, 240, 120, ['Comparar com termômetro padrão', 'Registrar desvios', 'Substituir se fora da tolerância']),
  PL('pl-env-mord', 'at-env1', 'Mordentes: teflon e resistência', 7, 40, 8, ['Inspecionar fita de teflon', 'Medir resistência da solda', 'Limpar resíduos nas mordentes']),
  PL('pl-env-foto', 'at-env1', 'Sensores de fotocélula e guias', 30, 50, 12, ['Limpar e alinhar fotocélulas', 'Lubrificar guias com graxa H1', 'Testar paradas de emergência'], { exigeH1: true }),
  PL('pl-env2-mord', 'at-env2', 'Mordentes: teflon e resistência', 7, 40, 5, ['Inspecionar fita de teflon', 'Medir resistência da solda']),
  PL('pl-est-rol', 'at-est1', 'Rolamentos e tensão da manta', 30, 60, 14, ['Verificar ruído e folga dos rolamentos', 'Ajustar tensão da manta', 'Inspecionar raspadores']),
  PL('pl-cfr-cond', 'at-cfr1', 'Limpeza do condensador', 30, 90, 31, ['Limpar a serpentina do condensador', 'Conferir pressões de alta e baixa', 'Medir corrente do compressor'], { exigeLoto: true }),
  PL('pl-cfr-porta', 'at-cfr1', 'Vedação da porta e alarme de temperatura', 30, 30, 20, ['Verificar borrachas de vedação', 'Testar alarme de temperatura', 'Conferir registro do termógrafo']),
  PL('pl-cmp-purga', 'at-cmp1', 'Purga de condensado e filtro de ar', 7, 30, 6, ['Drenar condensado', 'Limpar o pré-filtro', 'Inspecionar vazamentos']),
  PL('pl-cmp-oleo', 'at-cmp1', 'Troca de óleo e separador', 180, 150, 140, ['Drenar óleo', 'Trocar filtro de óleo e separador', 'Completar com óleo do fabricante e testar'], { exigeLoto: true }),
  PL('pl-cal-valv', 'at-cal1', 'Teste das válvulas de segurança e indicadores', 90, 120, 85, ['Testar válvulas de segurança', 'Conferir manômetro e nível', 'Registrar no prontuário (profissional habilitado)'], { exigeLoto: true, obs: 'Periodicidade definida pela NR-13 e pelo Profissional Habilitado' }),
  PL('pl-det-test', 'at-det1', 'Teste do detector com corpos de prova', 1, 15, 0, ['Testar com corpo de prova ferroso', 'Testar não ferroso e inox', 'Verificar rejeitor e registrar']),
  PL('pl-hom-juntas', 'at-hom1', 'Juntas do pacote de placas', 180, 360, 150, ['Abrir pacote de placas', 'Substituir juntas', 'Teste hidrostático'], { exigeLoto: true }),
  PL('pl-tan-agit', 'at-tan1', 'Agitador e selo mecânico', 30, 90, 27, ['Verificar vazamento no selo', 'Medir vibração do agitador', 'Inspecionar válvulas sanitárias']),
  PL('pl-chl-pres', 'at-chl1', 'Pressões e carga de fluido', 30, 60, 11, ['Medir pressões', 'Verificar nível de fluido', 'Limpar o trocador']),
  PL('pl-emp-sens', 'at-emp1', 'Sensores e corrente', 30, 45, 18, ['Testar sensores', 'Lubrificar a corrente']),
]

// Corretivas históricas: sintoma, causa raiz, ação, peças [pecaId, qtd], horas de reparo, ativo.
const CORRETIVAS = [
  ['at-env1', 'Solda do saco abrindo', 'Teflon da mordente gasto', 'Troca do teflon e ajuste da temperatura', [['pc-teflon', 1]], 0.8, 'media'],
  ['at-frn1', 'Esteira desalinhada raspando na lateral', 'Rolete de guia travado', 'Troca do rolete e realinhamento da manta', [['pc-rolete', 1], ['pc-rol6204', 2]], 2.5, 'alta'],
  ['at-mis1', 'Ruído e patinação na partida', 'Correias em V gastas', 'Troca do jogo de correias e tensionamento', [['pc-correia', 3]], 1.5, 'media'],
  ['at-cfr1', 'Temperatura da câmara subindo 8 °C', 'Condensador sujo', 'Limpeza química do condensador e teste', [], 2, 'urgente'],
  ['at-cmp1', 'Compressor desarmando por alta temperatura', 'Radiador de óleo obstruído', 'Limpeza do radiador e troca do filtro de óleo', [['pc-filtro-oleo', 1]], 3, 'alta'],
  ['at-det1', 'Detector não rejeita o corpo de prova', 'Atuador pneumático travado', 'Troca da válvula solenoide do rejeitor', [['pc-solenoide', 1]], 1, 'urgente'],
  ['at-est1', 'Manta parando sem alarme', 'Motorredutor sem óleo', 'Troca do retentor e reposição de óleo H1', [['pc-retentor', 1], ['pc-oleoh1', 2]], 2, 'media'],
  ['at-cal1', 'Pressão de vapor oscilando', 'Pressostato descalibrado', 'Recalibração do pressostato e teste', [], 1.5, 'alta'],
  ['at-hom1', 'Vazamento entre placas', 'Junta ressecada', 'Troca das juntas do pacote', [['pc-juntas', 1]], 6, 'alta'],
  ['at-env2', 'Corte do filme torto', 'Fotocélula suja e desalinhada', 'Limpeza e reposicionamento do sensor', [], 0.5, 'baixa'],
  ['at-tan1', 'Vazamento no eixo do agitador', 'Selo mecânico gasto', 'Troca do selo mecânico', [['pc-selo', 1]], 4, 'alta'],
  ['at-frn1', 'Queimador não acende', 'Eletrodo de ignição trincado', 'Troca do eletrodo e teste de chama', [['pc-eletrodo', 1]], 1, 'urgente'],
  ['at-chl1', 'Baixa capacidade de resfriamento', 'Vazamento de fluido na conexão', 'Reparo da conexão, vácuo e recarga', [['pc-fluido', 2]], 4, 'media'],
  ['at-emp1', 'Filme rasgando na paletização', 'Pré-estiramento desregulado', 'Ajuste dos rolos de pré-estiramento', [], 0.7, 'baixa'],
  ['at-mis1', 'Disjuntor desarmando na partida', 'Contator com contato colado', 'Troca do contator (com bloqueio LOTO)', [['pc-contator', 1]], 1.2, 'alta'],
]

const ISO = (ms) => new Date(ms).toISOString()

export const CONFIG_PADRAO = {
  horasPlanejadasDia: 20, tarifaHora: 72, horasProdutivasSemana: 30, antecedenciaPreventivaDias: 7,
  sla: { urgente: { respostaH: 1, solucaoH: 8 }, alta: { respostaH: 4, solucaoH: 24 }, media: { respostaH: 24, solucaoH: 120 }, baixa: { respostaH: 72, solucaoH: 336 } },
}
const SESSAO_PADRAO = { papel: 'gestor', nome: 'Marina Alves', tecnicoId: null }
export { SESSAO_PADRAO }

export function criarEstado(agoraMs = Date.now(), semente = 11) {
  const rnd = prng(semente)
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)]
  const ativos = ATIVOS.map(({ instalacaoMeses, ...a }) => ({ ...a, instalacao: ISO(agoraMs - instalacaoMeses * 30 * D).slice(0, 10) }))
  const pecas = PECAS.map((p) => ({ ...p }))
  const planos = PLANOS.map(({ ultimo, ...p }) => ({ ...p, ultimaExecucao: ISO(agoraMs - ultimo * D - 2 * H) }))
  const tecPorAtivo = { 'at-env1': 'tc-rafael', 'at-env2': 'tc-anderson', 'at-frn1': 'tc-rafael', 'at-est1': 'tc-anderson', 'at-mis1': 'tc-rafael', 'at-cfr1': 'tc-tiago', 'at-cmp1': 'tc-tiago', 'at-cal1': 'tc-tiago', 'at-chl1': 'tc-tiago', 'at-det1': 'tc-luciana', 'at-hom1': 'tc-anderson', 'at-tan1': 'tc-anderson', 'at-emp1': 'tc-luciana' }
  const solicitantes = ['Bruno Teixeira · Produção', 'Camila Rocha · Qualidade', 'Fernanda Dias · Produção', 'Marcos Lopes · Expedição']
  const os = []
  let n = 0
  const nova = (o) => { const x = { esperas: [], comentarios: [], fotos: [], apontamentos: [], pecasUsadas: [], checklist: [], parada: null, prazo: null, causa: '', acao: '', descricao: '', assinaturas: { tecnico: null, solicitante: null }, ...o }; os.push(x); return x }
  const hist = (...e) => e.map(([ms, por, evento, detalhe]) => ({ em: ISO(ms), por, papel: 'sistema', evento, ...(detalhe ? { detalhe } : {}) }))

  // --- Corretivas concluídas nos últimos 70 dias ---
  CORRETIVAS.forEach(([ativoId, titulo, causa, acao, usos, horas, prio], i) => {
    const diasAtras = 3 + Math.floor(Math.sqrt(i / CORRETIVAS.length) * 66) + Math.floor(rnd() * 3)
    const abertura = agoraMs - diasAtras * D - (4 + Math.floor(rnd() * 14)) * H
    const resposta = ({ urgente: 0.2, alta: 0.9, media: 3, baixa: 8 })[prio] * H * (0.6 + rnd() * 0.8)
    const inicio = abertura + resposta
    const esperaPeca = usos.some(([id]) => ['pc-juntas', 'pc-selo', 'pc-rolete'].includes(id)) ? (6 + rnd() * 20) * H : 0
    const fimReparo = inicio + horas * H + esperaPeca
    const liberacao = fimReparo + (20 + rnd() * 30) * 60000
    const tec = tecPorAtivo[ativoId]
    const at = ativos.find((a) => a.id === ativoId)
    const parada = prio === 'baixa' ? null : { inicio: ISO(abertura), fim: ISO(liberacao) }
    n += 1
    const ck = montaChecklist([], `seed-c${i}`).map((c) => ({ ...c, feito: true, feitoPor: TECNICOS.find((t) => t.id === tec).nome, feitoEm: ISO(fimReparo) }))
    nova({
      id: `seed-os-c${i}`, numero: 0, titulo, tipo: 'corretiva', prioridade: prio, status: i % 3 === 2 ? 'encerrada' : 'concluida',
      ativoId, setorId: at.setorId, solicitante: pick(solicitantes), descricao: `${titulo}. Operador chamou a manutenção.`, causa, acao,
      tecnicoId: tec, abertaEm: ISO(abertura), prazo: null, iniciadaEm: ISO(inicio), concluidaEm: ISO(liberacao), parada,
      planoId: null,
      apontamentos: [{ id: `seed-ap-c${i}`, tecnicoId: tec, inicio: ISO(inicio), fim: ISO(inicio + horas * H) }],
      esperas: esperaPeca ? [{ motivo: 'peca', inicio: ISO(inicio + 0.5 * H), fim: ISO(inicio + 0.5 * H + esperaPeca) }] : [],
      pecasUsadas: usos.map(([id, q]) => ({ pecaId: id, qtd: q, custoUnit: pecas.find((p) => p.id === id).custo })),
      checklist: ck,
      assinaturas: { tecnico: null, solicitante: null },
      historico: hist([abertura, 'Operador', 'Chamado aberto'], [inicio, TECNICOS.find((t) => t.id === tec).nome, 'Status: aberta → em_execucao'], [liberacao, 'Qualidade', 'Equipamento liberado']),
    })
  })

  // --- Preventivas concluídas (histórico recente) com ~85% no prazo ---
  planos.filter((p) => p.periodicidadeDias >= 7 && p.periodicidadeDias <= 30).forEach((p, i) => {
    const execs = Math.min(3, Math.floor(60 / p.periodicidadeDias))
    for (let k = 1; k <= execs; k++) {
      const venc = agoraMs - (k * p.periodicidadeDias + 6) * D
      const noPrazo = rnd() > 0.15
      const fim = venc + (noPrazo ? -rnd() * 2 * D : (1 + rnd() * 3) * D)
      const dur = p.duracaoMin * 60000
      const tec = tecPorAtivo[p.ativoId]
      const at = ativos.find((a) => a.id === p.ativoId)
      const ini = fim - dur - 20 * 60000
      n += 1
      nova({
        id: `seed-os-p${i}-${k}`, numero: 0, titulo: p.titulo, tipo: 'preventiva', prioridade: at.criticidade === 'A' ? 'alta' : 'media', status: 'encerrada',
        ativoId: p.ativoId, setorId: at.setorId, solicitante: 'Plano preventivo', descricao: '', causa: '', acao: `Executado conforme plano: ${p.tarefas.join('; ')}.`,
        tecnicoId: tec, abertaEm: ISO(venc - 7 * D), prazo: ISO(venc), iniciadaEm: ISO(ini), concluidaEm: ISO(fim), parada: null, planoId: p.id, estimativaMin: p.duracaoMin,
        apontamentos: [{ id: `seed-ap-p${i}-${k}`, tecnicoId: tec, inicio: ISO(ini), fim: ISO(ini + dur) }],
        pecasUsadas: [], checklist: montaChecklist(p.tarefas, `seed-p${i}-${k}`).map((c) => ({ ...c, feito: true, feitoPor: TECNICOS.find((t) => t.id === tec).nome, feitoEm: ISO(fim) })),
        historico: hist([venc - 7 * D, 'Sistema', 'OS gerada pelo plano preventivo'], [fim, TECNICOS.find((t) => t.id === tec).nome, 'Status: aguardando_liberacao → concluida']),
      })
    }
  })

  // --- OS abertas agora (o retrato de hoje) ---
  const tecNome = (id) => TECNICOS.find((t) => t.id === id).nome

  // 1) A que importa: envasadora da linha 2 parada, técnico trabalhando.
  {
    const ab = agoraMs - 3.2 * H
    const ini = agoraMs - 2.2 * H
    const ck = montaChecklist(['Substituir a fita de teflon das duas mordentes', 'Limpar resíduos de filme e de produto', 'Ajustar temperatura e pressão de solda', 'Teste de solda: 10 sacos sem vazamento'], 'seed-open-1')
    ck.forEach((c) => { if (c.tipo === 'seguranca') { c.feito = true; c.feitoPor = tecNome('tc-rafael'); c.feitoEm = ISO(ini) } })
    ck.find((c) => c.texto.startsWith('Substituir')).feito = true
    nova({
      id: 'seed-open-1', numero: 0, titulo: 'Solda do saco abrindo na envasadora da linha 2', tipo: 'corretiva', prioridade: 'urgente', status: 'em_execucao',
      ativoId: 'at-env1', setorId: 'st-emb', solicitante: 'Bruno Teixeira · Produção', descricao: 'Sacos saem com a solda aberta desde o início do turno. 3 paletes retidos para triagem.',
      causa: '', acao: '', tecnicoId: 'tc-rafael', abertaEm: ISO(ab), prazo: null, iniciadaEm: ISO(ini), concluidaEm: null, parada: { inicio: ISO(ab), fim: null }, planoId: null,
      apontamentos: [{ id: 'seed-ap-o1', tecnicoId: 'tc-rafael', inicio: ISO(ini), fim: null }], pecasUsadas: [{ pecaId: 'pc-teflon', qtd: 2, custoUnit: 48.9 }],
      checklist: ck,
      historico: hist([ab, 'Bruno Teixeira', 'Chamado aberto', 'Linha parada'], [ab + 0.3 * H, 'Marina Alves', 'Atribuída', tecNome('tc-rafael')], [ini, tecNome('tc-rafael'), 'Status: aberta → em_execucao']),
    })
    pecas.find((p) => p.id === 'pc-teflon').qtd -= 2
  }
  // 2) Câmara fria: em espera por peça, sem parada de linha mas com risco ao produto.
  {
    const ab = agoraMs - 26 * H
    nova({
      id: 'seed-open-2', numero: 0, titulo: 'Câmara fria de resfriados não mantém 4 °C', tipo: 'corretiva', prioridade: 'alta', status: 'em_espera',
      ativoId: 'at-cfr1', setorId: 'st-exp', solicitante: 'Camila Rocha · Qualidade', descricao: 'Temperatura em 7 °C com a porta fechada. Produto transferido para a câmara 2.',
      causa: 'Motoventilador do evaporador travado', acao: '', tecnicoId: 'tc-tiago', abertaEm: ISO(ab), prazo: null, iniciadaEm: ISO(ab + 1 * H), concluidaEm: null, parada: null, planoId: null,
      apontamentos: [{ id: 'seed-ap-o2', tecnicoId: 'tc-tiago', inicio: ISO(ab + 1 * H), fim: ISO(ab + 2.5 * H) }],
      esperas: [{ motivo: 'peca', inicio: ISO(ab + 2.5 * H), fim: null }],
      checklist: montaChecklist(['Diagnosticar ventilação do evaporador', 'Substituir motoventilador', 'Conferir degelo e dreno', 'Monitorar 2 h até estabilizar em 4 °C'], 'seed-open-2').map((c, i) => ({ ...c, feito: c.tipo === 'seguranca' || i === 2 })),
      historico: hist([ab, 'Camila Rocha', 'Chamado aberto'], [ab + 1 * H, tecNome('tc-tiago'), 'Status: aberta → em_execucao'], [ab + 2.5 * H, tecNome('tc-tiago'), 'Status: em_execucao → em_espera', 'Aguardando peça']),
    })
  }
  // 3) Detector de metais: serviço feito, falta a liberação da Qualidade (o diferencial para alimentos).
  {
    const ab = agoraMs - 5 * H
    const ini = ab + 0.5 * H
    const ck = montaChecklist(['Substituir a válvula solenoide do rejeitor', 'Testar corpos de prova ferroso, não ferroso e inox'], 'seed-open-3').map((c) => ({ ...c, feito: c.tipo !== 'higiene', feitoPor: c.tipo !== 'higiene' ? tecNome('tc-luciana') : undefined, feitoEm: c.tipo !== 'higiene' ? ISO(ini + 1.2 * H) : undefined }))
    nova({
      id: 'seed-open-3', numero: 0, titulo: 'Detector de metais não rejeitou o corpo de prova ferroso', tipo: 'corretiva', prioridade: 'urgente', status: 'aguardando_liberacao',
      ativoId: 'at-det1', setorId: 'st-emb', solicitante: 'Camila Rocha · Qualidade', descricao: 'Falha no teste de início de turno (ferroso 2,0 mm). Produto da última hora em quarentena.',
      causa: 'Atuador pneumático do rejeitor travado', acao: 'Trocada a válvula solenoide e testados os três corpos de prova com rejeição correta.', tecnicoId: 'tc-luciana',
      abertaEm: ISO(ab), prazo: null, iniciadaEm: ISO(ini), concluidaEm: null, parada: { inicio: ISO(ab), fim: null }, planoId: null,
      apontamentos: [{ id: 'seed-ap-o3', tecnicoId: 'tc-luciana', inicio: ISO(ini), fim: ISO(ini + 1.2 * H) }], pecasUsadas: [{ pecaId: 'pc-solenoide', qtd: 1, custoUnit: 119 }],
      checklist: ck,
      historico: hist([ab, 'Camila Rocha', 'Chamado aberto', 'Linha parada'], [ini, tecNome('tc-luciana'), 'Status: aberta → em_execucao'], [ini + 1.3 * H, tecNome('tc-luciana'), 'Status: em_execucao → aguardando_liberacao']),
    })
    pecas.find((p) => p.id === 'pc-solenoide').qtd -= 1
  }
  // 4) Atrasadas e agendadas
  const abrir = (id, titulo, tipo, prio, status, ativoId, tec, abertoH, extra = {}) => {
    const at = ativos.find((a) => a.id === ativoId)
    nova({
      id, numero: 0, titulo, tipo, prioridade: prio, status, ativoId, setorId: at.setorId, solicitante: extra.solicitante || 'Marina Alves · PCM', descricao: extra.descricao || '',
      causa: '', acao: '', tecnicoId: tec, abertaEm: ISO(agoraMs - abertoH * H), prazo: extra.prazo ? ISO(agoraMs + extra.prazo * H) : null, iniciadaEm: null, concluidaEm: null, parada: null, planoId: extra.planoId || null,
      apontamentos: [], pecasUsadas: [], checklist: montaChecklist(extra.tarefas || [], id),
      historico: hist([agoraMs - abertoH * H, extra.solicitante?.split(' · ')[0] || 'Marina Alves', status === 'solicitada' ? 'Chamado aberto' : 'OS criada']),
    })
  }
  abrir('seed-open-4', 'Ruído no motorredutor da esteira do forno', 'corretiva', 'media', 'aberta', 'at-est1', 'tc-anderson', 6 * 24, { descricao: 'Ruído metálico intermitente. Operador pede análise antes de travar.', solicitante: 'Fernanda Dias · Produção', tarefas: ['Medir vibração e temperatura do motorredutor', 'Verificar nível e estado do óleo'] })
  abrir('seed-open-5', 'Vazamento de ar na purga do compressor', 'corretiva', 'media', 'aberta', 'at-cmp1', 'tc-tiago', 20, { descricao: 'Dreno automático não fecha; compressor recarrega a cada 90 s.', solicitante: 'Marcos Lopes · Expedição', prazo: 6, tarefas: ['Substituir o dreno automático', 'Testar estanqueidade da linha'] })
  abrir('seed-open-6', 'Vazamento de óleo na dosadora', 'corretiva', 'alta', 'solicitada', 'at-tan1', null, 0.4, { descricao: 'Gotejando óleo perto do tanque. Risco de contaminação do produto.', solicitante: 'Bruno Teixeira · Produção' })
  abrir('seed-open-7', 'Lâmpada queimada na docas de expedição', 'corretiva', 'baixa', 'solicitada', 'at-emp1', null, 2.5, { descricao: 'Doca 3 com iluminação insuficiente para conferência.', solicitante: 'Marcos Lopes · Expedição' })
  abrir('seed-open-8', 'Sensor de temperatura sem fio no evaporador da câmara fria', 'melhoria', 'baixa', 'aberta', 'at-cfr1', 'tc-luciana', 9 * 24, { descricao: 'Instalar sensor com alarme no celular para evitar nova excursão de temperatura.', prazo: 24 * 12 })

  // Numera em ordem de abertura e ordena a lista (mais nova primeiro).
  os.sort((a, b) => Date.parse(a.abertaEm) - Date.parse(b.abertaEm))
  os.forEach((o, i) => { o.numero = 380 + i + 1 })
  os.reverse()
  return {
    v: 1,
    meta: { empresa: 'Vale Verde Alimentos', planta: 'Planta Campinas', demonstracao: true, criadoEm: ISO(agoraMs) },
    sessao: { papel: 'gestor', nome: 'Marina Alves', tecnicoId: null },
    config: CONFIG_PADRAO,
    setores: SETORES, tecnicos: TECNICOS, ativos, pecas, planos, os, seq: { os: 380 + os.length },
  }
}
