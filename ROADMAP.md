# Roadmap

Cada fase termina com um relatório de 9 itens (objetivo, atividades, decisões, arquivos, testes, evidências, riscos, próxima etapa, conceitos) e separa o que foi **planejado**, **implementado**, **testado** e **publicado**.

| Fase | Entrega | Situação |
| --- | --- | --- |
| 00 | Diagnóstico e plano | Concluída |
| 01 | Requisitos, regras de negócio e metodologia financeira | Concluída |
| 02 | Arquitetura, modelo de dados e ADRs | Concluída |
| 03 | Repositório, ambientes, CI/CD, base do banco (perfis e auditoria) | Concluída |
| 04 | Motor financeiro (Decimal.js) com os 22 casos de teste | Concluída, em produção (v0.2.0) |
| 04.1 | Correções da auditoria técnica e financeira (AUD-01 a AUD-10) | Concluída, em produção (v0.2.0) |
| 04.2 | Encerramento da auditoria: REV-01 a REV-03 no motor | Concluída, em produção (v0.5.0) |
| 05 | Cadastros, custos e parâmetros com vigência e qualidade de dados | Concluída, em produção (v0.5.0) |
| 06 | Precificação e simulador financeiro | Concluída, em produção (v0.5.0) |
| 06.1 | Realinhamento estratégico do produto | Concluída, em produção (v0.5.0) |
| 06.2 | Precificação por modalidade de recebimento | Concluída, em produção (v0.5.0) |
| 07 | Dashboard de inteligência financeira | Concluída, em produção (v0.5.0) |
| 08 | Analista financeiro integrado à OpenAI API ([OPENAI.md](docs/OPENAI.md)) | Concluída em homologação (v0.6.0); IA desligada em produção |
| 09 | Homologação final | Planejada |

O escopo não cresce antes da integração com IA (Fase 08).

## Critérios obrigatórios da Fase 05

Definidos na revisão independente de 13/12/2026 e detalhados em [REQUIREMENTS.md](REQUIREMENTS.md#critérios-obrigatórios-da-fase-05-revisão-independente-13122026):

- **REV-04:** precisão decimal do PostgreSQL ao motor, sem `number`, com camada de transformação e teste de integração.
- **REV-05:** prontidão com consulta somente de leitura às tabelas financeiras e conferência da versão após o deploy.
- **REV-06:** regras de bateria usada por categoria, com vigência sem sobreposição garantida pelo banco.

A partir da Fase 05 a prioridade é entregar funcionalidades que o usuário vê. A integração com a OpenAI é essencial e não sai do escopo para dar lugar a funções administrativas secundárias.

## Plano de corte

Se o prazo apertar, cortamos nesta ordem, sem tocar no núcleo (motor financeiro, RLS, auditoria):

1. Cadastros administrativos simplificados (formulários mínimos, sem telas de edição em massa).
2. Gráficos do painel ficam só em tabelas.
3. Relatórios ficam só na tela, sem exportação.
4. Simulação de pagamento fica só com à vista e cartão.
5. Testes ponta a ponta cobrem só o fluxo principal.

O analista de IA é essencial para a apresentação e **não** entra no plano de corte. O sistema continua funcionando sem ele (requisito de segurança), mas ele será entregue.

## Evoluções financeiras futuras (backlog, NÃO implementadas)

Registradas no realinhamento de 14/12/2026. Nenhuma delas existe no sistema hoje.

| Evolução | Situação |
| --- | --- |
| Composição detalhada do custo efetivo de aquisição | Futura |
| Despesas variáveis unitárias em reais (ver [FINANCIAL_METHODOLOGY.md](FINANCIAL_METHODOLOGY.md)) | Futura |
| Evolução percentual dos custos | Futura |
| Análise de sensibilidade ao faturamento previsto | Futura |
| Simulação de aumento dos custos de aquisição | Futura |
| Simulação de aumento das despesas | Futura |
| Ponto de equilíbrio mensal da empresa ou segmento | Futura |
| Margem de contribuição global ponderada pelo volume efetivo das vendas | Futura |
| Validação do impacto econômico das baterias usadas | Futura |

Fora do escopo (não serão feitos no MVP): contas a pagar, controle de boletos, conciliação bancária, gestão de recebíveis, integração com máquinas de cartão e gestão de múltiplas operadoras.

## Implementadas, mas fora do foco atual

Existem no código, no banco e nos testes, mas não fazem parte da demonstração do MVP:

| Funcionalidade | Condição para voltar |
| --- | --- |
| Comparativo de margem com e sem devolução da bateria usada | Validar a relevância econômica antes de qualquer uso empresarial real |
| Consulta comercial do Vendedor e autorização de descontos | Decisão do proprietário depois do MVP |

## Fora do escopo do MVP

Emissão fiscal, integração com ERP, estoque, cadastro de clientes, preços por cliente, importação automática de notas e uso de dados reais.
