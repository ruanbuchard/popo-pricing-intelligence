# Guia de coleta de dados (Fase 12)

Este guia orienta a **coleta** das informações da Popô Baterias que o sistema precisa. Ele não autoriza importação: a gravação de dados reais depende das Fases 12.2 a 12.4 e de autorização específica do Product Owner.

A lista completa, com finalidade, fonte, prioridade e impacto da ausência de cada informação, está em [INVENTARIO_DADOS_FINANCEIROS.md](INVENTARIO_DADOS_FINANCEIROS.md).

## Antes de começar

1. Baixe o modelo em **Administração > Importação > Baixar modelo Excel**. É um único arquivo `.xlsx`, com uma aba por assunto, sem macros.
2. Leia as abas **Instruções** e **Campos**. A aba Campos diz, para cada coluna, se ela é obrigatória, o formato, a unidade e um exemplo.
3. A linha 2 de cada aba traz um **EXEMPLO FICTÍCIO**. Ela é ignorada na importação. Não apague o cabeçalho (linha 1).
4. Preencha só o que você sabe. **Célula vazia é dado pendente, não zero.** O sistema nunca transforma ausência em zero.

## Regras de preenchimento

| Tipo | Como escrever | Exemplo |
|---|---|---|
| Código | Letras maiúsculas, números, `-` ou `_`, de 2 a 20 caracteres | `MOURA-60` |
| Valor em reais | Número com vírgula decimal, sem `R$` | `412,50` |
| Percentual | Em pontos percentuais, com ou sem `%` (`3,5` ou `3,5%`), ou célula formatada como Porcentagem. Número comum entre 0 e 1 (ex.: `0,035`) é recusado por ser ambíguo | `3,5` (= 3,5%) |
| Data | `DD/MM/AAAA` | `01/01/2027` |
| Sim/Não | `Sim` ou `Não` | `Sim` |
| Qualidade do dado | `confirmada`, `estimada`, `ficticia` ou `pendente` | `confirmada` |

- Não use fórmulas nas células que serão importadas. Fórmulas são recusadas (o sistema não executa conteúdo do arquivo). Se calcular no Excel, cole **somente os valores**.
- Informe a **origem** (ex.: "NF 1234 Fornecedor X", "planilha do contador dez/2026") e a **data do documento**. É isso que permite conciliar depois.
- Use `estimada` quando o número for uma aproximação sua. Ele entra nos cálculos, mas fica sinalizado na qualidade dos dados.

## Ordem sugerida de coleta

1. **Fornecedores** e **Baterias** (cadastros base: os outros dependem dos códigos).
2. **Custos de aquisição** por bateria, a partir de notas fiscais recentes: mercadoria, frete, seguro, tributos não recuperáveis, descontos e bonificações. As compras são por **boleto**: não informe juros ou tarifas que não existem.
3. **Custos de reposição** (preço atual de compra junto ao fornecedor).
4. **Preços de tabela** praticados.
5. **Tributos sobre a venda**, conforme orientação da contabilidade. O sistema não presume regime tributário.
6. **Taxas de recebimento** por modalidade (contrato da maquininha).
7. **Despesas fixas** e **variáveis** do segmento de baterias.
8. Depois, para análise: projeções mensais, composição prevista de vendas, capital operacional e investimentos.

## Segmento de baterias

A Popô Baterias tem outras atividades automotivas. Nesta etapa só entram receitas, custos e despesas do **segmento de baterias**:

- **Diretamente atribuíveis** (ex.: compra de baterias, frete de baterias): informe normalmente.
- **Compartilhadas** (ex.: aluguel, energia, salários de quem atende várias áreas): **não** lance o valor total. Registre o valor total e o critério de rateio proposto na coluna Observações e marque como `pendente` até o critério ser aprovado pelo proprietário e pela contabilidade (ver [CHECKLIST_VALIDACAO_CONTABIL.md](CHECKLIST_VALIDACAO_CONTABIL.md)).

## O que não enviar

- Dados de clientes, CPFs, nomes de pessoas físicas ou documentos completos.
- Senhas, chaves ou arquivos de acesso a sistemas.
- Valores inventados para "completar" a planilha.

## Abas só de coleta

As abas **Taxas de recebimento, Projeções mensais, Composição prevista, Capital operacional e Investimentos** servem para organizar a coleta. Nesta versão elas ainda não são importadas: esses dados continuam sendo cadastrados nas telas próprias, onde passam pelas mesmas validações.
