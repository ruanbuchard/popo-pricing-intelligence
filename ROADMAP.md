# Roadmap

Cada fase termina com um relatório de 9 itens (objetivo, atividades, decisões, arquivos, testes, evidências, riscos, próxima etapa, conceitos) e separa o que foi **planejado**, **implementado**, **testado** e **publicado**.

## Encerramento do MVP demonstrável (15/12/2026)

A v0.9.0 encerra o MVP demonstrável, publicado só em homologação, com dados fictícios e IA ativa apenas nesse ambiente. Produção segue na v0.5.0, sem IA e sem dados fictícios. A v1.0.0 só será declarada após a implantação com dados reais (Fase 12). As Fases 10, 11 e 12 continuam planejadas e só começam com autorização explícita do Product Owner.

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
| 09 | Homologação final do MVP | Concluída em homologação: MVP demonstrável v0.9.0 (pré-release), sem validação com dados reais |
| 10 | DRE gerencial projetada e inteligência de lucratividade | Concluída em homologação (v0.10.0) |
| 11 | Rentabilidade, ROI e investimentos | Concluída em homologação (v0.11.0), aguardando validação do PO |
| 12 | Implantação empresarial e validação dos dados reais | Planejada (depende de autorização) |

Visão de longo prazo (realinhamento de 15/12/2026): um **CFO Digital** para pequenas e médias empresas, apoiado em cinco pilares: custos, precificação, margens e lucratividade, rentabilidade e retorno sobre investimentos, e IA aplicada à decisão. Não será ERP, frente de caixa, sistema de vendas, controle de estoque nem sistema contábil completo.

Legenda das situações: **planejada** (só documentada), **implementada** (no código), **testada** (testes automáticos aprovados), **publicada** (em homologação ou produção, como indicado).

## Fase 10: DRE gerencial e inteligência de lucratividade (v0.10.0, homologação)

| Incremento | Situação |
| --- | --- |
| 10.1 Composição financeira e modelagem (custo efetivo, despesas em reais, premissas, composição de vendas) | Implementado e testado |
| 10.2 Motor consolidado (DRE, margem global, resultado, equilíbrio, margem de segurança) | Implementado e testado |
| 10.3 Telas (DRE gerencial, simulador empresarial, sensibilidade, evolução dos custos) | Implementado e testado |
| 10.4 Analista IA com contexto da DRE (prompt v1.2.0) e avaliação real | Implementado; homologação conforme o relatório da fase |

Produção continua na v0.5.0. A Fase 11 (ROI, payback, rentabilidade sobre o capital) depende de nova aprovação.

## Fase 11: rentabilidade, ROI e investimentos (v0.11.0, homologação)

| Incremento | Situação |
| --- | --- |
| 11.1 Ajustes F10-R01 a F10-R06 | Implementado e testado |
| 11.2 Capital operacional e tela Rentabilidade | Implementado e testado |
| 11.3 ROI, Payback, VPL, TIR, comparação e sensibilidade | Implementado e testado |
| 11.4 Analista IA (prompt v1.3.0) e avaliação real | Implementado; homologação conforme o relatório da fase |

Produção continua na v0.5.0. A Fase 12 (implantação com dados reais) depende de nova aprovação.

## Fase 12: preparação, validação e implantação empresarial

| Incremento | Situação |
| --- | --- |
| 12.1 Preparação para implantação (ajustes F11-R01 a R06, inventário, modelo Excel, central de importação, planos) | Implementado e testado; publicado em homologação (v0.12.0) com dados fictícios |
| 12.2 Base empresarial demonstrativa (plano anual fictício de 12 meses) | Ensaio técnico concluído (v1.0.0-rc.1). Levantamento real: pendente, depende do PO |
| 12.3 Conferência independente da metodologia e integração entre módulos | Ensaio técnico concluído (29 + 11 verificações). Validação contábil: pendente, depende da contabilidade |
| 12.4 Ensaio de importação (9 abas) e prévia conferida no banco | Ensaio técnico concluído com dados fictícios. Importação de dados reais: exige autorização |
| 12.5 Ensaio de implantação (backup, migrations, restauração, compatibilidade) e Release Gate | Ensaio local concluído; Release Gate preparado e **não executado**. Publicação em produção: exige autorização específica |

Produção continua na v0.5.0. A v1.0.0 não é declarada nesta fase. Plano completo em [docs/PLANO_IMPLANTACAO.md](docs/PLANO_IMPLANTACAO.md).

## Product Backlog (realinhamento de 15/12/2026)

| Prioridade | Item | Fase prevista | Situação |
| --- | --- | --- | --- |
| P0 | Concluir a integração com a OpenAI (avaliação real em homologação) | 08 | Implementada e publicada em homologação; avaliação real em andamento |
| P0 | Taxas de recebimento dentro de Despesas variáveis (seção financeira), sem item próprio no menu | 08 | Implementada e testada; publicação em homologação no PR do realinhamento |
| P0 | Homologação final do MVP | 09 | Concluída em homologação (v0.9.0) |
| P1 | DRE gerencial projetada (segmento de baterias, dados fictícios) | 10 | Planejada |
| P1 | Simulador de resultado empresarial (cenário inicial × simulado) | 10 | Planejada |
| P1 | Ponto de equilíbrio mensal com margem global informada ou derivada do mix | 10 | Planejada |
| P1 | Composição do custo efetivo de aquisição (frete, tributos não recuperáveis, descontos) | 10 | Planejada |
| P1 | Despesas variáveis unitárias em reais | 10 | Planejada |
| P1 | Análise de sensibilidade (custos, despesas, faturamento) | 10 | Planejada |
| P1 | Evolução histórica dos custos | 10 | Planejada |
| P2 | Capital investido e rentabilidade sobre o capital | 11 | Planejada |
| P2 | Margem de segurança | 11 | Planejada |
| P2 | ROI, payback e comparação de investimentos | 11 | Planejada |
| P2 | Analista IA interpretando DRE, lucratividade, rentabilidade e ROI | 10 e 11 | Planejada |

Módulos futuros só entram no menu quando estiverem funcionais (sem páginas vazias). Não voltam ao menu: baterias usadas como módulo próprio, taxas de recebimento como módulo próprio, gestão comercial, gestão de vendedores, autorização de descontos e controle de vendas.

O escopo não cresce antes de concluir a integração com IA (Fase 08). As Fases 10 a 12 dependem de autorização explícita do proprietário.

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
| Composição detalhada do custo efetivo de aquisição | Implementada na Fase 10 (v0.10.0) |
| Despesas variáveis unitárias em reais (ver [FINANCIAL_METHODOLOGY.md](FINANCIAL_METHODOLOGY.md)) | Implementada na Fase 10 |
| Evolução percentual dos custos | Implementada na Fase 10 |
| Análise de sensibilidade ao faturamento previsto | Implementada na Fase 10 |
| Simulação de aumento dos custos de aquisição | Implementada na Fase 10 |
| Simulação de aumento das despesas | Implementada na Fase 10 |
| Ponto de equilíbrio mensal da empresa ou segmento | Implementado na Fase 10 (segmento de baterias, projeção) |
| Margem de contribuição global ponderada pela composição prevista de vendas | Implementada na Fase 10 (previsão, não vendas realizadas) |
| Validação do impacto econômico das baterias usadas | Futura |

### Atualizações em lote pela importação (F12-R03, backlog, NÃO implementadas)

Hoje a importação só cria registros novos. As atualizações abaixo dependem de autorização específica e devem seguir os mesmos controles da Fase 12.1.

| Evolução | Requisitos obrigatórios |
| --- | --- |
| Atualização de custos em lote | Nova vigência para cada custo, sem apagar a anterior |
| Atualização de preços em lote | Nova vigência; preço antigo preservado no histórico |
| Encerramento controlado de vigências | Encerrar a vigência anterior só com confirmação explícita, sem sobreposição |
| Preservação do histórico | Nenhum registro sobrescrito ou excluído; correções com justificativa |
| Prévia das alterações | Mostrar valor atual, valor novo, variação e vigências afetadas antes de gravar |
| Confirmação explícita | Mesma confirmação da importação, com contagem de alterações |
| Auditoria | Cada alteração registrada com valor anterior, valor novo e identificador da importação |

Fora do escopo (não serão feitos no MVP): contas a pagar, controle de boletos, conciliação bancária, gestão de recebíveis, integração com máquinas de cartão e gestão de múltiplas operadoras.

## Implementadas, mas fora do foco atual

Existem no código, no banco e nos testes, mas não fazem parte da demonstração do MVP:

| Funcionalidade | Condição para voltar |
| --- | --- |
| Comparativo de margem com e sem devolução da bateria usada | Validar a relevância econômica antes de qualquer uso empresarial real |
| Consulta comercial do Vendedor e autorização de descontos | Decisão do proprietário depois do MVP |

## Fora do escopo do MVP

Emissão fiscal, integração com ERP, estoque, cadastro de clientes, preços por cliente, importação automática de notas e uso de dados reais.
