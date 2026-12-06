# Prumo: arquitetura e contrato das telas

Prumo é um sistema de ordens de serviço (OS) de manutenção para fábricas de alimentos. React 19 + Vite, 100% no navegador,
funciona offline (PWA), dados no aparelho (IndexedDB). Dados de demonstração FICTÍCIOS (fábrica "Vale Verde Alimentos").
Pesquisa de domínio (fórmulas, normas, UX): `docs/pesquisa-dominio.md`. Direção visual: `docs/direcao-visual.md`.

## Camadas

```
src/domain/   regras puras (sem React, sem relógio global): model.js, reducer.js, kpis.js, preventiva.js, seed.js (+ domain.test.js)
src/lib/      store.jsx (estado + IndexedDB), router.js (hash), format.js (pt-BR), idb.js, charts.js (SVG vanilla)
src/ui/       kit.jsx: peças visuais compartilhadas
src/screens/  uma tela por arquivo, `export default function Tela({ params })`
src/styles/   app.css (tokens + shell + componentes). Telas novas podem ter o próprio css em src/styles/<tela>.css, importado pela tela.
```

## Estado e ações

```js
const { state, act, agora, avisar } = useStore()   // src/lib/store.jsx
act('os/transitar', { id, para: 'em_execucao' })     // o reducer valida as regras; ação inválida não muda nada
```

`state`: `{ meta, sessao:{papel,nome,tecnicoId}, config, setores, tecnicos, ativos, pecas, planos, os, seq }`.
`agora` (ms) atualiza a cada 30 s e a cada ação; use-o para cronômetros e atrasos (nunca `Date.now()` solto no render).
Antes de uma ação que pode falhar por regra, chame `validaTransicao(state, id, para, papel, isoAgora, motivoEspera)` de
`domain/reducer.js` (devolve `{ ok, motivos[] }`) e mostre os motivos com `<Pendencias itens={motivos}/>` ou `avisar(texto, 'erro')`.

Ações (ver `domain/reducer.js`): `os/criar`, `os/atualizar`, `os/atribuir`, `os/transitar` (`para`, `motivoEspera`), `os/check`
(`itemId`, `feito`), `os/addCheck`, `os/removeCheck`, `os/apontar` (`acao`: iniciar | parar | manual | remover), `os/peca/usar`,
`os/peca/devolver`, `os/foto/add`, `os/foto/remover`, `os/assinar` (`quem`: tecnico | solicitante, `dataUrl`), `os/comentar`,
`ativo/salvar`, `ativo/remover`, `peca/salvar`, `peca/ajustar`, `peca/remover`, `plano/salvar`, `plano/remover`,
`tecnico/salvar`, `setor/salvar`, `config/set`, `sessao/set`, `dados/substituir`.

## Ciclo da OS

`solicitada → aberta → em_execucao ⇄ em_espera (motivo) → aguardando_liberacao → concluida → encerrada` (+ `cancelada`).

- Iniciar exige os itens de **segurança (LOTO)** marcados.
- Entregar (`aguardando_liberacao`) exige tarefas feitas, serviço descrito, tempo apontado e causa (corretiva).
- Concluir (liberar o equipamento) exige itens de **higiene e liberação** marcados e a **assinatura** de quem libera.
- Só o gestor encerra (conferência de custo). Técnico e solicitante têm transições restritas (`TRANSICOES` em model.js).

## Perfis

`gestor` (tudo), `tecnico` (executa as suas), `solicitante` (produção/qualidade: abre chamado, libera o equipamento).
Esconda ou desabilite controles que o perfil não pode usar (não confie só no reducer).

## Regras de design (resumo; a fonte é docs/direcao-visual.md + taste-skill app-screens)

- Folha branca sobre moldura tingida de verde-acinzentado; **um** verde (`--accent`) só em dado e no estado selecionado.
  Vermelho (`--negative`) e âmbar só para urgência, atraso e espera. Nada de gradiente, sombra em repouso, brilho, vidro, emoji.
- KPI é tipografia (faixa única dividida por 1px, `.kpis > .kpi`), nunca cartão com ícone em círculo colorido, nunca sparkline.
- Tabelas: sem zebra, cabeçalho 12px cinza sem fundo, números à direita em `tabular-nums`, uma marca de status por linha.
- Títulos: `PageHead`. h1 de 22px. Ícones lucide 16px, traço 1.6, cinza. IDs/TAGs em `.mono` / `.tag`.
- Dados: zero impresso como zero, ausente como "—". Todo número com unidade. Datas em pt-BR. Total sempre calculado das linhas.
- Texto de interface em português do Brasil, vocabulário de chão de fábrica ("parada de linha", "aguardando peça", "liberação").
- Acessibilidade: foco visível, rótulos em todo controle, alvo de toque ≥ 40px no celular, contraste ≥ 4.5:1, `aria-live` para avisos.
- Celular (≤ 860px): a tabela vira lista de linhas de duas linhas (identidade + número-chave; resto em cinza), 1 coluna, ações principais
  alcançáveis com o polegar. Classe `.hide-sm` esconde colunas secundárias. O app inteiro precisa funcionar a 390px sem rolagem lateral.

## Peças do kit (`src/ui/kit.jsx`)

`Marca`, `StatusPill`, `Prio`, `Avatar`, `PageHead({titulo, sub, crumb, children=ações})`, `Tabs`, `Campo`, `Vazio`, `Dialogo`,
`Pendencias`, `Grafico({tipo, dados, altura, rotulo})` (envolve `window.Charts.*` de `src/lib/charts.js`: line, bars, ring, barList, plan,
bullet, timeline, matrix, timeStrip; o cabeçalho do arquivo lista as opções).

Classes de `app.css`: `.btn(.primary|.accent|.danger|.ghost|.sm|.lg|.block)`, `.input .select .textarea`, `.field`, `.check`, `.seg`,
`.pill(.accent|.positive|.negative|.warning|.outline)`, `.prio`, `.tabs`, `.kpis/.kpi`, `.card/.card-h/.card-b`, `.grid .cols-2 .cols-3 .cols-7-5 .cols-8-4`,
`.stack`, `.row`, `.dl`, `.finding`, `.toolbar`, `table.t`, `.empty`, `.list`, `.bar-track/.bar-fill`, `.tag`, `.dialog`, `.hide-sm`.

## Telas e donos

| Arquivo | Conteúdo |
|---|---|
| `Visao.jsx` | Visão geral do gestor: a pergunta é "o que está parado ou atrasado agora e quem cuida?" |
| `OrdensLista.jsx`, `OrdemNova.jsx`, `MinhasOS.jsx` | Fila de OS, abertura de OS/chamado, fila do técnico no celular |
| `OrdemDetalhe.jsx` | A OS: checklist, tempo, peças, fotos, assinaturas, histórico, impressão |
| `Ativos.jsx`, `AtivoDetalhe.jsx`, `AtivoQR.jsx`, `Preventivas.jsx`, `Pecas.jsx` | Cadastro e histórico dos ativos, QR, planos, estoque |
| `Equipe.jsx`, `Config.jsx` | Técnicos e setores; SLA, tarifa, backup, restaurar demo |
