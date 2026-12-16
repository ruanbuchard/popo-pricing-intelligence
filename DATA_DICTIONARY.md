# Dicionário de dados

Situação: `perfis` e `log_auditoria` existem desde a Fase 02 (migration `20261211180000_perfis_e_auditoria.sql`). Na Fase 05 foram criadas 13 tabelas de cadastros e parâmetros (migration `20261213220000_cadastros_e_parametros.sql`), descritas na seção "Tabelas criadas na Fase 05". As marcadas como **Projetada** ainda não existem.

## Convenção de nomes

Tabelas e colunas em português, sem acentos, com palavras separadas por sublinhado. Ficam em inglês apenas as tabelas internas do Supabase (como `auth.users`), as palavras do SQL e os valores de `acao` na auditoria (INSERT, UPDATE, DELETE), que vêm do PostgreSQL.

## Grupos de colunas comuns

| Grupo | Colunas | Regra |
| --- | --- | --- |
| Controle (todas) | `id` uuid; `criado_em`, `atualizado_em` timestamptz; `criado_por`, `atualizado_por` uuid | Preenchidas pelo banco |
| Qualidade (Q) | `status_dado` (confirmada, estimada, pendente, ficticia); `origem`; `data_referencia`; `responsavel`; `observacoes` | Valor vazio exige status pendente; status diferente de pendente exige valor (RN-Q02) |
| Vigência (V) | `vigencia_inicio` (obrigatória); `vigencia_fim` (vazia = sem fim) | Sem sobreposição para o mesmo item (restrição de exclusão) |
| Ativo (A) | `ativo` booleano | Dados financeiros são desativados, nunca apagados |

## Tipos numéricos

- Valores em reais: `numeric(14,4)`.
- Percentuais: `numeric(9,6)` como fração (10% = 0,100000), com verificação 0 ≤ taxa < 1.
- Nenhuma coluna em `real` ou `double precision`.

## Tabelas

| Tabela | Situação | Para que serve | Colunas específicas | Grupos |
| --- | --- | --- | --- | --- |
| `perfis` | Criada | Perfil de cada usuário | `usuario_id`, `nome`, `papel` (admin, gestor, vendedor) | A |
| `log_auditoria` | Criada | Trilha de auditoria, gravada só por gatilhos | `ocorrido_em`, `autor_id`, `tabela`, `registro_id`, `acao`, `dados_anteriores`, `dados_novos` | — |
| `fornecedores` | Criada (Fase 05) | Fornecedores | `nome`, `contato` | Q, A |
| `produtos` | Criada (Fase 05) | Baterias | `codigo` (único), `marca`, `modelo`, `capacidade_ah`, `tipo_veiculo` (carro, moto) | Q, A |
| `custos_aquisicao` | Criada (Fase 05) | Custo de cada compra, imutável | `produto_id`, `fornecedor_id`, `data_compra`, `preco_nota_unitario`, `frete_unitario`, `tributos_nao_recuperaveis_unitario`, `desconto_fornecedor_unitario`, `custo_unitario` (calculada), `corrige_id` | Q |
| `custos_reposicao` | Criada (Fase 05) | Cotação de recompra | `produto_id`, `fornecedor_id`, `data_cotacao`, `custo_unitario` | Q |
| `centros_custo` | Projetada | Centros de custo e resultado | `codigo`, `nome`, `tipo` (custo, resultado) | A |
| `despesas_fixas` | Criada (Fase 05) | Despesas fixas mensais | `centro_custo_id`, `categoria`, `valor_mensal`, `eh_financeira` | Q, V |
| `despesas_variaveis` | Criada (Fase 05) | Comissão, garantia etc. | `nome`, `taxa` | Q, V |
| `tributos_venda` | Criada (Fase 05) | Tributos sobre a venda | `nome`, `taxa` | Q, V |
| `condicoes_pagamento` | Criada (Fase 05) | Formas de pagamento | `modalidade` (dinheiro, pix, debito, credito_vista, credito_parcelado), `parcelas`, `taxa_efetiva` | Q, V, A |
| `criterios_rateio` | Projetada | Critério de rateio | `centro_custo_id`, `participacao`, `justificativa` | Q, V |
| `faturamento` | Projetada (a Fase 05 criou só `faturamento_previsto`) | Faturamento mensal | `centro_custo_id`, `mes`, `tipo` (realizado, previsto), `valor` | Q |
| `mix_vendas` | Projetada | Quantidade vendida por modelo | `produto_id`, `mes`, `quantidade` | Q |
| `politicas_preco` | Criada (Fase 05) | Política de preço | `margem_desejada`, `desconto_maximo_vendedor`, `base_custo`, `condicao_pagamento_referencia_id` | Q, V |
| `regras_bateria_usada` | Criada (Fase 05, REV-06) | Regra por categoria ou tamanho | `categoria`, `adicional_sem_devolucao`, `beneficio_liquido`, `percentual_despesas_adicional`, `vigente_de`, `vigente_ate`, `status_qualidade`, `origem`, `registrado_por` | Q, V, A |
| `calculos_preco` | Projetada | Retrato de cada cálculo | `produto_id`, `data_calculo`, `versao_motor`, `entradas`, `resultados`, `versoes_parametros`, `status_qualidade`, `itens_faltantes`, `definitivo`, `preco_tabela`, `desconto_maximo_vendedor` | — |
| `tabela_precos_vendedor` | Projetada | O que o Vendedor vê | `produto_id`, `codigo`, `marca`, `modelo`, `preco_tabela`, `preco_sem_bateria_usada`, `desconto_maximo_vendedor`, `status_qualidade`, `definitivo` | — |
| `analises_ia` | Projetada | Histórico do analista de IA | `usuario_id`, `modelo`, `resumo_enviado`, `resposta`, `status`, `verificacao_numeros` | — |

## Regras garantidas pelo banco

- Taxas entre 0 e menos que 1; valores em reais não negativos; custo unitário > 0 quando preenchido.
- Sem vigências sobrepostas para o mesmo item.
- Uma única política de preço vigente em cada data.
- Uma única regra de bateria usada vigente por **categoria** em cada data, garantida por restrição de exclusão no banco (vale também para gravações simultâneas). Categorias diferentes podem ter regras vigentes ao mesmo tempo (REV-06).
- `custos_aquisicao` e `log_auditoria` não aceitam alteração nem exclusão.
- Status pendente obrigatório quando o valor estiver vazio.


## Tabelas criadas na Fase 05

Todas têm RLS ligado, leitura e escrita só para Administrador e Gestor ativos, nenhuma política de exclusão, colunas de controle (`criado_em`, `atualizado_em`, `criado_por`, `atualizado_por`, preenchidas pelo banco) e gatilho de auditoria. O Vendedor não lê nenhuma delas.

Legenda: **Q** = `status_dado` (confirmada, estimada, ficticia, pendente), `origem`, `data_referencia`, `responsavel`, `observacoes`; valor ausente só com status `pendente`, e status `pendente` só sem valor. **V** = `vigencia_inicio` e `vigencia_fim` (intervalo fechado); a restrição de exclusão impede vigências sobrepostas para a mesma chave, inclusive em transações simultâneas. Depois de gravado, só `vigencia_fim` e `observacoes` mudam.

| Tabela | Colunas principais | Grupos | Chave sem sobreposição |
| --- | --- | --- | --- |
| `fornecedores` | `codigo` (único), `nome`, `contato`, `observacoes`, `ativo` | — | — |
| `categorias_devolucao` | `codigo` (único), `nome`, `ativo` | — | — |
| `produtos` | `codigo` (único), `marca`, `modelo`, `descricao`, `categoria` (automotiva, motocicleta, pesada, estacionaria), `capacidade_ah` numeric(7,1), `tecnologia`, `fornecedor_id`, `categoria_devolucao_id`, `ativo` | — | — |
| `precos_tabela` | `produto_id`, `preco` numeric(14,4) | Q, V | produto |
| `custos_aquisicao` | `produto_id`, `fornecedor_id`, `vigencia_inicio`, `custo_unitario` numeric(14,4), `corrige_id` | Q | imutável: sem update nem delete; correção é registro novo |
| `custos_reposicao` | mesmas colunas, tabela separada da aquisição | Q | imutável |
| `tributos_venda` | `nome`, `taxa` numeric(9,6), entre 0 e menos de 1 | Q, V | nome |
| `despesas_variaveis` | `nome`, `taxa` numeric(9,6) | Q, V | nome |
| `condicoes_pagamento` | `codigo`, `nome`, `modalidade`, `parcelas` (1 a 24; mais de 1 só no crédito parcelado), `taxa_efetiva` numeric(9,6), `prazo_recebimento_dias` | Q, V | código |
| `despesas_fixas` | `categoria`, `valor_mensal` numeric(14,4), `eh_financeira` (financeiras ficam fora do preço, RN-D02) | Q, V | categoria |
| `faturamento_previsto` | `valor_mensal` numeric(14,4) maior que zero | Q, V | um vigente por vez |
| `politicas_preco` | `margem_desejada`, `desconto_maximo_vendedor` (vazio = não configurado), `base_custo` (aquisicao, reposicao), `condicao_pagamento_referencia` (código) | Q, V | uma vigente por vez |
| `regras_bateria_usada` | `categoria_devolucao_id`, `adicional_sem_devolucao`, `beneficio_liquido`, `percentual_despesas_adicional` | Q, V | categoria (categorias diferentes podem ter regras simultâneas) |

Função `public.verificar_prontidao_banco()` (REV-05): `security definer`, executável por `anon`, lê uma linha de `politicas_preco` e de `regras_bateria_usada` e devolve só `true`. Não expõe dado nenhum.

Diferenças em relação ao projeto original: o custo de aquisição guarda o custo unitário final (a decomposição em nota, frete e tributos fica para quando houver importação de notas); o faturamento previsto ganhou tabela própria; `categorias_devolucao` e `precos_tabela` foram acrescentadas; centros de custo, critérios de rateio e mix de vendas continuam projetados.

## Funções criadas na Fase 06

Migration `20261214200000_projecao_comercial_vendedor.sql` ([ADR 0011](docs/adr/0011-projecao-comercial-e-historico.md)). Todas são `security definer`, `search_path` vazio, sem SQL dinâmico e sem escrita; executam só para usuário autenticado com perfil ativo (`anon` e `PUBLIC` revogados).

| Função | Devolve | Nunca devolve |
| --- | --- | --- |
| `comercial_produtos(p_data date)` | produtos **ativos**: `id`, `codigo`, `marca`, `modelo`, `descricao`, `categoria`, `capacidade_ah`, `preco_tabela` e `status_preco` vigentes, `adicional_sem_devolucao` e `status_adicional` vigentes | custos, benefício da usada, despesas sobre o adicional |
| `comercial_politica(p_data date)` | `desconto_maximo_vendedor` e `status_politica` vigentes | margem desejada, base de custo |
| `comercial_condicoes(p_data date)` | `codigo`, `nome`, `modalidade`, `parcelas` vigentes | taxa efetiva, prazo |

Migration `20261214180000_prontidao_menor_privilegio.sql` (F05-R02): revoga a execução de `verificar_prontidao_banco()` por `authenticated`.

**Histórico de simulações:** a tabela `calculos_preco` continua projetada. A Fase 06 não grava simulações (o simulador não é registro de vendas); o resultado estruturado da análise já tem o formato do retrato futuro (ver ADR 0011).

### Leitura pelo motor (REV-04)

Toda coluna `numeric` é pedida ao PostgREST como texto (`coluna:coluna::text`), com a sessão do usuário, então a RLS continua valendo. `src/modules/dados/numerico.ts` recusa `number`, transforma ausência em `pendente` e confere a coerência entre valor e status antes de criar o `Dado`. `src/modules/dados/parametros.ts` monta as entradas do motor a partir dos registros vigentes na data.

## Fase 10: custo efetivo, despesas em reais e projeções

Migration `20261216100000_fase10_custo_efetivo_e_projecoes.sql`, aditiva (nenhuma coluna ou tabela removida, nenhuma migration anterior alterada). Necessidade: guardar o detalhamento opcional do custo, as despesas por unidade e as premissas das projeções mensais, que não cabiam nas tabelas existentes.

| Tabela | Colunas principais | Regras |
| --- | --- | --- |
| `custos_aquisicao` (novas colunas) | `valor_mercadoria`, `frete`, `seguro`, `tributos_nao_recuperaveis`, `outras_despesas_aquisicao`, `desconto_fornecedor`, `bonificacao`, `creditos_recuperaveis` (todas opcionais) | Componentes exigem `valor_mercadoria`; com detalhamento, `custo_unitario` precisa ser igual à soma (restrição do banco) |
| `despesas_variaveis_unitarias` | `nome`, `natureza` (só `operacional`), `valor_unitario` numeric(14,4) | Q, V (sem sobreposição por nome); RLS Administrador/Gestor; auditoria |
| `projecoes_resultado` | `codigo` (único), `nome`, `competencia` (dia 1), `modo` (`consolidado`/`composicao`, imutável), agregados opcionais (`receita_bruta`, `descontos`, `tributos`, `cmv`, `despesas_variaveis`, `taxas_financeiras`, `despesas_fixas`), `ativo` | Q; composição não aceita agregados; RLS; auditoria |
| `projecao_itens` | `projecao_id`, `produto_id`, `quantidade`, `preco_venda` (vazio = tabela vigente), `desconto`, `custo_unitario` (vazio = custo efetivo vigente) | Só em projeção por composição (gatilho); produto único por projeção; RLS |
| `projecao_modalidades` | `projecao_id`, `condicao_codigo`, `participacao` (0 a 1) | Só em projeção por composição; soma 100% conferida pelo motor; RLS |

Nenhuma dessas tabelas registra venda realizada. Testes: `supabase/tests/database/fase10_projecoes.test.sql` (20 testes).

## Fase 11: projeções transacionais, capital operacional e investimentos

Migrations aditivas: nenhuma coluna ou tabela removida, nenhuma migration anterior alterada.

`20261217100000_fase11_projecoes_transacionais.sql`. Necessidade: gravar cabeçalho, produtos e modalidades de uma projeção numa só transação (F10-R01).

| Função | O que faz | Segurança |
| --- | --- | --- |
| `salvar_projecao(p_cabecalho jsonb, p_itens jsonb, p_modalidades jsonb)` | Cria ou atualiza a projeção e substitui itens e modalidades; projeção consolidada não aceita itens; modalidades precisam somar 100% | `security invoker` (vale a RLS de quem chama); só `authenticated` |
| `duplicar_projecao(p_origem uuid, p_codigo text, p_nome text, p_competencia date)` | Copia a projeção, itens e modalidades para um novo código e mês | idem |

`20261217120000_fase11_capital_e_investimentos.sql`. Necessidade: guardar o capital operacional informado e os projetos de investimento, que não cabiam nas tabelas existentes.

| Tabela | Colunas principais | Regras |
| --- | --- | --- |
| `capital_operacional` | `segmento`, `competencia` (dia 1), `momento` (`inicio`/`fim`/`referencia`), `modo` (`consolidado`/`detalhado`), componentes (`estoque`, `contas_receber`, `disponibilidades`, `equipamentos`, `instalacoes`, `veiculos`, `outros_ativos`, `fornecedores`, `outros_passivos`), `capital_consolidado` (> 0), `criterio_avaliacao`, qualidade, `ativo` | Q; consolidado e componentes nunca juntos; dado pendente sem valor; uma posição ativa por segmento, mês e momento; RLS Administrador/Gestor; auditoria |
| `investimentos` | `codigo` (único), `nome`, `categoria`, `descricao`, `investimento_inicial` (> 0), `capital_giro_adicional`, `data_inicio`, `horizonte` (1 a 120), `periodicidade`, `modo_fluxo` (`constante`/`variavel`), `beneficio_constante`, `custo_constante`, `valor_residual`, `tma` (> −1, opcional), `tma_periodicidade`, `premissas`, qualidade, `ativo` | Q; fluxo constante não usa a tabela de fluxos; RLS; auditoria |
| `investimento_fluxos` | `investimento_id`, `periodo`, `beneficio`, `custo` | Só em projeto de fluxo variável e dentro do horizonte (gatilho); período único por projeto; RLS |

Função `salvar_investimento(p_projeto jsonb, p_fluxos jsonb)`: grava o projeto e os fluxos numa transação (`security invoker`, só `authenticated`).

Nenhuma dessas tabelas registra investimento financeiro, ativo patrimonial ou resultado realizado. Testes: `supabase/tests/database/fase11_projecoes_transacionais.test.sql` e `fase11_capital_investimentos.test.sql`.

## Fase 12.1: central de importação

`20261218100000_fase12_central_importacao.sql`, aditiva. Necessidade: guardar a prévia validada de cada arquivo, impedir importações repetidas e rastrear a origem dos registros importados.

| Tabela | Colunas principais | Regras |
| --- | --- | --- |
| `importacoes` | `modelo`, `nome_arquivo`, `hash_arquivo` (SHA-256), `tamanho_bytes`, `status` (`validada`, `confirmada`, `cancelada`), `total_linhas`, `novos`, `existentes`, `erros`, `linhas` (jsonb da prévia), `resultado` (jsonb), `processado_em`, `confirmado_em`, colunas de controle | RLS: só admin e gestor; insert só como `validada`; update só enquanto `validada`, e só de `status`, `resultado` e `confirmado_em` (trigger); `confirmado_em` obrigatório se confirmada; índice único (`modelo`, `hash_arquivo`) entre as confirmadas; auditoria |

Coluna `importacao_id uuid` (opcional, referência a `importacoes`) adicionada a: `fornecedores`, `produtos`, `custos_aquisicao`, `custos_reposicao`, `precos_tabela`, `despesas_fixas`, `despesas_variaveis`, `despesas_variaveis_unitarias`, `tributos_venda`. Vazia em registros cadastrados pela tela.

| Função | O que faz | Segurança |
| --- | --- | --- |
| `confirmar_importacao(p_id uuid) returns jsonb` (substituída em `20261218120000_fase12_confirmacao_referencias_ativas.sql`: exige bateria e fornecedor ativos) | Confere a prévia (validada, sem erros, arquivo ainda não confirmado), grava só as linhas novas, pula registros criados depois da prévia e marca a importação como confirmada, tudo numa transação | `security invoker` (vale a RLS de quem chama); só `authenticated` |

`20261218120000_fase12_confirmacao_referencias_ativas.sql` (verificações finais da 12.1): gatilho `importacoes_confirmacao_controlada` com a função `private.exigir_confirmacao_pela_funcao()`, que só deixa o status virar `confirmada` dentro de `confirmar_importacao`.
