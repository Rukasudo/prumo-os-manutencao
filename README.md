# Prumo — ordens de serviço de manutenção

Sistema leve de gestão de manutenção (CMMS) pensado para fábricas de alimentos: abrir chamado, executar com segurança (LOTO), liberar com higiene, medir parada e custo, e entregar os dados ao SAP PM.

Funciona **no navegador, offline e sem servidor**. Os dados ficam no aparelho (IndexedDB). Instala como app (PWA) no celular do técnico.

> Os dados de demonstração são fictícios (“Vale Verde Alimentos”, planta Campinas).

## O que faz

- **Ciclo da OS**: solicitada → aberta → em execução ⇄ em espera → aguardando liberação → concluída → encerrada. Cada passo tem regra: iniciar exige checklist de segurança (LOTO); entregar exige tarefas, serviço descrito, tempo apontado e causa; liberar exige higiene e assinatura da produção; só o gestor encerra.
- **Três perfis**: gestor, técnico (fila “Minhas OS”) e solicitante (abre chamado e libera o equipamento).
- **Apontamento de horas, peças usadas, fotos e assinatura digital** em cada OS.
- **Preventivas** com periodicidade e geração automática de OS com antecedência.
- **Ativos** com TAG e QR code (a etiqueta abre a página do equipamento no celular), **peças** com mínimo e sugestão de compra.
- **Indicadores**: disponibilidade, MTTR, MTBF, preventivas no prazo (PPM), backlog, SLA, custo por ativo, ranking de paradas.
- **Ficha da OS** (`/os/:id/ficha`): horas, fotos, checklist, assinaturas e bloco SAP, pronta para imprimir ou salvar em PDF.
- **Integração SAP PM** (`/integracao`): exporta as OS como ordens de manutenção (JSON no formato da API OData e CSV para carga em lote). Ver limites abaixo.
- **Exportar/importar** backup em JSON e CSV das OS.

## Sobre a integração SAP

O Prumo **não** se conecta ao SAP por conta própria: não há servidor. Ele gera arquivos que o time de TI importa (LSMW, upload em Excel ou um serviço OData). Os códigos (tipo de ordem PM01–PM04, prioridades 1–4, movimento 261) são o padrão de mercado e **precisam ser confirmados** no Customizing de cada cliente. Um conector ao vivo exige um middleware e faz parte da fase 2 da [proposta comercial](docs/proposta-comercial.md).

## Rodar

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # regras de negócio, indicadores, SAP
npm run build    # gera dist/ (com service worker)
```

## Arquitetura

React 19 + Vite. Regras em camada pura (`src/domain`: reducer, indicadores, preventivas, seed) com relógio e ids injetados, o que torna tudo testável. Persistência em um único documento no IndexedDB. Detalhes em [`docs/arquitetura.md`](docs/arquitetura.md); pesquisa de domínio em [`docs/pesquisa-dominio.md`](docs/pesquisa-dominio.md).

## Limites conhecidos

- Dados só no aparelho: sem sincronização entre usuários (fase 2: backend).
- Perfis de demonstração, sem login real.
- Assinatura sem alternativa por teclado.
- Impressão, leitor de tela e QR escaneado em aparelho real ainda não foram testados.

## Licença

Todos os direitos reservados. Veja [LICENSE](LICENSE). Desenvolvido por SmartLCS.
