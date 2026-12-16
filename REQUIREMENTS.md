# Requisitos

Prioridades: **P0** = indispensável para o MVP; **P1** = necessário para dados reais; **P2** = pode esperar.

## Perfis e permissões

> **Realinhamento de 14/12/2026:** o MVP é demonstrado para Administrador e Gestor financeiro. As permissões do Vendedor abaixo continuam implementadas e restritas no banco, mas a consulta comercial é funcionalidade futura, fora do foco atual. Nenhuma permissão do Vendedor foi ampliada.

| Ação | Administrador | Gestor financeiro | Vendedor |
| --- | --- | --- | --- |
| Gerenciar usuários e perfis | Sim | Não | Não |
| Cadastrar e editar baterias e fornecedores | Sim | Sim | Não |
| Ver e editar custos de aquisição e reposição | Sim | Sim | Não |
| Editar despesas, tributos, condições de pagamento e faturamento | Sim | Sim | Não |
| Ver preço de venda e desconto máximo permitido | Sim | Sim | Sim, sem ver custo, margem nem preço mínimo |
| Simular desconto | Sim, sem limite | Sim, sem limite | Sim, até o limite configurado |
| Ver painel financeiro e margens | Sim | Sim | Não |
| Pedir análise ao analista de IA | Sim | Sim | Não |
| Ver trilha de auditoria | Sim | Sim, somente leitura | Não |

## Histórias de usuário (P0)

| Código | Como | Quero | Para | Regras |
| --- | --- | --- | --- | --- |
| US01 | Qualquer usuário | Entrar com e-mail e senha | Acessar só o que meu perfil permite | RN-A01 a RN-A04 |
| US02 | Administrador | Convidar usuários e definir o perfil de cada um | Controlar quem vê dados financeiros | RN-A01, RN-A05 |
| US03 | Gestor | Cadastrar uma bateria com marca, modelo, amperagem e tipo | Ter a base de produtos | RN-Q01 |
| US04 | Gestor | Registrar o custo de uma compra com fornecedor, data e componentes | Manter o histórico de custos | RN-C01 a RN-C04 |
| US05 | Gestor | Registrar o custo de reposição atual | Comparar preço e custo de recompra | RN-C03 |
| US06 | Gestor | Cadastrar despesas fixas mensais | Saber quanto a operação precisa cobrir | RN-D01, RN-D02 |
| US07 | Gestor | Cadastrar despesas variáveis em % do preço | Incluí-las na margem de contribuição | RN-D03, RN-D04 |
| US08 | Gestor | Cadastrar tributos sobre a venda com vigência e origem | Usar o percentual certo em cada data | RN-T01 a RN-T04 |
| US09 | Gestor | Cadastrar condições de pagamento com modalidade, parcelas e taxa efetiva | Saber o custo de cada forma de pagamento | RN-P01 a RN-P03 |
| US10 | Gestor | Informar faturamento realizado e previsto | Calcular o rateio das despesas fixas | RN-R01, RN-R02 |
| US11 | Gestor | Definir margem desejada e limite de desconto do Vendedor | Gerar o preço-alvo e proteger a margem | RN-V01, RN-V02 |
| US12 | Gestor | Ver preços de equilíbrio, preço-alvo, markup e margem com memória de cálculo | Entender e confiar no número | RN-Q03, FINANCIAL_METHODOLOGY |
| US13 | Vendedor | Ver o preço e simular um desconto dentro do limite | Negociar sem dar prejuízo | RN-V01 a RN-V04 |
| US14 | Gestor | Simular desconto, forma de pagamento e opção sem bateria usada | Ver a margem real de uma venda | RN-V03, RN-P02, RN-B04 |
| US15 | Gestor | Ver painel com ranking de margem e alertas | Saber onde agir primeiro | RN-Q02, RN-Q03 |
| US16 | Gestor | Pedir ao analista de IA uma explicação | Entender causas e riscos | RN-IA01 a RN-IA08 |
| US17 | Gestor | Consultar quem alterou um custo ou parâmetro | Garantir rastreabilidade | RN-AU01 a RN-AU03 |
| US18 | Qualquer usuário | Ver claramente quando os dados são fictícios | Não confundir demonstração com realidade | RN-Q04 |
| US19 (Fase 10) | Gestor | Detalhar o custo efetivo de aquisição sem ser obrigado a inventar componentes | Conhecer o custo real de cada bateria | RN-F01 |
| US20 (Fase 10) | Gestor | Cadastrar despesas variáveis em reais por unidade | Precificar com todas as despesas, uma única vez | RN-F02 |
| US21 (Fase 10) | Gestor | Consultar a DRE gerencial projetada do mês | Saber o resultado operacional esperado, o ponto de equilíbrio e a margem de segurança | RN-PL01 a RN-PL05, RN-F03 a RN-F08 |
| US22 (Fase 10) | Gestor | Simular faturamento, preços, custos e despesas e ver a sensibilidade | Avaliar riscos antes de decidir | RN-F07 |
| US23 (Fase 10) | Gestor | Pedir à IA a interpretação da DRE | Entender o que compromete o resultado | RN-IA01 a RN-IA08 |
| US24 (Fase 11) | Gestor | Cadastrar, editar, duplicar e arquivar projeções dentro da DRE | Montar cenários sem depender de carga técnica | RN-F03, RN-F04 |
| US25 (Fase 11) | Gestor | Informar o capital operacional do mês e ver o retorno sobre ele | Saber quanto o resultado remunera o capital empregado | RN-R01 a RN-R05 |
| US26 (Fase 11) | Gestor | Cadastrar investimentos e ver ROI, payback, VPL e TIR | Avaliar se um projeto específico se paga e remunera a TMA | RN-I01 a RN-I07 |
| US27 (Fase 11) | Gestor | Comparar investimentos e simular premissas | Decidir com as diferenças de horizonte, capital e risco à vista | RN-I05, RN-I06 |
| US28 (Fase 11) | Gestor | Pedir à IA a interpretação da rentabilidade e dos investimentos | Entender os indicadores sem confundir lucro, caixa e retorno | RN-IA01 a RN-IA08 |

## Classificação do escopo funcional

| # | Funcionalidade | Prioridade |
| --- | --- | --- |
| 1 | Autenticação e controle de acesso | P0 |
| 2 | Cadastro de produtos e fornecedores | P0 |
| 3 | Custos de aquisição com histórico | P0 |
| 4 | Despesas fixas | P0 |
| 5 | Despesas variáveis | P0 |
| 6 | Parâmetros tributários | P0 |
| 7 | Taxas de recebimento (despesas variáveis financeiras, na tela de Despesas variáveis desde 15/12/2026) | P0 |
| 8 | Centros de custo e resultado | P1 (pré-cadastrados no MVP) |
| 9 | Critérios documentados de rateio | P0 |
| 10 | Histórico de faturamento | P0 |
| 11 | Tratamento econômico da bateria usada | Futura (implementado, fora do fluxo principal até validar a relevância econômica) |
| 12 a 16 | Markup, preços de equilíbrio, preço-alvo, margem de contribuição | P0 |
| 17 | Simulação de descontos (Simulador financeiro) | P0 |
| 18 | Simulação de condições de pagamento (Simulador financeiro) | P0 |
| 23 | Reajuste necessário para atingir o preço-alvo | P0 (implementado no motor 1.4.0) |
| 25 | Precificação por modalidade de recebimento (mesma meta, preço por taxa) | P0 (implementado no motor 1.5.0) |
| 26 | Simulador: impacto do desconto separado do impacto das taxas (preço uniforme) | P0 |
| 24 | Consulta comercial do Vendedor e autorização de descontos | Futura (implementado, fora do foco atual) |
| 19 | Dashboard financeiro | P0 (Fase 07: 6 KPIs, 4 gráficos, ranking, alertas, estrutura para a IA) |
| 20 | Analista financeiro com OpenAI | P0 |
| 21 | Importação controlada de planilhas | P1 |
| 22 | Rastreabilidade e auditoria | P0 |
| 27 | DRE gerencial projetada | P1, Fase 10 (planejada) |
| 28 | Simulador de resultado empresarial, ponto de equilíbrio mensal e sensibilidade | P1, Fase 10 (planejada) |
| 29 | Composição do custo efetivo de aquisição | P1, Fase 10 (planejada) |
| 30 | Capital investido, rentabilidade, margem de segurança, ROI e payback | P2, Fase 11 (planejada) |

## Requisitos não funcionais

| Código | Requisito |
| --- | --- |
| RNF01 | Valores monetários com Decimal.js e `numeric` no PostgreSQL; nunca ponto flutuante |
| RNF02 | Arredondamento de exibição meio para cima; preços mínimos arredondados para cima; valor cobrado ao centavo (FINANCIAL_METHODOLOGY.md) |
| RNF03 | Cálculo determinístico, em código puro, sem IA |
| RNF04 | Testes unitários para cada fórmula e caso extremo; testes de ponta a ponta nos fluxos principais |
| RNF05 | Supabase Auth, RLS em todas as tabelas, menor privilégio, segredos só no servidor |
| RNF06 | Auditoria que o usuário não consegue apagar |
| RNF07 | Aplicação funcional com a IA indisponível |
| RNF08 | Envio mínimo de dados à IA, sem dados pessoais (LGPD) |
| RNF09 | Desenvolvimento, homologação e produção isolados |
| RNF10 | Dependências travadas, Node.js fixado, build em Docker |
| RNF11 | Interface em português, moeda e datas no formato brasileiro |
| RNF12 | Telas principais em até 2 segundos com centenas de produtos |
| RNF13 | Endpoints `/api/health` (disponibilidade) e `/api/ready` (prontidão) e logs sem dados sensíveis |
| RNF14 | Monólito modular, TypeScript estrito, documentação e ADRs atualizados |

## Critérios obrigatórios da Fase 05 (revisão independente, 13/12/2026)

Registrados agora e implementados na Fase 05. A fase só é aceita com todos eles atendidos e testados.

### REV-04: precisão entre PostgreSQL e Decimal.js

- Valores `numeric` saem do banco como **texto** e chegam ao motor sem passar por `number` do JavaScript.
- Uma camada explícita (`src/modules/*/dados.ts` ou equivalente) transforma e valida cada linha do banco em `Dado` com `lerDecimal`, rejeitando valores fora do formato.
- Teste de integração com o banco local: um valor como `123456789.123456789` gravado em `numeric` volta idêntico ao motor, e um cálculo feito com ele bate com o mesmo cálculo feito a partir do texto.

### REV-05: prontidão e validação pós-deploy

- Quando existirem tabelas financeiras, `/api/ready` faz uma consulta **somente de leitura**, limitada e com tempo-limite (ex.: `select 1` numa tabela de parâmetros), sem expor dados nem erros detalhados.
- O deploy confere que `/api/ready` devolve a **versão esperada** (a do `package.json` do commit publicado).
- A OpenAI continua fora da prontidão: o sistema financeiro funciona com a IA indisponível.

### REV-06: modelagem das baterias usadas

- Tabela de regras por categoria ou tamanho de bateria com: categoria, adicional sem devolução, benefício econômico líquido, percentual de despesas sobre o adicional, início e fim da vigência, status de qualidade, origem do dado e responsável pelo registro.
- O banco impede vigências sobrepostas para a **mesma categoria**, inclusive com gravações simultâneas (restrição de exclusão com intervalo de datas, não só checagem na aplicação).
- Categorias diferentes podem ter regras vigentes ao mesmo tempo.
- Testes pgTAP para sobreposição, concorrência e categorias distintas.

## Fase 12.1: requisitos de importação

| # | Requisito | Situação |
| --- | --- | --- |
| RI-01 | Modelo Excel padronizado, com instruções, campos obrigatórios e exemplos fictícios | Implementado e testado |
| RI-02 | Upload não grava cadastros; só gera prévia | Implementado e testado |
| RI-03 | Validação de estrutura e de cada linha no servidor (tipos, valores, datas, vigências, relacionamentos) | Implementado e testado |
| RI-04 | Ausência nunca vira zero; qualidade do dado preservada | Implementado e testado |
| RI-05 | Duplicidades no arquivo e registros existentes identificados | Implementado e testado |
| RI-06 | Confirmação explícita, gravação transacional e auditoria | Implementado e testado |
| RI-07 | Importação repetida não duplica registros | Implementado e testado |
| RI-08 | Vigências e histórico nunca sobrescritos | Implementado e testado |
| RI-09 | Acesso só de Administrador e Gestor (servidor e RLS) | Implementado e testado |
| RI-10 | Limites de tamanho e linhas; macros e fórmulas recusadas | Implementado e testado |
| RI-11 | Importação de projeções, composição, capital, investimentos e taxas | Planejado (abas só de coleta) |
| RI-12 | Importação de dados reais | Depende da Fase 12.4 e de autorização |
