# Proposta: Prumo na manutenção da sua fábrica

## O problema
Em fábrica de alimentos, uma máquina parada é produção perdida e risco de contaminação. Na maioria das plantas, o pedido de manutenção ainda vive em papel, rádio ou mensagem. Resultado: ninguém sabe quanto tempo cada máquina ficou parada, o que foi trocado, quem liberou, e a preventiva vence sem aviso.

## A solução
O Prumo organiza o ciclo inteiro da ordem de serviço, do chamado da produção à liberação com higiene e assinatura, e mostra os indicadores que o gestor usa para decidir: disponibilidade, MTTR, MTBF, preventivas no prazo, backlog e custo por ativo. Funciona offline no celular do técnico e entrega as OS ao SAP PM por arquivo.

## Escopo por fase
1. **Piloto (uma linha ou setor)**: cadastro de ativos e TAGs com QR, planos preventivos da linha, 2 a 4 técnicos usando o app, indicadores semanais.
2. **Integração**: sincronização entre usuários (backend) e conector SAP PM via middleware (OData / IDoc), com mapeamento validado pelo time SAP do cliente.
3. **Expansão**: demais setores, relatórios por turno, painel de metas.

## Plano de implantação do piloto
- Semana 1: levantamento dos ativos críticos, cadastro, etiquetas QR, definição de SLAs e checklists de segurança e higiene da planta.
- Semana 2: treinamento da equipe (técnicos, solicitantes, gestor) e início em paralelo ao processo atual.
- Semanas 3 a 6: operação assistida, ajustes e primeira leitura dos indicadores.

## Como medir o retorno (sem prometer número)
O retorno vem do que o cliente já perde. Calcule com os seus dados:
- horas de parada por mês nos ativos críticos × custo de uma hora parada da linha;
- horas de manutenção corretiva × custo da hora do técnico;
- % de preventivas feitas no prazo antes e depois do piloto.

Meça a linha de base nas primeiras semanas e compare ao fim do piloto. Este documento não traz estimativas de economia de terceiros; qualquer meta será combinada com base nos dados da sua planta.

## Investimento
A definir após o levantamento (piloto, licença por planta, integração SAP como item separado).

## Riscos e como tratamos
- **Adoção pelo técnico**: app simples, funciona offline, treinamento prático.
- **Qualidade do cadastro**: ativos e TAGs levantados em campo no piloto.
- **Integração SAP**: mapeamento de códigos validado com o time SAP do cliente antes de qualquer carga.

SmartLCS
