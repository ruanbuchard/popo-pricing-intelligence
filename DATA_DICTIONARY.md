# Dicionário de dados

Situação: as tabelas `perfis` e `log_auditoria` já existem (migration `20261211180000_perfis_e_auditoria.sql`). As demais estão **projetadas** e serão criadas na Fase 04.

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
| `fornecedores` | Projetada | Fornecedores | `nome`, `contato` | Q, A |
| `produtos` | Projetada | Baterias | `codigo` (único), `marca`, `modelo`, `capacidade_ah`, `tipo_veiculo` (carro, moto) | Q, A |
| `custos_aquisicao` | Projetada | Custo de cada compra, imutável | `produto_id`, `fornecedor_id`, `data_compra`, `preco_nota_unitario`, `frete_unitario`, `tributos_nao_recuperaveis_unitario`, `desconto_fornecedor_unitario`, `custo_unitario` (calculada), `corrige_id` | Q |
| `custos_reposicao` | Projetada | Cotação de recompra | `produto_id`, `fornecedor_id`, `data_cotacao`, `custo_unitario` | Q |
| `centros_custo` | Projetada | Centros de custo e resultado | `codigo`, `nome`, `tipo` (custo, resultado) | A |
| `despesas_fixas` | Projetada | Despesas fixas mensais | `centro_custo_id`, `categoria`, `valor_mensal`, `eh_financeira` | Q, V |
| `despesas_variaveis` | Projetada | Comissão, garantia etc. | `nome`, `taxa` | Q, V |
| `tributos_venda` | Projetada | Tributos sobre a venda | `nome`, `taxa` | Q, V |
| `condicoes_pagamento` | Projetada | Formas de pagamento | `modalidade` (dinheiro, pix, debito, credito_vista, credito_parcelado), `parcelas`, `taxa_efetiva` | Q, V, A |
| `criterios_rateio` | Projetada | Critério de rateio | `centro_custo_id`, `participacao`, `justificativa` | Q, V |
| `faturamento` | Projetada | Faturamento mensal | `centro_custo_id`, `mes`, `tipo` (realizado, previsto), `valor` | Q |
| `mix_vendas` | Projetada | Quantidade vendida por modelo | `produto_id`, `mes`, `quantidade` | Q |
| `politicas_preco` | Projetada | Política de preço | `margem_desejada`, `desconto_maximo_vendedor`, `base_custo`, `condicao_pagamento_referencia_id` | Q, V |
| `regras_bateria_usada` | Projetada (REV-06) | Regra por categoria ou tamanho | `categoria`, `adicional_sem_devolucao`, `beneficio_liquido`, `percentual_despesas_adicional`, `vigente_de`, `vigente_ate`, `status_qualidade`, `origem`, `registrado_por` | Q, V, A |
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
