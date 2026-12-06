import { useMemo, useState } from 'react'
import { Download } from 'lucide-react'
import { useStore } from '../lib/store.jsx'
import { PageHead, Campo } from '../ui/kit.jsx'
import { baixar } from '../lib/exportar.js'
import { MAPA, osParaSapJson, osParaSapCsv } from '../lib/sap.js'
import { STATUS_ABERTOS } from '../domain/model.js'

export default function Integracao() {
  const { state } = useStore()
  const [centro, setCentro] = useState('1000')
  const [so, setSo] = useState('abertas')
  const agora = Date.now()
  const ids = so === 'abertas' ? state.os.filter((o) => STATUS_ABERTOS.includes(o.status)).map((o) => o.id) : undefined
  const opc = { centro: centro.trim() || '1000', ids }
  const json = useMemo(() => osParaSapJson(state, agora, opc), [state, centro, so]) // eslint-disable-line react-hooks/exhaustive-deps
  const n = ids ? ids.length : state.os.length
  const dia = new Date().toISOString().slice(0, 10)

  return (
    <>
      <PageHead titulo="Integração SAP" sub="Entrega as OS no formato de ordem de manutenção do SAP PM, para o seu time de TI importar." />
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="toolbar">
          <Campo rotulo="Centro de planejamento" htmlFor="centro">
            {(id) => <input id={id} className="input" value={centro} onChange={(e) => setCentro(e.target.value)} maxLength={4} />}
          </Campo>
          <Campo rotulo="Quais OS" htmlFor="so">
            {(id) => (
              <select id={id} className="input" value={so} onChange={(e) => setSo(e.target.value)}>
                <option value="abertas">Somente abertas</option>
                <option value="todas">Todas</option>
              </select>
            )}
          </Campo>
          <span className="grow" />
          <button className="btn" onClick={() => baixar(`prumo-sap-${dia}.json`, json, 'application/json')}><Download size={16} aria-hidden="true" />JSON ({n})</button>
          <button className="btn primary" onClick={() => baixar(`prumo-sap-${dia}.csv`, osParaSapCsv(state, agora, opc), 'text/csv;charset=utf-8')}><Download size={16} aria-hidden="true" />CSV ({n})</button>
        </div>
        <p className="muted" style={{ margin: '8px 0 0' }}>
          O Prumo funciona offline e não se conecta ao SAP sozinho. Estes arquivos entram no SAP por importação (LSMW, Excel upload ou um serviço
          OData do seu time). Os códigos são o padrão do SAP PM; confirme os do seu cliente.
        </p>
      </div>
      <div className="grid cols-2">
        <section className="card">
          <h2 style={{ fontSize: 15, margin: "0 0 8px" }}>Como cada campo vira SAP</h2>
          <table className="t"><thead><tr><th>Prumo</th><th>SAP PM</th></tr></thead>
            <tbody>{MAPA.map(([a, b]) => <tr key={a}><td>{a}</td><td>{b}</td></tr>)}</tbody></table>
        </section>
        <section className="card">
          <h2 style={{ fontSize: 15, margin: "0 0 8px" }}>Prévia (primeiras linhas)</h2>
          <pre className="mono" tabIndex={0} aria-label="Prévia do JSON" style={{ maxHeight: 360, overflow: 'auto', fontSize: 12 }}>{json.split('\n').slice(0, 40).join('\n')}</pre>
        </section>
      </div>
    </>
  )
}
