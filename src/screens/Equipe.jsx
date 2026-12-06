// Equipe: técnicos (carga, horas e MTTR pessoal em 30 dias) e setores. O gestor cria, edita e desativa; os outros consultam.
import { useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import { useStore } from '../lib/store.jsx'
import { PageHead, Tabs, Avatar, Campo, Dialogo, Vazio } from '../ui/kit.jsx'
import { resumoTecnicos } from '../domain/kpis.js'
import { STATUS_ABERTOS } from '../domain/model.js'
import { dec, int } from '../lib/format.js'
import '../styles/visao.css'

const TURNOS = ['1º turno', '2º turno', '3º turno', 'Comercial', 'Plantão']
const mesmoNome = (a, b) => a.trim().toLocaleLowerCase('pt-BR') === b.trim().toLocaleLowerCase('pt-BR')

function TecnicoDialogo({ tecnico, onClose }) {
  const { state, act, avisar } = useStore()
  const [d, setD] = useState(() => ({ nome: '', funcao: '', turno: '1º turno', ativo: true, ...tecnico }))
  const [erros, setErros] = useState({})
  const abertas = tecnico ? state.os.filter((o) => o.tecnicoId === tecnico.id && STATUS_ABERTOS.includes(o.status)).length : 0
  const set = (k) => (e) => setD((x) => ({ ...x, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }))
  const salvar = (e) => {
    e.preventDefault()
    const er = {}
    if (d.nome.trim().length < 3) er.nome = 'Informe o nome completo (3 letras ou mais).'
    else if (state.tecnicos.some((t) => t.id !== tecnico?.id && mesmoNome(t.nome, d.nome))) er.nome = 'Já existe um técnico com esse nome.'
    if (!d.funcao.trim()) er.funcao = 'Informe a função (ex.: Mecânico industrial).'
    if (!d.turno) er.turno = 'Escolha o turno.'
    setErros(er)
    if (Object.keys(er).length) return
    act('tecnico/salvar', { dados: { ...(tecnico ? { id: tecnico.id } : {}), nome: d.nome.trim(), funcao: d.funcao.trim(), turno: d.turno, ativo: d.ativo } })
    avisar(tecnico ? `${d.nome.trim()} atualizado` : `${d.nome.trim()} cadastrado na equipe`)
    onClose()
  }
  return (
    <Dialogo titulo={tecnico ? `Editar ${tecnico.nome}` : 'Novo técnico'} onClose={onClose}
      rodape={<><button type="button" className="btn" onClick={onClose}>Cancelar</button><button type="submit" form="eq-tec" className="btn primary">Salvar</button></>}>
      <form id="eq-tec" className="stack" onSubmit={salvar} noValidate>
        <Campo rotulo="Nome" erro={erros.nome}>{(id) => <input id={id} className="input" value={d.nome} onChange={set('nome')} autoComplete="off" aria-invalid={!!erros.nome} />}</Campo>
        <Campo rotulo="Função" dica="Aparece no quadro do turno e na escolha do responsável." erro={erros.funcao}>{(id) => <input id={id} className="input" value={d.funcao} onChange={set('funcao')} aria-invalid={!!erros.funcao} />}</Campo>
        <Campo rotulo="Turno" erro={erros.turno}>{(id) => (
          <select id={id} className="select" value={d.turno} onChange={set('turno')}>
            {[...new Set([...TURNOS, d.turno].filter(Boolean))].map((t) => <option key={t}>{t}</option>)}
          </select>
        )}</Campo>
        {tecnico ? (
          <label className="check">
            <input type="checkbox" checked={d.ativo !== false} onChange={set('ativo')} />
            <span>Ativo na equipe<br /><span className="muted" style={{ fontSize: 12 }}>Desativado não aparece no quadro do turno nem na atribuição. O histórico fica.</span></span>
          </label>
        ) : null}
        {tecnico && d.ativo === false && abertas ? <p className="vg-alerta" role="alert">{abertas} {abertas === 1 ? 'OS aberta continua atribuída' : 'OS abertas continuam atribuídas'} a {tecnico.nome.split(' ')[0]}. Reatribua na fila de OS.</p> : null}
      </form>
    </Dialogo>
  )
}

function SetorDialogo({ setor, onClose }) {
  const { state, act, avisar } = useStore()
  const [d, setD] = useState(() => ({ nome: '', ativo: true, ...setor }))
  const [erro, setErro] = useState('')
  const salvar = (e) => {
    e.preventDefault()
    if (d.nome.trim().length < 2) return setErro('Informe o nome do setor.')
    if (state.setores.some((s) => s.id !== setor?.id && mesmoNome(s.nome, d.nome))) return setErro('Já existe um setor com esse nome.')
    act('setor/salvar', { dados: { ...(setor ? { id: setor.id } : {}), nome: d.nome.trim(), ativo: d.ativo !== false } })
    avisar(setor ? 'Setor atualizado' : `Setor ${d.nome.trim()} criado`)
    onClose()
  }
  return (
    <Dialogo titulo={setor ? `Editar ${setor.nome}` : 'Novo setor'} onClose={onClose}
      rodape={<><button type="button" className="btn" onClick={onClose}>Cancelar</button><button type="submit" form="eq-setor" className="btn primary">Salvar</button></>}>
      <form id="eq-setor" className="stack" onSubmit={salvar} noValidate>
        <Campo rotulo="Nome do setor" dica="Ex.: Embalagem, Utilidades, Câmaras e expedição." erro={erro}>{(id) => <input id={id} className="input" value={d.nome} onChange={(e) => { setD({ ...d, nome: e.target.value }); setErro('') }} aria-invalid={!!erro} />}</Campo>
        {setor ? (
          <label className="check">
            <input type="checkbox" checked={d.ativo !== false} onChange={(e) => setD({ ...d, ativo: e.target.checked })} />
            <span>Setor em uso<br /><span className="muted" style={{ fontSize: 12 }}>Desativar não apaga ativos nem OS do setor.</span></span>
          </label>
        ) : null}
      </form>
    </Dialogo>
  )
}

export default function Equipe() {
  const { state, agora } = useStore()
  const [aba, setAba] = useState('tecnicos')
  const [editando, setEditando] = useState(null) // { tipo, item }
  const gestor = state.sessao.papel === 'gestor'
  const resumo = useMemo(() => resumoTecnicos(state, { agora, dias: 30 }), [state, agora])
  const tecnicos = [...state.tecnicos].sort((a, b) => (a.ativo === false) - (b.ativo === false) || a.nome.localeCompare(b.nome, 'pt-BR'))
  const ativos = state.tecnicos.filter((t) => t.ativo !== false).length
  const abrir = (tipo, item = null) => gestor && setEditando({ tipo, item })

  return (
    <div className="page">
      <PageHead titulo="Equipe" sub={<span className="num">{ativos} {ativos === 1 ? 'técnico ativo' : 'técnicos ativos'} · {state.setores.filter((s) => s.ativo !== false).length} setores{gestor ? '' : ' · somente consulta'}</span>}>
        {gestor ? <button type="button" className="btn primary" onClick={() => abrir(aba === 'tecnicos' ? 'tecnico' : 'setor')}><Plus aria-hidden="true" />{aba === 'tecnicos' ? 'Novo técnico' : 'Novo setor'}</button> : null}
      </PageHead>
      <Tabs rotulo="Cadastros da equipe" valor={aba} onChange={setAba} itens={[{ id: 'tecnicos', nome: 'Técnicos', n: state.tecnicos.length }, { id: 'setores', nome: 'Setores', n: state.setores.length }]} />

      {aba === 'tecnicos' ? (
        state.tecnicos.length ? (
          <table className="t">
            <caption className="sr">Técnicos com OS abertas, horas apontadas e MTTR dos últimos 30 dias</caption>
            <thead><tr>
              <th scope="col">Técnico</th><th scope="col" className="hide-sm">Turno</th><th scope="col" className="r">OS abertas</th>
              <th scope="col" className="r hide-sm">Horas apontadas (30 dias)</th><th scope="col" className="r hide-sm">MTTR (30 dias)</th>
              <th scope="col" className="eq-sit">Situação</th>{gestor ? <th scope="col" className="eq-acoes"><span className="sr">Ações</span></th> : null}
            </tr></thead>
            <tbody>
              {tecnicos.map((t) => {
                const r = resumo[t.id] || { abertas: 0, horas: 0, mttr: null, corretivas: 0 }
                return (
                  <tr key={t.id} className={`${t.ativo === false ? 'inativo' : ''}${gestor ? '' : ' eq-sem-clique'}`} onClick={() => abrir('tecnico', t)}>
                    <td>
                      <div className="row">
                        <Avatar nome={t.nome} />
                        <div className="two"><b>{t.nome}</b><span>{t.funcao}<span className="eq-sm"> · {t.turno} · {dec(r.horas, 1)} h em 30 dias · MTTR {r.mttr == null ? '—' : `${dec(r.mttr, 1)} h`}</span></span></div>
                      </div>
                    </td>
                    <td className="hide-sm">{t.turno}</td>
                    <td className="r">{int(r.abertas)}</td>
                    <td className="r hide-sm">{dec(r.horas, 1)} <span className="muted">h</span></td>
                    <td className="r hide-sm" title={r.mttr == null ? 'Nenhuma corretiva concluída por este técnico nos últimos 30 dias' : `${r.corretivas} corretivas concluídas`}>{r.mttr == null ? <span className="muted">—</span> : <>{dec(r.mttr, 1)} <span className="muted">h</span></>}</td>
                    <td className="eq-sit">{t.ativo === false ? <span className="pill outline">Desativado</span> : <span className="muted">Ativo</span>}</td>
                    {gestor ? <td className="eq-acoes"><button type="button" className="btn ghost sm" onClick={(e) => { e.stopPropagation(); abrir('tecnico', t) }} aria-label={`Editar ${t.nome}`}>Editar</button></td> : null}
                  </tr>
                )
              })}
            </tbody>
          </table>
        ) : <Vazio titulo="Nenhum técnico cadastrado">{gestor ? 'Cadastre a equipe para atribuir OS e acompanhar o turno.' : 'O gestor ainda não cadastrou a equipe.'}</Vazio>
      ) : (
        state.setores.length ? (
          <table className="t">
            <caption className="sr">Setores da planta com ativos e OS abertas</caption>
            <thead><tr>
              <th scope="col">Setor</th><th scope="col" className="r">Ativos</th><th scope="col" className="r">OS abertas</th>
              <th scope="col" className="eq-sit">Situação</th>{gestor ? <th scope="col" className="eq-acoes"><span className="sr">Ações</span></th> : null}
            </tr></thead>
            <tbody>
              {state.setores.map((s) => (
                <tr key={s.id} className={`${s.ativo === false ? 'inativo' : ''}${gestor ? '' : ' eq-sem-clique'}`} onClick={() => abrir('setor', s)}>
                  <td><b style={{ fontWeight: 500 }}>{s.nome}</b></td>
                  <td className="r">{int(state.ativos.filter((a) => a.setorId === s.id).length)}</td>
                  <td className="r">{int(state.os.filter((o) => o.setorId === s.id && STATUS_ABERTOS.includes(o.status)).length)}</td>
                  <td className="eq-sit">{s.ativo === false ? <span className="pill outline">Desativado</span> : <span className="muted">Em uso</span>}</td>
                  {gestor ? <td className="eq-acoes"><button type="button" className="btn ghost sm" onClick={(e) => { e.stopPropagation(); abrir('setor', s) }} aria-label={`Editar ${s.nome}`}>Editar</button></td> : null}
                </tr>
              ))}
            </tbody>
          </table>
        ) : <Vazio titulo="Nenhum setor cadastrado">{gestor ? 'Crie os setores da planta (Embalagem, Utilidades…) para organizar ativos e OS.' : 'O gestor ainda não cadastrou os setores.'}</Vazio>
      )}

      {editando?.tipo === 'tecnico' ? <TecnicoDialogo tecnico={editando.item} onClose={() => setEditando(null)} /> : null}
      {editando?.tipo === 'setor' ? <SetorDialogo setor={editando.item} onClose={() => setEditando(null)} /> : null}
    </div>
  )
}
