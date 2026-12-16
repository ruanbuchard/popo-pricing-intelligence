# Inventário dos dados financeiros necessários (Fase 12)

Matriz do que o sistema usa, para que serve, de onde provavelmente vem e o que acontece se faltar. Responsáveis e fontes são sugestões a confirmar com o proprietário. Prioridade: **A** (sem isso não há preço nem DRE), **B** (melhora a precisão), **C** (análises complementares).

Todos os itens aceitam a qualidade do dado (confirmada, estimada, fictícia, pendente), a origem, a data do documento e o responsável. Ausente nunca vira zero.

## Produtos e fornecedores

| Informação | Finalidade | Fonte provável | Responsável | Periodicidade | Prior. | Formato | Validação | Se faltar |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Código da bateria | Identifica o produto em todos os cálculos | Cadastro interno | Gestor | Na entrada de produto | A | Texto, 2 a 20, maiúsculas | Único | Produto não entra |
| Marca, modelo, capacidade, categoria, tecnologia | Organização e filtros | Catálogo do fornecedor | Gestor | Na entrada | A | Texto, número, lista | Categoria e tecnologia da lista | Produto não entra |
| Fornecedor (código e nome) | Ligação custo–fornecedor | Cadastro de fornecedores | Gestor | Na entrada | B | Texto | Código único | Custo sem fornecedor |
| Status (ativo/inativo) | Tirar produtos fora de linha | Cadastro interno | Gestor | Quando mudar | B | Inativar na tela | — | Produto continua nas análises |
| Preço vigente | Comparar preço praticado com preço-alvo | Tabela de preços | Gestor | A cada reajuste | A | R$, vigência | > 0; sem sobreposição | Sem análise do preço atual |

## Custos

| Informação | Finalidade | Fonte provável | Responsável | Periodicidade | Prior. | Formato | Validação | Se faltar |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Valor de aquisição (mercadoria) | Base do custo efetivo | Nota fiscal de compra | Gestor / financeiro | A cada compra ou reajuste | A | R$ por unidade | > 0 | Preço-alvo indisponível |
| Custo de reposição | Precificar pelo custo de hoje | Tabela atual do fornecedor | Gestor | Mensal ou a cada reajuste | A | R$ | > 0 | Só base de aquisição |
| Frete, seguro | Custo efetivo | Nota / conhecimento de transporte | Financeiro | A cada compra | B | R$ por unidade | ≥ 0 | Custo subestimado (registrar pendente) |
| Tributos não recuperáveis | Custo efetivo | Nota fiscal + contabilidade | Contabilidade | A cada compra | B | R$ por unidade | ≥ 0; regime não presumido | Pendente de validação contábil |
| Descontos e bonificações do fornecedor | Reduzem o custo | Nota / acordo comercial | Gestor | A cada acordo | B | R$ por unidade | ≥ 0 | Custo superestimado |
| Créditos tributários recuperáveis | Reduzem o custo, se aplicáveis | Contabilidade | Contabilidade | Por regime | B | R$ por unidade | ≥ 0; validar (H-10) | Não usar até validar |
| Data de vigência | Saber qual custo vale em cada data | Data da nota ou tabela | Gestor | Sempre | A | DD/MM/AAAA | Data válida | Registro recusado |

Compras de fornecedores são pagas por boleto: não há juros, tarifas ou encargos presumidos.

## Despesas

| Informação | Finalidade | Fonte provável | Responsável | Periodicidade | Prior. | Formato | Validação | Se faltar |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Despesas fixas do segmento (por categoria) | Rateio, DRE, ponto de equilíbrio | Contas a pagar, folha, contratos | Financeiro | Mensal | A | R$ por mês, vigência | ≥ 0; sem sobreposição por categoria | DRE e equilíbrio indisponíveis |
| Despesas variáveis percentuais | Preço-alvo e margem | Contratos (comissão, royalties...) | Gestor | Quando mudar | A | % do faturamento | 0 a 100% | Margem superestimada |
| Despesas variáveis em R$ por unidade | Preço-alvo e DRE | Notas de embalagem, brindes, entrega | Gestor | Quando mudar | B | R$ por unidade | ≥ 0 | Margem superestimada |
| Taxas de recebimento por modalidade | Preço por modalidade e DRE | Contrato com a adquirente | Financeiro | Quando mudar | A | % por modalidade e parcelas | 0 a 100% | Preço por modalidade indisponível |
| Critério de atribuição ao segmento | Separar baterias das outras atividades | Decisão do proprietário | Proprietário | Anual ou quando mudar | A | Texto + percentual ou base | Aprovação registrada | Despesa compartilhada fica pendente |
| Faturamento mensal previsto do segmento | Rateio das despesas fixas | Histórico de vendas | Gestor | Mensal | A | R$ | > 0 | Rateio indisponível |

## Receitas

| Informação | Finalidade | Fonte provável | Responsável | Periodicidade | Prior. | Formato | Validação | Se faltar |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Faturamento por período | DRE projetada e conferência | Relatório do sistema de vendas ou notas emitidas | Financeiro | Mensal (períodos encerrados) | A | R$ | ≥ 0 | DRE só com premissas |
| Quantidades vendidas por produto | Composição de vendas e margem global | Relatório de vendas | Gestor | Mensal | A | Unidades | ≥ 0 | Margem global só agregada |
| Descontos concedidos | Faturamento líquido | Relatório de vendas | Gestor | Mensal | B | R$ ou % | ≥ 0 | Faturamento superestimado |
| Participação das modalidades de recebimento | Taxas na DRE | Relatório da adquirente | Financeiro | Mensal | B | % que somam 100% | Soma 100% | Taxas estimadas |
| Período de referência | Ligar todos os números ao mesmo mês | — | — | — | A | Mês | — | — |

Os dados de receita entram como **valores consolidados de períodos encerrados**, nunca como vendas individuais. Usar dados realizados nas análises depende de autorização específica (ver [FINANCIAL_METHODOLOGY.md](../FINANCIAL_METHODOLOGY.md)).

## Capital operacional

| Informação | Finalidade | Fonte provável | Responsável | Periodicidade | Prior. | Formato | Validação | Se faltar |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Estoque de baterias ao custo | Capital e rentabilidade | Inventário / sistema de estoque | Gestor | Mensal | A | R$ | ≥ 0 | Retorno indisponível |
| Contas a receber de vendas de baterias | Capital | Relatório da adquirente / contas a receber | Financeiro | Mensal | B | R$ | ≥ 0 | Retorno indisponível |
| Disponibilidades operacionais | Capital | Decisão do gestor (caixa mínimo) | Gestor | Mensal | C | R$ | ≥ 0 | Retorno indisponível |
| Equipamentos, instalações e veículos do segmento | Capital | Controle patrimonial / contabilidade | Contabilidade | Anual | B | R$ (valor líquido) | ≥ 0; critério informado | Retorno indisponível |
| Obrigações com fornecedores | Capital | Boletos em aberto | Financeiro | Mensal | A | R$ | ≥ 0 | Capital superestimado |
| Critério de avaliação | Interpretação | Contabilidade | Contabilidade | Anual | A | Texto | Obrigatório | Registro recusado |

## Investimentos

| Informação | Finalidade | Fonte provável | Responsável | Periodicidade | Prior. | Formato | Validação | Se faltar |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Desembolso inicial | ROI, payback, VPL | Orçamento ou nota | Gestor | Por projeto | C | R$ | > 0 | Projeto não avaliado |
| Fluxos incrementais (benefícios e custos) | ROI, payback, VPL, TIR | Estimativa justificada | Gestor | Por projeto | C | R$ por período | ≥ 0 | Projeto não avaliado |
| Valor residual | VPL | Estimativa | Gestor | Por projeto | C | R$ | ≥ 0 | Considerado ausente |
| Horizonte | Todos os indicadores | Decisão | Gestor | Por projeto | C | Meses | 1 a 120 | Projeto não avaliado |
| Taxa mínima de atratividade | VPL e comparação | Decisão do proprietário | Proprietário | Anual | C | % ao mês ou ao ano | > −100% | VPL não calculado |

## Baterias usadas (a investigar)

Ver [CHECKLIST_VALIDACAO_CONTABIL.md](CHECKLIST_VALIDACAO_CONTABIL.md#baterias-usadas). Nenhum valor é incorporado ao custo ou à margem até a validação.
