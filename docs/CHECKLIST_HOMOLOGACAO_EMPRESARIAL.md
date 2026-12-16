# Checklist de homologação empresarial

Roteiro para o Product Owner validar as funcionalidades em **homologação** ([web-staging-65d2888b.up.railway.app](https://web-staging-65d2888b.up.railway.app)), com dados fictícios. Os testes automatizados não substituem esta validação humana.

**Situação atual: nenhum item validado pelo proprietário.** Um item só é marcado como validado depois da confirmação do Product Owner, com data. Registre "OK", "Ajustar: ..." ou "Não entendi: ..." em cada linha.

## Parte A: Fase 10 (DRE gerencial e lucratividade) — F11-R06

| # | Onde | O que conferir | Resultado do PO | Data |
|---|---|---|---|---|
| A1 | Cadastros > Histórico de custos | O custo efetivo aparece decomposto (mercadoria, frete, seguro, tributos não recuperáveis, descontos, bonificações) e a soma confere. | | |
| A2 | Configurações > Despesas variáveis | Despesas em % e em R$ por unidade aparecem separadas, junto com as taxas de recebimento. | | |
| A3 | Inteligência > DRE gerencial | Criar uma projeção mensal: receita, deduções, custos, margem de contribuição, despesas fixas e resultado operacional fazem sentido. | | |
| A4 | DRE gerencial | A tela deixa claro que é **projeção**, não resultado realizado. | | |
| A5 | DRE gerencial | Alterar a composição de vendas muda a DRE como esperado. | | |
| A6 | Dashboard | Indicadores e alertas de qualidade dos dados batem com os cadastros. | | |

## Parte B: Fase 11 (rentabilidade, ROI e investimentos) — F11-R06

| # | Onde | O que conferir | Resultado do PO | Data |
|---|---|---|---|---|
| B1 | Inteligência > Rentabilidade | Retorno sobre o capital operacional usa a periodicidade mensal; o anual aparece só como complementar ("não é previsão"). | | |
| B2 | Rentabilidade | Componentes do capital operacional (estoque, recebíveis, etc.) podem ser cadastrados e mudam o indicador. | | |
| B3 | Inteligência > ROI e investimentos | Cadastrar um investimento fictício com fluxos mensais: VPL, TIR, Payback e ROI aparecem. | | |
| B4 | ROI e investimentos | Com fluxos que ficam negativos depois da recuperação, aparece o alerta e a TIR não é mostrada (prioridade ao VPL). | | |
| B5 | ROI e investimentos | A TIR anual aparece como "equivalência matemática, não previsão". | | |
| B6 | Analista IA | Pedir análise de rentabilidade e de um investimento: o texto cita só números do sistema e as evidências conferem. | | |

## Parte C: Fase 12.1 (importação controlada)

| # | Onde | O que conferir | Resultado do PO | Data |
|---|---|---|---|---|
| C1 | Administração > Importação | Baixar o modelo Excel; as abas Instruções e Campos são compreensíveis. | | |
| C2 | Importação | Preencher 2 fornecedores fictícios, validar e ver a prévia **sem** gravação. | | |
| C3 | Importação | Confirmar e conferir os fornecedores em Cadastros e a importação em Auditoria. | | |
| C4 | Importação | Enviar o mesmo arquivo de novo: deve ser recusado. | | |
| C5 | Importação | Arquivo com erro (código repetido, valor vazio marcado como confirmada): prévia mostra erro e não deixa gravar. | | |
| C6 | Importação | Entrar como Vendedor: a tela não fica acessível. | | |
| C7 | Importação | No mesmo arquivo, importar Fornecedores, depois Baterias, depois Custos de aquisição (uma aba por vez). As três entram; repetir Fornecedores é recusado. | | |
| C8 | Importação | Numa aba com percentual, digitar 5,5 e 5,5% em linhas diferentes: a prévia aceita as duas e, depois de gravar, a tela do cadastro mostra 5,5%. Digitar 0,055 numa célula comum: a prévia recusa e explica. | | |
| C9 | Importação | Inativar uma bateria e tentar importar um custo para ela: a prévia mostra erro. | | |

## Parte D: Critérios para avançar à implantação

- [ ] Partes A, B e C validadas pelo PO.
- [ ] [CHECKLIST_VALIDACAO_CONTABIL.md](CHECKLIST_VALIDACAO_CONTABIL.md) com itens essenciais (custos, tributos, rateio) validados.
- [ ] Decisão sobre o ambiente que receberá os primeiros dados reais ([PLANO_IMPLANTACAO.md](PLANO_IMPLANTACAO.md)).
- [ ] [PLANO_MIGRACAO_PRODUCAO.md](PLANO_MIGRACAO_PRODUCAO.md) revisado e backup testado.
- [ ] Autorização específica do proprietário para cada fase seguinte (12.2 a 12.5).
