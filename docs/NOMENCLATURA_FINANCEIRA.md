# Nomenclatura financeira da Precificação

Versão 1.0.0-rc.4 (UX-3). Este documento descreve **o que o motor já calcula hoje** (motor financeiro v1.7.0). Nenhuma fórmula foi criada ou alterada na UX-3. A validação conceitual definitiva depende da revisão da metodologia pelo Product Owner.

## Símbolos

| Símbolo | Significado | VOL-60 (fictício, 01/06/2026, crédito à vista, custo de aquisição) |
|---|---|---|
| C | Custo da bateria na base escolhida (aquisição ou reposição) | R$ 350,00 |
| T | Tributos sobre a venda, % do preço | 10,00% |
| V | Despesas variáveis, % do preço | 3,00% |
| G | Taxa de recebimento da modalidade, % do preço | 2,50% |
| Var | T + V + G | 15,50% |
| F | Rateio estimado das despesas fixas, % do preço = despesas fixas do mês ÷ faturamento previsto | 15,00% (R$ 30.000 ÷ R$ 200.000) |
| L | Margem operacional desejada (meta) | 10,00% |
| Ptab | Preço atual (tabela vigente) | R$ 500,00 |

## 1. Preço de cobertura

- **Definição:** menor preço que cobre o custo e as despesas variáveis. Nele, a margem de contribuição é praticamente zero.
- **Fórmula implementada:** Pec = C ÷ (1 − Var), arredondado **para cima** ao centavo.
- **Base:** custo da base escolhida e percentuais da modalidade.
- **Premissas:** despesas variáveis proporcionais ao preço.
- **Limitações:** não cobre nada das despesas fixas, então não é preço sustentável.
- **Exemplo:** 350 ÷ 0,845 = 414,2012 → **R$ 414,21**.
- **Divergência de nome:** no código o campo é `precoMinimoPraticavel`, e na memória de cálculo aparece como "Limite de cobertura dos custos variáveis". O conceito é o mesmo. *Recomendação:* alinhar o texto da memória a "Preço de cobertura" numa mudança autorizada (só texto, sem mexer em fórmula).

## 2. Preço de equilíbrio operacional estimado

- **Definição:** preço em que o resultado operacional estimado por unidade é zero.
- **Fórmula implementada:** Peo = C ÷ (1 − (Var + F)).
- **Base:** custo, percentuais da modalidade e rateio estimado das fixas.
- **Premissas:** as despesas fixas são distribuídas como um percentual do preço, a partir do faturamento previsto.
- **Limitações:** depende do faturamento previsto (estimativa). Se as vendas forem diferentes, o rateio real muda.
- **Exemplo:** 350 ÷ 0,695 = 503,5971 → **R$ 503,60** na exibição.
- **Atenção (VOL-60):** o déficit atual é de R$ 2,50, mas o preço precisa subir **R$ 3,60** para chegar ao equilíbrio. A cada R$ 1,00 a mais no preço, tributos, despesas, taxa e rateio também sobem, e só 69,5 centavos (1 − Var − F) viram resultado. Por isso 2,50 ÷ 0,695 = 3,597 → R$ 3,60. Os dois números estão corretos e medem coisas diferentes.

## 3. Preço-alvo

- **Definição:** preço que cobre custo, despesas variáveis, rateio estimado e a margem operacional desejada.
- **Fórmula implementada:** markup divisor MD = 1 − (Var + F + L); Palvo = C ÷ MD. O preço-alvo comercial é Palvo arredondado **para cima** ao centavo.
- **Base:** a mesma do equilíbrio, mais a meta vigente.
- **Premissas:** meta definida como % do preço.
- **Limitações:** é uma meta, não uma situação atingida. Por isso aparece em cor neutra.
- **Exemplo:** 350 ÷ 0,595 = 588,2353 → **R$ 588,24**.

## 4. Resultado operacional estimado por unidade

- **Definição:** o que sobra por unidade depois do custo, das despesas variáveis e do rateio estimado das fixas.
- **Fórmula implementada:** MC − F × P, com MC = P × (1 − Var) − C.
- **Base:** preço analisado (atual ou alvo).
- **Premissas:** as mesmas do equilíbrio.
- **Limitações:** não é lucro líquido nem resultado contábil. Não inclui despesas financeiras nem impostos sobre o lucro.
- **Exemplo:** 72,50 − 75,00 = **R$ −2,50** no preço atual.
- **Divergência de nome:** a memória de cálculo chama esse valor em reais de "Margem operacional estimada", que nas telas é um percentual. *Recomendação:* renomear o texto da memória para "Resultado operacional estimado por unidade" (só texto).
- **R$ 58,82 × R$ 58,83 (investigado):** os dois valores estão corretos, sobre bases diferentes.
  - **R$ 58,82** é o resultado no preço-alvo **exato** (588,2353 × 0,695 − 350 = 58,8235). A memória de cálculo usa esse.
  - **R$ 58,83** é o resultado no preço-alvo **comercial** arredondado (588,24 × 0,695 − 350 = 58,8268). A tabela de comparação usa esse.
  - A tela agora diz qual base cada um usa. O motor não tem erro.

## 5. Reajuste necessário para atingir a meta

- **Definição:** quanto o preço atual precisa subir para chegar ao preço-alvo.
- **Fórmula implementada:** (Palvo comercial − Ptab) ÷ Ptab.
- **Base:** preço-alvo comercial (arredondado).
- **Limitações:** quando é negativo, o preço atual já está acima do alvo.
- **Exemplo:** (588,24 − 500) ÷ 500 = **17,648% (17,65%)**, ou R$ 88,24 por unidade.

## 6. Margem de contribuição

- **Definição:** o que sobra de cada venda depois do custo e das despesas variáveis, para pagar as fixas e gerar resultado.
- **Fórmula implementada:** MC = P × (1 − Var) − C; MC% = MC ÷ P.
- **Limitações:** contribuição positiva não é lucro.
- **Exemplo:** 500 × 0,845 − 350 = **R$ 72,50 (14,50%)**.

## 7. Markup

- **Definição:** fator aplicado ao custo para chegar ao preço-alvo.
- **Fórmula implementada:** markup multiplicador MM = 1 ÷ MD; markup divisor MD = 1 − (Var + F + L).
- **Limitações:** custo × MM dá o preço-alvo **exato**, antes do arredondamento comercial. Não confundir com o acréscimo sobre o custo (P ÷ C − 1), que é outro indicador.
- **Exemplo:** 1 ÷ 0,595 = **1,6807**; 350 × 1,6807 = 588,2353.

## Valores de apresentação (UX-3), sem metodologia nova

- **Distâncias na régua** (por exemplo, "R$ 3,60 acima do preço atual"): diferença simples entre dois valores do motor, calculada com Decimal e arredondada ao centavo só para exibir.
- **"Quanto custa vender" e "Para onde vai o preço atual"**: decomposição do preço nos termos que as fórmulas já usam (C, T×P, V×P, G×P, F×P e o resultado). A tela confere se o resultado da decomposição é igual ao do motor e avisa se não for.

## Arredondamentos

- Preços de referência (cobertura, preço-alvo comercial): para cima, ao centavo (regra do motor).
- Exibição de valores monetários: ao centavo, com os valores exatos preservados na memória de cálculo.
- Percentuais: duas casas na exibição.
