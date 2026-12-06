// Cadastro e edição de plano preventivo (só gestor): tarefas editáveis, periodicidade, duração, LOTO e H1.
import { useRef, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { useStore } from '../../lib/store.jsx'
import { Dialogo, Campo } from '../../ui/kit.jsx'
import { dataIso } from '../../lib/format.js'
import { validaPlano, parseNum } from './regras.js'

export default function PlanoDialogo({ plano, ativoId, onClose }) {
  const { state, act, agora, avisar } = useStore()
  const seq = useRef(0)
  const linha = (t) => ({ k: seq.current++, t })
  const [f, setF] = useState(() => ({
    ativoId: plano?.ativoId || ativoId || '', titulo: plano?.titulo || '', periodicidadeDias: String(plano?.periodicidadeDias ?? 30),
    duracaoMin: String(plano?.duracaoMin ?? 60), tecnicoId: plano?.tecnicoId || '', obs: plano?.obs || '',
    exigeLoto: plano ? plano.exigeLoto !== false : true, exigeH1: !!plano?.exigeH1, ativo: plano ? plano.ativo !== false : true,
    ultima: dataIso(plano ? Date.parse(plano.ultimaExecucao) : agora),
  }))
  const [tarefas, setTarefas] = useState(() => (plano?.tarefas?.length ? plano.tarefas : ['']).map(linha))
  const [erros, setErros] = useState({})
  const set = (patch) => setF((x) => ({ ...x, ...patch }))

  function salvar(e) {
    e.preventDefault()
    const lista = tarefas.map((x) => x.t.trim()).filter(Boolean)
    const er = validaPlano({ ...f, tarefas: lista }, dataIso(agora))
    setErros(er)
    if (Object.keys(er).length) return
    const mesmaData = plano && dataIso(Date.parse(plano.ultimaExecucao)) === f.ultima
    const dados = {
      ...(plano ? { id: plano.id } : {}), ativoId: f.ativoId, titulo: f.titulo.trim(), tarefas: lista,
      periodicidadeDias: parseNum(f.periodicidadeDias), duracaoMin: parseNum(f.duracaoMin), tecnicoId: f.tecnicoId || null,
      exigeLoto: f.exigeLoto, exigeH1: f.exigeH1, ativo: f.ativo, obs: f.obs.trim(),
      // meio-dia local: a data escolhida não muda de dia ao virar ISO em UTC
      ultimaExecucao: mesmaData ? plano.ultimaExecucao : new Date(`${f.ultima}T12:00:00`).toISOString(),
    }
    act('plano/salvar', { dados })
    avisar(plano ? 'Plano atualizado' : 'Plano criado')
    onClose()
  }

  return (
    <Dialogo titulo={plano ? 'Editar plano preventivo' : 'Novo plano preventivo'} onClose={onClose} largo
      rodape={<><button type="button" className="btn" onClick={onClose}>Cancelar</button><button type="submit" form="form-plano" className="btn primary">Salvar plano</button></>}>
      <form id="form-plano" className="at-form" onSubmit={salvar} noValidate>
        <Campo rotulo="Ativo" erro={erros.ativoId}>
          {(id) => <select id={id} className="select" value={f.ativoId} aria-invalid={!!erros.ativoId} onChange={(e) => set({ ativoId: e.target.value })}><option value="">Escolha…</option>{[...state.ativos].sort((a, b) => a.tag.localeCompare(b.tag)).map((a) => <option key={a.id} value={a.id}>{a.tag} · {a.nome}</option>)}</select>}
        </Campo>
        <Campo rotulo="Título" erro={erros.titulo}>{(id) => <input id={id} className="input" value={f.titulo} aria-invalid={!!erros.titulo} onChange={(e) => set({ titulo: e.target.value })} />}</Campo>
        <Campo rotulo="Periodicidade (dias)" dica="Conta a partir da última execução" erro={erros.periodicidadeDias}>
          {(id) => <input id={id} className="input num" inputMode="numeric" value={f.periodicidadeDias} aria-invalid={!!erros.periodicidadeDias} onChange={(e) => set({ periodicidadeDias: e.target.value })} />}
        </Campo>
        <Campo rotulo="Duração prevista (min)" erro={erros.duracaoMin}>
          {(id) => <input id={id} className="input num" inputMode="numeric" value={f.duracaoMin} aria-invalid={!!erros.duracaoMin} onChange={(e) => set({ duracaoMin: e.target.value })} />}
        </Campo>
        <Campo rotulo="Técnico padrão">
          {(id) => <select id={id} className="select" value={f.tecnicoId} onChange={(e) => set({ tecnicoId: e.target.value })}><option value="">Sem técnico padrão</option>{state.tecnicos.filter((t) => t.ativo !== false).map((t) => <option key={t.id} value={t.id}>{t.nome} · {t.funcao}</option>)}</select>}
        </Campo>
        <Campo rotulo="Última execução" erro={erros.ultima}>
          {(id) => <input id={id} type="date" className="input" value={f.ultima} max={dataIso(agora)} aria-invalid={!!erros.ultima} onChange={(e) => set({ ultima: e.target.value })} />}
        </Campo>

        <fieldset className="at-fieldset at-span">
          <legend className="label">Tarefas do checklist</legend>
          <ol className="at-tarefas">
            {tarefas.map((x, i) => (
              <li key={x.k}>
                <span className="faint num" aria-hidden="true">{i + 1}.</span>
                <input className="input" aria-label={`Tarefa ${i + 1}`} value={x.t} onChange={(e) => setTarefas((ts) => ts.map((y) => (y.k === x.k ? { ...y, t: e.target.value } : y)))} />
                <button type="button" className="btn ghost" aria-label={`Remover tarefa ${i + 1}`} disabled={tarefas.length === 1} onClick={() => setTarefas((ts) => ts.filter((y) => y.k !== x.k))}><Trash2 aria-hidden="true" /></button>
              </li>
            ))}
          </ol>
          <button type="button" className="btn sm" onClick={() => setTarefas((ts) => [...ts, linha('')])}><Plus aria-hidden="true" />Adicionar tarefa</button>
          {erros.tarefas ? <span className="at-erro" role="alert">{erros.tarefas}</span> : null}
        </fieldset>

        <div className="at-span at-checks">
          <label className="check"><input type="checkbox" checked={f.exigeLoto} onChange={(e) => set({ exigeLoto: e.target.checked })} /><span>Exige bloqueio LOTO<br /><span className="faint">A OS gerada traz os itens de segurança antes das tarefas</span></span></label>
          <label className="check"><input type="checkbox" checked={f.exigeH1} onChange={(e) => set({ exigeH1: e.target.checked })} /><span>Exige lubrificante H1<br /><span className="faint">Grau alimentício, contato incidental</span></span></label>
          <label className="check"><input type="checkbox" checked={f.ativo} onChange={(e) => set({ ativo: e.target.checked })} /><span>Plano ativo<br /><span className="faint">Desmarque para pausar sem apagar</span></span></label>
        </div>
        <Campo rotulo="Observação">{(id) => <textarea id={id} className="textarea at-span" value={f.obs} onChange={(e) => set({ obs: e.target.value })} />}</Campo>
      </form>
    </Dialogo>
  )
}
