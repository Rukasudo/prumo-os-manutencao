import { Printer, Download } from 'lucide-react'
import { useRota, casa } from '../lib/router.js'
import { useStore } from '../lib/store.jsx'
import { PageHead, StatusPill, Prio, Vazio } from '../ui/kit.jsx'
import { baixar } from '../lib/exportar.js'
import { osParaSap } from '../lib/sap.js'
import { STATUS, TIPOS, tempoApontado, custoPecas, custoMaoDeObra, numeroOS } from '../domain/model.js'
import { brl, duracao, dataHora } from '../lib/format.js'

const Bloco = ({ titulo, children }) => (
  <section className="card" style={{ marginBottom: 12, breakInside: 'avoid' }}>
    <div className="card-h"><h2 style={{ fontSize: 14, margin: 0 }}>{titulo}</h2></div>
    <div className="card-b">{children}</div>
  </section>
)
const Par = ({ k, v }) => <><dt>{k}</dt><dd>{v || '—'}</dd></>

export default function FichaOS() {
  const { state } = useStore()
  const { path } = useRota()
  const id = casa('/os/:id/ficha', path)?.id
  const agora = Date.now()
  const o = state.os.find((x) => x.id === id)
  if (!o) return <Vazio titulo="OS não encontrada">Volte para a lista de ordens de serviço.</Vazio>
  const ativo = state.ativos.find((a) => a.id === o.ativoId)
  const setor = state.setores.find((s) => s.id === o.setorId)
  const tec = (i) => state.tecnicos.find((t) => t.id === i)?.nome
  const min = tempoApontado(o, agora)
  const mo = custoMaoDeObra(o, state.config.tarifaHora, agora)
  const pecas = custoPecas(o)
  const sap = osParaSap(state, o, agora)
  const num = numeroOS(o.numero)

  return (
    <>
      <PageHead titulo={`Ficha ${num}`} sub={o.titulo}>
        <button className="btn no-print" onClick={() => window.print()}><Printer size={16} aria-hidden="true" />Imprimir / PDF</button>
      </PageHead>
      <div className="grid cols-2">
        <div>
          <Bloco titulo="Identificação">
            <dl className="dl">
              <Par k="Situação" v={<StatusPill status={o.status} />} /><Par k="Prioridade" v={<Prio p={o.prioridade} />} />
              <Par k="Tipo" v={TIPOS[o.tipo]} /><Par k="Ativo" v={ativo && `${ativo.tag} · ${ativo.nome}`} />
              <Par k="Setor" v={setor?.nome} /><Par k="Solicitante" v={o.solicitante} /><Par k="Técnico" v={tec(o.tecnicoId)} />
              <Par k="Aberta em" v={dataHora(Date.parse(o.abertaEm))} /><Par k="Prazo" v={o.prazo && dataHora(Date.parse(o.prazo))} />
            </dl>
            {o.descricao && <p>{o.descricao}</p>}
          </Bloco>
          <Bloco titulo={`Horas de serviço · ${duracao(min)}`}>
            {(o.apontamentos || []).length === 0 ? <p className="muted">Nenhum apontamento.</p> : (
              <table className="t"><thead><tr><th>Técnico</th><th>Início</th><th>Fim</th><th className="right">Tempo</th></tr></thead>
                <tbody>{o.apontamentos.map((a) => (
                  <tr key={a.id}><td>{tec(a.tecnicoId)}</td><td>{dataHora(Date.parse(a.inicio))}</td><td>{a.fim ? dataHora(Date.parse(a.fim)) : 'em andamento'}</td>
                    <td className="right num">{duracao(Math.round(((a.fim ? Date.parse(a.fim) : agora) - Date.parse(a.inicio)) / 60000))}</td></tr>))}</tbody></table>
            )}
            <p className="muted">Mão de obra {brl(mo)} · Peças {brl(pecas)} · <strong>Total {brl(mo + pecas)}</strong></p>
          </Bloco>
          <Bloco titulo="Causa e serviço realizado">
            <dl className="dl"><Par k="Causa" v={o.causa} /><Par k="Serviço" v={o.acao} /></dl>
          </Bloco>
          <Bloco titulo={`Fotos (${(o.fotos || []).length})`}>
            {(o.fotos || []).length === 0 ? <p className="muted">Sem fotos anexadas.</p> : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(150px,1fr))', gap: 8 }}>
                {o.fotos.map((f, i) => <img key={i} src={f.dataUrl || f} alt={`Foto ${i + 1} da ${num}`} style={{ width: '100%', aspectRatio: '4/3', objectFit: 'cover', borderRadius: 6, border: '1px solid var(--line, #d8dfdb)' }} />)}
              </div>
            )}
          </Bloco>
        </div>
        <div>
          <Bloco titulo="Checklist">
            <ul className="list" style={{ listStyle: "none", padding: 0, margin: 0 }}>{(o.checklist || []).map((c) => <li key={c.id}>{c.feito ? '☑' : '☐'} {c.texto}</li>)}</ul>
          </Bloco>
          <Bloco titulo="Assinaturas digitais">
            <div className="grid cols-2">
              {[['tecnico', 'Técnico executor'], ['solicitante', 'Liberação da produção']].map(([k, rot]) => {
                const a = o.assinaturas?.[k]
                return (
                  <div key={k}>
                    <div style={{ height: 90, border: '1px dashed var(--line, #c9d3ce)', borderRadius: 6, display: 'grid', placeItems: 'center' }}>
                      {a ? <img src={a.dataUrl} alt={`Assinatura: ${a.nome}`} style={{ maxHeight: 80, maxWidth: '100%' }} /> : <span className="muted">Pendente</span>}
                    </div>
                    <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>{rot}{a ? ` · ${a.nome} · ${dataHora(Date.parse(a.em))}` : ''}</div>
                  </div>
                )
              })}
            </div>
          </Bloco>
          <Bloco titulo="Integração SAP PM">
            <dl className="dl">
              <Par k="Serviço (API)" v={<span className="mono">API_MAINTENANCEORDER · A_MaintenanceOrder</span>} />
              <Par k="Tipo de ordem" v={sap.MaintenanceOrderType} /><Par k="Prioridade SAP" v={sap.MaintenancePriority} />
              <Par k="Equipamento" v={sap.Equipment} /><Par k="Centro" v={sap.MaintenancePlanningPlant} />
              <Par k="Status SAP" v={sap.SystemStatus} /><Par k="Horas reais" v={sap.ActualWorkHours} />
            </dl>
            <button className="btn no-print" onClick={() => baixar(`${num}-sap.json`, JSON.stringify(sap, null, 2), 'application/json')}><Download size={16} aria-hidden="true" />JSON desta OS</button>
          </Bloco>
          <Bloco titulo="Histórico">
            <ul className="list" style={{ listStyle: "none", padding: 0, margin: 0 }}>{(o.historico || []).map((h, i) => <li key={i}><span className="muted">{dataHora(Date.parse(h.em))}</span> {h.evento} {h.detalhe && <span className="muted">· {h.detalhe}</span>}</li>)}</ul>
          </Bloco>
        </div>
      </div>
    </>
  )
}
