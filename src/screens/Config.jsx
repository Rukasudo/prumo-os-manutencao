// Configurações do gestor: prazos (SLA), custos e capacidade, dados (backup, CSV, restauração) e sobre.
// Cada painel tem o seu Salvar; as ações de dados agem na hora e pedem confirmação quando substituem algo.
import { useMemo, useRef, useState } from 'react'
import { Download, Upload, FileSpreadsheet, RotateCcw } from 'lucide-react'
import { version } from '../../package.json'
import { useStore } from '../lib/store.jsx'
import { PageHead, Dialogo, Pendencias, Vazio, Tabs, Campo } from '../ui/kit.jsx'
import { hashPin, pinValido } from '../lib/pin.js'
import { PRIORIDADES, SLA_PADRAO } from '../domain/model.js'
import { VERSAO_DADOS } from '../domain/reducer.js'
import { baixar, osParaCsv, validaBackup, tamanhoKB, contaFotos } from '../lib/exportar.js'
import { brl, dataIso, dataLonga, dec, int } from '../lib/format.js'
import '../styles/visao.css'

const lerNum = (v) => { const s = String(v).trim().replace(',', '.'); return s === '' ? NaN : Number(s) }
const mostra = (n) => String(n).replace('.', ',')

function Secao({ titulo, desc, children }) {
  return (
    <section className="cf-sec" aria-label={titulo}>
      <header><h2>{titulo}</h2>{desc ? <p>{desc}</p> : null}</header>
      <div className="cf-painel">{children}</div>
    </section>
  )
}

function NumUn({ id, valor, onChange, un, erro }) {
  return (
    <div className="cf-un">
      <input id={id} className="input" inputMode="decimal" value={valor} onChange={(e) => onChange(e.target.value)} aria-invalid={!!erro} aria-describedby={erro ? `${id}-e` : undefined} />
      <span aria-hidden="true">{un}</span>
    </div>
  )
}

function Sla() {
  const { state, act, avisar } = useStore()
  const inicial = () => Object.fromEntries(Object.keys(PRIORIDADES).map((p) => {
    const s = { ...SLA_PADRAO[p], ...state.config.sla?.[p] }
    return [p, { respostaH: mostra(s.respostaH), solucaoH: mostra(s.solucaoH) }]
  }))
  const [v, setV] = useState(inicial)
  const [erros, setErros] = useState({})
  const mudou = JSON.stringify(v) !== JSON.stringify(inicial())
  const salvar = (e) => {
    e.preventDefault()
    const er = {}
    const sla = {}
    for (const [p, x] of Object.entries(v)) {
      const r = lerNum(x.respostaH), s = lerNum(x.solucaoH)
      if (!(r > 0)) er[`${p}.r`] = 'Maior que zero'
      if (!(s > 0)) er[`${p}.s`] = 'Maior que zero'
      else if (r > 0 && r > s) er[`${p}.s`] = 'Não pode ser menor que a resposta'
      sla[p] = { respostaH: r, solucaoH: s }
    }
    setErros(er)
    if (Object.keys(er).length) return
    act('config/set', { patch: { sla } })
    avisar('Prazos do SLA salvos. Atrasos recalculados.')
  }
  return (
    <form onSubmit={salvar} noValidate className="stack">
      <table className="cf-sla">
        <caption className="sr">Prazo de resposta e de solução por prioridade, em horas corridas</caption>
        <thead><tr><th scope="col">Prioridade</th><th scope="col" className="r">Resposta (h)</th><th scope="col" className="r">Solução (h)</th></tr></thead>
        <tbody>
          {Object.entries(PRIORIDADES).map(([p, info]) => (
            <tr key={p}>
              <th scope="row" style={{ fontSize: 14, color: 'var(--text)' }}><span className={`prio ${p}`}><i aria-hidden="true" />{info.nome}</span></th>
              {['respostaH', 'solucaoH'].map((k) => {
                const ek = `${p}.${k === 'respostaH' ? 'r' : 's'}`
                const id = `sla-${p}-${k}`
                return (
                  <td key={k}>
                    <input id={id} className="input" inputMode="decimal" value={v[p][k]} aria-label={`${info.nome}: ${k === 'respostaH' ? 'resposta' : 'solução'} em horas`} aria-invalid={!!erros[ek]} aria-describedby={erros[ek] ? `${id}-e` : undefined}
                      onChange={(e) => setV({ ...v, [p]: { ...v[p], [k]: e.target.value } })} />
                    {erros[ek] ? <span className="erro" id={`${id}-e`} role="alert">{erros[ek]}</span> : null}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="cf-pe">
        <span className="muted">Horas corridas a partir da abertura. Uma OS com prazo próprio usa o dela.</span>
        <button type="submit" className="btn primary" disabled={!mudou}>Salvar prazos</button>
      </div>
    </form>
  )
}

function Parametros() {
  const { state, act, avisar } = useStore()
  const c = state.config
  const inicial = () => ({ tarifaHora: mostra(c.tarifaHora), horasPlanejadasDia: mostra(c.horasPlanejadasDia), horasProdutivasSemana: mostra(c.horasProdutivasSemana), antecedenciaPreventivaDias: mostra(c.antecedenciaPreventivaDias ?? 7) })
  const [v, setV] = useState(inicial)
  const [erros, setErros] = useState({})
  const n = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, lerNum(x)]))
  const tecnicos = state.tecnicos.filter((t) => t.ativo !== false).length
  const mudou = JSON.stringify(v) !== JSON.stringify(inicial())
  const set = (k) => (x) => setV({ ...v, [k]: x })
  const salvar = (e) => {
    e.preventDefault()
    const er = {}
    if (!(n.tarifaHora >= 0)) er.tarifaHora = 'Informe um valor em reais, zero ou mais.'
    if (!(n.horasPlanejadasDia > 0 && n.horasPlanejadasDia <= 24)) er.horasPlanejadasDia = 'Entre 0 e 24 horas.'
    if (!(n.horasProdutivasSemana > 0 && n.horasProdutivasSemana <= 80)) er.horasProdutivasSemana = 'Entre 0 e 80 horas.'
    if (!(Number.isInteger(n.antecedenciaPreventivaDias) && n.antecedenciaPreventivaDias >= 0 && n.antecedenciaPreventivaDias <= 90)) er.antecedenciaPreventivaDias = 'Número inteiro de 0 a 90 dias.'
    setErros(er)
    if (Object.keys(er).length) return
    act('config/set', { patch: n })
    avisar('Custos e capacidade salvos')
  }
  const campo = (k, rotulo, un, dica) => (
    <div className="field">
      <label htmlFor={`cf-${k}`}>{rotulo}</label>
      <NumUn id={`cf-${k}`} valor={v[k]} onChange={set(k)} un={un} erro={erros[k]} />
      {erros[k] ? <span className="erro" id={`cf-${k}-e`} role="alert">{erros[k]}</span> : <span className="hint">{dica}</span>}
    </div>
  )
  return (
    <form onSubmit={salvar} noValidate className="stack">
      <div className="cf-campos">
        {campo('tarifaHora', 'Mão de obra', 'R$/h', 'Custo de uma hora de técnico; entra no custo de cada OS.')}
        {campo('horasPlanejadasDia', 'Horas programadas de produção', 'h/dia', 'Base da disponibilidade e do MTBF dos ativos críticos.')}
        {campo('horasProdutivasSemana', 'Horas produtivas por técnico', 'h/sem', 'Capacidade da equipe para medir o backlog.')}
        {campo('antecedenciaPreventivaDias', 'Antecedência das preventivas', 'dias', 'A OS do plano é gerada esse tanto antes do vencimento.')}
      </div>
      <p className="muted num" style={{ fontSize: 13 }}>
        Com {tecnicos} {tecnicos === 1 ? 'técnico ativo' : 'técnicos ativos'}: {n.horasProdutivasSemana > 0 ? `${dec(tecnicos * n.horasProdutivasSemana, 0)} h de capacidade por semana` : 'capacidade —'} · uma OS de 2 h custa {n.tarifaHora >= 0 ? brl(2 * n.tarifaHora) : '—'} de mão de obra, mais as peças.
      </p>
      <div className="cf-pe"><button type="submit" className="btn primary" disabled={!mudou}>Salvar</button></div>
    </form>
  )
}

function Dados() {
  const { state, act, avisar, agora, resetar } = useStore()
  const arquivo = useRef(null)
  const [imp, setImp] = useState(null) // { nome, doc, resumo, erros }
  const [restaurar, setRestaurar] = useState(false)
  const [palavra, setPalavra] = useState('')
  const info = useMemo(() => ({ kb: tamanhoKB(state), fotos: contaFotos(state) }), [state])

  const exportarJson = () => {
    baixar(`prumo-backup-${dataIso(agora)}.json`, JSON.stringify(state), 'application/json')
    avisar('Backup baixado. Guarde o arquivo fora deste aparelho.')
  }
  const exportarCsv = () => {
    baixar(`prumo-os-${dataIso(agora)}.csv`, osParaCsv(state, agora), 'text/csv;charset=utf-8')
    avisar(`${state.os.length} OS exportadas em CSV`)
  }
  const escolher = async (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    if (f.size > 200 * 1024 * 1024) return setImp({ nome: f.name, erros: ['Arquivo maior que 200 MB: não parece um backup do Prumo.'] })
    let doc
    try { doc = JSON.parse(await f.text()) } catch { return setImp({ nome: f.name, erros: ['O arquivo não é um JSON válido.'] }) }
    const v = validaBackup(doc)
    setImp({ nome: f.name, doc: v.ok ? doc : null, resumo: v.resumo, erros: v.erros })
  }
  const confirmarImport = () => {
    // Mantém quem está usando o aparelho; completa configurações novas com as atuais.
    act('dados/substituir', { estado: { ...imp.doc, config: { ...state.config, ...imp.doc.config }, sessao: state.sessao } })
    avisar(`Backup importado: ${imp.resumo.os} OS`)
    setImp(null)
  }
  const confirmarRestaurar = async () => {
    await resetar()
    setRestaurar(false); setPalavra('')
    avisar('Dados de demonstração restaurados')
  }

  return (
    <>
      <div className="cf-nums">
        <div><span>Ordens de serviço</span><b>{int(state.os.length)}</b></div>
        <div><span>Fotos</span><b>{int(info.fotos)}</b></div>
        <div><span>Ativos e peças</span><b>{int(state.ativos.length)} · {int(state.pecas.length)}</b></div>
        <div><span>Tamanho dos dados</span><b>{info.kb < 1024 ? `${dec(info.kb, 0)} KB` : `${dec(info.kb / 1024, 1)} MB`}</b></div>
      </div>
      <p className="cf-nota">Os dados ficam só neste aparelho, no navegador. Nada é enviado a servidor. Se o navegador for limpo ou o aparelho trocado, eles se perdem: baixe um backup toda semana e guarde em outro lugar.</p>
      <div>
        <div className="cf-linha">
          <div><b>Backup completo</b><p>Arquivo JSON com OS, ativos, planos, peças, equipe, fotos e configurações.</p></div>
          <button type="button" className="btn" onClick={exportarJson}><Download aria-hidden="true" />Baixar backup</button>
        </div>
        <div className="cf-linha">
          <div><b>Importar backup</b><p>Substitui todos os dados deste aparelho pelo conteúdo do arquivo. Mostra o resumo antes.</p></div>
          <button type="button" className="btn" onClick={() => arquivo.current?.click()}><Upload aria-hidden="true" />Escolher arquivo</button>
          <input ref={arquivo} className="cf-file" type="file" accept="application/json,.json" onChange={escolher} tabIndex={-1} aria-hidden="true" />
        </div>
        <div className="cf-linha">
          <div><b>OS em planilha</b><p>CSV para Excel: uma linha por OS com tempos, parada e custos (ponto e vírgula, vírgula decimal).</p></div>
          <button type="button" className="btn" onClick={exportarCsv} disabled={!state.os.length}><FileSpreadsheet aria-hidden="true" />Exportar CSV</button>
        </div>
        <div className="cf-linha">
          <div><b>Restaurar demonstração</b><p>Apaga tudo deste aparelho e volta aos dados fictícios da Vale Verde Alimentos.</p></div>
          <button type="button" className="btn danger" onClick={() => setRestaurar(true)}><RotateCcw aria-hidden="true" />Restaurar</button>
        </div>
      </div>

      {imp ? (
        <Dialogo titulo={imp.doc ? 'Substituir os dados por este backup?' : 'Não foi possível importar'} onClose={() => setImp(null)}
          rodape={<><button type="button" className="btn" onClick={() => setImp(null)}>{imp.doc ? 'Cancelar' : 'Fechar'}</button>{imp.doc ? <button type="button" className="btn primary" onClick={confirmarImport}>Substituir dados</button> : null}</>}>
          <p className="muted">Arquivo: <span className="mono">{imp.nome}</span></p>
          {imp.doc ? (
            <>
              <ul className="cf-resumo num">
                {imp.resumo.empresa ? <li>{imp.resumo.empresa}{imp.resumo.planta ? ` · ${imp.resumo.planta}` : ''}{imp.resumo.demonstracao ? ' (dados de demonstração)' : ''}</li> : null}
                <li>{int(imp.resumo.os)} OS{imp.resumo.ultimaAbertura ? `, a mais recente aberta em ${dataLonga(imp.resumo.ultimaAbertura)}` : ''}</li>
                <li>{int(imp.resumo.ativos)} ativos · {int(imp.resumo.planos)} planos preventivos · {int(imp.resumo.pecas)} peças</li>
                <li>{int(imp.resumo.tecnicos)} técnicos · {int(imp.resumo.setores)} setores · {int(imp.resumo.fotos)} fotos</li>
              </ul>
              <p className="vg-alerta">As {int(state.os.length)} OS e os demais dados atuais deste aparelho serão substituídos. Baixe um backup antes se quiser guardá-los.</p>
            </>
          ) : <Pendencias itens={imp.erros} />}
        </Dialogo>
      ) : null}

      {restaurar ? (
        <Dialogo titulo="Restaurar os dados de demonstração?" onClose={() => { setRestaurar(false); setPalavra('') }}
          rodape={<><button type="button" className="btn" onClick={() => { setRestaurar(false); setPalavra('') }}>Cancelar</button><button type="button" className="btn danger" disabled={palavra.trim().toUpperCase() !== 'RESTAURAR'} onClick={confirmarRestaurar}>Apagar e restaurar</button></>}>
          <p>Todas as {int(state.os.length)} OS, {int(info.fotos)} fotos, ativos, peças, planos e a equipe deste aparelho serão apagados e trocados pelos dados fictícios. Não dá para desfazer sem um backup.</p>
          <div className="field">
            <label htmlFor="cf-palavra">Digite RESTAURAR para confirmar</label>
            <input id="cf-palavra" className="input" value={palavra} onChange={(e) => setPalavra(e.target.value)} autoComplete="off" />
          </div>
        </Dialogo>
      ) : null}
    </>
  )
}

function Acesso() {
  const { state, act, avisar } = useStore()
  const [pin, setPin] = useState('')
  const [atual, setAtual] = useState('')
  const [erro, setErro] = useState('')
  const tem = !!state.config.pinHash
  const salvar = async () => {
    if (tem && (await hashPin(atual)) !== state.config.pinHash) return setErro('PIN atual incorreto.')
    if (!pinValido(pin)) return setErro('Use de 4 a 8 números.')
    act('config/set', { patch: { pinHash: await hashPin(pin) } }); setPin(''); setAtual(''); setErro(''); avisar('PIN definido')
  }
  const tirar = async () => {
    if ((await hashPin(atual)) !== state.config.pinHash) return setErro('PIN atual incorreto.')
    act('config/set', { patch: { pinHash: null } }); setAtual(''); setErro(''); avisar('PIN removido')
  }
  return (
    <Secao titulo="Acesso" desc={tem ? 'Trocar de perfil (gestor, técnico, solicitante) pede o PIN.' : 'Sem PIN, qualquer pessoa troca de perfil. Defina um PIN antes de usar de verdade.'}>
      <div className="stack" style={{ maxWidth: 320 }}>
        {tem ? <Campo rotulo="PIN atual" htmlFor="pin-a">{(id) => <input id={id} className="input" type="password" inputMode="numeric" maxLength={8} value={atual} onChange={(e) => { setAtual(e.target.value); setErro('') }} />}</Campo> : null}
        <Campo rotulo={tem ? 'Novo PIN' : 'PIN (4 a 8 números)'} htmlFor="pin-n" erro={erro}>{(id) => <input id={id} className="input" type="password" inputMode="numeric" maxLength={8} value={pin} onChange={(e) => { setPin(e.target.value); setErro('') }} />}</Campo>
        <div className="row"><button className="btn primary" onClick={salvar} disabled={!pin}>{tem ? 'Trocar PIN' : 'Definir PIN'}</button>{tem ? <button className="btn" onClick={tirar} disabled={!atual}>Remover PIN</button> : null}</div>
      </div>
    </Secao>
  )
}

function Sobre() {
  return (
    <Secao titulo="Sobre" desc="Versão e créditos.">
      <dl className="dl cf-sobre">
        <dt>Aplicativo</dt><dd>Prumo, ordens de serviço de manutenção · versão <span className="num">{version}</span> · dados na versão <span className="num">{VERSAO_DADOS}</span></dd>
        <dt>Desenvolvimento</dt><dd>Desenvolvido pela <a href="https://smartlcs.netlify.app/" target="_blank" rel="noopener noreferrer">SmartLCS</a></dd>
        <dt>Dados de exemplo</dt><dd>A Vale Verde Alimentos, seus ativos, pessoas e números são fictícios, criados para demonstração.</dd>
      </dl>
    </Secao>
  )
}

export default function Config() {
  const { state } = useStore()
  if (state.sessao.papel !== 'gestor') {
    return (
      <div className="page">
        <PageHead titulo="Configurações" />
        <Vazio titulo="Somente o gestor de manutenção altera as configurações">Prazos, custos e backup ficam com o gestor.</Vazio>
        <Sobre />
      </div>
    )
  }
  const [aba, setAba] = useState('sla')
  return (
    <div className="page">
      <PageHead titulo="Configurações" />
      <Tabs itens={[{ id: 'sla', nome: 'Prazos (SLA)' }, { id: 'custos', nome: 'Custos' }, { id: 'dados', nome: 'Dados' }, { id: 'acesso', nome: 'Acesso' }, { id: 'sobre', nome: 'Sobre' }]} valor={aba} onChange={setAba} rotulo="Configurações" />
      {aba === 'sla' ? <Secao titulo="Prazos por prioridade" desc="Quando uma OS passa a contar como atrasada. Conta em horas corridas, 24 h por dia."><Sla /></Secao> : null}
      {aba === 'custos' ? <Secao titulo="Custos e capacidade" desc="Base do custo das OS, da disponibilidade e das preventivas."><Parametros /></Secao> : null}
      {aba === 'dados' ? <Secao titulo="Dados" desc="Backup e restauração. Tudo fica neste aparelho."><Dados /></Secao> : null}
      {aba === 'acesso' ? <Acesso /> : null}
      {aba === 'sobre' ? <Sobre /> : null}
    </div>
  )
}
