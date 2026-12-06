// Cadastro e edição de ativo (só gestor). Valida TAG única no formato LLL-000.
import { useState } from 'react'
import { useStore } from '../../lib/store.jsx'
import { Dialogo, Campo } from '../../ui/kit.jsx'
import { CRITICIDADES, STATUS_ATIVO } from '../../domain/model.js'
import { dataIso } from '../../lib/format.js'
import { validaAtivo } from './regras.js'

const PERMISSOES = ['Elétrica', 'Altura', 'Espaço confinado', 'Trabalho a quente', 'Gás', 'Pressão', 'NR-13']

export default function AtivoDialogo({ ativo, onClose }) {
  const { state, act, agora, avisar } = useStore()
  const [f, setF] = useState(() => ({
    tag: '', nome: '', setorId: '', criticidade: '', fabricante: '', modelo: '', serie: '', instalacao: '', status: 'operando', exigePermissao: [],
    ...ativo, exigePermissao: ativo?.exigePermissao || [],
  }))
  const [erros, setErros] = useState({})
  const set = (patch) => setF((x) => ({ ...x, ...patch }))
  const opcoesPermissao = [...new Set([...PERMISSOES, ...state.ativos.flatMap((a) => a.exigePermissao || [])])]

  function salvar(e) {
    e.preventDefault()
    const er = validaAtivo(f, state.ativos, dataIso(agora))
    setErros(er)
    if (Object.keys(er).length) return
    const dados = { ...f, tag: f.tag.trim().toUpperCase(), nome: f.nome.trim(), fabricante: f.fabricante.trim(), modelo: f.modelo.trim(), serie: f.serie.trim() }
    act('ativo/salvar', { dados })
    avisar(ativo ? `${dados.tag} atualizado` : `${dados.tag} cadastrado`)
    onClose()
  }

  return (
    <Dialogo titulo={ativo ? `Editar ${ativo.tag}` : 'Novo ativo'} onClose={onClose} largo
      rodape={<><button type="button" className="btn" onClick={onClose}>Cancelar</button><button type="submit" form="form-ativo" className="btn primary">Salvar ativo</button></>}>
      <form id="form-ativo" className="at-form" onSubmit={salvar} noValidate>
        <Campo rotulo="TAG" dica="3 letras, hífen e 3 números. Vai na etiqueta com QR." erro={erros.tag}>
          {(id) => <input id={id} className="input mono" value={f.tag} maxLength={7} autoCapitalize="characters" placeholder="MIS-002" aria-invalid={!!erros.tag} onChange={(e) => set({ tag: e.target.value.toUpperCase() })} />}
        </Campo>
        <Campo rotulo="Nome do equipamento" erro={erros.nome}>
          {(id) => <input id={id} className="input" value={f.nome} aria-invalid={!!erros.nome} onChange={(e) => set({ nome: e.target.value })} />}
        </Campo>
        <Campo rotulo="Setor" erro={erros.setorId}>
          {(id) => <select id={id} className="select" value={f.setorId} aria-invalid={!!erros.setorId} onChange={(e) => set({ setorId: e.target.value })}><option value="">Escolha…</option>{state.setores.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}</select>}
        </Campo>
        <Campo rotulo="Criticidade" dica={CRITICIDADES[f.criticidade]?.ajuda || 'A: para a linha ou afeta o alimento. B: tem contorno. C: apoio.'} erro={erros.criticidade}>
          {(id) => <select id={id} className="select" value={f.criticidade} aria-invalid={!!erros.criticidade} onChange={(e) => set({ criticidade: e.target.value })}><option value="">Escolha…</option>{Object.entries(CRITICIDADES).map(([k, v]) => <option key={k} value={k}>{v.nome}</option>)}</select>}
        </Campo>
        <Campo rotulo="Fabricante">{(id) => <input id={id} className="input" value={f.fabricante} onChange={(e) => set({ fabricante: e.target.value })} />}</Campo>
        <Campo rotulo="Modelo">{(id) => <input id={id} className="input" value={f.modelo} onChange={(e) => set({ modelo: e.target.value })} />}</Campo>
        <Campo rotulo="Nº de série">{(id) => <input id={id} className="input mono" value={f.serie} onChange={(e) => set({ serie: e.target.value })} />}</Campo>
        <Campo rotulo="Instalação" erro={erros.instalacao}>
          {(id) => <input id={id} type="date" className="input" value={f.instalacao || ''} max={dataIso(agora)} aria-invalid={!!erros.instalacao} onChange={(e) => set({ instalacao: e.target.value })} />}
        </Campo>
        {ativo ? (
          <Campo rotulo="Situação" dica="Muda sozinha com as OS de parada; ajuste aqui só para corrigir.">
            {(id) => <select id={id} className="select" value={f.status} onChange={(e) => set({ status: e.target.value })}>{Object.entries(STATUS_ATIVO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>}
          </Campo>
        ) : null}
        <fieldset className="at-fieldset at-span">
          <legend className="label">Permissões exigidas para intervir</legend>
          <div className="at-checks">
            {opcoesPermissao.map((p) => (
              <label key={p} className="check">
                <input type="checkbox" checked={f.exigePermissao.includes(p)} onChange={(e) => set({ exigePermissao: e.target.checked ? [...f.exigePermissao, p] : f.exigePermissao.filter((x) => x !== p) })} />
                <span>{p}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </form>
    </Dialogo>
  )
}
