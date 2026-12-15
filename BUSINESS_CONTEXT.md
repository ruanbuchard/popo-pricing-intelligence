# Contexto de negócio

## A empresa

A Popô Baterias é uma empresa familiar com 50 anos de mercado e cerca de 10 funcionários. Atua em comércio e serviços automotivos: venda de baterias automotivas e de motocicletas, elétrica automotiva, manutenção de motores de arranque e alternadores, troca de óleo, escapamentos e socorro de bateria.

## O problema

A empresa vende bem, mas não sabe com precisão quanto cada venda deixa de lucro.

| Sintoma | Consequência provável |
| --- | --- |
| Preço definido por percentual empírico sobre o custo de compra | O percentual pode não cobrir tributos, taxas de cartão, comissões e a parte das despesas fixas |
| Descontos de 7% a 10% sem medir o impacto | Um desconto sobre o preço consome uma fatia muito maior da margem |
| Informações em papel e planilhas soltas | Dados incompletos, sem histórico e sem origem |
| Custos operacionais desconhecidos | Ponto de equilíbrio desconhecido |
| Rentabilidade por produto desconhecida | Esforço comercial pode estar nos itens menos lucrativos |

**Exemplo (números ilustrativos).** Uma bateria de R$ 100 vendida com "50% em cima do custo" sai por R$ 150. O lucro bruto de R$ 50 é 50% do custo, mas só 33,3% do preço. Com 10% de desconto, o preço cai R$ 15 e o lucro bruto cai 30%, antes de tributos e taxas.

## Objetivo

Transformar informações financeiras descentralizadas em dados estruturados, indicadores confiáveis e recomendações gerenciais, começando pelas baterias.

## Posicionamento do produto (realinhamento de 14/12/2026)

O Popô Pricing Intelligence é uma plataforma de **inteligência financeira, gestão de custos, precificação e análise de rentabilidade**. Não é ERP, sistema de vendas, frente de caixa nem plataforma de gestão comercial.

- Público principal do MVP: **proprietário** e **gestor financeiro**.
- O perfil Vendedor continua implementado e protegido, mas está fora do escopo demonstrativo. A consulta comercial e a autorização de descontos são funcionalidades futuras.
- O tratamento econômico da bateria usada continua implementado, mas saiu do fluxo principal. Volta só depois de validada a sua relevância econômica para custo e rentabilidade.
- Próximas entregas: Fase 07 (dashboard financeiro), Fase 08 (analista financeiro com OpenAI) e Fase 09 (homologação final). O escopo não cresce antes da integração com IA.

## Visão de longo prazo (15/12/2026)

Evoluir de forma incremental para um **CFO Digital** de pequenas e médias empresas, com cinco pilares: gestão de custos, precificação, margens e lucratividade, rentabilidade e retorno sobre investimentos, e IA aplicada à decisão. O escopo financeiro inicial é o segmento de baterias; as demais atividades da Popô Baterias entram depois de validados os critérios de alocação das despesas. Plano em [ROADMAP.md](ROADMAP.md) (Fases 10 a 12, ainda não autorizadas).

## Fluxo financeiro confirmado (14/12/2026)

- Compras de fornecedores: boleto bancário, sem encargo presumido.
- Vendas aos clientes: recebidas por PIX, cartão de débito ou cartão de crédito. As taxas das máquinas incidem sobre a venda.
- Objetivo central: mostrar ao gestor o preço necessário para vender cada bateria em cada modalidade de recebimento, com custo, tributos, despesas variáveis, taxa, rateio estimado e margem operacional desejada.
- Fora do escopo: contas a pagar, controle de boletos, conciliação bancária, gestão de recebíveis, integração com máquinas de cartão, frente de caixa, controle de vendas e gestão comercial.

## Propósitos do projeto

1. Portfólio profissional para entrevistas na área de inteligência artificial.
2. Base para uma futura aplicação real da Popô Baterias.

A primeira versão usa apenas dados fictícios. O levantamento de dados reais com o contador e os proprietários acontece depois do MVP.

## Decisões de escopo (validadas em 11/12/2026)

- MVP somente para baterias; serviços ficam para versões futuras.
- Três perfis: Administrador, Gestor financeiro e Vendedor (este último fora do foco demonstrativo desde 14/12/2026).
- O preço de tabela pressupõe a entrega da bateria usada; sem ela, há acréscimo configurável.
- Hipótese H-01 (confirmada verbalmente pelo proprietário em 13/12/2026, ainda sem documento): a empresa recebe as vendas no cartão, inclusive parceladas, no dia seguinte, com as taxas descontadas e sem antecipação separada. Ver [BUSINESS_RULES.md](BUSINESS_RULES.md#hipóteses-pendentes-de-validação).
- Nenhum regime tributário, alíquota, custo ou despesa real é presumido.
