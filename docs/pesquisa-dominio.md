# Pesquisa de domínio: OS de manutenção para fábrica de alimentos

Pesquisa feita em 06/12/2026. Legenda: **[LEI]** obrigação legal no Brasil · **[CERT]** exigência de certificação (BRCGS/FSSC), que só vale se a empresa for certificada · **[BP]** boa prática · **[SUGESTÃO]** conteúdo de exemplo criado pelo consultor, sem fonte.

## 1. Ciclo de vida da OS, campos, tipos e prioridade

**Estados usados em CMMS reais (confirmado):**
- MaintainX: Aberta → Em andamento (muda sozinho quando alguém começa a OS ou marca um passo do procedimento) → Em espera → Concluída; a API também tem Cancelada [1][2].
- UpKeep: 4 tipos-base (Aberta, Em andamento, Em espera, Concluída), e os status personalizados sempre caem num deles [3].
- SAP PM: CRTD (criada) → REL (liberada) → TECO (encerramento técnico) → CLSD (encerramento comercial/custos) [4].
- Limble e TOTVS: **não confirmado**.

**Fluxo recomendado para o produto [SUGESTÃO, baseado nos de cima]:**
`Solicitada → Aprovada/Planejada → Em execução ⇄ Em espera (motivo: peça, liberação da produção, terceiro) → Aguardando liberação (higiene/qualidade) → Concluída → Encerrada (custos conferidos)`, mais `Cancelada`.
O estado "Aguardando liberação" é o diferencial para alimentos (ver §3). "Em espera" deve exigir motivo, porque é ele que explica o backlog.

**Campos essenciais [BP]:** nº da OS, ativo/TAG, local/setor, tipo, prioridade, solicitante e data/hora de abertura, descrição do sintoma, equipamento parado (S/N), técnico(s), início e fim (separando reparo e espera), causa raiz/código de falha, ação executada, peças e quantidades, custo de mão de obra e peças, checklist LOTO, checklist de higiene/ferramentas, assinatura de quem liberou, fotos.

**Tipos de manutenção:** corretiva (planejada ou de emergência), preventiva (por tempo ou uso), preditiva (por condição: vibração, termografia, análise de óleo), inspeção/rota e melhoria. A Anvisa (RDC 34/2014, citada em material da Fiocruz [5]) define preventiva como "manutenção sistemática" que mantém o equipamento em condições normais de uso.

**Prioridade e criticidade [BP, não é norma]:** a classificação ABC do ativo combina impacto em segurança, segurança do alimento, produção e custo. A é crítico, sem redundância, e para a linha ou gera risco ao alimento. B é importante e tem contorno. C é de baixo impacto. A prioridade da OS cruza essa criticidade com a urgência do sintoma: P1 emergência (segurança ou alimento, ou linha A parada), P2 alta (até 24 h), P3 normal (programável), P4 oportunidade/parada. Os prazos são **[SUGESTÃO]**, para cada cliente configurar o seu SLA.

## 2. Indicadores e fórmulas

| Indicador | Fórmula | Fonte |
|---|---|---|
| MTTR | tempo total de reparo ÷ nº de reparos | Fiix [6]; o SMRP inclui atrasos administrativos e de logística [7, cópia não oficial] |
| MTBF | horas de operação no período ÷ nº de falhas no período | Fiix [8], IBM [9] |
| Disponibilidade (inerente) | MTBF ÷ (MTBF + MTTR) × 100 | Tractian [10] |
| % de manutenção planejada | horas planejadas ÷ horas totais de manutenção × 100 (usar horas, não quantidade de OS; referência "classe mundial" ≥ 85%) | Innovapptive [11] |
| PPM compliance | preventivas concluídas ÷ preventivas programadas no período × 100 (referência "classe mundial" ≈ 90%) | Fiix [12], eMaint [13]. A UpKeep só conta as feitas dentro do prazo [14], e o produto deve mostrar as duas versões |
| Backlog (semanas) | horas estimadas das OS abertas ÷ horas de mão de obra disponíveis por semana | **não confirmado em fonte**, é derivação comum. A Umbrex sugere faixas de idade de 0–7, 8–14, 15–30 e 31+ dias [15] |
| % preventiva × corretiva | horas (ou OS) preventivas ÷ total × 100 | variação do item planejado [11] |
| Custo por ativo | Σ (mão de obra + peças + serviços de terceiros) das OS do ativo no período | **não confirmado em fonte**; é definição contábil direta |
| Tempo de resposta / SLA | início do atendimento − abertura; % de OS atendidas dentro do prazo da prioridade | **não confirmado em fonte** |

O Fiix observa que o MTTR não inclui o prazo de entrega de peças e não serve para preventivas [6]. Por isso o app deve registrar a espera separada do reparo.

## 3. Particularidades de fábrica de alimentos

**Normas de segurança do trabalho [LEI] (só o que foi confirmado):**
- **NR-10** (eletricidade): a desenergização é a medida coletiva prioritária. O projeto deve prever um dispositivo que permita o "impedimento de reenergização" [16]. As etapas detalhadas do item 10.5 (bloqueio, constatação de ausência de tensão, aterramento, sinalização) foram vistas só em material didático [17], e a redação oficial **não foi confirmada**. Há nova redação (Portaria MTE 737, de 29/05/2026) que, segundo fonte secundária, entra em vigor em 01/06/2027 [18].
- **NR-12** (máquinas): vale para máquinas novas e usadas (12.1.2), na versão da Portaria SEPRT 916/2019 [19]. O item exato que exige bloqueio na manutenção **não foi confirmado**.
- **NR-13**: caldeiras com pressão de operação acima de 60 kPa, vasos de pressão e tubulações ligadas a eles [20].
- **NR-35**: trabalho acima de 2,00 m do nível inferior com risco de queda [21].
- **Consequência para o produto:** um checklist LOTO por ativo (fontes de energia, cadeado, etiqueta, teste de partida) e uma flag "exige permissão" (altura, NR-13, elétrica). Não é preciso citar item de norma na tela.

**Segurança de alimentos:**
- **[LEI]** A RDC Anvisa 275/2002 exige POPs para indústrias de alimentos, incluindo "manutenção e higienização das instalações, dos equipamentos e dos utensílios" [22]. A Portaria SVS/MS 326/1997 trata das BPF em geral [23]. O nível de detalhe exigido para o registro de OS **não foi confirmado**.
- **[CERT] BRCGS Food Issue 9, cláusula 4.7:** toda manutenção deve ser seguida de um procedimento documentado de liberação higiênica, e uma pessoa autorizada inspeciona o equipamento antes de ele voltar a operar [24]. A redação foi vista em fontes secundárias, não no texto oficial.
- **[CERT] FSSC 22000 / ISO/TS 22002-1:** exige programa de manutenção, lubrificante grau alimentício e controle de reparos temporários. O número das cláusulas **não foi confirmado** porque as fontes divergem [25].
- **[BP/CERT] Lubrificante NSF H1:** o H1 é para contato incidental. Segue o 21 CFR 178.3570, com limite de 10 ppm no alimento (1 ppm para silicone). O H3 precisa ser removido antes do uso [26][27].
- **[BP] Controle de corpo estranho:** contar ferramentas e peças na entrada e na saída da área, registrar peças substituídas (parafusos, lâminas, vedações) e fazer inspeção visual e, se houver, teste do detector de metais antes de liberar.

**Consequência para o produto:** a OS só passa para "Concluída" depois do checklist de liberação: ferramentas conferidas, área limpa, lubrificante H1 usado (S/N), assinatura da Qualidade/Produção, data e hora. O histórico não pode ser apagado e precisa de exportação em PDF para auditoria.

## 4. Equipamentos de exemplo [SUGESTÃO]

| TAG | Equipamento | Setor | Crit. | Preventivas (periodicidade) |
|---|---|---|---|---|
| MIS-001 | Misturadora/amassadeira espiral | Massa | A | Tensão/desgaste de correias (mensal); lubrificar mancais com H1 (quinzenal); vedação do eixo (trimestral) |
| FRN-001 | Forno túnel a gás | Forneamento | A | Limpeza de queimadores (mensal); tensão/alinhamento da esteira (semanal); calibração dos termopares (semestral) |
| ENV-001 | Envasadora/empacotadora vertical | Embalagem | A | Resistência e teflon das mordentes (semanal); sensores de fotocélula (mensal); lubrificação de guias (quinzenal) |
| EST-001 | Esteira transportadora sanitária | Linha 1 | B | Rolamentos e tensão da manta (mensal); raspadores (semanal) |
| CFR-001 | Câmara fria de resfriados | Expedição | A | Limpeza do condensador (mensal); vedação da porta (mensal); registro de temperatura/alarme (semanal) |
| CMP-001 | Compressor de ar parafuso | Utilidades | A | Purga de condensado e filtro de ar (semanal); troca de óleo e separador (por horas do fabricante); secador (mensal) |
| CAL-001 | Caldeira a vapor | Utilidades | A | Teste de válvula de segurança e indicadores (conforme NR-13 e plano do PH); descarga de fundo (diária); análise de água (semanal) |
| DET-001 | Detector de metais | Embalagem | A | Teste com corpos de prova (a cada turno); verificação do rejeitor (diária) |
| HOM-001 | Homogeneizador/pasteurizador | Processo | A | Juntas de placas (semestral); calibração do termo-registrador (semestral) |
| TAN-001 | Tanque de mistura encamisado | Processo | B | Agitador e selo (mensal); válvulas sanitárias (trimestral) |
| CHL-001 | Chiller de água gelada | Utilidades | B | Pressões e carga de fluido (mensal); limpeza do trocador (semestral) |
| EMP-001 | Paletizadora/stretch | Expedição | C | Sensores e corrente (mensal); lubrificação (mensal) |

A periodicidade real deve seguir o manual do fabricante. A da CAL-001 segue a NR-13 e o Profissional Habilitado.

**15 OS corretivas de exemplo [SUGESTÃO]:**

| # | TAG | Sintoma | Causa raiz | Ação | Peças | Tempo |
|---|---|---|---|---|---|---|
| 1 | ENV-001 | Solda do saco abrindo | Teflon da mordente gasto | Troca do teflon e ajuste de temperatura | Fita de teflon | 0,8 h |
| 2 | FRN-001 | Esteira desalinhada raspando | Rolete de guia travado | Troca do rolete e realinhamento | Rolete, rolamento 6204 | 2,5 h |
| 3 | MIS-001 | Ruído e patinação | Correia em V gasta | Troca do jogo de correias | 3 correias | 1,5 h |
| 4 | CFR-001 | Temperatura subindo (+8 °C) | Condensador sujo | Limpeza química e teste | — | 2 h |
| 5 | CMP-001 | Desarme por alta temperatura | Radiador de óleo obstruído | Limpeza e troca do filtro | Filtro de óleo | 3 h |
| 6 | DET-001 | Não rejeita corpo de prova | Atuador pneumático travado | Troca da válvula solenoide | Solenoide 24 V | 1 h |
| 7 | EST-001 | Manta parando | Motorredutor sem óleo | Troca do retentor e completar com H1 | Retentor, óleo H1 | 2 h |
| 8 | CAL-001 | Pressão oscilando | Pressostato descalibrado | Recalibração e teste | — | 1,5 h |
| 9 | HOM-001 | Vazamento entre placas | Junta ressecada | Troca das juntas do pacote | Kit de juntas | 6 h |
| 10 | ENV-001 | Corte do filme torto | Fotocélula suja/desalinhada | Limpeza e reposicionamento | — | 0,5 h |
| 11 | TAN-001 | Vazamento no eixo do agitador | Selo mecânico gasto | Troca do selo | Selo mecânico | 4 h |
| 12 | FRN-001 | Queimador não acende | Eletrodo de ignição trincado | Troca do eletrodo | Eletrodo | 1 h |
| 13 | CHL-001 | Baixa capacidade | Vazamento de fluido na conexão | Reparo, vácuo e recarga | Fluido, porca flange | 4 h |
| 14 | EMP-001 | Filme rasgando | Pré-estiramento desregulado | Ajuste dos rolos | — | 0,7 h |
| 15 | MIS-001 | Disjuntor desarmando | Contator com contato colado | Troca do contator (com LOTO, NR-10) | Contator | 1,2 h |

## 5. UX, reclamações e o que o comprador exige

**Diferenciais priorizados [BP]:**
1. Abrir e fechar OS em menos de 1 minuto no celular, com poucos campos obrigatórios. A principal rejeição relatada é "registrar demora mais que consertar" [28].
2. Funcionar 100% offline, com fila de sincronização visível.
3. QR code no equipamento que abre o histórico do ativo e uma nova OS.
4. Foto e áudio no lugar de texto longo.
5. Checklists LOTO e de liberação higiênica embutidos (o diferencial do setor).
6. Painel do gestor com backlog, MTTR, MTBF e PPM compliance sem configuração.
7. PDF da OS e relatório para auditoria com um clique.
8. Peças com baixa simples, sem um ERP completo.

**As 6 maiores reclamações** (vêm de fornecedores e consultorias, não de pesquisa formal com técnicos [28][29][30]):
1. Baixa adesão dos técnicos.
2. Sistema complexo que exige muito treinamento.
3. Registrar atrasa o trabalho.
4. Técnicos não participam da escolha nem da configuração.
5. Falta de apoio da liderança.
6. Cadastro de ativos ruim, que derruba a confiança nos dados.

**O que o comprador de PME exige [BP]:** implantação em dias (cadastro de ativos importado de planilha), treinamento curto no chão de fábrica, piloto em uma linha, suporte em português, dados exportáveis e retorno demonstrável.

**Números de ROI que dá para citar:**
- 56% das plantas ainda trabalham com manutenção até quebrar (run-to-failure) [31], 60% em 2020 [32].
- Principais causas de parada não programada: envelhecimento de equipamento (40%) e falha mecânica (24%), segundo o Plant Engineering 2019 [31].
- Paradas não planejadas custam às 500 maiores empresas cerca de US$ 1,4 tri por ano, 11% da receita (Siemens, 2024) [33].
- Na pesquisa ABB 2023, a parcela de plantas com paradas mensais sobe de 69% para 80% entre as que trabalham até quebrar [34].
- Número de ROI específico de CMMS em PME brasileira: **não confirmado**. Na proposta, o ideal é calcular o ROI com os dados do próprio cliente (horas paradas × custo por hora da linha, antes e depois do piloto).

## 6. Fontes
1. https://help.getmaintainx.com/complete-a-work-order
2. https://help.getmaintainx.com/work-orders-by-status-report
3. https://help.onupkeep.com/en/articles/9145531-how-to-create-custom-work-order-statuses
4. https://help.sap.com/saphelp_46C/helpdata/EN/5b/ae3b584b8611d182ba0000e829fbfe/content.htm
5. https://materiais.ead.fiocruz.br/qualificacao-profissional/formacao-para-responsaveis-tecnicos-de-agencias-transfusionais/material-digital/textos/m2/MC_15_UA1_M2.pdf
6. https://www.fiixsoftware.com/maintenance-metrics/mean-time-to-repair-maintenance/
7. https://www.scribd.com/document/694169486/MTTR-Fuente-SMRP
8. https://fiixsoftware.com/blog/mean-time-to-repair/
9. https://www.ibm.com/think/topics/mttr-vs-mtbf
10. https://tractian.com/en/glossary/reliability-performance-indicators
11. https://www.innovapptive.com/blog/planned-maintenance-percentage
12. https://fiixsoftware.com/maintenance-metrics/preventive-maintenance-compliance/
13. https://emaint.com/blog-pm-compliance-what-it-is-and-why-it-matters
14. https://upkeep.com/blog/preventive-maintenance-compliance/
15. https://umbrex.com/resources/company-analysis/operations/maintenance-compliance-rate/
16. https://www.gov.br/trabalho-e-emprego/pt-br/acesso-a-informacao/participacao-social/conselhos-e-orgaos-colegiados/comissao-tripartite-partitaria-permanente/arquivos/normas-regulamentadoras/nr-10-atualizada-2019-1.pdf
17. https://docente.ifsc.edu.br/felipe.camargo/MaterialDidatico/ELETRO%201%20-%20QUALIDADE,%20SEG.%20E%20SAUDE/QMASS%20-%205%20-%20NR-10%20-%20Seg%20em%20Eletricidade.pdf
18. https://www.normaslegais.com.br/legislacao/portaria-mte-737-2026.htm
19. https://www.legisweb.com.br/legislacao/?id=381122
20. https://www.gov.br/trabalho-e-emprego/pt-br/acesso-a-informacao/participacao-social/conselhos-e-orgaos-colegiados/comissao-tripartite-partitaria-permanente/arquivos/normas-regulamentadoras/nr-13.pdf
21. https://edisciplinas.usp.br/pluginfile.php/4881146/mod_resource/content/2/NR-35-2016.pdf
22. https://bvsms.saude.gov.br/bvs/saudelegis/anvisa/2002/rdc0275_21_10_2002.html
23. https://ses.sp.bvs.br/wp-content/uploads/2022/08/U_PT-MS-ANVISA-674_180822.pdf
24. https://ifsqn.com/forum/index.php/topic/48065-maintenance
25. https://oxmaint.com/industries/fmcg/fssc-22000-maintenance-compliance-fmcg-cmms-guide
26. https://www.nsf.org/gb/en/knowledge-library/food-grade-lubricants-registrations
27. https://stle.org/files/TLTArchives/2019/12_December/Lubrication_Fundamentals.aspx
28. https://coastapp.com/blog/cmms-implementations-fail/
29. https://www.panorama-consulting.com/why-cmms-implementations-fail
30. https://getmaintainx.com/blog/four-reasons-why-cmms-implementations-fail-and-how-to-prevent-it
31. https://www.plantengineering.com/wp-content/uploads/sites/4/2019/02/Plant-Engineering-2019-Maintenance-Report.pdf
32. https://www.advancedtech.com/wp-content/uploads/2020/03/2020-ATS_Plant-Engineering-Maintenance-Study-Results.pdf
33. https://assets.new.siemens.com/siemens/assets/api/uuid:1b43afb5-2d07-47f7-9eb7-893fe7d0bc59/TCOD-2024_original.pdf
34. https://new.abb.com/docs/librariesprovider19/default-document-library/abb_survey-report-2023.pdf
