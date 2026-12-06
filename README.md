<p align="center">
  <img src="docs/assets/banner.svg" alt="Prumo — ordens de serviço de manutenção" width="100%">
</p>

<p align="center">
  <img alt="Offline" src="https://img.shields.io/badge/100%25-offline-0a7a62?style=flat-square">
  <img alt="PWA" src="https://img.shields.io/badge/PWA-instal%C3%A1vel-0f2f28?style=flat-square">
  <img alt="React 19" src="https://img.shields.io/badge/React-19-149eca?style=flat-square">
  <img alt="Testes" src="https://img.shields.io/badge/testes-60%20passando-1e7b4f?style=flat-square">
  <img alt="Licença" src="https://img.shields.io/badge/licen%C3%A7a-todos%20os%20direitos%20reservados-555?style=flat-square">
</p>

<p align="center">
  <b>Do chamado da produção à liberação do equipamento, com segurança, higiene e números que o gestor usa.</b><br>
  Sistema de manutenção (CMMS) leve para fábricas de alimentos. Roda no navegador, sem servidor, e entrega as OS ao SAP PM.
</p>

<p align="center">
  <img src="docs/screenshots/visao.png" alt="Visão geral do gestor" width="100%">
</p>

---

## O problema

Na fábrica de alimentos, máquina parada é produção perdida e risco para o produto. Mesmo assim, o pedido de manutenção ainda anda por papel, rádio e mensagem. Ninguém sabe quanto tempo cada máquina ficou parada, quem liberou, o que foi trocado, e a preventiva vence sem aviso.

## A solução

O Prumo organiza o ciclo inteiro da ordem de serviço (OS) e põe as regras da planta dentro dele:

- **Trava de segurança (LOTO):** o serviço só começa com o checklist de bloqueio e etiquetagem marcado.
- **Liberação com higiene:** o equipamento só volta à produção com a limpeza conferida e a **assinatura** de quem libera.
- **Números prontos:** disponibilidade, MTTR, MTBF, preventivas no prazo, backlog, SLA e custo por ativo.
- **Funciona sem internet** e instala no celular do técnico.

## Telas

| | |
|---|---|
| ![Lista de OS](docs/screenshots/ordens.png)<br><sub>**Ordens de serviço:** abas e filtros por setor, prioridade, tipo e técnico</sub> | ![Detalhe da OS](docs/screenshots/os-detalhe.png)<br><sub>**Detalhe da OS:** ação principal sempre visível, tudo em abas</sub> |
| ![Ficha e SAP](docs/screenshots/ficha-sap.png)<br><sub>**Ficha da OS:** horas, fotos, assinaturas e bloco SAP, pronta para PDF</sub> | ![Integração SAP](docs/screenshots/sap.png)<br><sub>**Integração SAP PM:** exporta JSON e CSV de ordens de manutenção</sub> |
| ![Ativos](docs/screenshots/ativos.png)<br><sub>**Ativos:** TAG, criticidade, situação e QR code do equipamento</sub> | ![Preventivas](docs/screenshots/preventivas.png)<br><sub>**Preventivas:** planos por periodicidade, OS geradas sozinhas</sub> |

<p align="center">
  <img src="docs/screenshots/mobile-visao.png" alt="Visão geral no celular" width="24%">
  &nbsp;&nbsp;
  <img src="docs/screenshots/mobile-os.png" alt="OS no celular" width="24%">
</p>

## Como funciona o ciclo da OS

```mermaid
stateDiagram-v2
    direction LR
    [*] --> solicitada: produção abre chamado
    solicitada --> aberta: gestor faz a triagem
    [*] --> aberta: gestor ou técnico abre a OS
    aberta --> em_execucao: LOTO marcado
    em_execucao --> em_espera: peça, produção ou terceiro
    em_espera --> em_execucao: retoma
    em_execucao --> aguardando_liberacao: tarefas, causa e horas apontadas
    aguardando_liberacao --> concluida: higiene conferida e assinatura da produção
    concluida --> encerrada: gestor encerra
    aberta --> cancelada
    solicitada --> cancelada
    encerrada --> [*]
```

Cada seta é uma regra validada no código, não só um botão escondido. Exemplo: sem LOTO marcado, o sistema não deixa iniciar; sem assinatura de quem libera, não deixa concluir.

## Quem faz o quê

| Perfil | O que vê e faz |
|---|---|
| **Gestor** | Visão geral, triagem, atribuição, custos, indicadores, configurações, encerra a OS |
| **Técnico** | "Minhas OS", marca LOTO e checklist, aponta horas, aplica peças, tira fotos, assina |
| **Solicitante (produção)** | Abre chamado em 3 campos, acompanha, confere a higiene e libera o equipamento |

## Indicadores

| Indicador | Como é calculado |
|---|---|
| **Disponibilidade** | Ativos classe A: horas programadas menos horas de parada, sobre as horas programadas |
| **MTTR** | Tempo apontado médio das corretivas concluídas (sem a espera por peça) |
| **MTBF** | Horas operando sobre o número de falhas com parada nos ativos críticos |
| **PPM** | Preventivas concluídas sobre as que venceram no período, e quantas no prazo |
| **SLA de resposta** | OS iniciadas dentro do prazo de resposta da sua prioridade |
| **Backlog** | Horas estimadas das OS abertas sobre a capacidade semanal da equipe |
| **Custo por ativo** | Horas apontadas × tarifa + peças aplicadas |

## Arquitetura

```mermaid
flowchart LR
    subgraph Tela["Interface (React)"]
        T[Telas e componentes]
    end
    subgraph Dominio["Regras (funções puras, testadas)"]
        R[reducer: ciclo da OS] --- K[kpis: indicadores]
        P[preventiva: planos] --- S[sap: mapeamento PM]
    end
    subgraph Aparelho["No aparelho"]
        I[(IndexedDB<br>documento + imagens)]
        W[Service worker<br>cache offline]
    end
    T -- "act(ação)" --> R
    R -- novo estado --> T
    T -- grava 600 ms depois --> I
    I -- carrega ao abrir --> T
    W -. serve o app sem rede .-> T
    S -- JSON / CSV --> X[(SAP PM<br>importação)]
```

- **Regras sem tela e sem relógio próprio:** o tempo e os ids entram de fora, então tudo é testável e repetível.
- **Um documento só no IndexedDB;** fotos e assinaturas ficam em chaves separadas, gravadas uma vez.
- **Várias abas:** se outra aba gravar, esta recarrega em vez de sobrescrever.

## Integração com SAP

O Prumo não abre conexão com o SAP: ele roda offline e não tem servidor. Ele gera arquivos que o time de TI importa (LSMW, upload em Excel ou um serviço OData).

| Prumo | SAP PM |
|---|---|
| OS | Ordem de manutenção (`AUFNR`) |
| Corretiva / preventiva / inspeção / melhoria | Tipo de ordem `PM01` / `PM02` / `PM03` / `PM04` |
| Urgente, alta, média, baixa | Prioridade 1, 2, 3, 4 |
| TAG do ativo | Equipamento (`EQUNR`) |
| Horas apontadas | Confirmação da operação (`AFRU`) |
| Peças aplicadas | Movimento 261 (consumo para ordem) |

Os códigos são o padrão de mercado e **precisam ser confirmados** no Customizing de cada cliente. Um conector ao vivo (middleware, OData/IDoc) é a fase 2 da [proposta comercial](docs/proposta-comercial.md).

## Segurança e privacidade

- Os dados **ficam no aparelho.** Nada é enviado para fora; não há conta, rastreamento nem chamada de rede.
- **PIN do gestor** trava a troca de perfil (Configurações → Acesso). É uma trava local, não um login com conta.
- Exportação em CSV protegida contra injeção de fórmula (Excel).
- Backup JSON validado antes de importar; tela de recuperação se algo quebrar.

## Rodar

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # 60 testes: regras, indicadores, SAP, backup
npm run build    # gera dist/ com service worker (PWA)
```

Os dados de demonstração são fictícios ("Vale Verde Alimentos", planta Campinas). Para recomeçar: Configurações → Dados → Restaurar demonstração.

## Estrutura

```
src/
  domain/    regras puras: reducer, kpis, preventiva, avisos, seed (+ testes)
  lib/       store, IndexedDB, persistência de imagens, SAP, exportação, PIN
  screens/   telas por rota (visao/, os/, ativos/ têm os blocos de cada tela)
  ui/        kit de componentes (abas, diálogos, pílulas, avatar)
  styles/    CSS por área
docs/        arquitetura, pesquisa de domínio, direção visual, proposta comercial
```

## Limites conhecidos

- Sem sincronização entre aparelhos: cada tablet guarda os próprios dados (fase 2: servidor).
- Perfis de demonstração, sem login por conta.
- Prazos de SLA contam em horas corridas, não em turnos.
- Impressão, leitor de tela e QR escaneado em aparelho real ainda não foram testados.

## Documentação

[Arquitetura](docs/arquitetura.md) · [Pesquisa de domínio](docs/pesquisa-dominio.md) · [Direção visual](docs/direcao-visual.md) · [Proposta comercial](docs/proposta-comercial.md)

## Licença

**Todos os direitos reservados.** O código fica disponível apenas para consulta. Não é permitido copiar, modificar, distribuir ou usar comercialmente sem autorização por escrito. Veja [LICENSE](LICENSE).

<p align="center"><sub>Desenvolvido por <b>SmartLCS</b></sub></p>
