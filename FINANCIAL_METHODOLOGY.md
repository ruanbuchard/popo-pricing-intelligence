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
| Preço sem bateria usada | `Ptab + adicional A da categoria` (RN-B04, detalhes na seção "Bateria usada") |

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
| Dado essencial pendente | Indicadores que dependem dele ficam indicativos, com a lista do que falta; os demais continuam calculados (H-07) |
| Desconto que leva o valor cobrado a R$ 0,00 | Recusado com `PRECO_COBRADO_INVALIDO` |
| Valor que não é texto decimal (NaN, Infinity, número JavaScript, vírgula, notação científica) | Recusado com `VALOR_INVALIDO` |
| Despesa negativa | Recusada com `DESPESA_NEGATIVA` |
| Percentual fora de 0 ≤ p < 100% | Recusado com `PERCENTUAL_INVALIDO` |
| Data inexistente (ex.: 31/02) | Recusada |
| Limite de desconto do Vendedor não configurado | Qualquer desconto acima de zero é bloqueado (ausência de limite não é autorização) |
| Custo que já abate a bateria usada e benefício B informado | Recusado com `BENEFICIO_DUPLICADO` |

## Precisão e arredondamento

- Decimal.js em todos os cálculos; `numeric` no banco; nunca ponto flutuante.
- Percentuais guardados como fração (10% = 0,10).
- Sem arredondamento intermediário. Exibição em modo meio para cima (ROUND_HALF_UP): reais com 2 casas, percentuais com 2 casas, markup com 4 casas.
- Totais calculados com valores completos e arredondados no fim; a soma das linhas exibidas pode diferir em 1 centavo, e o sistema avisa.
- Preço "psicológico" (como R$ 489,90), se usado, aparece ao lado do preço calculado, nunca no lugar dele.
- **Arredondamento de exibição** (`formatacao.ts`): meio para cima, só para mostrar. Nunca volta para o cálculo.
- **Arredondamento comercial** (`precoComercialMinimo`): preços mínimos (equilíbrio e preço-alvo) são arredondados **para cima** ao centavo. Exemplo: custo R$ 99,996 gera Pec exato 117,6423…; a tela mostra R$ 117,64, mas o mínimo praticável é R$ 117,65, porque vender a 117,64 ficaria abaixo do equilíbrio.
- **Valor cobrado** (`valorCobrado`): preço com desconto arredondado ao centavo (meio para cima). Margens do desconto são calculadas sobre o valor que de fato será cobrado.
- **Preço cobrado zero (REV-03):** se o desconto levar o valor cobrado a R$ 0,00, o motor recusa (`PRECO_COBRADO_INVALIDO`) em vez de dividir por zero. O mesmo vale para a bateria nova na simulação da bateria usada.
- **Limite absoluto do Vendedor (REV-03, ajustado no item 13 da Fase 05, motor 1.2.1):** o preço mínimo que o Vendedor pode cobrar sozinho é `Ptab × (1 − limite)` arredondado **para cima** em centavos (`precoComercialMinimo`), e aparece no resultado como `precoMinimoVendedor`. O preço cobrado precisa ser maior ou igual a ele. Assim o desconto efetivo (`1 − cobrado ÷ Ptab`) nunca passa do limite. Exemplo: tabela R$ 10,06 e limite de 10% → 9,054 → mínimo R$ 9,06; aplicar exatamente 10% cobraria R$ 9,05 (desconto efetivo de 10,04%) e vai para o Gestor. Os demais arredondamentos não mudam: o preço cobrado continua em meio-para-cima (`valorCobrado`) e o preço mínimo de equilíbrio continua para cima.
- **Fronteira do motor:** entradas chegam como texto decimal (`"100.00"`), nunca como `number`. Isso evita que um valor já tenha perdido precisão antes de chegar ao Decimal.js.

## Validade matemática e uso empresarial

São duas perguntas diferentes, respondidas separadamente:

| Pergunta | Campo | Valores |
| --- | --- | --- |
| A conta pode ser feita? | `validadeMatematica` | `valido` / `invalido` |
| O número pode ser usado como preço da empresa? | `usoEmpresarial` | `liberado` (só dados confirmados) / `somente_simulacao` (algum dado estimado ou fictício) / `bloqueado` (dado pendente ou inválido) |

**Qualidade por indicador (REV-02, H-07).** Cada módulo do motor (`calcularPrecos`, `simularDesconto`, `simularBateriaUsada`) devolve a qualidade no mesmo formato (`Qualidade`: `calculado`, `status`, `validadeMatematica`, `usoEmpresarial`, `situacao`, `faltantes`), para o resultado inteiro e para cada indicador. Um dado ausente ou inválido bloqueia só os indicadores que dependem dele:

| Módulo | Indicador | Depende de |
| --- | --- | --- |
| Preços | contribuição (Pec, mínimo) | C, T, V, G |
| Preços | operacional (Peo) | C, T, V, G, F |
| Preços | alvo (markup, preço-alvo, margens) | C, T, V, G, F, L |
| Desconto | venda (cobrado, margem, equilíbrio) | Ptab, C, Var |
| Desconto | comparação com a tabela (perda, volume) | Ptab, C, Var, Var de tabela |
| Bateria usada | com devolução | Ptab, C, Var, B |
| Bateria usada | sem devolução | Ptab, C, Var, A, VarA |
| Bateria usada | adicional mínimo | B, VarA |

Campo omitido e campo pendente contam igual: ambos entram como "pendente" no pior status.

**Rateio é estimativa (REV-01).** F depende do faturamento **previsto**, então o resultado do rateio é no máximo "estimada", mesmo com despesas e previsão confirmadas. Consequência: Peo e preço-alvo nunca saem "definitivos" enquanto F vier do rateio; o Pec pode sair.

Por isso a `situacao` só é `definitivo` quando todos os dados usados estão confirmados. Com dado estimado ou fictício ela é `provisorio`, mesmo que a conta esteja correta. Os quatro status de qualidade (confirmada, estimada, pendente, fictícia) continuam os mesmos.

## Base de custo

Custo de aquisição e custo de reposição continuam bases distintas. O usuário escolhe a base (`selecionarBaseCusto`). Se a base escolhida estiver ausente, o motor devolve pendente; ele **não** usa a outra base no lugar.

## Bateria usada (AUD-06)

Regra comercial (dados fictícios):

- O preço de tabela (Ptab) pressupõe que o cliente devolve a bateria usada.
- Sem devolução, cobra-se um adicional **A**, configurado por categoria ou tamanho, com vigência.
- **B** é o benefício econômico líquido da bateria usada para a empresa (o que ela vale depois de custos de manuseio), também configurado.
- **VarA** são as despesas variáveis que incidem sobre o adicional (configuráveis; podem ser iguais ou diferentes de Var).

| Cenário | Receita | Margem de contribuição |
| --- | --- | --- |
| Com devolução | `Pnova` | `Pnova·(1−Var) − C + B` |
| Sem devolução | `Pnova + A` | `Pnova·(1−Var) − C + A·(1−VarA)` |

`Pnova = Ptab·(1−d)`, arredondado ao valor cobrado. O motor mostra a diferença entre os cenários e o **adicional mínimo para compensar** a perda do benefício: `Amin = B / (1−VarA)`, arredondado para cima.

Regras de proteção:

- B entra só uma vez. Se o custo de aquisição já vier líquido do valor da sucata (`custoJaAbateBateriaUsada`), o motor recusa B (`BENEFICIO_DUPLICADO`).
- **Regra validada (H-02, confirmada pelo proprietário em 13/12/2026):** o desconto incide só sobre o preço da bateria nova e não reduz o adicional A.

## Despesas variáveis em reais por unidade (motor 1.7.0, Fase 10)

Além das despesas percentuais (T, V, G), o Gestor pode cadastrar despesas operacionais **em reais por unidade** (Dun, ex.: embalagem). Na precificação, Dun soma-se ao custo antes do markup divisor: `Pec = (C + Dun) / (1 − Var)`, `Palvo = (C + Dun) / (1 − (Var + F + L))`. Sem Dun vigente, o custo é exatamente o da v0.9.0 (cenários de referência preservados). Dun pendente deixa o custo pendente: somar só as despesas conhecidas esconderia o que falta. Taxas de cartão e PIX nunca entram em Dun (continuam por modalidade, G).

## Inteligência de lucratividade (Fase 10, implementada) e rentabilidade (Fase 11, planejada)

DRE gerencial, ponto de equilíbrio mensal, margem de segurança e custo efetivo foram implementados na Fase 10 (`src/modules/pricing-engine/resultado.ts` e `custoEfetivo.ts`, DRE versão 1.0.0). ROI e payback continuam planejados para a Fase 11.

**Conceitos distintos.** Margem (contribuição ou operacional, sobre o preço ou a receita), lucratividade (resultado sobre a receita do período) e rentabilidade (resultado sobre o capital investido) não são equivalentes. ROI mede um investimento específico, não a empresa.

**DRE gerencial projetada (segmento de baterias).** Receita bruta projetada − tributos sobre vendas = receita líquida; − custo das mercadorias vendidas = lucro bruto; − despesas variáveis − taxas de recebimento = margem de contribuição; − despesas fixas (valor absoluto) = resultado operacional projetado. Exemplo: 200.000 − 20.000 = 180.000; − 119.000 = 61.000; − 6.000 − 5.000 = 50.000 (25% da receita bruta); − 30.000 = 20.000 (10%). Regras: projeção, não demonstração contábil realizada; despesas fixas em valor absoluto, sem deduzir também o rateio percentual; lucro líquido só com todos os componentes; base de cálculo identificada em cada indicador; descontos tratados conforme a natureza; consolidação por composição prevista de vendas ou parâmetros agregados informados, nunca pela média simples do catálogo.

**Ponto de equilíbrio mensal** = despesas fixas ÷ margem de contribuição global percentual. Exemplo: 30.000 ÷ 25% = 120.000. Margem global informada ou derivada do mix previsto; margem ≤ 0 ou ausente → indicador indisponível.

**Margem de segurança** = (faturamento previsto − ponto de equilíbrio) ÷ faturamento previsto. Exemplo: (200.000 − 120.000) ÷ 200.000 = 40%. Não é garantia de sustentabilidade.

**ROI** = ganho líquido atribuível ÷ valor investido. Exemplo: benefício incremental 8.000 − investimento 5.000 = 3.000; 3.000 ÷ 5.000 = 60%. **Payback** pelos fluxos incrementais acumulados; fórmula simplificada (investimento ÷ fluxo periódico) só com fluxos positivos e constantes. Nenhum aumento de faturamento é atribuído a um investimento sem evidência.

**Custo efetivo de aquisição** = mercadoria + frete + seguro + tributos não recuperáveis + outras despesas de aquisição − descontos do fornecedor (bonificações e créditos conforme metodologia validada). Exemplo: 350 + 8 + 5 + 2 − 10 = 355. Sem encargo presumido pelo pagamento por boleto; histórico preservado; sem dupla contagem com despesas variáveis.

## Garantias contra duplicação

- Taxa de cartão só em G, nunca em V. Na interface (15/12/2026), V são as "despesas variáveis operacionais" e G as "despesas variáveis financeiras (taxas de recebimento)", lado a lado na tela de Despesas variáveis, cada uma na sua tabela.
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

## Dashboard de inteligência financeira (motor 1.6.0, Fase 07)

Função `montarPainel` (`painel.ts`). Cada bateria ativa que atende aos filtros passa por `analisarPreco` e `simularDesconto`; o painel só **conta** e faz **médias aritméticas simples** dos resultados válidos, com Decimal.js. Não há ponderação por vendas (não existem dados de volume) e nada ausente vira zero.

Todos os indicadores usam a **mesma** data, modalidade de recebimento e base de custo (as das metas vigentes, salvo filtro), identificadas no topo do painel.

| KPI | Definição | Fórmula / regra |
| --- | --- | --- |
| Produtos ativos | Baterias ativas nos filtros | contagem |
| Produtos com dados financeiros pendentes | Falta algum dado de que a comparação com a meta depende (C, Ptab, T, V, G, F ou L) | contagem de produtos com `faltantes` |
| Abaixo do equilíbrio operacional estimado | Resultado operacional estimado no preço de tabela < 0 | `MO = MC − F·Ptab < 0`; informa quantos foram avaliados |
| Abaixo do preço-alvo | `Ptab < Palvo comercial` | contagem; informa quantos foram avaliados |
| Margem de contribuição média simulada | Média simples das MC% no preço de tabela | `Σ(MC/Ptab) ÷ n`, só produtos com MC% calculável; informa `n` |
| Reajuste médio necessário | Média simples do reajuste entre os abaixo do alvo | `Σ((Palvo − Ptab)/Ptab) ÷ n`, só produtos com `Ptab < Palvo` e dados suficientes |

Os cards **não são exclusivos**: um produto abaixo do equilíbrio também está abaixo do alvo.

**Gráficos.** (1) preço atual × preço-alvo por produto, com os sem dados listados à parte; (2) MC% por produto, colorida por sinal (positiva, nula, negativa); (3) MC% média simples em 0%, 7% e 10% de desconto, sempre com o **mesmo conjunto** de produtos elegíveis (os que têm MC% nos três cenários); (4) distribuição em seis situações **mutuamente exclusivas** (`classificarPreco`): dados insuficientes, contribuição negativa, contribuição nula, abaixo do equilíbrio operacional, abaixo da meta (acima ou no equilíbrio) e atinge a meta.

**Ranking.** Ordens: maior risco (ordem das situações, depois menor resultado operacional, depois maior reajuste), maior reajuste, menor MC% e maior MC%. Indicador ausente vai para o fim, nunca vira zero.

**Alertas.** Regras fixas, sem IA. Cada produto entra só no alerta da sua situação mais grave (negativa > nula > abaixo do equilíbrio > abaixo do alvo); dados pendentes e parâmetros gerais ausentes ou inválidos (T, V, G, F, L) são alertas à parte, um por parâmetro.

**Valores de referência (carga fictícia, crédito à vista, custo de aquisição, calculados fora do motor):** 10 ativos; 1 pendente (TEN-100); 5 abaixo do equilíbrio; 9 abaixo do alvo; MC média 15,5985% (n = 9); reajuste médio 15,8024% (n = 9); MC média com 0%/7%/10%: 15,60% / 10,41% / 7,94%.

**Não apresentado (sem dados para isso):** faturamento realizado, lucro líquido, DRE, rentabilidade global efetiva, margem ponderada por vendas, perdas mensais ou anuais, projeções, estoque e indicadores de vendedores.

### Premissas e leitura do dashboard (encerramento da Fase 07)

- A faixa de premissas mostra os parâmetros **vigentes na data de referência**: despesas fixas operacionais atribuídas às baterias, faturamento previsto, rateio (despesas ÷ faturamento, sempre estimado) e margem operacional desejada. Sem vigência na data, o valor aparece como pendente; nunca se usa o parâmetro atual para uma data histórica.
- Cores do gráfico de margem: verde só para "atinge a meta"; contribuição positiva abaixo da meta em cinza neutro; nula em amarelo; negativa em vermelho. Contribuição positiva cobre os custos variáveis, mas não é lucro.
- O resultado estruturado traz `avisosInterpretacao` para o analista de IA: dados fictícios, resultados simulados, médias aritméticas simples não ponderadas por vendas, sem faturamento realizado, sem apuração de lucro líquido, reajuste médio que não é recomendação de aumento uniforme, resultado operacional estimado e efeitos da bateria usada ainda não validados.

## Precificação por modalidade de recebimento (motor 1.5.0, 14/12/2026)

Pergunta respondida: **qual preço praticar em cada modalidade para atingir a mesma meta?** Função `precificarPorModalidade` (`modalidades.ts`), que reaproveita `calcularPrecos` linha a linha.

| Símbolo | Significado | Varia entre modalidades? |
| --- | --- | --- |
| C | Custo efetivo da mercadoria (aquisição ou reposição) | **Não** |
| T | Tributos sobre a venda | Não |
| V | Despesas variáveis percentuais | Não |
| G | Taxa efetiva da modalidade de recebimento | **Sim (único que muda)** |
| F | Rateio estimado das despesas fixas | Não |
| L | Margem operacional desejada | Não |

- Limite de cobertura dos custos variáveis: `Pec = C ÷ [1 − (T + V + G)]`
- Preço de equilíbrio operacional estimado: `Peo = C ÷ [1 − (T + V + G + F)]`
- Preço-alvo: `Palvo = C ÷ [1 − (T + V + G + F + L)]`
- Diferença para a referência: `Palvo − Palvo(referência)` e o mesmo dividido por `Palvo(referência)`

Os três preços da tabela são arredondados **para cima** ao centavo (o Peo também, nesta tabela), para não ficarem abaixo do limite matemático.

**Natureza dos valores.** Compras de fornecedores são pagas por boleto, sem tarifa, juros ou encargo presumido. PIX, débito e crédito são formas de **recebimento das vendas**: a taxa G é despesa financeira sobre a venda, nunca custo de aquisição. Encargos que existirem são classificados pela natureza econômica (aquisição, despesa fixa, variável, tributo ou taxa financeira). O PIX a 0% é só da demonstração: não se presume que seja gratuito na operação real.

**Cenário de referência (VOL-60, C 350, T 10%, V 3%, F 15%, L 10%; valores fictícios, testados no motor e no banco local):**

| Modalidade | G | Pec | Peo | Palvo |
| --- | ---: | ---: | ---: | ---: |
| PIX | 0% | 402,30 | 486,12 | 564,52 |
| Débito | 1,20% | 407,93 | 494,36 | 575,66 |
| Crédito à vista | 2,50% | 414,21 | 503,60 | 588,24 |
| Crédito 3x | 4% | 421,69 | 514,71 | 603,45 |
| Crédito 6x | 6% | 432,10 | 530,31 | 625,00 |
| Crédito 10x | 9% | 448,72 | 555,56 | 660,38 |

**Dois efeitos que não se misturam no simulador:**

1. *Impacto do desconto:* mesma modalidade (a escolhida), só o desconto muda.
2. *Preço uniforme:* mesmo preço e mesmo desconto em todas as modalidades, só a taxa muda (`compararCondicoes`).

A tabela por modalidade (análise de precificação) é a terceira visão: mesma meta, preço diferente por modalidade.

## Realinhamento (motor 1.4.0, 14/12/2026)

| Indicador | Fórmula | Observação |
| --- | --- | --- |
| Reajuste necessário para atingir o preço-alvo | `(Palvo comercial − Ptab) / Ptab` | Base é o preço atual. Ex.: 500 → 588,24 = 17,65%. Pendente sem Ptab, sem Palvo ou com Ptab = 0 |
| Diferença % sobre o preço-alvo | `(Ptab − Palvo comercial) / Palvo comercial` | Base é o preço-alvo; não é o reajuste (no exemplo, −15,00%) |
| Sinal da contribuição | MC < 0 negativa; MC = 0 nula; MC > 0 positiva | Classificação nova `contribuicao_nula` |
| Limite de cobertura dos custos variáveis | Pec arredondado para cima | Antes chamado "preço mínimo praticável". Não é preço sustentável |

O markup divisor (MD) continua calculado e aparece só na memória de cálculo. Os cálculos originais não mudaram.

## Fase 06: análise do preço de tabela e simulador (motor 1.3.0)

Todas as fórmulas abaixo estão no motor (`analise.ts`, `desconto.ts`, `comercial.ts`). As telas só formatam.

| Indicador | Fórmula | Calculado sobre |
| --- | --- | --- |
| Margem de contribuição | `MC = P·(1−Var) − C` | preço de tabela **e** preço-alvo comercial, mostrados lado a lado |
| Margem de contribuição % | `MC / P` | idem |
| Resultado operacional unitário estimado | `MO = MC − F·P` (não é lucro líquido) | idem |
| Margem operacional estimada | `MO / P` | idem |
| Acréscimo sobre o custo | `P / C − 1` (% do custo, não é margem) | idem |
| Diferença para o alvo | `Ptab − Palvo comercial` e `(Ptab − Palvo comercial) / Palvo comercial` | — |
| Despesas variáveis da venda | `cobrado · Var` | venda simulada |
| Redução da contribuição | `MCtab − MCd` (em reais) e `1 − MCd / MCtab` (%) | venda simulada |
| Desconto equivalente ao preço negociado | `d = 1 − Pneg / Ptab` (Pneg com até 2 casas, entre 0 e Ptab) | o preço cobrado volta exatamente a Pneg |

**Classificação do preço** (`classificarPreco`), do mais grave ao melhor, usando só indicadores calculados:

1. MC não calculável → **Dados insuficientes**.
2. MC < 0 → **Contribuição negativa**; MC = 0 → **Contribuição nula** (motor 1.4.0).
3. MO não calculável (falta F) → **Dados insuficientes**.
4. MO < 0 (preço abaixo do Peo) → **Contribuição insuficiente para cobrir o rateio estimado**.
5. Preço-alvo não calculável → **Dados insuficientes**.
6. P ≥ preço-alvo comercial → **Atinge a meta**; senão, **Abaixo da meta**.

Com dados fictícios ou estimados, a classificação é leitura de simulação, nunca recomendação definitiva nem autorização de venda.

**Comparação de condições de pagamento:** cada condição tem seu `Var = T + V + G`, com o mesmo desconto e a mesma base de custo; a diferença é contra a condição de referência da política. A taxa G já inclui a antecipação (H-01): nada é somado em duplicidade.

**Visão do Vendedor** (`simularVendaVendedor`): usa só preço de tabela, limite e adicional. O preço mínimo autorizado é `Ptab·(1 − limite)` arredondado **para cima** (10,06 com 10% → 9,06; 9,05 pede autorização do gestor). Sem política vigente, sem limite, produto inativo, preço ausente ou adicional ausente (quando o cliente não devolve a usada) → **Dados insuficientes**, nunca aprovação automática.

### Leitura de números digitados (F05-R03)

`lerNumeroBR` segue a convenção brasileira estrita: vírgula é o separador decimal; ponto só vale como separador de milhar em grupos de 3 (`1.250,50` → 1250.50; `1.250` → 1250); `12.5` e `1.25` são recusados para não haver ambiguidade; `R$`, `%` e espaços nas pontas são ignorados; vazio vira "sem valor" (nunca zero). O resultado sai como texto decimal (Decimal.js), nunca como `number`. Limites de casas e de valor por campo continuam na validação de cada cadastro.

## Implementação

O motor está em [`src/modules/pricing-engine`](src/modules/pricing-engine). É código puro: uma regra de lint impede que ele importe qualquer coisa além de `decimal.js` e dos próprios arquivos, ou que acesse rede e variáveis de ambiente.

| Arquivo | Responsabilidade |
| --- | --- |
| `decimal.ts` | Decimal.js com 34 dígitos e ROUND_HALF_UP; `lerDecimal` (fronteira só texto decimal); arredondamento comercial e valor cobrado |
| `erros.ts` | Códigos de erro do motor |
| `bateriaUsada.ts` | Adicional sem devolução, benefício B e comparação com e sem devolução |
| `qualidade.ts` | Status dos dados, regra do pior status, soma de componentes, uso empresarial e base de custo |
| `precos.ts` | Pec, Peo, markup, preço-alvo, margens e memória de cálculo |
| `desconto.ts` | Preço com desconto, perda de margem, volume adicional e bloqueio do Vendedor |
| `equilibrio.ts` | MC% média ponderada e ponto de equilíbrio |
| `rateio.ts` | Percentual de despesas fixas (F) |
| `vigencia.ts` | Parâmetro vigente na data e recusa de vigências sobrepostas |
| `formatacao.ts` | Arredondamento e formato brasileiro, só para exibição |

Os 22 casos de referência estão em `motor.test.ts`, um bloco `it` por código (CT-01 a CT-22), mais casos de borda.

**Interpretação do CT-15.** Com um dado essencial pendente, o motor não calcula o número que depende dele: devolve situação "indicativo", status "pendente" e a lista do que falta. Assim nenhum valor ausente vira zero (RN-Q02).

## Fase 10: DRE gerencial projetada (DRE 1.0.0)

**Dois modos, nunca misturados.** (1) *Projeção agregada*: o gestor informa receita bruta, descontos, tributos, CMV, despesas variáveis, taxas e despesas fixas. (2) *Composição de vendas*: produto × quantidade × preço (previsto ou de tabela vigente na competência) × (1 − desconto); CMV = Σ quantidade × custo efetivo de aquisição vigente (ou previsto); tributos = faturamento × T; despesas variáveis = faturamento × V + quantidade × Dun; taxas = faturamento × Σ (participação × G) com participações somando 100%; despesas fixas = despesas fixas operacionais do segmento vigentes (sem as financeiras). O banco proíbe valores agregados numa projeção por composição.

**Cascata.** Faturamento = receita bruta − descontos (valor cobrado arredondado como na precificação). Receita líquida = faturamento − tributos. Lucro bruto = receita líquida − CMV. Margem de contribuição = lucro bruto − despesas variáveis − taxas. Resultado operacional = MC − despesas fixas (valor absoluto, uma única vez; o rateio percentual F não entra na DRE). Lucro líquido não é apresentado.

**Bases.** Percentuais gerenciais sobre o faturamento (compatíveis com a precificação, que usa o preço cobrado); a tabela também mostra % da receita líquida. No cenário obrigatório (sem descontos), faturamento = receita bruta.

**Indicadores.** MC% global = MC ÷ faturamento (ponderada pela composição, nunca média simples do catálogo). Margem operacional = RO ÷ faturamento. PE = DF ÷ MC% (MC% ≤ 0 → indisponível com motivo; DF = 0 → PE 0 com aviso). MS = faturamento − PE; MS% = MS ÷ faturamento (pode ser negativa).

**Cenário obrigatório (testado com valores calculados à parte).** 200.000 − 20.000 = 180.000; − 119.000 = 61.000; − 6.000 − 5.000 = 50.000 (25%); − 30.000 = 20.000 (10%); PE = 120.000; MS = 80.000 (40%). Composição de teste: dois produtos e duas modalidades, MC 8.425,00 (12,3897%), PE 40.356,08.

**Simulação e sensibilidade.** Volume (quantidade ou faturamento, nunca os dois) escala receita, tributos, CMV, despesas variáveis e taxas; preço escala receita e itens proporcionais ao faturamento, com quantidades e custos constantes (não presume reação da demanda); CMV, despesas fixas, variáveis e taxas têm alavancas próprias. Oito cenários fixos: faturamento −20/−10/0/+10/+20%, custos de aquisição +5%, despesas fixas +10%, despesas financeiras −20%, cada um com as premissas constantes declaradas. Nada é gravado.

**Evolução dos custos.** Variação absoluta e percentual entre registros consecutivos do histórico (aquisição e reposição), em ordem de vigência, sem interpolar lacunas.

## Fase 11: ajustes da DRE (DRE 1.1.0)

**F10-R03, arredondamento.** Cada linha-base da DRE (receita bruta, descontos, tributos, CMV, despesas variáveis percentuais e por unidade, taxas, despesas fixas) é arredondada a centavos (meio para cima) **antes** dos subtotais. Os subtotais (faturamento, receita líquida, lucro bruto, MC, resultado operacional) são somas exatas das linhas exibidas. Motivo: a DRE é um demonstrativo em reais; uma linha de R$ 29.564,955 não existe como valor monetário. As fórmulas não mudaram; mudou só o momento do arredondamento, que agora fica documentado e testado. Antes, a MC da composição de teste aparecia como R$ 29.564,96 (valor interno 29.564,955) e o resultado como −R$ 435,05 (calculado com o valor interno): diferença de um centavo na conciliação. Agora: MC R$ 29.564,95 − despesas fixas R$ 30.000,00 = −R$ 435,05. Percentuais e indicadores derivados (MC%, PE, MS) usam as linhas já em centavos.

**F10-R02, despesas nas simulações.** Preço: escala só a receita e os itens proporcionais ao faturamento (tributos, despesas variáveis percentuais, taxas); CMV, despesas em reais por unidade e despesas fixas ficam constantes, porque a quantidade não mudou. Quantidade: escala receita, CMV, despesas variáveis percentuais e por unidade, tributos e taxas; despesas fixas ficam constantes. Na projeção agregada, sem detalhamento por unidade, as despesas variáveis informadas são tratadas como proporcionais ao faturamento, e a tela diz isso. Participações das modalidades de recebimento que não somam 100% são recusadas no servidor e no banco.

**F10-R04, grau de alavancagem operacional (GAO).** GAO = margem de contribuição ÷ resultado operacional. Exemplo: 50.000 ÷ 20.000 = 2,5 (uma variação de 10% no volume muda o resultado em cerca de 25%). Premissa: mesma estrutura de custos, preços e composição de vendas. Resultado zero: GAO não definido. Resultado negativo: o quociente não é apresentado como multiplicador de crescimento do lucro ("não se aplica, prejuízo operacional"). Fica na análise de sensibilidade da DRE, sem módulo próprio.

## Fase 11: rentabilidade operacional (rentabilidade 1.0.0)

**Capital operacional líquido** = ativos operacionais (estoque médio ao custo, contas a receber operacionais, disponibilidades necessárias, equipamentos, instalações, veículos atribuídos ao segmento, outros) − passivos operacionais (fornecedores, outros). Pode ser informado por componente ou consolidado (nunca os dois no mesmo registro). Dívidas financeiras não entram como passivo operacional. Capital social, patrimônio líquido e capital investido não são tratados como equivalentes ao capital operacional.

**Base.** Com posições de início e fim do mesmo mês: capital médio = (inicial + final) ÷ 2. Com uma só posição: "posição de referência", sem chamá-la de capital médio. O capital é sempre do mesmo segmento e do mesmo mês da DRE projetada; capital de outro mês nunca é usado. Campo ausente não vira zero: o retorno fica indisponível com o motivo.

**Indicadores.** Margem operacional = RO ÷ faturamento (lucratividade). Giro do capital = faturamento ÷ capital (não é giro de estoque). Retorno operacional sobre o capital = RO ÷ capital × 100 = margem × giro. Não é ROIC contábil, ROE, ROA nem rentabilidade líquida (não há lucro líquido apurado). Retorno anual simples = retorno mensal × 12, exibido só com a premissa de 12 resultados iguais e capital constante; nunca anualizado com juros compostos.

**Cenário de referência (fictício, testado com valores calculados à parte).** Capital 200.000 + 80.000 + 60.000 + 30.000 + 40.000 − 90.000 = 320.000. Faturamento 200.000, RO 20.000: margem 10%, giro 0,625, retorno 6,25% ao mês (75% ao ano simples, sob a premissa).

## Fase 11: ROI e investimentos (investimentos 1.0.0)

**Fluxo incremental.** Período 0: −(investimento inicial + capital de giro adicional). Períodos 1..n: benefício econômico incremental − custos incrementais, no fim de cada período; valor residual somado ao último período. O resultado operacional da DRE nunca é usado como fluxo do investimento. O investimento entra uma só vez (no período 0).

**ROI acumulado no horizonte** = (soma dos fluxos dos períodos 1..n − investimento total) ÷ investimento total × 100. Pode ser negativo. Investimento nulo, negativo ou ausente: indisponível. ROIs de horizontes diferentes não são comparados diretamente (a comparação avisa).

**Payback simples.** Primeiro período em que o fluxo acumulado fica ≥ 0. Interpolado (ex.: 1,67) só com a hipótese declarada de geração uniforme no período. Sem recuperação: "Investimento não recuperado no período projetado." (nunca zero). Payback descontado: o mesmo com fluxos descontados pela TMA.

**VPL** = −investimento + Σ fluxo_t ÷ (1 + i)^t, com i na periodicidade dos fluxos. Taxa anual em fluxos mensais: i = (1 + a)^(1/12) − 1 (e o inverso). TMA ausente: VPL não calculado (a taxa nunca é presumida). TMA ≤ −100%: inválida.

**TIR.** Taxa que zera o VPL, na periodicidade dos fluxos (a anual equivalente é mostrada como composta). Método: varredura de −99% a 10.000% por período para localizar trocas de sinal do VPL e bisseção em cada intervalo, tolerância 1e-12 e até 300 iterações. Sem mudança de sinal nos fluxos: não existe TIR. Mais de uma raiz encontrada, ou fluxos com mais de uma troca de sinal sem raiz única: "múltiplas TIR possíveis", sem eleger uma. Sem convergência: indisponível com motivo.

**Limitações da TIR (F11-R01, Fase 12.1).** A varredura usa uma grade de 24 pontos no intervalo de busca. Duas raízes dentro da mesma célula da grade se cancelam (não há troca de sinal visível) e raízes fora de −99% a 10.000% por período não são procuradas. Por isso **o método não garante encontrar todas as raízes possíveis**. Com fluxos não convencionais (mais de uma troca de sinal), a TIR só é exibida se uma raiz única for confirmada; quando a confiabilidade não pode ser estabelecida, o sistema não mostra TIR e orienta a decisão pelo **VPL**.

**Anualização (F11-R02).** O resultado principal é sempre apresentado na periodicidade original dos fluxos (ex.: TIR mensal). A taxa anual equivalente composta e o retorno anual simples (× 12) aparecem só como informação complementar, identificada como equivalência matemática e **não como previsão de retorno anual**.

**Recaída do Payback (F11-R03).** O Payback continua sendo o primeiro período em que o acumulado fica ≥ 0. Se depois disso o acumulado voltar a ficar negativo, o sistema mantém esse primeiro período e mostra o alerta "Depois de recuperado, o fluxo acumulado volta a ficar negativo: o Payback sozinho não descreve este projeto." Coberto por testes específicos.

**Cenário obrigatório (testado com valores calculados à parte).** Investimento 10.000; fluxos 6.000 e 6.000; TMA 10% a.m.; residual 0. ROI 20%; payback 2 meses (1,67 interpolado, sob hipótese); VPL 413,22; TIR 13,07% a.m. (336,51% a.a. composta).

**Comparação e sensibilidade.** A comparação lista investimento, horizonte, ROI, payback, VPL, TIR, TMA e qualidade, avisa diferenças de horizonte, capital e taxa e nunca elege vencedor pelo maior ROI. A sensibilidade simula investimento, benefícios, custos, atraso dos benefícios e nova TMA, sem gravar nada; não há Monte Carlo.

## Fase 12.1: dados empresariais e importação

- **Segmento.** Só receitas, custos e despesas do segmento de baterias. Despesas compartilhadas com as outras atividades automotivas não são atribuídas automaticamente: ficam pendentes até o critério de rateio ser aprovado pelo proprietário (ver [docs/CHECKLIST_VALIDACAO_CONTABIL.md](docs/CHECKLIST_VALIDACAO_CONTABIL.md)).
- **Compras por boleto.** Nenhum juro, tarifa ou encargo é presumido na aquisição. Despesas financeiras de recebimento (maquininha) ficam nas vendas, separadas do custo de aquisição.
- **Importação.** Usa as mesmas regras dos cadastros: Decimal.js do arquivo ao banco, ausência = pendente (nunca zero), qualidade preservada (importar não confirma), vigências nunca sobrescritas. O custo efetivo importado segue a mesma soma dos componentes da Fase 10.
- **Projeção x realizado.** A DRE do sistema é projetada. Dados realizados de períodos encerrados (consolidados, sem vendas individuais) são uma evolução futura que depende de autorização.

## Fase 12.3: conferência consolidada e resultados dinâmicos × históricos

**Conferência independente.** `scripts/conferencia_financeira.py` refaz em Python (biblioteca `decimal`, sem o código do sistema) as contas dos cenários fictícios: DRE por composição (cada linha arredondada ao centavo, como no sistema), MC%, ponto de equilíbrio (DF ÷ MC%), margem de segurança, GAO (MC ÷ RO, só com RO > 0), rentabilidade (RO ÷ capital do mês), giro, ROI, payback, VPL e TIR. Os 29 valores batem com o sistema (`conferencia.integracao.test.ts`).

**Sem dupla contagem (conferido):** a DRE usa só o custo de aquisição (o de reposição só entra no preço-alvo quando a meta escolhe essa base); despesas variáveis em R$ entram uma vez por unidade; taxas de recebimento ficam na linha de despesas financeiras de recebimento e não nas despesas variáveis; despesas fixas financeiras ficam fora do resultado operacional.

**O que é dinâmico e o que é histórico**

| Resultado | Comportamento |
|---|---|
| Precificação, simulador, dashboard | Dinâmicos: usam os parâmetros vigentes na data escolhida. |
| Projeção da DRE sem preço/custo informados | Dinâmica: acompanha preço e custo vigentes na competência. |
| Projeção com preço e/ou custo informados no item | Esses valores ficam **congelados**; tributos, despesas e taxas continuam os vigentes na competência. |
| Projeções de outros meses | Não mudam com parâmetros cuja vigência começa depois delas. |
| Custos, preços e parâmetros com vigência | Histórico imutável: mudança = novo registro com nova vigência (o anterior não é reescrito). |
| Rentabilidade | Usa o capital informado **no mesmo mês** da projeção; capital substituído fica arquivado. |
| Investimentos | Recalculados sempre a partir dos fluxos gravados; alterar os fluxos muda VPL, TIR e payback. |
| Análises da IA | Texto gerado na hora; não é gravado como retrato financeiro. |

Não existe hoje "fechamento" de mês: nenhum resultado é retrato realizado. Isso fica para quando houver dados reais.

**Regras que dependem de validação empresarial ou contábil:** regime e alíquotas de tributos; critério de rateio de despesas fixas ao segmento de baterias; tratamento de bonificação e créditos recuperáveis no custo efetivo (H-10); taxas efetivas de cada modalidade de recebimento; margem desejada; capital operacional (critério de avaliação); TMA dos investimentos.

## Conceitos (Fase 11)

| Conceito | O que mede | Não confundir com |
| --- | --- | --- |
| Margem | Quanto sobra de cada real vendido em um nível da DRE (bruta, contribuição, operacional) | Markup |
| Lucratividade | Resultado em relação ao faturamento (margem operacional) | Rentabilidade |
| Rentabilidade | Resultado em relação ao capital empregado (RO ÷ capital) | Lucratividade, ROE, ROA |
| ROI | Ganho líquido de um investimento específico ÷ o investimento, num horizonte | Rentabilidade da operação |
| Fluxo de caixa | Entradas e saídas de dinheiro atribuídas ao projeto | Lucro ou resultado operacional |
| Payback | Tempo até recuperar o investimento | Retorno ou lucro |
| VPL | Valor hoje dos fluxos, descontada a TMA, menos o investimento | ROI |
| TIR | Taxa que zera o VPL, na periodicidade dos fluxos | Taxa anual, quando a TIR é mensal |
| Custo de oportunidade (TMA) | Retorno mínimo exigido pelo gestor para aceitar o projeto | Taxa de juros real da empresa (nunca presumida) |
