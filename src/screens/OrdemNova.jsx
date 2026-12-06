import { useMemo, useRef, useState } from 'react'
import { Camera, X, ShieldAlert, CircleCheck } from 'lucide-react'
import { useStore, novoId } from '../lib/store.jsx'
import { ir, useRota } from '../lib/router.js'
import { PageHead, Campo } from '../ui/kit.jsx'
import { PRIORIDADES, TIPOS, numeroOS } from '../domain/model.js'
import { reduzirImagem } from '../lib/imagem.js'
import { montaChecklist } from '../domain/reducer.js'

const SINTOMAS = ['Não liga', 'Parou durante a produção', 'Vazamento', 'Ruído ou vibração anormal', 'Temperatura fora do limite', 'Falha no sensor ou alarme', 'Ajuste ou regulagem']
const MAX_FOTOS = 4

// Prioridade sugerida a partir do que o operador informa: parada de linha em ativo crítico é urgente.
export function sugerePrioridade({ parada, criticidade }) {
  if (parada && criticidade === 'A') return 'urgente'
  if (parada) return 'alta'
  return criticidade === 'A' ? 'media' : 'baixa'
}

export default function OrdemNova() {
  const { state, act, avisar } = useStore()
  const { query } = useRota()
  const papel = state.sessao.papel
  const [f, setF] = useState(() => ({
    ativoId: query.ativo || '', titulo: '', descricao: '', parada: false, prioridade: '', tipo: 'corretiva',
    tecnicoId: papel === 'tecnico' ? state.sessao.tecnicoId : '', prazo: '',
  }))
  const [fotos, setFotos] = useState([])
  const [erros, setErros] = useState({})
  const [enviado, setEnviado] = useState(null)
  const [lendo, setLendo] = useState(false)
  const inputFoto = useRef(null)
  const ativo = state.ativos.find((a) => a.id === f.ativoId)
  const sugerida = useMemo(() => sugerePrioridade({ parada: f.parada, criticidade: ativo?.criticidade }), [f.parada, ativo])
  const prioridade = f.prioridade || sugerida
  const set = (patch) => setF((x) => ({ ...x, ...patch }))

  const porSetor = state.setores.map((s) => ({ s, itens: state.ativos.filter((a) => a.setorId === s.id) })).filter((g) => g.itens.length)

  async function addFotos(ev) {
    const arqs = [...ev.target.files].slice(0, MAX_FOTOS - fotos.length)
    ev.target.value = ''
    if (!arqs.length) return
    setLendo(true)
    try {
      const novas = []
      for (const a of arqs) novas.push({ id: novoId(), dataUrl: await reduzirImagem(a), legenda: '', em: new Date().toISOString(), por: state.sessao.nome })
      setFotos((x) => [...x, ...novas])
    } catch (e) { avisar(e.message || 'Não foi possível ler a foto', 'erro') } finally { setLendo(false) }
  }

  function enviar(e) {
    e.preventDefault()
    const er = {}
    if (!f.ativoId) er.ativoId = 'Escolha o equipamento'
    if (f.titulo.trim().length < 5) er.titulo = 'Descreva o problema em poucas palavras (mínimo 5 letras)'
    setErros(er)
    if (Object.keys(er).length) { document.querySelector('[data-erro]')?.focus(); return }
    const uid = novoId()
    const dados = {
      titulo: f.titulo, descricao: f.descricao, ativoId: f.ativoId, setorId: ativo.setorId, prioridade, paradaLinha: f.parada,
      tipo: papel === 'solicitante' ? 'corretiva' : f.tipo, tecnicoId: papel === 'solicitante' ? null : f.tecnicoId || null,
      prazo: f.prazo ? new Date(f.prazo).toISOString() : null, fotos,
      checklist: montaChecklist([], uid, { seguranca: f.tipo !== 'melhoria' }),
    }
    act('os/criar', { uid, dados, ...(papel === 'tecnico' ? { forcaStatus: 'aberta' } : {}) })
    if (papel === 'solicitante') setEnviado({ numero: state.seq.os + 1, ativo, parada: f.parada })
    else { avisar(`OS-${String(state.seq.os + 1).padStart(4, '0')} criada`); ir(`/os/${uid}`) }
  }

  if (enviado) {
    return (
      <div className="page" style={{ maxWidth: 560 }}>
        <div className="stack" style={{ textAlign: 'center', padding: '40px 0' }}>
          <CircleCheck aria-hidden="true" style={{ width: 40, height: 40, margin: '0 auto', color: 'var(--positive)' }} />
          <h1 style={{ fontSize: 22 }}>Chamado {numeroOS(enviado.numero)} aberto</h1>
          <p className="muted">A manutenção recebeu o chamado do equipamento <b className="mono">{enviado.ativo.tag}</b>{enviado.parada ? ' e vai tratar como parada de linha' : ''}. Você acompanha em “Meus chamados” e libera o equipamento quando o serviço terminar.</p>
          <div className="actions" style={{ justifyContent: 'center' }}>
            <a className="btn primary" href="#/os">Meus chamados</a>
            <button className="btn" onClick={() => { setEnviado(null); setF({ ...f, ativoId: '', titulo: '', descricao: '', parada: false, prioridade: '' }); setFotos([]) }}>Abrir outro</button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="page" style={{ maxWidth: 760 }}>
      <PageHead titulo={papel === 'solicitante' ? 'Abrir chamado' : 'Nova OS'} sub={papel === 'solicitante' ? 'Três campos bastam: equipamento, o que aconteceu e se a linha parou.' : 'Registre o serviço. O checklist de segurança (LOTO) e o de liberação entram automaticamente.'} />
      <form className="stack" style={{ gap: 18 }} onSubmit={enviar} noValidate>
        <Campo rotulo="Equipamento" erro={erros.ativoId}>
          {(id) => (
            <select id={id} className="select" value={f.ativoId} onChange={(e) => set({ ativoId: e.target.value, prioridade: '' })} aria-invalid={!!erros.ativoId} data-erro={erros.ativoId ? '' : undefined}>
              <option value="">Escolha o equipamento…</option>
              {porSetor.map(({ s, itens }) => <optgroup key={s.id} label={s.nome}>{itens.map((a) => <option key={a.id} value={a.id}>{a.tag} · {a.nome}</option>)}</optgroup>)}
            </select>
          )}
        </Campo>
        {ativo?.exigePermissao?.length ? (
          <div className="finding" role="note"><ShieldAlert aria-hidden="true" /><div className="grow">Este equipamento exige <b>permissão de trabalho</b>: {ativo.exigePermissao.join(', ')}.</div></div>
        ) : null}

        <div className="field">
          <span className="label">O que aconteceu?</span>
          <div className="row" style={{ flexWrap: 'wrap', gap: 6 }} role="group" aria-label="Sintomas comuns">
            {SINTOMAS.map((s) => <button type="button" key={s} className="btn sm" aria-pressed={f.titulo === s} onClick={() => set({ titulo: s })} style={f.titulo === s ? { background: 'var(--active)' } : undefined}>{s}</button>)}
          </div>
        </div>
        <Campo rotulo="Resumo do problema" erro={erros.titulo} dica="Curto e específico: “Solda do saco abrindo”, não “Máquina com defeito”.">
          {(id) => <input id={id} className="input" value={f.titulo} maxLength={120} onChange={(e) => set({ titulo: e.target.value })} aria-invalid={!!erros.titulo} data-erro={!erros.ativoId && erros.titulo ? '' : undefined} placeholder="Ex.: Esteira parando sem alarme" />}
        </Campo>
        <Campo rotulo="Detalhes (opcional)">
          {(id) => <textarea id={id} className="textarea" value={f.descricao} onChange={(e) => set({ descricao: e.target.value })} placeholder="Quando começou, o que o operador viu, produto afetado…" />}
        </Campo>

        <label className="check" style={{ padding: '10px 12px', border: '1px solid var(--control)', borderRadius: 8, background: f.parada ? 'var(--pill-negative-bg)' : undefined }}>
          <input type="checkbox" checked={f.parada} onChange={(e) => set({ parada: e.target.checked, prioridade: '' })} />
          <span><b style={{ fontWeight: 500 }}>A linha ou o equipamento está parado</b><br /><span className="muted" style={{ fontSize: 13 }}>Começa a contar o tempo de parada e a prioridade sobe.</span></span>
        </label>

        <div className="grid cols-2" style={{ gap: 16 }}>
          <Campo rotulo="Prioridade" dica={`${PRIORIDADES[prioridade].ajuda}${!f.prioridade ? ' (sugerida)' : ''}`}>
            {(id) => <select id={id} className="select" value={prioridade} onChange={(e) => set({ prioridade: e.target.value })}>{Object.entries(PRIORIDADES).map(([k, v]) => <option key={k} value={k}>{v.nome}</option>)}</select>}
          </Campo>
          {papel !== 'solicitante' ? (
            <Campo rotulo="Tipo">
              {(id) => <select id={id} className="select" value={f.tipo} onChange={(e) => set({ tipo: e.target.value })}>{['corretiva', 'inspecao', 'melhoria'].map((k) => <option key={k} value={k}>{TIPOS[k]}</option>)}</select>}
            </Campo>
          ) : null}
          {papel === 'gestor' ? (
            <>
              <Campo rotulo="Técnico responsável" dica="Deixe em branco para o time puxar a OS.">
                {(id) => <select id={id} className="select" value={f.tecnicoId} onChange={(e) => set({ tecnicoId: e.target.value })}><option value="">Sem técnico</option>{state.tecnicos.filter((t) => t.ativo !== false).map((t) => <option key={t.id} value={t.id}>{t.nome} · {t.funcao}</option>)}</select>}
              </Campo>
              <Campo rotulo="Prazo (opcional)" dica="Sem prazo, vale o SLA da prioridade.">
                {(id) => <input id={id} className="input" type="datetime-local" value={f.prazo} onChange={(e) => set({ prazo: e.target.value })} />}
              </Campo>
            </>
          ) : null}
        </div>

        <div className="field">
          <span className="label">Fotos (até {MAX_FOTOS})</span>
          <div className="row" style={{ flexWrap: 'wrap', gap: 10 }}>
            {fotos.map((x) => (
              <div key={x.id} style={{ position: 'relative' }}>
                <img src={x.dataUrl} alt="Foto anexada ao chamado" width="84" height="84" style={{ objectFit: 'cover', borderRadius: 8, border: '1px solid var(--border)' }} />
                <button type="button" className="btn sm" aria-label="Remover foto" onClick={() => setFotos((a) => a.filter((y) => y.id !== x.id))} style={{ position: 'absolute', top: -8, right: -8, width: 28, padding: 0, borderRadius: '50%' }}><X /></button>
              </div>
            ))}
            {fotos.length < MAX_FOTOS ? (
              <>
                <button type="button" className="btn" onClick={() => inputFoto.current?.click()} disabled={lendo}><Camera aria-hidden="true" />{lendo ? 'Lendo…' : 'Tirar foto'}</button>
                <input ref={inputFoto} className="sr" type="file" accept="image/*" capture="environment" multiple onChange={addFotos} tabIndex={-1} aria-hidden="true" />
              </>
            ) : null}
          </div>
        </div>

        <div className="actions" style={{ marginTop: 4 }}>
          <button type="submit" className="btn primary lg">{papel === 'solicitante' ? 'Enviar chamado' : 'Criar OS'}</button>
          <a className="btn lg" href="#/os">Cancelar</a>
        </div>
      </form>
    </div>
  )
}
