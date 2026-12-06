// Detalhe da OS: o que o técnico usa ao lado da máquina e o que o auditor lê depois.
// Pergunta da tela: "o que falta para esta máquina voltar a produzir, e quem fez o quê?"
import { Printer, OctagonAlert, Lock } from 'lucide-react'
import { useState } from 'react'
import { useStore } from '../lib/store.jsx'
import {
  TIPOS, MOTIVOS_ESPERA, STATUS_ABERTOS, CRITICIDADES, numeroOS, nomeSolicitante, ehDoSolicitante, minutosEntre, custoOS, acoesOS,
} from '../domain/model.js'
import { prazoOS } from '../domain/kpis.js'
import { duracao, relativo, dataHora, brl } from '../lib/format.js'
import { PageHead, StatusPill, Prio, Avatar, Vazio, Tabs } from '../ui/kit.jsx'
import { Secao, dataHoraCompleta } from './os/comum.jsx'
import Acoes from './os/Acoes.jsx'
import Checklist from './os/Checklist.jsx'
import Tempo from './os/Tempo.jsx'
import CausaAcao from './os/CausaAcao.jsx'
import PecasOS from './os/PecasOS.jsx'
import Fotos from './os/Fotos.jsx'
import Assinaturas from './os/Assinaturas.jsx'
import Historico from './os/Historico.jsx'
import '../styles/os.css'

export default function OrdemDetalhe({ params }) {
  const { state, agora } = useStore()
  const o = state.os.find((x) => x.id === params.id)
  const papel = state.sessao.papel
  const [aba, setAba] = useState('resumo')
  const voltar = papel === 'solicitante' ? 'Meus chamados' : 'Ordens de serviço'

  if (!o) {
    return (
      <div className="page os-page">
        <PageHead titulo="OS não encontrada" crumb={<nav className="crumb" aria-label="Trilha"><a href="#/os">{voltar}</a></nav>} />
        <Vazio titulo="Esta ordem de serviço não existe neste aparelho.">
          <p>Ela pode ter sido apagada ou o link está incompleto. <a className="os-link" href="#/os">Voltar para {voltar.toLowerCase()}</a></p>
        </Vazio>
      </div>
    )
  }

  const num = numeroOS(o.numero)
  const ativo = state.ativos.find((a) => a.id === o.ativoId)
  const setor = state.setores.find((s) => s.id === o.setorId)
  const tecnico = state.tecnicos.find((t) => t.id === o.tecnicoId)
  const final = o.status === 'encerrada' || o.status === 'cancelada'
  const dono = papel === 'solicitante' && ehDoSolicitante(o, state.sessao.nome)
  const deOutroTecnico = papel === 'tecnico' && !!o.tecnicoId && o.tecnicoId !== state.sessao.tecnicoId
  // Quem executa: gestor em qualquer status aberto; técnico só nas suas (ou sem dono) depois da triagem.
  const executa = !final && (papel === 'gestor' || (papel === 'tecnico' && !deOutroTecnico && ['aberta', 'em_execucao', 'em_espera', 'aguardando_liberacao'].includes(o.status)))
  const libera = !final && o.status === 'aguardando_liberacao' && (papel === 'gestor' || dono)
  const gestor = papel === 'gestor'
  const solicitante = papel === 'solicitante'
  const espera = o.status === 'em_espera' ? (o.esperas || []).find((e) => !e.fim) : null
  const paradaAberta = o.parada && !o.parada.fim && STATUS_ABERTOS.includes(o.status)

  const leitura = final
    ? `OS ${o.status === 'encerrada' ? 'encerrada' : 'cancelada'}: registro somente leitura.`
    : deOutroTecnico ? `Atribuída a ${tecnico?.nome || 'outro técnico'}. Você vê esta OS somente para consulta.`
      : solicitante && !dono ? 'Chamado de outra pessoa: somente consulta.'
        : papel === 'tecnico' && o.status === 'solicitada' ? 'Chamado ainda em triagem: o gestor define prioridade e técnico antes da execução.'
          : null

  const abas = (solicitante
    ? [['resumo', 'Resumo'], ...(libera ? [['liberacao', 'Liberação']] : []), ['fotos', 'Fotos'], ['historico', 'Histórico']]
    : [['resumo', 'Resumo'], ['checklist', 'Checklist'], ['execucao', 'Execução'], ['fotos', 'Fotos'], ['assinaturas', 'Assinaturas'], ['historico', 'Histórico']]
  ).map(([id, nome]) => ({ id, nome }))
  const painel = (id, filhos) => <div className={`os-pane${aba === id ? ' on' : ''}`} role="tabpanel" hidden={aba !== id}>{filhos}</div>
  const temAcoes = acoesOS(o, papel, dono).length > 0 && !leitura

  return (
    <div className={`page os-page${temAcoes ? ' tem-acoes' : ''}`}>
      <div className="os-print-head" aria-hidden="true">
        <div><b>{state.meta.empresa}</b><span>{state.meta.planta}</span></div>
        <div className="r"><b>Ordem de serviço {num}</b><span>Emitida em {dataHoraCompleta(agora)} por {state.sessao.nome}</span></div>
      </div>

      <PageHead
        titulo={o.titulo}
        crumb={<nav className="crumb" aria-label="Trilha"><a href="#/os">{voltar}</a><span aria-hidden="true">›</span><span className="mono" aria-current="page">{num}</span></nav>}
      >
        <a className="btn" href={`#/os/${o.id}/ficha`}>Ficha completa e SAP</a>
        <button type="button" className="btn" onClick={() => window.print()}><Printer aria-hidden="true" />Imprimir OS</button>
      </PageHead>

      <div className="os-meta">
        <StatusPill status={o.status} />
        <Prio p={o.prioridade} />
        <span>{TIPOS[o.tipo] || o.tipo}</span>
        {ativo ? <span className="os-ativo"><a className="tag" href={`#/ativos/${ativo.id}`} aria-label={`Ativo ${ativo.tag}: ${ativo.nome}`}>{ativo.tag}</a><span className="hide-sm">{ativo.nome}</span></span> : <span>Sem ativo</span>}
        <span>{setor?.nome || 'Sem setor'}</span>
        <span>Aberta por {nomeSolicitante(o.solicitante) || '—'} <time dateTime={o.abertaEm} title={dataHora(Date.parse(o.abertaEm))}>{relativo(Date.parse(o.abertaEm), agora)}</time></span>
      </div>

      {espera ? (
        <p className="os-espera">{MOTIVOS_ESPERA[espera.motivo] || 'Em espera'} há {duracao(minutosEntre(espera.inicio, null, agora))}</p>
      ) : null}

      {paradaAberta ? (
        <div className="finding bad os-parada">
          <OctagonAlert aria-hidden="true" />
          <div className="grow">
            <b>Linha parada há {duracao(minutosEntre(o.parada.inicio, null, agora))}</b>
            <span> desde {dataHora(Date.parse(o.parada.inicio))}.{ativo ? ` ${ativo.tag} fora de produção.` : ''}</span>
          </div>
        </div>
      ) : null}

      {leitura ? <p className="os-leitura"><Lock aria-hidden="true" />{leitura}</p> : null}

      {leitura ? null : <Acoes o={o} papel={papel} dono={dono} />}

      <Tabs itens={abas} valor={aba} onChange={setAba} rotulo="Seções da OS" />

      <div className={`os-grid${gestor && aba === 'resumo' ? '' : ' os-um'}`}>
        <div className="os-col">
          {painel('resumo', <Resumo o={o} ativo={ativo} tecnico={tecnico} podeAtribuir={gestor && !final} />)}
          {solicitante ? (
            libera ? painel('liberacao', (
              <>
                <Checklist o={o} ativo={ativo} grupos={['higiene']} id="sec-liberacao" titulo="Liberação do equipamento" podeMarcar={() => true} podeAdicionar={false} podeRemover={false} />
                <Assinaturas o={o} id="sec-assinaturas" mostrar={['solicitante']} pode={() => true} />
              </>
            )) : null
          ) : (
            <>
              {painel('checklist', (
                <Checklist o={o} ativo={ativo}
                  podeMarcar={(tipo) => executa || (tipo === 'higiene' && libera)}
                  podeAdicionar={executa} podeRemover={gestor && !final} />
              ))}
              {painel('execucao', (
                <>
                  <Tempo o={o} pode={executa} gestor={gestor} />
                  <CausaAcao o={o} pode={executa} />
                  <PecasOS o={o} pode={executa} verCusto={papel !== 'solicitante'} />
                </>
              ))}
            </>
          )}
          {painel('fotos', (
            <Fotos o={o}
              podeAdicionar={executa || (dono && STATUS_ABERTOS.includes(o.status))}
              podeRemover={(f) => !final && (gestor || (executa && f.por === state.sessao.nome) || (dono && f.por === state.sessao.nome))} />
          ))}
          {solicitante ? null : painel('assinaturas', (
            <Assinaturas o={o} pode={(q) => (q === 'tecnico'
              ? executa && ['em_execucao', 'em_espera', 'aguardando_liberacao'].includes(o.status)
              : libera)} />
          ))}
          {painel('historico', <Historico o={o} podeComentar={!final && (!solicitante || dono)} />)}
        </div>
        {gestor && aba === 'resumo' ? <div className="os-col os-lado"><Custo o={o} /></div> : null}
      </div>
    </div>
  )
}

function Resumo({ o, ativo, tecnico, podeAtribuir }) {
  const { state, act, agora, avisar } = useStore()
  const prazo = prazoOS(o, state.config)
  const aberta = STATUS_ABERTOS.includes(o.status)
  const fimReal = o.concluidaEm ? Date.parse(o.concluidaEm) : null
  const atraso = aberta ? agora - prazo : fimReal ? fimReal - prazo : 0
  return (
    <Secao id="sec-resumo" titulo="Resumo">
      <dl className="dl os-dl">
        <dt>Descrição</dt>
        <dd className="os-desc">{o.descricao || '—'}</dd>
        <dt>Solicitante</dt>
        <dd>{o.solicitante || '—'}</dd>
        <dt>Equipamento</dt>
        <dd>{ativo ? <>{ativo.nome} <span className="muted">· {CRITICIDADES[ativo.criticidade]?.nome || ativo.criticidade}</span></> : '—'}</dd>
        <dt>Prazo de solução</dt>
        <dd>
          <span className="num">{dataHora(prazo)}</span>
          {o.status === 'cancelada' ? null : atraso > 0 ? (
            <span className="os-atraso"> · {aberta ? `atrasada há ${duracao(atraso / 60000)}` : `concluída ${duracao(atraso / 60000)} depois do prazo`}</span>
          ) : <span className="muted"> · {aberta ? relativo(prazo, agora) : 'dentro do prazo'}</span>}
          {!o.prazo ? <span className="os-quem">Pelo SLA da prioridade</span> : null}
        </dd>
        <dt>Técnico responsável</dt>
        <dd>
          {podeAtribuir ? (
            <><span className="os-print-only">{tecnico?.nome || 'Sem técnico'}</span><select className="select os-tec os-tela" aria-label="Técnico responsável" value={o.tecnicoId || ''} onChange={(e) => {
              act('os/atribuir', { id: o.id, tecnicoId: e.target.value || null })
              avisar(e.target.value ? `Atribuída a ${state.tecnicos.find((t) => t.id === e.target.value)?.nome}` : 'Atribuição removida')
            }}>
              <option value="">Sem técnico</option>
              {state.tecnicos.filter((t) => t.ativo !== false || t.id === o.tecnicoId).map((t) => <option key={t.id} value={t.id}>{t.nome} · {t.funcao}</option>)}
            </select></>
          ) : tecnico ? <span className="row"><Avatar nome={tecnico.nome} sm />{tecnico.nome}</span> : <span className="muted">Sem técnico</span>}
        </dd>
        {o.iniciadaEm ? <><dt>Início do serviço</dt><dd className="num">{dataHora(Date.parse(o.iniciadaEm))}</dd></> : null}
        {o.concluidaEm ? <><dt>Equipamento liberado</dt><dd className="num">{dataHora(Date.parse(o.concluidaEm))}</dd></> : null}
        {o.parada?.fim ? <><dt>Parada de linha</dt><dd className="num">{duracao(minutosEntre(o.parada.inicio, o.parada.fim, agora))} <span className="muted">· {dataHora(Date.parse(o.parada.inicio))} a {dataHora(Date.parse(o.parada.fim))}</span></dd></> : null}
        {state.sessao.papel === 'solicitante' && o.acao ? <><dt>Serviço realizado</dt><dd>{o.acao}</dd></> : null}
      </dl>
    </Secao>
  )
}

function Custo({ o }) {
  const { state, agora } = useStore()
  const tarifa = state.config.tarifaHora || 0
  const c = custoOS(o, tarifa, agora)
  const n = (o.pecasUsadas || []).length
  return (
    <Secao id="sec-custo" titulo="Custo" sub="Visível só para o gestor">
      <ul className="os-rows os-custo">
        <li className="os-linha"><div className="grow"><b>Mão de obra</b><span>{duracao(c.minutos)} × {brl(tarifa)}/h</span></div><span className="v">{brl(c.maoDeObra)}</span></li>
        <li className="os-linha"><div className="grow"><b>Peças</b><span>{n} {n === 1 ? 'item' : 'itens'}</span></div><span className="v">{brl(c.pecas)}</span></li>
        <li className="os-linha os-total"><div className="grow"><b>Total</b><span>{STATUS_ABERTOS.includes(o.status) ? 'Parcial: OS em andamento' : 'Para conferência no encerramento'}</span></div><span className="v os-custo-v">{brl(c.total)}</span></li>
      </ul>
    </Secao>
  )
}
