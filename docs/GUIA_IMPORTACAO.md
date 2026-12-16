# Guia de importação controlada (Fase 12.1)

A Central de Importação fica em **Administração > Importação** e é acessível só para **Administrador** e **Gestor**. Nesta etapa ela foi construída e testada **somente com dados fictícios**. A importação de dados reais depende da Fase 12.4 e de autorização específica.

## Modelos importáveis

| Aba do modelo | Grava em | Chave de identificação |
|---|---|---|
| Fornecedores | `fornecedores` | código |
| Baterias | `produtos` | código |
| Custos de aquisição | `custos_aquisicao` | bateria + início da vigência |
| Custos de reposição | `custos_reposicao` | bateria + início da vigência |
| Preços de tabela | `precos_tabela` | bateria + vigência |
| Despesas fixas | `despesas_fixas` | categoria + vigência |
| Despesas variáveis (%) | `despesas_variaveis` | nome + vigência |
| Despesas variáveis (R$) | `despesas_variaveis_unitarias` | nome + vigência |
| Tributos | `tributos_venda` | nome + vigência |

## Fluxo

1. **Selecionar o modelo** (aba) e **carregar o arquivo** `.xlsx` (até 2 MB e 1.000 linhas).
2. O servidor **valida a estrutura**: arquivo zip válido, sem macros, sem entidades XML, aba existente, colunas obrigatórias presentes.
3. O servidor **valida cada linha**: obrigatórios, tipos, valores monetários e percentuais em precisão decimal, datas reais, vigências, relacionamentos (fornecedor e bateria existentes), negativos indevidos, fórmulas recusadas.
4. É gravada apenas a **prévia** (tabela `importacoes`, status `validada`). **Nenhum cadastro é alterado no upload.**
5. A tela mostra a prévia: linhas **novas**, **já existentes** e **com erro**, com a mensagem de cada uma, e avisos de colunas desconhecidas.
6. Se houver qualquer erro, a confirmação fica indisponível. Corrija o arquivo e envie de novo. A prévia pode ser **descartada** (status `cancelada`).
7. Sem erros, o gestor marca a caixa de confirmação e clica em **Gravar N registro(s)**.
8. A função `confirmar_importacao` grava **somente as linhas novas**, numa única transação: ou tudo entra, ou nada entra.
9. Cada registro gravado recebe o `importacao_id` e passa pela **auditoria** normal. A importação fica `confirmada`, com o resultado (gravados, já existiam).
10. A lista **Importações recentes** mostra o histórico, com arquivo, responsável, datas e contagens.

## Duplicidades e idempotência

- **Várias abas do mesmo arquivo:** o controle por hash é **por modelo**. O mesmo arquivo pode ter as abas Fornecedores, Baterias e Custos importadas uma de cada vez. Importe nesta ordem (Fornecedores, Baterias, depois Custos e Preços), porque cada aba só reconhece cadastros que já foram gravados.

- **Mesmo arquivo de novo:** o hash SHA-256 do arquivo é calculado. Um arquivo já confirmado para o mesmo modelo é recusado no upload e no banco (índice único).
- **Registro que já existe:** é marcado como "já existente" e **não** é gravado nem alterado.
- **Linhas repetidas no mesmo arquivo:** as duas linhas ficam com erro.
- **Registro criado entre a prévia e a confirmação:** a função confere de novo e pula, contando em "já existiam".
- **Bateria ou fornecedor inativo:** é erro na prévia. Se for inativado depois da prévia, a confirmação é recusada e nada é gravado.
- **Vigência cadastrada por outra pessoa depois da prévia e sobreposta:** o banco recusa, nada é gravado e a tela pede para validar de novo.
- **Vigência sobreposta ou valor diferente para a mesma vigência:** erro. A importação **não encerra nem sobrescreve vigências**. Correções de histórico continuam sendo feitas na tela do cadastro, com justificativa.

## Percentuais

| No Excel | Lido como |
|---|---|
| Número 5,5 em célula comum (ou texto do modelo) | 5,5% |
| Célula formatada como Porcentagem mostrando 5,50% | 5,5% |
| Texto "5,5" ou "5,5%" | 5,5% |
| Número comum entre 0 e 1 (ex.: 0,055) | **Recusado**: ambíguo (fração ou %?). A mensagem pede para digitar em pontos percentuais. |
| Célula em Porcentagem com 550% (o número já estava em %) | **Recusado**, com o valor recebido na mensagem |
| "5.5" (ponto decimal) ou texto não numérico | **Recusado** |

## Qualidade e rastreabilidade

- Todo dado importado conserva a qualidade informada (`confirmada`, `estimada`, `ficticia`, `pendente`). **Importar não confirma o dado.**
- Valor principal vazio exige status `pendente` (e vice-versa). Ausência nunca vira zero.
- Ficam registrados: origem, data do documento, vigência, responsável, observações, identificador da importação, data de processamento e data de confirmação.

## Segurança

- Validação sempre no servidor (server actions), com checagem de perfil antes de ler o arquivo.
- RLS na tabela `importacoes`: só admin e gestor leem e criam; a prévia só muda para confirmada ou cancelada e as linhas não podem ser editadas depois de validadas (trigger).
- Limites de tamanho comprimido, descompactado (contra "zip bomb") e de linhas.
- Só arquivos `.xlsx`. Macros (`vbaProject.bin`), DOCTYPE/ENTITY e fórmulas são recusados. Nada do arquivo é executado.
- As regras de negócio do banco (checks, vigências, auditoria, último administrador) continuam valendo: a importação usa as mesmas tabelas e políticas.

## Limitações conhecidas

- Não há atualização em massa de registros existentes (proposital nesta fase).
- As abas de projeções, composição, capital, investimentos e taxas de recebimento são apenas de coleta.
- O arquivo original não é armazenado: só o hash, o nome e as linhas validadas.
