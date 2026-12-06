// Barra de ação principal da OS: um botão primário pelo status e perfil, o resto secundário.
// Toda transição passa por validaTransicao antes; se faltar algo, a lista do que falta aparece na própria barra.
import { useCallback, useState } from 'react'
import { Ellipsis, X } from 'lucide-react'
import { useStore } from '../../lib/store.jsx'
import { validaTransicao } from '../../domain/reducer.js'
import { acoesOS, numeroOS, PRIORIDADES, MOTIVOS_ESPERA } from '../../domain/model.js'
import { Dialogo, Pendencias, Campo } from '../../ui/kit.jsx'

const AVISO = {
  triar: 'Chamado aceito e aberto',
  cancelar: 'OS cancelada',
  iniciar: 'Serviço iniciado. O apontamento de tempo começou.',
  entregar: 'Serviço enviado para liberação',
  esperar: 'OS em espera',
  retomar: 'Serviço retomado. O apontamento de tempo começou.',
  liberar: 'Equipamento liberado para produzir',
  devolver: 'OS devolvida para execução',
  encerrar: 'OS encerrada',
  reabrir: 'OS reaberta',
}
const TITULO_PEND = {
  triar: 'Para abrir a OS, falta:',
  iniciar: 'Antes de iniciar, confirme a segurança no checklist:',
  retomar: 'Para retomar, falta:',
  entregar: 'Para enviar para liberação, falta:',
  liberar: 'Para liberar o equipamento, falta:',
}
const MOTIVO = {
  cancelar: { rotulo: 'Motivo do cancelamento', texto: 'A OS fica no histórico como cancelada e não pode ser reaberta. Se a linha estiver parada por ela, a parada é encerrada agora.', botao: 'Cancelar OS', perigo: true },
  reabrir: { rotulo: 'Motivo da reabertura', texto: 'A OS volta para execução e precisa de nova liberação. Se houve parada de linha, ela volta a contar.', botao: 'Reabrir OS' },
  devolver: { rotulo: 'O que precisa ser refeito', texto: 'O serviço volta para o técnico antes da liberação. O motivo fica no histórico.', botao: 'Devolver para execução' },
}

export default function Acoes({ o, papel, dono, onPend }) {
  const { state, act, agora, avisar } = useStore()
  const [pend, setPend] = useState(null)
  const [dlg, setDlg] = useState(null)
  const [mais, setMais] = useState(false)
  // Fechar estável: o Dialogo do kit refaz o foco quando onClose muda de identidade.
  const fecharDlg = useCallback(() => setDlg(null), [])
  const fecharMais = useCallback(() => setMais(false), [])
  const acoes = acoesOS(o, papel, dono)
  if (!acoes.length) {
    if (o.status === 'aguardando_liberacao') return <p className="os-proximo">Serviço entregue. Aguardando a liberação da produção ou da qualidade.</p>
    if (o.status === 'solicitada') return <p className="os-proximo">Chamado aguardando a triagem do gestor de manutenção.</p>
    return null
  }
  const primaria = acoes.find((a) => a.primaria)
  const secundarias = acoes.filter((a) => a !== primaria)
  // O que falta para o botão principal, calculado sempre (o botão nunca fica desabilitado sem dizer por quê).
  const falta = primaria ? validaTransicao(state, o.id, primaria.para, papel, new Date(agora).toISOString()).motivos.length : 0

  const mostraPend = (a, motivos) => { const p = { titulo: TITULO_PEND[a.id] || 'Não foi possível concluir:', motivos }; setPend(p); onPend?.(p) }
  const executar = (a, extra = {}) => {
    const v = validaTransicao(state, o.id, a.para, papel, new Date().toISOString(), extra.motivoEspera ?? null)
    setDlg(null)
    if (!v.ok) { mostraPend(a, v.motivos); return }
    act('os/transitar', { id: o.id, para: a.para, ...extra })
    setPend(null)
    avisar(AVISO[a.id] || 'Feito')
  }
  const clicar = (a) => { setMais(false); if (a.dialogo) setDlg(a); else executar(a) }
  const botao = (a, cls = '') => (
    <button key={a.id} type="button" className={`btn ${a.perigo ? 'danger' : ''} ${cls}`} onClick={() => clicar(a)}>{a.rotulo}</button>
  )

  return (
    <>
      <div className="os-acoes" role="region" aria-label="Ações da OS">
        {pend ? (
          <div className="os-pend" role="alert">
            <div className="os-pend-h"><b>{pend.titulo}</b>
              <button type="button" className="btn ghost sm" onClick={() => setPend(null)} aria-label="Fechar a lista de pendências"><X /></button>
            </div>
            <Pendencias itens={pend.motivos} />
          </div>
        ) : null}
        <div className="os-acoes-l">
          {primaria ? (
            <button type="button" className="btn primary lg os-primaria" onClick={() => clicar(primaria)}>
              {primaria.rotulo}
            </button>
          ) : null}
          {primaria && falta ? <span className="os-falta">{falta === 1 ? 'Falta 1 item' : `Faltam ${falta} itens`}</span> : null}
          <span className="os-sec-inline">{secundarias.map((a) => botao(a, 'lg'))}</span>
          {secundarias.length ? (
            <button type="button" className="btn lg os-mais" onClick={() => setMais(true)} aria-label="Mais ações"><Ellipsis /></button>
          ) : null}
        </div>
      </div>

      {mais ? (
        <Dialogo titulo="Mais ações" onClose={fecharMais}>
          <div className="stack">{secundarias.map((a) => botao(a, 'lg block'))}</div>
        </Dialogo>
      ) : null}
      {dlg?.dialogo === 'espera' ? <DialogoEspera o={o} onClose={fecharDlg} onOk={(motivoEspera, obs) => {
        executar(dlg, { motivoEspera })
        if (obs) act('os/comentar', { id: o.id, texto: `Espera (${MOTIVOS_ESPERA[motivoEspera]}): ${obs}` })
      }} /> : null}
      {dlg?.dialogo === 'motivo' ? <DialogoMotivo o={o} cfg={MOTIVO[dlg.id]} onClose={fecharDlg} onOk={(motivo) => executar(dlg, { motivo })} /> : null}
      {dlg?.dialogo === 'triagem' ? <DialogoTriagem o={o} onClose={fecharDlg} onOk={(prio, tec) => {
        // A transição é validada já com o técnico escolhido (a regra pede setor ou técnico).
        const sim = { ...state, os: state.os.map((x) => (x.id === o.id ? { ...x, tecnicoId: tec || x.tecnicoId } : x)) }
        const v = validaTransicao(sim, o.id, 'aberta', papel, new Date().toISOString())
        setDlg(null)
        if (!v.ok) { mostraPend(dlg, v.motivos); return }
        if (prio !== o.prioridade) act('os/atualizar', { id: o.id, patch: { prioridade: prio } })
        if (tec && tec !== o.tecnicoId) act('os/atribuir', { id: o.id, tecnicoId: tec })
        act('os/transitar', { id: o.id, para: 'aberta' })
        setPend(null)
        avisar(AVISO.triar)
      }} /> : null}
    </>
  )
}

function DialogoEspera({ o, onClose, onOk }) {
  const [m, setM] = useState('')
  const [obs, setObs] = useState('')
  const [erro, setErro] = useState('')
  return (
    <Dialogo titulo={`Colocar ${numeroOS(o.numero)} em espera`} onClose={onClose} rodape={<>
      <button type="button" className="btn" onClick={onClose}>Voltar</button>
      <button type="button" className="btn primary" onClick={() => (m ? onOk(m, obs.trim()) : setErro('Escolha o motivo da espera'))}>Colocar em espera</button>
    </>}>
      <p className="muted">O apontamento de tempo para e a espera passa a contar separada do reparo.</p>
      <fieldset className="os-opcoes">
        <legend className="label">Motivo da espera</legend>
        {Object.entries(MOTIVOS_ESPERA).map(([k, nome]) => (
          <label key={k}><input type="radio" name="motivo-espera" value={k} checked={m === k} onChange={() => { setM(k); setErro('') }} />{nome}</label>
        ))}
        {erro ? <span className="os-erro" role="alert">{erro}</span> : null}
      </fieldset>
      <Campo rotulo="Detalhe (opcional)" dica="Ex.: pedido de compra 4471, previsão sexta-feira">
        {(id) => <textarea id={id} className="textarea" value={obs} onChange={(e) => setObs(e.target.value)} />}
      </Campo>
    </Dialogo>
  )
}

function DialogoMotivo({ o, cfg, onClose, onOk }) {
  const [txt, setTxt] = useState('')
  const [erro, setErro] = useState('')
  return (
    <Dialogo titulo={`${cfg.botao} · ${numeroOS(o.numero)}`} onClose={onClose} rodape={<>
      <button type="button" className="btn" onClick={onClose}>Voltar</button>
      <button type="button" className={`btn ${cfg.perigo ? 'danger' : 'primary'}`} onClick={() => (txt.trim() ? onOk(txt.trim()) : setErro('Escreva o motivo: ele fica no histórico da OS'))}>{cfg.botao}</button>
    </>}>
      <p>{cfg.texto}</p>
      <Campo rotulo={cfg.rotulo} erro={erro}>
        {(id) => <textarea id={id} className="textarea" value={txt} onChange={(e) => { setTxt(e.target.value); setErro('') }} required />}
      </Campo>
    </Dialogo>
  )
}

function DialogoTriagem({ o, onClose, onOk }) {
  const { state } = useStore()
  const [prio, setPrio] = useState(o.prioridade)
  const [tec, setTec] = useState(o.tecnicoId || '')
  return (
    <Dialogo titulo={`Triagem de ${numeroOS(o.numero)}`} onClose={onClose} rodape={<>
      <button type="button" className="btn" onClick={onClose}>Voltar</button>
      <button type="button" className="btn primary" onClick={() => onOk(prio, tec || null)}>Aceitar e abrir</button>
    </>}>
      <p className="muted">Confirme a prioridade e escolha quem executa. A OS sai de "Solicitada" e entra na fila da manutenção.</p>
      <Campo rotulo="Prioridade" dica={PRIORIDADES[prio]?.ajuda}>
        {(id) => (
          <select id={id} className="select" value={prio} onChange={(e) => setPrio(e.target.value)}>
            {Object.entries(PRIORIDADES).map(([k, p]) => <option key={k} value={k}>{p.nome}</option>)}
          </select>
        )}
      </Campo>
      <Campo rotulo="Técnico responsável" dica="Pode ficar sem técnico e ser atribuída depois.">
        {(id) => (
          <select id={id} className="select" value={tec} onChange={(e) => setTec(e.target.value)}>
            <option value="">Sem técnico por enquanto</option>
            {state.tecnicos.filter((t) => t.ativo !== false).map((t) => <option key={t.id} value={t.id}>{t.nome} · {t.funcao}</option>)}
          </select>
        )}
      </Campo>
    </Dialogo>
  )
}
