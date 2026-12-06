// Triagem de chamado (abrir ou recusar) e atribuição de técnico, direto da Visão geral.
import { useMemo, useState } from 'react'
import { useStore } from '../../lib/store.jsx'
import { validaTransicao } from '../../domain/reducer.js'
import { numeroOS, PRIORIDADES } from '../../domain/model.js'
import { resumoTecnicos } from '../../domain/kpis.js'
import { Dialogo, Pendencias, Avatar } from '../../ui/kit.jsx'
import { relativo } from '../../lib/format.js'

export default function Atribuir({ os, modo, onClose }) {
  const { state, act, avisar, agora } = useStore()
  const [tec, setTec] = useState(os.tecnicoId || '')
  const [erros, setErros] = useState([])
  const [recusar, setRecusar] = useState(false)
  const ativo = state.ativos.find((a) => a.id === os.ativoId)
  const tecnicos = state.tecnicos.filter((t) => t.ativo !== false)
  const carga = useMemo(() => resumoTecnicos(state, { agora }), [state, agora])
  const papel = state.sessao.papel
  const triagem = modo === 'triagem'

  const confirmar = () => {
    if (!triagem && !tec) return setErros(['Escolha um técnico'])
    if (triagem) {
      const teste = { ...state, os: state.os.map((o) => (o.id === os.id ? { ...o, tecnicoId: tec || null } : o)) }
      const v = validaTransicao(teste, os.id, 'aberta', papel)
      if (!v.ok) return setErros(v.motivos)
    }
    if (tec && tec !== os.tecnicoId) act('os/atribuir', { id: os.id, tecnicoId: tec })
    if (triagem) act('os/transitar', { id: os.id, para: 'aberta' })
    const nome = tecnicos.find((t) => t.id === tec)?.nome
    avisar(`${numeroOS(os.numero)} ${triagem ? 'aberta' : 'atribuída'}${nome ? ` para ${nome}` : ', sem técnico'}`)
    onClose()
  }
  const cancelar = () => {
    if (!recusar) return setRecusar(true)
    const v = validaTransicao(state, os.id, 'cancelada', papel)
    if (!v.ok) return setErros(v.motivos)
    act('os/transitar', { id: os.id, para: 'cancelada' })
    avisar(`${numeroOS(os.numero)} cancelada`)
    onClose()
  }

  return (
    <Dialogo
      titulo={triagem ? `Triagem do chamado ${numeroOS(os.numero)}` : `Atribuir ${numeroOS(os.numero)}`}
      onClose={onClose}
      rodape={<>
        {triagem ? <button type="button" className="btn danger" onClick={cancelar}>{recusar ? 'Confirmar: cancelar chamado' : 'Recusar chamado'}</button> : null}
        <span className="vg-grow" />
        <button type="button" className="btn" onClick={onClose}>Voltar</button>
        <button type="button" className="btn primary" onClick={confirmar}>{triagem ? (tec ? 'Abrir e atribuir' : 'Abrir sem técnico') : 'Atribuir'}</button>
      </>}
    >
      <div className="vg-resumo-os">
        <div className="row"><span className="tag">{ativo?.tag || '—'}</span><b>{os.titulo}</b></div>
        <p className="muted">{ativo?.nome || 'Ativo removido'} · prioridade {PRIORIDADES[os.prioridade]?.nome.toLowerCase()} · aberto {relativo(Date.parse(os.abertaEm), agora)} por {os.solicitante || '—'}</p>
        {os.descricao ? <p>{os.descricao}</p> : null}
      </div>
      <fieldset className="vg-escolha">
        <legend className="label">Técnico responsável</legend>
        {tecnicos.map((t) => (
          <label key={t.id} className="vg-opcao">
            <input type="radio" name="tecnico" value={t.id} checked={tec === t.id} onChange={() => { setTec(t.id); setErros([]) }} />
            <Avatar nome={t.nome} sm />
            <span className="vg-opcao-t"><b>{t.nome}</b><span>{t.funcao} · {t.turno}</span></span>
            <span className="num muted nowrap">{carga[t.id]?.abertas ?? 0} {carga[t.id]?.abertas === 1 ? 'OS aberta' : 'OS abertas'}</span>
          </label>
        ))}
        {triagem ? (
          <label className="vg-opcao">
            <input type="radio" name="tecnico" value="" checked={tec === ''} onChange={() => setTec('')} />
            <span className="vg-opcao-t"><b>Decidir depois</b><span>A OS fica aberta na fila, sem técnico</span></span>
          </label>
        ) : null}
      </fieldset>
      {recusar ? <p className="vg-alerta" role="alert">O chamado será cancelado e não poderá ser reaberto. Clique de novo para confirmar.</p> : null}
      <Pendencias itens={erros} />
    </Dialogo>
  )
}
