# Regras de negócio

Cada regra tem um código usado nos nomes dos testes automatizados. Regras marcadas "a confirmar com dados reais" funcionam com parâmetros fictícios no MVP.

## Acesso (RN-A)

| Código | Regra |
| --- | --- |
| RN-A01 | Todo acesso exige login; não há páginas internas públicas |
| RN-A02 | O perfil é verificado no servidor e na RLS; esconder botões não é proteção |
| RN-A03 | O Vendedor não lê custos, despesas, tributos nem margens. Recebe só o preço de venda, o desconto máximo permitido e se a simulação foi aprovada. O preço mínimo não é mostrado, porque permitiria deduzir o custo |
| RN-A04 | Usuário desativado perde o acesso imediatamente |
| RN-A05 | Só o Administrador altera perfis; sempre existe pelo menos um Administrador ativo |

## Qualidade dos dados (RN-Q)

| Código | Regra |
| --- | --- |
| RN-Q01 | Todo valor financeiro tem status (confirmada, estimada, pendente, fictícia), origem, data de referência e responsável |
| RN-Q02 | Campo não informado fica vazio e pendente; ausência nunca vira zero |
| RN-Q03 | O status de um preço é o pior status entre os dados usados (pendente < fictícia < estimada < confirmada). Com dado essencial pendente, o preço é "indicativo, dados insuficientes" e lista o que falta |
| RN-Q04 | Com dado fictício na tela, aparece o aviso "Dados fictícios para demonstração" |
| RN-Q05 | Essenciais para o preço: custo, tributos sobre a venda, despesas variáveis e condição de pagamento de referência. Para o preço operacional e o preço-alvo, também despesas fixas, faturamento previsto e margem desejada |

## Custos (RN-C)

| Código | Regra |
| --- | --- |
| RN-C01 | Custo de aquisição = preço na nota + frete + tributos não recuperáveis − descontos do fornecedor (tributos recuperáveis: a confirmar com o contador) |
| RN-C02 | Custo histórico é imutável; correção gera novo registro ligado ao anterior |
| RN-C03 | Custo de reposição é registrado separado, com data de cotação |
| RN-C04 | A base de custo padrão é o último custo de aquisição; reposição é alternativa configurável |
| RN-C05 | Custo de reposição maior que o custo usado gera alerta |

## Despesas (RN-D)

| Código | Regra |
| --- | --- |
| RN-D01 | Despesa fixa não muda com a quantidade vendida; registrada em reais por mês, por categoria e centro de custo |
| RN-D02 | Despesas financeiras ficam em categoria própria e fora do preço |
| RN-D03 | Despesa variável nasce de cada venda e é % do preço efetivamente cobrado |
| RN-D04 | Taxas de cartão não são despesa variável: vêm só da condição de pagamento, para não duplicar |

## Tributos (RN-T)

| Código | Regra |
| --- | --- |
| RN-T01 | Nenhum regime ou alíquota pré-cadastrado; informados pelo Gestor com base no contador |
| RN-T02 | Cada tributo sobre a venda é um componente com nome, % efetivo sobre o preço, vigência e origem |
| RN-T03 | Tributos sobre o lucro ficam fora do markup do MVP (a confirmar com o contador) |
| RN-T04 | Vigências do mesmo tributo não se sobrepõem |

## Condições de pagamento (RN-P)

> Na interface este cadastro aparece como **Despesas variáveis financeiras (taxas de recebimento)**, na tela de Despesas variáveis (15/12/2026; antes, item próprio "Taxas de recebimento"): são despesas financeiras sobre as vendas (PIX, débito, crédito), não custo da mercadoria. A tabela no banco continua `condicoes_pagamento`.

| Código | Regra confirmada em 14/12/2026 |
| --- | --- |
| RN-P10 | Compras de baterias junto aos fornecedores são pagas por boleto. Não se presume tarifa, juros ou encargo no boleto |
| RN-P11 | PIX, débito e crédito são modalidades de recebimento das vendas aos clientes |
| RN-P12 | Taxas de máquina de cartão incidem sobre a venda e nunca são somadas ao custo de aquisição |
| RN-P13 | O custo de aquisição é o mesmo em todas as modalidades; o preço muda só pelos parâmetros da modalidade |
| RN-P14 | Encargos que existirem são classificados pela natureza econômica: custo de aquisição, despesa relacionada à aquisição, despesa fixa, despesa variável, tributo sobre a venda, taxa financeira de recebimento ou desconto comercial |
| RN-P15 | O PIX não é presumido gratuito na operação real; o 0% da demonstração é fictício |


| Código | Regra |
| --- | --- |
| RN-P01 | Cada condição tem modalidade, parcelas, taxa efetiva e vigência. **Hipótese H-01:** a Popô receberia em 1 dia com as taxas embutidas, sem antecipação separada (ver Hipóteses) |
| RN-P02 | O preço de tabela usa uma condição de referência; a simulação a substitui, sem somar |
| RN-P03 | Sem custo de prazo no MVP; venda a prazo (boleto) entra como P1 |

## Rateio (RN-R)

| Código | Regra |
| --- | --- |
| RN-R01 | % de despesas fixas = despesas fixas de Baterias ÷ faturamento previsto de Baterias |
| RN-R02 | Despesas comuns são atribuídas a Baterias por % documentado, com justificativa e vigência |
| RN-R03 | O rateio é sempre estimativa e nunca entra na margem de contribuição |
| RN-R04 | Faturamento previsto zero, vazio ou negativo impede o rateio |

## Vendas e descontos (RN-V)

> Desde 14/12/2026, RN-V02 e RN-V04 (limite e bloqueio do Vendedor) continuam valendo no banco, mas a autorização de descontos é funcionalidade futura. O Simulador financeiro mede o impacto do desconto; não autoriza vendas.

| Código | Regra |
| --- | --- |
| RN-V01 | Desconto é % sobre o preço de tabela; um por venda, sem acumular |
| RN-V02 | O Gestor define o limite de desconto do Vendedor, com vigência |
| RN-V03 | Tributos, despesas variáveis e taxas são recalculados sobre o preço com desconto |
| RN-V04 | Desconto abaixo do preço de equilíbrio da contribuição é bloqueado para o Vendedor e gera alerta para o Gestor |
| RN-V05 | Desconto de 100% ou mais, ou negativo, é recusado |

## Bateria usada (RN-B)

> **Funcionalidade futura (14/12/2026).** Módulos, tabelas, migrations e testes estão preservados, mas o comparativo com e sem devolução saiu do fluxo principal e do menu. O benefício econômico **não** é incorporado ao custo sem validação da metodologia.

| Código | Regra |
| --- | --- |
| RN-B01 | O efeito da bateria usada (sucata − abatimento) aparece em linha própria |
| RN-B02 | No MVP, o preço oficial não considera esse efeito; a tela mostra a margem com e sem ele |
| RN-B03 | Abatimento e sucata nunca são lançados também como desconto ou redução de custo |
| RN-B04 | O preço de tabela pressupõe a entrega da bateria usada; a opção "sem bateria usada" soma um acréscimo configurável |

## Indicadores de preço (RN-I, realinhamento de 14/12/2026)

| Código | Regra |
| --- | --- |
| RN-I01 | Reajuste necessário = (Preço-alvo comercial − Preço atual) ÷ Preço atual. Não confundir com a diferença percentual sobre o preço-alvo. Sem preço atual, sem preço-alvo ou com preço atual zero, fica pendente |
| RN-I02 | Contribuição negativa: MC < 0. Contribuição nula: MC = 0. Contribuição positiva: MC > 0 |
| RN-I03 | Resultado operacional é sempre "estimado", nunca lucro líquido nem resultado contábil realizado |
| RN-I04 | O preço que só cobre os custos variáveis é chamado "limite de cobertura dos custos variáveis", nunca "preço mínimo praticável" |
| RN-I05 | Volume adicional = quanto vender a mais para preservar a contribuição total nas condições simuladas |

## Analista de IA (RN-IA)

| Código | Regra |
| --- | --- |
| RN-IA01 | A IA recebe só um resumo com resultados já calculados; não acessa o banco |
| RN-IA02 | Resposta em esquema fixo (fatos, hipóteses, estimativas, recomendações, riscos, informações faltantes); fora do esquema é descartada |
| RN-IA03 | Todo número citado pela IA tem de existir no resumo enviado. Referências inexistentes são descartadas; números fora do resumo geram aviso, e a tela mostra os valores oficiais |
| RN-IA04 | A IA não altera preços nem registros, não executa SQL e não tem ferramentas |
| RN-IA05 | Texto de cadastros ou importações é tratado como dado, nunca como instrução |
| RN-IA06 | Nenhum dado pessoal vai para a IA |
| RN-IA07 | Falha ou demora da IA gera mensagem amigável; o resto do sistema continua |
| RN-IA08 | Cada análise registra metadados técnicos no log (data, modelo, versão do prompt, tokens, duração, status, id da requisição). Fase 08: sem gravar pergunta, valores financeiros ou o resumo, e sem tabela nova |

## Auditoria (RN-AU)

| Código | Regra |
| --- | --- |
| RN-AU01 | Toda alteração em dados financeiros e perfis gera registro: quem, quando, tabela, valor anterior e novo |
| RN-AU02 | Registros de auditoria não podem ser alterados nem apagados |
| RN-AU03 | Dados financeiros não são apagados; são desativados ou encerrados por vigência |

## Hipóteses pendentes de validação

Regras usadas no MVP que **ainda não são fatos da empresa**. Cada uma precisa de confirmação do proprietário com documento (extrato, contrato, orientação do contador) antes de o sistema usar dados reais.

| Código | Hipótese | Onde aparece | Como validar |
| --- | --- | --- | --- |
| H-03 | O benefício líquido de receber a bateria usada é um valor em reais por bateria, parametrizável | `bateriaUsada.ts` | Preço de sucata e custo de manuseio reais |
| H-05 | As despesas variáveis são todas percentuais sobre o preço; despesas por unidade em reais ficam para depois | Metodologia, V | Levantamento de despesas reais |
| H-06 | Um único percentual de rateio de despesas fixas (F) para todas as baterias | RN-R01 | Revisão com o proprietário |
| H-08 | Tributos recuperáveis e regime tributário: não presumidos; todos os percentuais do MVP são fictícios | RN-C01, T | Contador |

### Hipóteses validadas

| Código | Regra confirmada | Confirmação |
| --- | --- | --- |
| H-01 | Cartão, inclusive parcelado, recebido em D+1 com a taxa já descontada, sem antecipação separada. **Evidência documental pendente** (extrato) | Proprietário, verbalmente, 13/12/2026 |
| H-04 | O adicional sem devolução varia conforme o tamanho da bateria. **Valores reais ainda não levantados**: o MVP usa valores fictícios | Proprietário, 13/12/2026 |
| H-07 | Com dado ausente, o motor calcula os indicadores que não dependem dele e bloqueia só os que dependem (ex.: sem margem desejada, Pec e Peo continuam; o preço-alvo fica indicativo). Nada ausente vira zero | Decisão do proprietário para o MVP, 13/12/2026 |
| H-02 | O desconto vale só para a bateria nova. O adicional pela não devolução da bateria usada não tem desconto. Exemplo: cliente paga à vista e não devolve a usada: paga o preço da nova com desconto **mais** o adicional cheio | Proprietário, política comercial, 13/12/2026 |

### Decisões do MVP (13/12/2026)

- Somente dados fictícios durante o MVP. Nenhuma informação financeira ou tributária real da Popô é presumida.
- Despesas variáveis em reais por unidade ficam fora do escopo imediato (H-05 continua pendente).
- O rateio percentual simplificado (F = despesas fixas ÷ faturamento previsto) é uma **estimativa para demonstração**: o resultado nunca é "confirmado" (REV-01).
- H-03, H-05, H-06 e H-08 continuam como hipóteses não validadas.

Observação ligada à H-01: como hoje ninguém confere o que cai na conta, a taxa efetiva real não está comprovada. Uma conferência do extrato contra as vendas (conciliação) fica registrada como sugestão para depois do MVP, fora do escopo atual.

## Regras da DRE gerencial (Fase 10) e da Fase 11 (implementadas)

| Código | Regra |
| --- | --- |
| RN-PL01 | DRE gerencial é projeção: nunca é apresentada como demonstração contábil realizada |
| RN-PL02 | Resultado operacional projetado não é lucro líquido; lucro líquido só com todos os componentes de apuração |
| RN-PL03 | Despesas fixas entram em valor absoluto na DRE; nunca junto com o rateio percentual |
| RN-PL04 | Margem global vem de margem informada ou do mix previsto; nunca da média simples do catálogo |
| RN-PL05 | Simulações empresariais não alteram parâmetros cadastrados e não presumem reação da demanda a preços |
| RN-PL06 | (Fase 11, implementada) ROI e payback não garantem retorno; nenhum ganho é atribuído a um investimento sem evidência |
| RN-PL07 | Custo efetivo de aquisição sem encargo presumido por boleto e sem dupla contagem com despesas variáveis |
| RN-PL08 | Escopo inicial: segmento de baterias; outras atividades só após validar critérios de alocação |

Na Fase 10 as regras RN-PL01 a RN-PL05, RN-PL07 e RN-PL08 passaram a ser garantidas pelo código (motor, banco e telas). Complementos:

| Código | Regra (Fase 10) |
| --- | --- |
| RN-F01 | Custo efetivo = mercadoria + frete + seguro + tributos não recuperáveis + outras despesas atribuíveis − desconto do fornecedor − bonificação − créditos recuperáveis. Todos opcionais; sem detalhamento vale o custo consolidado. O banco recusa custo que não bate com a soma dos componentes |
| RN-F02 | Despesa variável em reais por unidade é operacional (nunca taxa de cartão ou PIX), soma-se ao custo no preço e entra uma única vez na DRE |
| RN-F03 | Projeção agregada e projeção por composição de vendas são fontes separadas: o banco não deixa misturar valores agregados numa projeção por composição |
| RN-F04 | Participações das modalidades de recebimento precisam somar 100% |
| RN-F05 | Ponto de equilíbrio mensal = despesas fixas ÷ margem de contribuição global (%); com margem nula ou negativa não existe e o motivo aparece |
| RN-F06 | Margem de segurança pode ser negativa e nunca é apresentada como garantia |
| RN-F07 | Simulação empresarial não grava nada; faturamento por volume e quantidade não podem ser usados juntos (dupla contagem) |
| RN-F08 | Despesas fixas da DRE: só as do segmento de baterias, sem as financeiras (RN-D02) |

Hipótese nova: **H-10** — bonificações e créditos tributários recuperáveis reduzem o custo efetivo. Tratamento a validar com a contabilidade; não presumir regime tributário. Os campos existem, mas os dados fictícios não os usam.

| Código | Regra (Fase 11) |
| --- | --- |
| RN-R01 | Capital operacional = ativos operacionais − passivos operacionais; informado por componente ou consolidado, nunca os dois no mesmo registro; dívidas financeiras não entram |
| RN-R02 | Capital médio só com início e fim do mesmo mês; com uma posição, "posição de referência" |
| RN-R03 | Capital e DRE do mesmo segmento e mês; capital de outro mês nunca é usado; ausente não vira zero |
| RN-R04 | Retorno operacional sobre o capital = RO ÷ capital; não é ROIC contábil, ROE, ROA nem rentabilidade líquida |
| RN-R05 | Retorno anual simples só com a premissa de 12 meses iguais e capital constante; sem juros compostos |
| RN-I01 | Investimento avaliado por fluxo de caixa incremental; o resultado operacional da DRE nunca é usado como fluxo |
| RN-I02 | O investimento inicial entra uma única vez (período 0) |
| RN-I03 | Sem recuperação no horizonte: "Investimento não recuperado no período projetado." (nunca payback zero) |
| RN-I04 | TMA nunca é presumida; taxa anual em fluxos mensais é convertida pela taxa efetiva equivalente |
| RN-I05 | A comparação nunca elege o maior ROI como melhor investimento e avisa diferenças de horizonte, capital e taxa |
| RN-I06 | Sensibilidade não grava nada; não há previsão probabilística nesta fase |
| RN-I07 | TIR só com raiz única encontrada; múltiplas raízes ou ausência de mudança de sinal são informadas como tal |
| RN-PL09 | DRE fecha ao centavo: linhas-base em centavos antes dos subtotais (DRE 1.1.0) |
| RN-PL10 | GAO = MC ÷ RO, só como multiplicador quando o resultado é positivo |
