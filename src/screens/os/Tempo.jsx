// Tempo da OS: apontamento ao vivo (iniciar/pausar), lançamento manual validado, total e esperas com motivo.
import { useState } from 'react'
import { Play, Pause, Trash2 } from 'lucide-react'
import { useStore } from '../../lib/store.jsx'
import { tempoApontado, minutosEntre, validaLancamento, MOTIVOS_ESPERA } from '../../domain/model.js'
import { duracao, dataCurta, hora, dataIso } from '../../lib/format.js'
import { Secao } from './comum.jsx'

export default function Tempo({ o, pode, gestor }) {
  const { state, act, agora, avisar } = useStore()
  const [manual, setManual] = useState(false)
  const aps = o.apontamentos || []
  const aberto = aps.find((a) => !a.fim)
  const total = tempoApontado(o, agora)
  const esperas = o.esperas || []
  const totalEspera = esperas.reduce((s, e) => s + minutosEntre(e.inicio, e.fim, agora), 0)
  const nome = (id) => state.tecnicos.find((t) => t.id === id)?.nome || 'Técnico não informado'
  const podeIniciar = pode && o.status === 'em_execucao' && !!(o.tecnicoId || state.sessao.tecnicoId)

  return (
    <Secao id="sec-tempo" titulo="Tempo" sub={`${duracao(total)} apontados`}>
      <div className="os-crono">
        <div className="os-crono-v">
          <span className="os-rot">{aberto ? `Apontando desde ${hora(Date.parse(aberto.inicio))}` : 'Total apontado'}</span>
          <b className="num">{duracao(aberto ? minutosEntre(aberto.inicio, null, agora) : total)}</b>
          {aberto ? <span className="os-quem">{nome(aberto.tecnicoId)} · total da OS {duracao(total)}</span> : null}
        </div>
        {pode && aberto ? (
          <button type="button" className="btn lg os-noprint" onClick={() => { act('os/apontar', { id: o.id, acao: 'parar' }); avisar('Apontamento pausado') }}><Pause aria-hidden="true" />Pausar apontamento</button>
        ) : podeIniciar ? (
          <button type="button" className="btn lg os-noprint" onClick={() => { act('os/apontar', { id: o.id, acao: 'iniciar' }); avisar('Apontamento iniciado') }}><Play aria-hidden="true" />Iniciar apontamento</button>
        ) : pode && !aberto && o.status !== 'em_execucao' ? (
          <span className="os-ajuda os-noprint">O apontamento ao vivo funciona com a OS em execução. Use o lançamento manual para registrar tempo esquecido.</span>
        ) : null}
      </div>

      <h3 className="os-sub">Apontamentos</h3>
      {aps.length ? (
        <ul className="os-rows">
          {[...aps].sort((a, b) => Date.parse(b.inicio) - Date.parse(a.inicio)).map((a) => (
            <li key={a.id} className="os-linha">
              <div className="grow">
                <b>{nome(a.tecnicoId)}{a.manual ? <span className="pill outline os-chip">Manual</span> : null}</b>
                <span>{dataCurta(Date.parse(a.inicio))}, {hora(Date.parse(a.inicio))} às {a.fim ? hora(Date.parse(a.fim)) : 'agora'}</span>
              </div>
              <span className="v">{duracao(minutosEntre(a.inicio, a.fim, agora))}</span>
              {gestor && a.manual ? (
                <button type="button" className="btn ghost sm os-noprint" onClick={() => { act('os/apontar', { id: o.id, acao: 'remover', apId: a.id }); avisar('Lançamento manual removido') }} aria-label="Remover lançamento manual"><Trash2 /></button>
              ) : null}
            </li>
          ))}
          <li className="os-linha os-total"><div className="grow"><b>Total apontado</b></div><span className="v">{duracao(total)}</span></li>
        </ul>
      ) : <p className="os-vazio">Nenhum tempo apontado ainda. O apontamento começa ao iniciar a OS.</p>}

      {pode ? (manual ? <Lancamento o={o} gestor={gestor} onFim={() => setManual(false)} /> : (
        <button type="button" className="btn os-noprint os-mt" onClick={() => setManual(true)}>Lançar tempo manualmente</button>
      )) : null}

      <h3 className="os-sub">Esperas</h3>
      {esperas.length ? (
        <ul className="os-rows">
          {esperas.map((e, i) => (
            <li key={i} className="os-linha">
              <div className="grow">
                <b>{MOTIVOS_ESPERA[e.motivo] || e.motivo}</b>
                <span>{dataCurta(Date.parse(e.inicio))}, {hora(Date.parse(e.inicio))} às {e.fim ? hora(Date.parse(e.fim)) : 'agora (em andamento)'}</span>
              </div>
              <span className="v">{duracao(minutosEntre(e.inicio, e.fim, agora))}</span>
            </li>
          ))}
          <li className="os-linha os-total"><div className="grow"><b>Total em espera</b><span>Fora do tempo de reparo (MTTR)</span></div><span className="v">{duracao(totalEspera)}</span></li>
        </ul>
      ) : <p className="os-vazio">Sem esperas registradas.</p>}
    </Secao>
  )
}

function Lancamento({ o, gestor, onFim }) {
  const { state, act, agora, avisar } = useStore()
  const [dia, setDia] = useState(dataIso(agora))
  const [ini, setIni] = useState('')
  const [fim, setFim] = useState('')
  const [tec, setTec] = useState((gestor ? o.tecnicoId : state.sessao.tecnicoId) || '')
  const [erro, setErro] = useState('')
  const enviar = (e) => {
    e.preventDefault()
    const a = Date.parse(`${dia}T${ini}`) // data e hora locais do aparelho
    const b = Date.parse(`${dia}T${fim}`)
    const er = validaLancamento(a, b, Date.now()) || (!tec ? 'Escolha o técnico' : null)
    if (er) { setErro(er); return }
    act('os/apontar', { id: o.id, acao: 'manual', inicio: new Date(a).toISOString(), fim: new Date(b).toISOString(), tecnicoId: tec })
    avisar(`Lançadas ${duracao((b - a) / 60000)}`)
    onFim()
  }
  return (
    <form className="os-form os-lanc" onSubmit={enviar} noValidate>
      <fieldset>
        <legend className="label">Lançamento manual</legend>
        <div className="os-lanc-g">
          <div className="field"><label htmlFor="lanc-dia">Data</label><input id="lanc-dia" type="date" className="input" value={dia} max={dataIso(agora)} onChange={(e) => { setDia(e.target.value); setErro('') }} /></div>
          <div className="field"><label htmlFor="lanc-ini">Início</label><input id="lanc-ini" type="time" className="input" value={ini} onChange={(e) => { setIni(e.target.value); setErro('') }} /></div>
          <div className="field"><label htmlFor="lanc-fim">Fim</label><input id="lanc-fim" type="time" className="input" value={fim} onChange={(e) => { setFim(e.target.value); setErro('') }} /></div>
          {gestor ? (
            <div className="field"><label htmlFor="lanc-tec">Técnico</label>
              <select id="lanc-tec" className="select" value={tec} onChange={(e) => setTec(e.target.value)}>
                <option value="">Escolha</option>
                {state.tecnicos.filter((t) => t.ativo !== false).map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
              </select>
            </div>
          ) : null}
        </div>
        {erro ? <span className="os-erro" role="alert">{erro}</span> : null}
        <div className="os-linha-form os-mt">
          <button type="submit" className="btn">Lançar tempo</button>
          <button type="button" className="btn" onClick={onFim}>Cancelar</button>
        </div>
      </fieldset>
    </form>
  )
}
