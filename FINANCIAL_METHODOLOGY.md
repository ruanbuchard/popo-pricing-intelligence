# Metodologia financeira

O motor financeiro usa o **markup divisor**: todo percentual é calculado sobre o preço de venda, porque tributos, taxas e comissões incidem sobre o que o cliente paga, e não sobre o custo. Os cálculos são determinísticos, feitos em código puro com Decimal.js, e nunca por modelos de IA.

## Conceitos separados

| Conceito | Definição | Entra em |
| --- | --- | --- |
| Custo de aquisição (C) | Valor pago para ter a bateria em estoque | Todos os preços |
| Custo histórico | Custo de uma compra passada, imutável | Histórico e auditoria |
| Custo de reposição | Custo para recomprar hoje | Base alternativa e alertas |
| Tributos sobre a venda (T) | Soma dos componentes vigentes, % do preço | Margem de contribuição |
| Despesas variáveis (V) | Comissão, garantia etc., % do preço | Margem de contribuição |
| Custo da condição de pagamento (G) | Taxa efetiva da maquininha para a modalidade, % do preço | Margem de contribuição |
| Despesas fixas | Valor mensal em reais | Ponto de equilíbrio e resultado |
| Despesas fixas rateadas (F) | Despesas fixas de Baterias ÷ faturamento previsto, % | Só preço operacional e preço-alvo |
| Despesas financeiras | Juros e tarifas bancárias | Resultado da empresa, fora do preço |
| Margem desejada (L) | Lucro buscado, % do preço | Só preço-alvo |
| Margem de contribuição | Preço − custo − tudo o que é variável | Painel e simulações |
| Margem operacional | Margem de contribuição − despesas fixas rateadas | Painel, sempre estimativa |
| Resultado operacional | Margem de contribuição total do mês − despesas fixas do mês | Painel |
| Ponto de equilíbrio | Faturamento em que o resultado operacional é zero | Painel |

Percentual variável: **Var = T + V + G**.

## Fórmulas oficiais

| Resultado | Fórmula |
| --- | --- |
| Preço de equilíbrio da contribuição | `Pec = C / (1 − Var)` |
| Preço de equilíbrio operacional estimado | `Peo = C / (1 − (Var + F))` |
| Markup divisor | `MD = 1 − (Var + F + L)` |
| Preço-alvo | `Palvo = C / MD` |
| Markup multiplicador | `MM = 1 / MD` |
| Margem de contribuição | `MC = P × (1 − Var) − C`; `MC% = MC / P` |
| Margem operacional estimada | `MO = MC − F × P` |
| Preço com desconto d | `Pd = Ptab × (1 − d)` |
| Volume adicional para manter a contribuição | `ΔVol = MCtab / MCd − 1` |
| Ponto de equilíbrio de Baterias | `PE = DF_baterias / MC%_média_ponderada` |
| Preço sem bateria usada | `Ptab + acréscimo configurado` (RN-B04) |

**Markup sobre o custo × margem sobre o preço.** Um percentual m sobre o custo equivale a uma margem bruta de m ÷ (1 + m) sobre o preço. Exemplo: 50% sobre o custo = 33,3% do preço.

## Ordem de cálculo

1. Buscar a versão vigente de cada parâmetro na data do cálculo.
2. Validar: custo > 0; cada percentual entre 0 e 1; Var + F + L < 1; nenhum dado essencial ausente.
3. Calcular com precisão total, sem arredondar etapas intermediárias.
4. Montar a memória de cálculo (fórmula, entradas, versões dos parâmetros, status de qualidade).
5. Arredondar somente na exibição.

## Casos recusados ou sinalizados

| Situação | Comportamento |
| --- | --- |
| Var + F + L ≥ 100% | Recusa o preço-alvo com explicação |
| Var ≥ 100% | Recusa todos os preços |
| MC com desconto ≤ 0 | "Impossível compensar com volume" |
| MC% média ≤ 0 | Ponto de equilíbrio inexistente, com explicação |
| Dado essencial pendente | Preço indicativo com lista do que falta |

## Precisão e arredondamento

- Decimal.js em todos os cálculos; `numeric` no banco; nunca ponto flutuante.
- Percentuais guardados como fração (10% = 0,10).
- Sem arredondamento intermediário. Exibição em modo meio para cima (ROUND_HALF_UP): reais com 2 casas, percentuais com 2 casas, markup com 4 casas.
- Totais calculados com valores completos e arredondados no fim; a soma das linhas exibidas pode diferir em 1 centavo, e o sistema avisa.
- Preço "psicológico" (como R$ 489,90), se usado, aparece ao lado do preço calculado, nunca no lugar dele.

## Garantias contra duplicação

- Taxa de cartão só em G, nunca em V.
- Despesas fixas rateadas só em F, nunca na margem de contribuição.
- Despesas financeiras fora do preço.
- Bateria usada em linha própria.
- Tributo já embutido no custo de compra (por exemplo, substituição tributária, se houver) não é cadastrado de novo em T.

## Casos de teste de referência (valores fictícios)

Entradas CT-REF: C = R$ 100,00; T = 10%; V = 3%; G = 2% (Var = 15%); F = 15%; L = 10%.

| Código | Cenário | Esperado |
| --- | --- | --- |
| CT-01 | Preço de equilíbrio da contribuição | R$ 117,65 |
| CT-02 | Preço de equilíbrio operacional estimado | R$ 142,86 |
| CT-03 | Preço-alvo e markup multiplicador | R$ 166,67 e 1,6667 |
| CT-04 | Margem de contribuição no preço-alvo | R$ 41,67 (25,00%) |
| CT-05 | Margem operacional no preço-alvo | R$ 16,67 |
| CT-06 | Desconto de 10% | Preço R$ 150,00; MC R$ 27,50 (18,33%); perda de 34,00% da MC; volume +51,52% |
| CT-07 | Desconto de 10% no crédito parcelado com G = 5% | MC R$ 23,00 (15,33%), G substituído e não somado |
| CT-08 | Desconto de 25% | Preço R$ 125,00; MC R$ 6,25 |
| CT-09 | Desconto de 30% | Preço R$ 116,67, abaixo do equilíbrio: bloqueado para o Vendedor |
| CT-10 | Ponto de equilíbrio com DF = R$ 30.000,00 e MC% = 25% | R$ 120.000,00 |
| CT-11 | L = 70% | Erro explicativo |
| CT-12 | Custo zero, negativo ou vazio | Erro explicativo |
| CT-13 | Desconto de 0% | Igual ao preço de tabela |
| CT-14 | Desconto ≥ 100% ou negativo | Recusado |
| CT-15 | Tributo pendente | Preço indicativo; nada vira zero |
| CT-16 | Tributo zero confirmado | Cálculo normal com T = 0 |
| CT-17 | Vigências de tributo (10% até 31/12/2026, 12% depois) | 15/12/2026 usa 10%; 05/01/2027 usa 12% |
| CT-18 | Vigências sobrepostas | Cadastro recusado |
| CT-19 | Faturamento previsto zero | Sem preço operacional e preço-alvo; Pec disponível |
| CT-20 | Arredondamento de 0,125 | 0,13 |
| CT-21 | Mesmas entradas duas vezes | Resultados idênticos |
| CT-22 | Custo confirmado e tributo fictício | Status do preço: fictícia |

## Implementação

O motor está em [`src/modules/pricing-engine`](src/modules/pricing-engine). É código puro: uma regra de lint impede que ele importe qualquer coisa além de `decimal.js` e dos próprios arquivos, ou que acesse rede e variáveis de ambiente.

| Arquivo | Responsabilidade |
| --- | --- |
| `decimal.ts` | Decimal.js com 34 dígitos e ROUND_HALF_UP |
| `qualidade.ts` | Status dos dados, regra do pior status, soma de componentes (um pendente deixa a soma pendente) |
| `precos.ts` | Pec, Peo, markup, preço-alvo, margens e memória de cálculo |
| `desconto.ts` | Preço com desconto, perda de margem, volume adicional e bloqueio do Vendedor |
| `equilibrio.ts` | MC% média ponderada e ponto de equilíbrio |
| `rateio.ts` | Percentual de despesas fixas (F) |
| `vigencia.ts` | Parâmetro vigente na data e recusa de vigências sobrepostas |
| `formatacao.ts` | Arredondamento e formato brasileiro, só para exibição |

Os 22 casos de referência estão em `motor.test.ts`, um bloco `it` por código (CT-01 a CT-22), mais casos de borda.

**Interpretação do CT-15.** Com um dado essencial pendente, o motor não calcula o número que depende dele: devolve situação "indicativo", status "pendente" e a lista do que falta. Assim nenhum valor ausente vira zero (RN-Q02).
