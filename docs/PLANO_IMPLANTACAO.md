# Plano de implantação empresarial (Fase 12)

Situação em 16/12/2026: produção na v0.5.0 (sem IA, sem dados fictícios); homologação na v0.12.0 (Fase 12.1, dados fictícios). Nenhum dado real da Popô Baterias foi usado. A v1.0.0 só será declarada depois da validação com dados reais.

> O código calcula. Os dados fundamentam. A inteligência artificial interpreta. O gestor decide.

## Incrementos e autorizações

Cada incremento depende de autorização explícita do proprietário. Nenhum começa sozinho.

| Incremento | Objetivo | Depende de | Situação |
| --- | --- | --- | --- |
| 12.1 Preparação | Ajustes da Fase 11, inventário de dados, modelo Excel, central de importação, documentos e planos (só dados fictícios) | Autorização de 15/12/2026 | Em homologação (v0.12.0) |
| 12.2 Levantamento empresarial | Coletar os dados reais com o modelo Excel e o [guia de coleta](GUIA_COLETA_DADOS.md) | Validação funcional das Fases 10 e 11 ([checklist](CHECKLIST_HOMOLOGACAO_EMPRESARIAL.md)); autorização para uso de dados reais | Não iniciado |
| 12.3 Validação financeira e contábil | Validar custos, tributos, despesas, critérios de alocação, capital, baterias usadas e DRE ([checklist contábil](CHECKLIST_VALIDACAO_CONTABIL.md)) | 12.2; participação da contabilidade | Não iniciado |
| 12.4 Importação controlada | Importar só dados validados, em ambiente autorizado, e conferir com as fontes | 12.3; decisão sobre o ambiente (ver abaixo) | Não iniciado |
| 12.5 Implantação assistida | Atualizar a produção e acompanhar o uso | [Plano de migração](PLANO_MIGRACAO_PRODUCAO.md) aprovado; Release Gate; autorização específica | Não iniciado |

## Escopo empresarial: segmento de baterias

A Popô Baterias também tem outras atividades automotivas. O sistema começa só pelo segmento de baterias e **não atribui automaticamente** receitas e despesas da empresa inteira a ele.

| Grupo | Tratamento | O que falta |
| --- | --- | --- |
| Receitas diretamente atribuíveis | Venda de baterias (preço, quantidade, modalidade) | Relatório de vendas por produto e por modalidade |
| Custos diretamente atribuíveis | Custo efetivo de aquisição das baterias | Notas de compra e tabelas de fornecedores |
| Despesas diretamente atribuíveis | Ex.: comissão sobre baterias, embalagem, frete de entrega | Lista de despesas e documentos |
| Despesas compartilhadas | Aluguel, energia, salários, sistemas, veículos usados por mais de uma atividade | **Critério de alocação aprovado pelo proprietário** (área, horas, receita, quantidade...). Sem critério, a despesa fica pendente e não entra |
| Informações pendentes | Tudo que não tiver documento ou critério | Registradas como "pendente", nunca como zero |

### Memória dos critérios de alocação (F12-R04)

Para cada despesa compartilhada entre os segmentos, a implantação precisa guardar a **memória do critério de alocação**, para que qualquer número da DRE possa ser explicado depois:

| Registrar | Exemplo do que anotar (sem valores presumidos) |
| --- | --- |
| Despesa e valor total da empresa | Aluguel do imóvel, valor do contrato |
| Segmentos que a compartilham | Baterias e demais serviços automotivos |
| Critério escolhido e motivo | Área ocupada, horas, receita ou quantidade |
| Base do critério e fonte | Medição, relatório ou planta usada |
| Percentual atribuído às baterias | Só depois de aprovado; **nunca presumido** |
| Quem aprovou e quando | Proprietário e contabilidade, com data |
| Vigência e revisão | A partir de quando vale e quando revisar |

Nesta etapa, essa memória fica no campo Observações e na origem de cada despesa fixa, e no `CHECKLIST_VALIDACAO_CONTABIL.md` (item D3). Não há módulo de rateio: um módulo próprio só será avaliado se o volume de despesas compartilhadas justificar, e com autorização específica.

## Ambiente para dados reais (decisão pendente)

Dados reais não entram em homologação, que tem dados fictícios e IA ligada. Opções para a 12.4, a decidir com o proprietário: (a) importar direto na produção depois do Release Gate, com a IA desligada; ou (b) criar um ambiente de validação separado, com banco próprio, só para conferir os números antes da produção. Recomendação técnica: (b) para a primeira carga, porque permite conferir com as fontes sem expor a produção, e depois (a).

## Inteligência artificial e dados reais

Antes de qualquer dado real chegar à OpenAI, é preciso aprovar a revisão de [SECURITY.md](../SECURITY.md#ia-e-dados-empresariais-reais-fase-12). Até lá: IA desligada em produção, nenhum dado real enviado, motor financeiro funcionando sem a OpenAI.

## Riscos principais

| Risco | Mitigação |
| --- | --- |
| Dados incompletos ou sem documento | Qualidade do dado obrigatória; pendente nunca vira zero; relatório de lacunas |
| Despesas de outras atividades misturadas | Critério de alocação aprovado antes; despesa sem critério fica pendente |
| Tratamento tributário incorreto | Validação da contabilidade; o sistema não presume regime |
| Importação duplicada ou sobrescrita | Prévia, confirmação, idempotência por arquivo, existentes nunca alterados |
| Migrations em produção | Backup, teste de restauração, confirmação digitada, aprovação manual |
| Exposição de dados à IA | IA desligada em produção até aprovação específica; minimização de dados |
