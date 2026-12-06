import { useCallback, useMemo, useState } from 'react'
import { Pencil, Printer, PlusCircle } from 'lucide-react'
import { useStore } from '../lib/store.jsx'
import { ir } from '../lib/router.js'
import { PageHead, Vazio, StatusPill, Grafico, Tabs } from '../ui/kit.jsx'
import { CRITICIDADES, TIPOS, STATUS_ABERTOS, numeroOS } from '../domain/model.js'
import { resumoAtivo, paradaPorMes, horasParada, statusAtivo } from '../domain/kpis.js'
import { situacaoPlano } from '../domain/preventiva.js'
import { brl, dataCurta, dataLonga, dec, horasEmTexto, int, pct } from '../lib/format.js'
import { StatusAtivo, Crit, Kpi, Nada, textoVencimento, periodicidade, custoOS } from './ativos/comum.jsx'
import { useQrSvg, QrImg, linkQr, imprimirEtiqueta, Etiqueta } from './ativos/QrAtivo.jsx'
import { qtdTexto } from './ativos/PecaDialogos.jsx'
import AtivoDialogo from './ativos/AtivoDialogo.jsx'
import '../styles/ativos.css'

const JANELA = 90
const PASSO = 10
// Data curta; o ano só aparece quando não é o ano corrente.
const dataData = (ms, agora) => `${dataCurta(ms)}${new Date(ms).getFullYear() !== new Date(agora).getFullYear() ? ` ${new Date(ms).getFullYear()}` : ''}`
const mesCurto = (ms) => new Intl.DateTimeFormat('pt-BR', { month: 'short' }).format(ms).replace('.', '')

export default function AtivoDetalhe({ params }) {
  const { state, agora } = useStore()
  const ativo = state.ativos.find((a) => a.id === params.id)
  if (!ativo) {
    return (
      <div className="page at-page">
        <PageHead titulo="Ativo não encontrado" crumb={<div className="crumb"><a href="#/ativos">Ativos</a></div>} />
        <Vazio titulo="Este ativo não existe neste aparelho">Ele pode ter sido removido. <a href="#/ativos" className="at-link">Voltar para a lista de ativos</a></Vazio>
      </div>
    )
  }
  return <Detalhe ativo={ativo} state={state} agora={agora} />
}

function Detalhe({ ativo, state, agora }) {
  const [editar, setEditar] = useState(false)
  const [aba, setAba] = useState('historico')
  const [limite, setLimite] = useState(PASSO)
  const fechar = useCallback(() => setEditar(false), [])
  const gestor = state.sessao.papel === 'gestor'
  const setor = state.setores.find((s) => s.id === ativo.setorId)?.nome
  const tarifa = state.config.tarifaHora
  const r = useMemo(() => resumoAtivo(state, ativo.id, { agora, dias: JANELA }), [state, ativo.id, agora])
  const meses = useMemo(() => paradaPorMes(state, ativo.id, { agora, meses: 6 }), [state, ativo.id, agora])
  const lista = useMemo(() => state.os.filter((o) => o.ativoId === ativo.id).sort((a, b) => Date.parse(b.abertaEm) - Date.parse(a.abertaEm)), [state.os, ativo.id])
  const abertas = lista.filter((o) => STATUS_ABERTOS.includes(o.status)).length
  const antecedencia = state.config.antecedenciaPreventivaDias ?? 7
  const planos = state.planos.filter((p) => p.ativoId === ativo.id).map((p) => ({ p, s: situacaoPlano(p, agora, antecedencia) })).sort((a, b) => a.s.venc - b.s.venc)
  const svg = useQrSvg(linkQr(ativo.tag))

  // Dossiê H1: lubrificantes grau alimentício aplicados neste ativo, somados das OS.
  const h1 = useMemo(() => {
    const por = new Map()
    for (const o of lista) for (const u of o.pecasUsadas) {
      const pc = state.pecas.find((x) => x.id === u.pecaId)
      if (!pc?.h1) continue
      const em = Date.parse(o.concluidaEm || o.abertaEm)
      const x = por.get(pc.id) || { pc, qtd: 0, ultima: 0, os: o }
      x.qtd += u.qtd
      if (em > x.ultima) { x.ultima = em; x.os = o }
      por.set(pc.id, x)
    }
    return [...por.values()]
  }, [lista, state.pecas])
  const planosH1 = planos.filter(({ p }) => p.exigeH1)
  const totalParada = meses.reduce((s, m) => s + m.horas, 0)

  return (
    <div className="page at-page">
      <PageHead
        crumb={<div className="crumb"><a href="#/ativos">Ativos</a><span aria-hidden="true">/</span><span>{setor}</span></div>}
        titulo={<><span className="at-h1-tag mono">{ativo.tag}</span> {ativo.nome}</>}
        sub={<span className="at-sub"><StatusAtivo status={statusAtivo(state, ativo)} /><span>Criticidade {CRITICIDADES[ativo.criticidade]?.nome}</span><span>{int(abertas)} OS {abertas === 1 ? 'aberta' : 'abertas'}</span></span>}
      >
        {gestor ? <button type="button" className="btn" onClick={() => setEditar(true)}><Pencil aria-hidden="true" />Editar</button> : null}
        <a className="btn primary" href={`#/os/nova?ativo=${ativo.id}`}><PlusCircle aria-hidden="true" />Abrir chamado</a>
      </PageHead>

      <div className="kpis at-kpis-5" aria-label={`Indicadores dos últimos ${JANELA} dias`}>
        <Kpi rotulo="Falhas" valor={int(r.falhas)} detalhe={`corretivas registradas em ${JANELA} dias`} />
        <Kpi rotulo="MTTR" valor={r.mttr == null ? null : horasEmTexto(r.mttr)} detalhe={r.mttr == null ? `sem reparo concluído em ${JANELA} dias` : `tempo médio de reparo, ${JANELA} dias`} />
        <Kpi rotulo="MTBF" valor={r.mtbf == null ? null : dec(r.mtbf, 0)} unidade="h" detalhe={r.mtbf == null ? `sem falha em ${JANELA} dias` : `entre falhas, ${JANELA} dias`} />
        <Kpi rotulo="Disponibilidade" valor={r.disponibilidade == null ? null : pct(r.disponibilidade, 1)} detalhe={`${dec(r.horasParada, 1)} h paradas em ${JANELA} dias`} />
        <Kpi rotulo="Custo de manutenção" valor={brl(r.custo)} detalhe={`${brl(r.maoDeObra)} mão de obra + ${brl(r.pecas)} peças`} />
      </div>

      <Tabs itens={[{ id: 'historico', nome: 'Histórico' }, { id: 'planos', nome: 'Planos' }, { id: 'cadastro', nome: 'Cadastro' }]} valor={aba} onChange={setAba} rotulo="Seções do ativo" />
      {aba === 'historico' ? (
        <div className="grid at-col">
          <section className="card" aria-labelledby="h-parada">
            <div className="card-h"><h2 id="h-parada">Horas de parada por mês</h2><span className="sub num">{dec(totalParada, 1)} h em 6 meses</span></div>
            <div className="card-b">
              <Grafico tipo="bars" altura={180} rotulo={`Horas de parada por mês nos últimos 6 meses: ${meses.map((m) => `${mesCurto(m.de)} ${dec(m.horas, 1)} h`).join(', ')}`}
                dados={{ labels: meses.map((m) => mesCurto(m.de)), values: meses.map((m) => +m.horas.toFixed(1)), highlight: meses.length - 1, height: 180, format: (v) => `${dec(v, 1)} h`, tickFormat: (v) => `${dec(v, 0)} h` }} />
              {totalParada === 0 ? <p className="faint at-mt">Nenhuma parada registrada nos últimos 6 meses.</p> : null}
            </div>
          </section>

          <section className="card" aria-labelledby="h-hist">
            <div className="card-h"><h2 id="h-hist">Histórico de OS</h2><a className="at-link sub" href={`#/os?ativo=${ativo.id}&aba=todas`}>Ver na fila de OS</a></div>
            <div className="card-b">
              {lista.length === 0 ? <Vazio titulo="Nenhuma OS deste ativo">Quando alguém abrir um chamado ele aparece aqui.</Vazio> : (
                <>
                  <table className="t at-tabela" aria-label={`OS do ativo ${ativo.tag}`}>
                    <thead><tr><th>Serviço</th><th className="at-c-st">Situação</th><th className="r hide-sm at-c-h">Parada</th><th className="r hide-sm at-c-custo">Custo</th></tr></thead>
                    <tbody>
                      {lista.slice(0, limite).map((o) => {
                        const hp = o.parada ? horasParada(o, -Infinity, Infinity, agora) : null
                        const custo = custoOS(o, tarifa, agora)
                        return (
                          <tr key={o.id} onClick={() => ir(`/os/${o.id}`)}>
                            <td><div className="two"><b>{o.titulo}</b><span><a className="mono at-link" href={`#/os/${o.id}`} onClick={(e) => e.stopPropagation()}>{numeroOS(o.numero)}</a> · {TIPOS[o.tipo]} · {dataData(Date.parse(o.abertaEm), agora)}<span className="at-so-sm"> · parada {hp == null ? '—' : horasEmTexto(hp)} · {brl(custo)}</span></span></div></td>
                            <td><StatusPill status={o.status} /></td>
                            <td className="r hide-sm nowrap">{hp == null ? <Nada /> : horasEmTexto(hp)}</td>
                            <td className="r hide-sm nowrap">{brl(custo)}</td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                  {lista.length > limite ? <button type="button" className="btn at-mt" onClick={() => setLimite((l) => l + PASSO)}>Mostrar mais ({int(lista.length - limite)} restantes)</button> : null}
                  <p className="faint at-mt">{int(lista.length)} OS no total. Custo = horas apontadas × {brl(tarifa)}/h + peças aplicadas.</p>
                </>
              )}
            </div>
          </section>
        </div>
      ) : null}
      {aba === 'planos' ? (
        <div className="grid at-col at-um">
          <section className="card" aria-labelledby="h-planos">
            <div className="card-h"><h2 id="h-planos">Planos preventivos</h2><a className="at-link sub" href="#/preventivas">Preventivas</a></div>
            <div className="card-b">
              {planos.length === 0 ? <p className="faint">Nenhum plano preventivo para este ativo.</p> : (
                <ul className="list at-ul">
                  {planos.map(({ p, s }) => (
                    <li key={p.id} className="at-plano">
                      <div className="two"><b>{p.titulo}</b><span className="muted">{periodicidade(p.periodicidadeDias)} · {p.duracaoMin} min</span></div>
                      <span className={`at-venc ${s.chave}`}>{textoVencimento(s)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

        </div>
      ) : null}
      {aba === 'cadastro' ? (
        <div className="grid at-col at-um">
          <section className="card" aria-labelledby="h-qr">
            <div className="card-h"><h2 id="h-qr">QR code do equipamento</h2></div>
            <div className="card-b at-qrcard">
              {svg ? <QrImg svg={svg} rotulo={`QR code que abre a página do ${ativo.tag}`} /> : <div className="at-qrimg at-qrvazio" />}
              <div className="stack">
                <p className="muted">Cole no equipamento. Quem escanear abre chamado ou vê o histórico, também sem internet.</p>
                <a className="mono at-link at-quebra" href={`#/a/${encodeURIComponent(ativo.tag)}`}>#/a/{ativo.tag}</a>
              </div>
              <button type="button" className="btn block at-qrbtn" onClick={imprimirEtiqueta} disabled={!svg}><Printer aria-hidden="true" />Imprimir etiqueta A6</button>
            </div>
          </section>

          <section className="card" aria-labelledby="h-dados">
            <div className="card-h"><h2 id="h-dados">Dados cadastrais</h2></div>
            <div className="card-b">
              <dl className="dl at-dl">
                <dt>TAG</dt><dd className="mono">{ativo.tag}</dd>
                <dt>Setor</dt><dd>{setor || '—'}</dd>
                <dt>Criticidade</dt><dd><Crit c={ativo.criticidade} /> · {CRITICIDADES[ativo.criticidade]?.ajuda}</dd>
                <dt>Fabricante</dt><dd>{ativo.fabricante || '—'}</dd>
                <dt>Modelo</dt><dd>{ativo.modelo || '—'}</dd>
                <dt>Nº de série</dt><dd className="mono">{ativo.serie || '—'}</dd>
                <dt>Instalação</dt><dd>{ativo.instalacao ? dataLonga(Date.parse(`${ativo.instalacao}T12:00:00`)) : '—'}</dd>
                <dt>Permissões</dt><dd>{ativo.exigePermissao?.length ? ativo.exigePermissao.join(', ') : 'Nenhuma além do LOTO'}</dd>
              </dl>
            </div>
          </section>

          {h1.length || planosH1.length ? (
            <section className="card" aria-labelledby="h-h1">
              <div className="card-h"><h2 id="h-h1">Dossiê de lubrificante H1</h2></div>
              <div className="card-b stack">
                {h1.length ? (
                  <ul className="list at-ul">
                    {h1.map((x) => (
                      <li key={x.pc.id} className="at-plano">
                        <div className="two"><b>{x.pc.nome}</b><span className="muted"><span className="mono">{x.pc.codigo}</span> · última em {dataCurta(x.ultima)}, <a className="at-link" href={`#/os/${x.os.id}`}>{numeroOS(x.os.numero)}</a></span></div>
                        <span className="num nowrap">{qtdTexto(x.qtd)} {x.pc.unidade}</span>
                      </li>
                    ))}
                  </ul>
                ) : <p className="faint">Nenhum lubrificante H1 aplicado por OS até agora.</p>}
                {planosH1.length ? <p className="muted">Planos que exigem H1: {planosH1.map(({ p }) => p.titulo).join('; ')}.</p> : null}
              </div>
            </section>
          ) : null}
        </div>
      ) : null}

      {svg ? <Etiqueta ativo={ativo} setor={setor} svg={svg} empresa={`${state.meta.empresa} · ${state.meta.planta}`} /> : null}
      {editar ? <AtivoDialogo ativo={ativo} onClose={fechar} /> : null}
    </div>
  )
}
