# Roadmap

Cada fase termina com um relatório de 9 itens (objetivo, atividades, decisões, arquivos, testes, evidências, riscos, próxima etapa, conceitos) e separa o que foi **planejado**, **implementado**, **testado** e **publicado**.

| Fase | Entrega | Situação |
| --- | --- | --- |
| 00 | Diagnóstico e plano | Concluída |
| 01 | Requisitos, regras de negócio e metodologia financeira | Concluída |
| 02 | Arquitetura, modelo de dados e ADRs | Concluída |
| 03 | Repositório, ambientes, CI/CD, base do banco (perfis e auditoria) | Concluída |
| 04 | Motor financeiro (Decimal.js) com os 22 casos de teste | Concluída (em homologação) |
| 05 | Cadastros, custos e parâmetros com vigência e qualidade de dados | Planejada |
| 06 | Formação de preço, simulações e tabela do vendedor | Planejada |
| 07 | Painel de rentabilidade e ponto de equilíbrio | Planejada |
| 08 | Analista de IA (OpenAI Responses API) | Planejada |
| 09 | Testes ponta a ponta (Playwright), homologação e publicação | Planejada |

## Plano de corte

Se o prazo apertar, cortamos nesta ordem, sem tocar no núcleo (motor financeiro, RLS, auditoria):

1. Analista de IA vira opcional (o sistema já funciona sem ele).
2. Gráficos do painel ficam só em tabelas.
3. Simulação de pagamento fica só com à vista e cartão.
4. Testes ponta a ponta cobrem só o fluxo principal.

## Fora do escopo do MVP

Emissão fiscal, integração com ERP, estoque, cadastro de clientes, preços por cliente, importação automática de notas e uso de dados reais.
