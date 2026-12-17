# Changelog

Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/). Versões seguem [SemVer](https://semver.org/lang/pt-BR/).

## [Não publicado]

## [1.0.0-rc.6] - 2026-12-17 (UX-4, somente homologação)

Achados QA-02 a QA-04 da validação independente da rc.4.

### Alterado
- QA-02: na composição da projeção, 0% numa modalidade passa a valer como "não participa", igual a deixar em branco, e não é gravado. A soma das participações aparece em tempo real, com quanto falta ou sobra para 100%. Negativo e acima de 100% continuam recusados.
- QA-03: com margem de segurança negativa, os cards da visão executiva e da DRE dizem que a projeção já está abaixo do equilíbrio e mostram a distância em reais. Com margem zero, "exatamente no equilíbrio". A fórmula não mudou.
- QA-04: evidências fracionárias da IA (ex.: Payback interpolado) aparecem com vírgula ("1,67"). Campos de data mostram a data escolhida em dd/mm/aaaa logo abaixo, porque o seletor nativo segue o idioma do navegador. O valor enviado continua o mesmo.

### Inalterado
- Motor financeiro, metodologia, banco de dados, RLS, permissões, texto do prompt da IA e produção (v0.5.0).

## [1.0.0-rc.5] - 2026-12-17 (correção QA-01, somente homologação)

### Corrigido
- Importação: planilha do modelo salva pelo openpyxl (e outros editores que gravam acentos como referência numérica, `C&#243;digo`) era recusada com "Faltam colunas obrigatórias do modelo: Código". O leitor agora decodifica as entidades do XML e as referências numéricas decimais e hexadecimais em textos, textos compartilhados, texto rico e nomes de abas, numa única passagem e sem tocar em CDATA. A validação dos cabeçalhos não mudou: nome errado ou referência inválida continuam recusados.

### Adicionado
- Testes de regressão com o modelo oficial salvo pelo openpyxl e pelo LibreOffice, cabeçalho acentuado com asterisco e casos de entidade inválida.

### Inalterado
- Motor financeiro, metodologia, banco de dados, RLS, permissões, IA e produção (v0.5.0).

## [1.0.0-rc.4] - 2026-12-16 (UX-3, somente homologação)

### Adicionado
- Precificação orientada à decisão: oito respostas no topo (quanto custa adquirir e vender, preço atual, resultado operacional estimado por unidade, preço de cobertura, equilíbrio operacional estimado, preço-alvo e reajuste para atingir a meta).
- Régua visual de preços, que trata valores iguais, ausentes, inválidos, negativos, extremos e fora de ordem.
- Composição do preço atual (para onde vai cada real), conferida com o resultado do motor.
- `docs/NOMENCLATURA_FINANCEIRA.md`: definição, fórmula, base, premissas, limitações e exemplo de cada conceito, com as divergências de nome registradas.

### Alterado
- Visão executiva abre na projeção do mês corrente. Sem projeção nesse mês, mostra um estado vazio com seletor e não escolhe outra sozinha.
- Projeção pedida inexistente não é trocada por outra no dashboard, na DRE e na rentabilidade.
- Central de riscos: resumos visíveis, listas de baterias recolhidas.
- "Limite de cobertura dos custos variáveis" passou a "Preço de cobertura" nas telas.
- Parâmetros e comparação atual × alvo foram para seções expansíveis; a tabela de comparação diz que usa o preço-alvo comercial.

### Inalterado
- Motor financeiro (v1.7.0), fórmulas, banco de dados, RLS, contexto da IA e produção (v0.5.0).

## [1.0.0-rc.3] - 2026-12-16 (UX-2, somente homologação)

### Adicionado
- Dashboard em duas abas: **Visão executiva** (indicadores oficiais da DRE de uma projeção escolhida; retorno sobre o capital só com capital do mesmo mês e segmento; estado vazio orientativo) e **Custos e precificação**.
- KPIs como atalhos: cada indicador leva ao ranking filtrado exatamente nas baterias contadas (`filtro=`), com "Mostrar todas".
- Central de riscos e oportunidades separando situações exclusivas (com links por bateria) de indicadores que se sobrepõem.
- Barra de contexto com o recorte da análise e "Alterar filtros".
- Popô Design System: componentes `Kpi`, `Abas` e `BarraContexto`; documentação em `docs/DESIGN_SYSTEM.md`.

### Alterado
- Selos de qualidade repetidos consolidados em "qualidade predominante"; linhas diferentes e Pendente continuam com selo, e leitores de tela recebem a qualidade de cada item.
- Gráfico de distribuição removido: as mesmas situações estão na Central de riscos.
- Links antigos do dashboard com filtros de custos continuam abrindo a aba de custos.

### Inalterado
- Motor financeiro, metodologia, banco de dados, RLS, integração com a IA e produção (v0.5.0).

## [1.0.0-rc.2] - 2026-12-16 (UX-1, somente homologação)

Primeira onda da auditoria Enterprise UX (`AUDITORIA_ENTERPRISE_UX.md`). Só interface: nenhuma fórmula, migration, política RLS, fluxo de CI/CD ou integração com a OpenAI foi alterada.

### Alterado

- **Contraste (M-01):** rótulos dos grupos do menu (4,29:1 → 7,50:1), texto dos selos verdes (#15803d → #166534; 4,48:1 → 6,38:1), texto de atenção (#b45309 → #92400e) e fim dos textos auxiliares translúcidos (3,52:1 → 5,34:1).
- **Menu (M-03):** rótulos não são mais cortados ("Despesas fixas e faturamento" aparece inteiro).
- **Atalhos com contexto (M-04):** "Simular desconto" na Precificação e "Ver precificação" no Simulador, "Simular" em cada linha do ranking do dashboard e códigos da composição da DRE abrindo a Precificação, sempre com bateria, data, base de custo e modalidade.
- **Bateria nunca trocada em silêncio:** endereço com bateria inválida ou inexistente pede uma escolha; bateria inativa é analisada com aviso; projeção da DRE inexistente é avisada.
- **Estados (M-12):** esqueleto de carregamento nas telas internas, tela de erro com "Tentar de novo" sem detalhes técnicos, página "não encontrada" em português, estado vazio da Importação com a próxima ação e cards da Importação com espaçamento interno.
- **Confirmação:** inativar cadastros e arquivar projeções, capital e investimentos pedem confirmação na própria linha (sem caixa de diálogo do navegador).
- **Erros:** mensagens de falha de cálculo não mostram mais texto técnico do banco; o detalhe vai só para o log do servidor.
- **Linguagem (M-23):** "Motor financeiro v…" e os dados estruturados para a IA ficam em "Detalhes técnicos (administrador)". Configurações mostra o estado real do Analista IA (antes: "Desativado · Fase 08").
- **Teclado:** áreas de tabela com rolagem lateral passam a receber foco.

## [1.0.0-rc.1] - 2026-12-16 (versão candidata, somente homologação)

Fases 12.2 a 12.5: preparação tecnológica concluída com dados **fictícios**. Não há validação humana nem empresarial registrada; a v1.0.0 depende das condições de `docs/RELEASE_GATE_V1.md`.

### Adicionado

- **Base empresarial demonstrativa (12.2):** cenário independente "Plano anual 2027" com 12 projeções mensais por composição (sazonalidade fictícia), reajuste fictício de 4% nos custos Voltara a partir de 07/2027 e capital operacional mês a mês. Os cenários anteriores ficaram intactos.
- **Conferência financeira independente (12.3):** `scripts/conferencia_financeira.py` (Python, biblioteca `decimal`) recalcula DRE, ponto de equilíbrio, margem de segurança, GAO, rentabilidade, giro, ROI, payback, VPL e TIR; teste de integração compara 29 valores com o sistema.
- **Integração entre módulos:** teste que altera custo de aquisição, custo de reposição, despesa variável, despesa fixa, taxa financeira, meta de rentabilidade, quantidade projetada, capital e fluxos de investimento, conferindo o efeito em cada indicador dependente e que projeções congeladas e de outros meses não mudam.
- **Ensaio de importação (12.4):** arquivo fictício com as 9 abas importáveis, importado aba por aba e conciliado com o banco valor a valor, com auditoria e uso pelo motor financeiro.
- **Prévia conferida no banco (segurança residual):** migration `20261219100000` com gatilho que recusa prévia forjada pela API (contagens incoerentes, ação desconhecida, número com expoente ou casas demais, percentual fora da fração, data fora do formato). 9 testes pgTAP.
- **Ensaio de implantação (12.5):** `scripts/ensaio-implantacao.sh` (backup, bloqueio de migrations sensíveis, aplicação, conferências, restauração isolada); smoke test de interface `scripts/testes/smoke-interface.mjs`; `docs/RELEASE_GATE_V1.md`.
- Analista IA: 1 caso novo de avaliação real (plano anual com reajuste de custo e comparação com mês fora do contexto). Os 22 casos anteriores foram mantidos.

### Corrigido

- Celular: 14 telas com tabela faziam a página inteira rolar para o lado (o navegador reduzia o zoom). As áreas de rolagem das tabelas agora contêm todo o conteúdo.
- Teste de integração do perfil Vendedor podia falhar por acaso quando um identificador aleatório continha "350" ou "365".

## [0.12.1] - 2026-12-16 (somente homologação)

### Verificações finais da Fase 12.1 (versão corretiva)

- **F12-R01 idempotência por modelo:** confirmado que o hash do arquivo é controlado por modelo. Abas diferentes do mesmo arquivo (Fornecedores, Baterias, Custos) podem ser importadas; repetir uma aba já importada é recusado. Novo teste de interface e testes pgTAP do cenário.
- **Prévia desatualizada:** bateria ou fornecedor inativo agora é erro na prévia, e a confirmação recusa referência que foi inativada depois da prévia (nada é gravado). Vigência sobreposta criada depois da prévia gera mensagem clara e nada é gravado.
- **Segurança:** só a gravação controlada (`confirmar_importacao`) pode marcar uma importação como confirmada; antes, a API permitia mudar o status direto. Migration `20261218120000_fase12_confirmacao_referencias_ativas.sql` (substitui a função e acrescenta um gatilho, sem alterar tabelas ou dados).
- **F12-R02 percentuais:** 5,5 (número), 5,50% (célula em %), "5,5" e "5,5%" (texto) viram a mesma fração 0,055. Número comum entre 0 e 1 (ex.: 0,055) é recusado como ambíguo, com mensagem explícita, em vez de virar 0,055%. Instrução 4a no modelo Excel (versão 2026-12-16-r2).
- **F12-R03 e F12-R04:** backlog de atualizações em lote no ROADMAP e memória dos critérios de alocação no plano de implantação. Nada implementado.
- **IA:** um caso novo de avaliação real (TIR anual como complementar), além dos 21 da Fase 11, que foram preservados.

## [0.12.0] - 2026-12-16 (somente homologação)

### Fase 12.1: preparação para implantação empresarial

- **Ajustes da Fase 11:** limitações da TIR documentadas e "use o VPL" quando a TIR não é confiável (F11-R01); taxas anuais apresentadas só como complementares, "não é previsão" (F11-R02); testes específicos da recaída do Payback (F11-R03); contagem real dos testes de interface (F11-R04); revisão das migrations pendentes desde a v0.5.0 (F11-R05); roteiro de validação do PO (F11-R06).
- **Modelo Excel único** (Administração > Importação > Baixar modelo): abas Instruções e Campos, 9 abas importáveis e 5 só de coleta, exemplos fictícios identificados, sem macros.
- **Central de importação** (`/administracao/importacao`): validação da estrutura e de cada linha no servidor, prévia sem gravação, novos x existentes x erros, duplicidades no arquivo, confirmação explícita, gravação transacional, auditoria e histórico.
- **Segurança:** só Administrador e Gestor; só `.xlsx` até 2 MB e 1.000 linhas; macros, DOCTYPE e fórmulas recusados; proteção contra arquivo-bomba; idempotência por hash do arquivo e por chave natural; vigências nunca sobrescritas.
- **Banco:** migration aditiva `20261218100000_fase12_central_importacao.sql` (tabela `importacoes`, coluna opcional `importacao_id` em 9 cadastros, função `confirmar_importacao`) com RLS e 14 testes pgTAP.
- **Dependências:** `fflate` 0.8.4 e `fast-xml-parser` 5.12.1 (exceljs descartado por vulnerabilidades).
- **Documentação:** plano de implantação, inventário de dados, guias de coleta e de importação, checklists contábil e de homologação, plano de migração da produção, segurança da IA com dados reais.
- Produção continua na v0.5.0. Fases 12.2 a 12.5 não iniciadas. Nenhum dado real usado.

## [0.11.0] - 2026-12-16 (somente homologação)

### Fase 11: rentabilidade, ROI e investimentos

- **Ajustes da Fase 10:** cadastro de projeções dentro da DRE (criar, editar, duplicar, arquivar; gravação transacional de cabeçalho, produtos e modalidades) (F10-R01); comportamento das despesas nas simulações e modalidades somando 100% (F10-R02); DRE fecha ao centavo, linhas arredondadas antes dos subtotais (F10-R03, DRE 1.1.0); grau de alavancagem operacional na sensibilidade (F10-R04); evolução dos custos movida para Histórico de custos (F10-R05); testes pgTAP isolados dos dados de demonstração (F10-R06).
- **Rentabilidade** (`/inteligencia/rentabilidade`): capital operacional informado (por componente ou consolidado, médio ou posição de referência), margem operacional, giro do capital e retorno operacional sobre o capital, ligado à DRE do mesmo mês.
- **ROI e investimentos** (`/inteligencia/investimentos`): projetos com fluxo constante ou variável, ROI, payback simples, interpolado e descontado, VPL, TIR com tratamento de múltiplas raízes, comparação sem vencedor automático e sensibilidade sem gravação.
- **Analista IA:** contextos de rentabilidade e investimentos, perguntas rápidas próprias, prompt `analista-financeiro-v1.3.0` e 7 casos novos de avaliação real.
- **Banco:** migrations aditivas `20261217100000_fase11_projecoes_transacionais.sql` e `20261217120000_fase11_capital_e_investimentos.sql` com RLS, auditoria e testes pgTAP.
- **Testes:** cenários obrigatórios calculados à parte, regressão das Fases 00 a 10 e testes de interface das telas novas. Um teste de interface de tributos deixava uma alíquota vigente que alterava a DRE; passou a encerrar a vigência.
- Produção continua na v0.5.0. Fase 12 não iniciada.

## [0.10.0] - 2026-12-16 (somente homologação)

### Fase 10: DRE gerencial e inteligência de lucratividade

- **Custo efetivo de aquisição:** componentes opcionais (mercadoria, frete, seguro, tributos não recuperáveis, outras despesas, desconto, bonificação, créditos); o servidor soma e o banco confere. Custos consolidados continuam valendo.
- **Despesas variáveis em reais por unidade:** nova seção em Despesas variáveis; somam-se ao custo na precificação (motor 1.7.0). Sem elas, os cenários da v0.9.0 não mudam.
- **DRE gerencial projetada** (`/inteligencia/dre`): modo agregado e modo por composição de vendas, % do faturamento e da receita líquida, origem e qualidade de cada linha, margem global, resultado operacional, ponto de equilíbrio mensal e margem de segurança.
- **Simulador de resultado empresarial**, **análise de sensibilidade** (8 cenários) e **evolução registrada dos custos**.
- **Analista IA:** contexto da DRE, perguntas rápidas próprias, prompt `analista-financeiro-v1.2.0` e 6 casos novos de avaliação real.
- **Banco:** migration aditiva `20261216100000_fase10_custo_efetivo_e_projecoes.sql` com RLS, auditoria e 20 testes pgTAP.
- **Testes:** cenário obrigatório 200 mil e casos-limite no motor, validação do cadastro, contexto da IA e 8 testes de interface.
- Produção continua na v0.5.0. Fase 11 não iniciada.

### Encerramento do MVP demonstrável (15/12/2026)

- Registro do encerramento do MVP v0.9.0 no roadmap e no README. Pré-release v0.9.0 marcada no commit `e3f2716` (homologação). Produção continua na v0.5.0, sem IA. Fases 10 a 12 seguem planejadas, sem início automático.

## [0.9.0] - 2026-12-15 (candidata ao MVP, somente homologação)

### Fase 09: homologação final do MVP

- **Validação de evidências (F08-R01):** hipóteses, pendências e alertas ganham ids citáveis (`hipotese.N`, `pendencia.N`, `alerta.N`); fatos e estimativas sem indicador oficial, ou que falam de um produto citando indicadores de outro, saem das constatações e aparecem em "Afirmações não validadas"; riscos e recomendações mostram se estão fundamentados em indicadores, condicionados a hipótese ou pendência, ou sem fundamento; cada número precisa vir das evidências citadas pelo próprio item e, se não vier, é trocado por "[valor não confirmado]". Prompt `analista-financeiro-v1.1.0`.
- **Processamento (F08-R04):** a tela mostra o tempo decorrido e a etapa da análise; continuam o bloqueio de pedidos duplicados, o timeout e as mensagens de indisponibilidade.
- **Testes:** 10 testes novos de validação, 1 teste de interface da verificação e roteiro de homologação funcional com 18 fluxos (Administrador e Gestor), com capturas em `docs/evidencias/fase-09`.
- **Documentação:** README de portfólio, `docs/DEMO_SCRIPT.md`, `docs/GUIA_TECNICO_PRODUCT_OWNER.md` e controle de consumo em `docs/OPENAI.md`.
- Nenhuma migration. Produção continua na v0.5.0, sem IA.

### Realinhamento da inteligência financeira (15/12/2026)

- Taxas de recebimento deixam de ser item próprio no menu e passam à tela **Despesas variáveis**, em duas seções: operacionais (comissão, garantia) e financeiras (taxas por modalidade de recebimento). Mesmas tabelas, vigências, qualidade e cálculos; o endereço antigo redireciona para a seção financeira.
- Memória de cálculo: "Despesas variáveis operacionais" (V) e "Taxa de recebimento (despesa variável financeira)" (G).
- Roadmap: Fases 10 (DRE gerencial e lucratividade), 11 (rentabilidade e investimentos) e 12 (implantação com dados reais), Product Backlog P0/P1/P2 e fórmulas planejadas (nada implementado). Nenhuma migration.

## [0.6.0] - 2026-12-15

### Fase 08: analista financeiro com IA (publicada só em homologação)

- Módulo `src/modules/ia`: OpenAI Responses API com Structured Outputs (SDK oficial `openai` 7.74.1), resposta validada com Zod, prompt versionado `analista-financeiro-v1.0.0`, modelo configurável (`gpt-6.1-terra` com raciocínio `low`).
- Contexto montado no servidor a partir do `DashboardConsolidado` e da análise de precificação/simulação, com evidências de id estável. O navegador envia só filtros.
- Validação das referências (ids e produtos inexistentes descartados) e aviso para números que não vieram do motor.
- Botões "Analisar com IA" (dashboard), "Analisar este produto com IA" (precificação) e "Interpretar esta simulação com IA" (simulador). Tela Analista IA ativada com contexto, 8 perguntas rápidas e pergunta personalizada.
- Segurança e consumo: só Administrador e Gestor, pergunta até 500 caracteres, uma análise por vez, limites por hora e por dia, tempo-limite, sem novas tentativas automáticas, `store: false`, IA recusada em produção sem `AI_PRODUCAO_AUTORIZADA`.
- Testes com mocks no CI; avaliação real com 8 casos em workflow manual (`Avaliacao do analista de IA`, ambiente staging).
- Documentação: `docs/OPENAI.md` e ADR 0012. Nenhuma migration nova.

### Correção

- Deploy de produção: o bloqueio de migrations sensíveis passa a parar o deploy de fato (`pipefail`). Antes, o `| tee` mascarava o código de saída e o passo só avisava.

## [0.5.0] - 2026-12-15

Publica em produção as Fases 05, 06, 06.1, 06.2 e 07, com três migrations aditivas.

### Fase 07: dashboard de inteligência financeira (versão 0.5.0, publicada só em homologação)

- Motor 1.6.0: `montarPainel` e `ordenarRanking` (agregações com Decimal.js, médias aritméticas simples, sem ponderação por vendas).
- Dashboard: filtros (data, modalidade de recebimento, base de custo, categoria, fornecedor), 6 cards, 4 gráficos (Recharts), ranking de atenção financeira com 4 ordenações e atalho para a precificação, central de riscos com alertas determinísticos.
- Estrutura consolidada do dashboard (texto decimal, sem perda) preparada para o analista de IA da Fase 08. Nenhuma integração com IA.
- Refinamentos da Fase 06: redução da contribuição explicada como variação percentual da margem unitária em reais (não pontos percentuais); diferenças entre modalidades em cor neutra; simulador prioriza taxas com o mesmo preço e deixa a tabela por modalidade em seção expansível; nomes das modalidades de demonstração com acento (por nova vigência, sem sobrescrever edições do usuário).
- Correção: a página não estoura mais a largura no celular (grades com colunas `minmax(0, 1fr)`).
- Dependências: `recharts` 3.11.3 e `react-is`. Nenhuma migration nova.
- Encerramento da Fase 07 (15/12/2026):
  - Faixa "Premissas financeiras" abaixo dos filtros: despesas fixas atribuídas às baterias, faturamento previsto, rateio estimado e margem operacional desejada, sempre da data de referência (data sem parâmetros mostra "Pendente", sem usar valores atuais).
  - Gráfico de margem: verde só para quem atinge a meta; contribuição positiva abaixo da meta em cinza neutro (contribuição positiva não é lucro), com legenda.
  - Sem cards duplicados: cadastros e qualidade dos dados ficam na seção expansível "Parâmetros e qualidade dos dados"; "Próximas entregas" saiu da interface (segue no ROADMAP).
  - Bateria usada fora da tabela de qualidade do dashboard e do resultado estruturado, exceto a limitação de que seus efeitos econômicos ainda precisam ser validados. Tabelas, funções e testes internos preservados.
  - `DashboardConsolidado` ganhou `premissas` e `avisosInterpretacao` (dados fictícios, simulação, médias simples não ponderadas, sem faturamento realizado, sem lucro líquido, reajuste médio não é aumento uniforme, resultado operacional estimado, bateria usada não validada).

### Precificação por modalidade de recebimento (versão 0.4.0, publicada só em homologação)

- Motor 1.5.0: `precificarPorModalidade`. Para cada modalidade vigente, limite de cobertura dos custos variáveis, equilíbrio operacional estimado e preço-alvo (todos para cima ao centavo), com a diferença do preço-alvo para a referência. Custo, tributos, despesas, rateio e meta iguais em todas as linhas.
- Precificação: nova seção "Precificação por modalidade de recebimento"; reajuste necessário virou cartão principal; diferença % sobre o preço-alvo foi para a memória de cálculo; "Três referências para a tomada de decisão financeira".
- Simulador financeiro em três análises: impacto do desconto (mesma modalidade), preço por modalidade (mesma meta) e preço uniforme (mesmo preço, só a taxa muda).
- Alertas de classificação e de sinal da contribuição unificados em um só aviso.
- Coluna "Situação" da comparação de cenários não corta mais o texto.
- "Condições de pagamento" passa a se chamar **Taxas de recebimento** na interface (tabela e rota preservadas).
- Regras confirmadas: compras por boleto sem encargo presumido; taxas de cartão incidem sobre a venda, nunca sobre o custo.
- Nenhuma migration nova.

### Realinhamento estratégico do produto (versão 0.4.0, publicada só em homologação)

- Menu reorganizado em Visão gerencial, Inteligência financeira, Produtos e custos, Configurações financeiras e Administração.
- "Simulador comercial" passa a ser **Simulador financeiro**, focado em preço, desconto, condição de pagamento, margem de contribuição, resultado operacional estimado, redução da contribuição e volume adicional. Saíram do fluxo principal a autorização de venda e o comparativo da bateria usada.
- "Política de preços" passa a ser **Metas de rentabilidade** (rota `/configuracoes/metas-rentabilidade`; a antiga redireciona). O limite de desconto do Vendedor continua no banco, oculto da listagem.
- Motor 1.4.0: **reajuste necessário para atingir o preço-alvo** e classificação **contribuição nula** (MC = 0), separada da negativa.
- Precificação mostra três preços de referência: limite de cobertura dos custos variáveis, preço de equilíbrio operacional estimado e preço-alvo. O markup divisor foi para a memória de cálculo.
- Bateria usada e visão do Vendedor marcadas como funcionalidades futuras, sem excluir dados, tabelas, migrations, testes nem permissões.
- Nenhuma migration nova.

### Fase 06: precificação e simulador comercial (versão 0.4.0, publicada só em homologação)

- Tela **Precificação** (Gestor e Administrador): seleção de bateria, data, base de custo e condição de pagamento; identificação do produto; composição financeira com qualidade por item; cartões de preço atual, preço-alvo, margem de contribuição e markup; indicadores no preço de tabela e no preço-alvo lado a lado; classificação do preço; preços de equilíbrio; informações faltantes; memória de cálculo gerada pelo motor; resultado estruturado para o futuro analista de IA.
- Tela **Simulador comercial** (Gestor e Administrador): atalhos de 0%, 7% e 10%, desconto personalizado ou preço negociado (desconto equivalente calculado pelo motor), devolução da bateria usada, comparação de cenários, comparação de condições de pagamento e cenários com e sem devolução. O preço cadastrado nunca é alterado.
- **Visão do Vendedor** (consulta de preço) alimentada só pela projeção comercial do banco: preço, desconto, adicional, total e indicação "dentro da política demonstrativa", "necessária autorização do gestor" ou "dados insuficientes".
- Motor 1.3.0: `analisarPreco`, `classificarPreco`, `descontoEquivalente`, `compararCondicoes`, `percentualVariavelDe`, `juntarQualidade`, `simularVendaVendedor`; `simularDesconto` passa a devolver margem de tabela, redução da contribuição, despesas variáveis em reais e resultado operacional estimado.
- Migration `20261214200000_projecao_comercial_vendedor.sql` (funções `comercial_*`) e ADR 0011.
- F05-R02: migration `20261214180000_prontidao_menor_privilegio.sql` e 12 testes pgTAP da função de prontidão.
- F05-R03: `lerNumeroBR` com convenção brasileira estrita e 15 testes unitários.
- F05-R04: script `scripts/testes/testar-idempotencia-demo.sh` no CI prova que recarregar a demonstração não duplica, não sobrescreve e não reativa registros.

### Fase 05: cadastros, custos e parâmetros financeiros (versão 0.3.0, publicada só em homologação)

- Login e logout com Supabase Auth, sessão renovada pelo `proxy.ts`, rotas protegidas e perfil conferido no servidor. Usuário inativo ou sem perfil não entra.
- Interface com menu lateral, cabeçalho com perfil, ambiente e versão, e aviso permanente de dados fictícios. Telas futuras aparecem como "em desenvolvimento".
- Cadastros de baterias, preços de tabela, fornecedores, histórico de custos (aquisição e reposição separados), tributos, despesas variáveis, despesas fixas, faturamento previsto, condições de pagamento, categorias e regras da bateria usada e política de preços.
- Migration `20261213220000_cadastros_e_parametros.sql`: 13 tabelas com RLS, auditoria, vigência sem sobreposição e custos imutáveis. 33 testes pgTAP novos (51 no total).
- REV-04: números do banco chegam ao motor como texto, sem passar por `number`. Testes de integração contra o Supabase local.
- REV-05: `/api/ready` consulta o banco financeiro com a chave publicável; o healthcheck do deploy confere banco e versão.
- REV-06: regras da bateria usada por categoria, com teste de transações concorrentes.
- Item 13 da auditoria: preço mínimo do Vendedor arredondado para cima (motor 1.2.1).
- Carga de demonstração idempotente, recusada fora de local e homologação.
- 13 testes de interface (Playwright) e capturas em `docs/evidencias/fase-05/`.

### Encerramento da auditoria (REV-01 a REV-03)

- REV-01: rateio pelo faturamento previsto sai no máximo como "estimada", mesmo com dados confirmados.
- REV-02: qualidade padronizada (`Qualidade`) em `calcularPrecos`, `simularDesconto` e `simularBateriaUsada`, com qualidade por indicador. Dado ausente bloqueia só o que depende dele. Campo omitido e campo pendente contam igual no pior status. `simularDesconto` e `simularBateriaUsada` recebem os dados financeiros como `Dado` (com status), não mais como texto solto.
- REV-03: desconto que leva o valor cobrado a R$ 0,00 é recusado (`PRECO_COBRADO_INVALIDO`); limite do Vendedor conferido sobre o valor cobrado; `descontoEfetivo` no resultado.
- Motor na versão 1.2.0. 22 testes novos (130 no total).
- REV-04 a REV-06 registrados como critérios obrigatórios da Fase 05; decisões H-01, H-02, H-04 e H-07 registradas.

### Alterado

- H-02 validada pelo proprietário: desconto só na bateria nova, adicional sem desconto. O motor passa a listar a regra em `regrasAplicadas`, não mais como hipótese.
- H-01 confirmada verbalmente pelo proprietário (recebimento do cartão no dia seguinte, sem antecipação); falta o documento.

## [0.2.0] - 2026-12-12

Fases 04 e 04.1: motor financeiro e correções da auditoria. Publicada em produção em 12/12/2026 (commit `3a10708`).

### Fase 04.1: auditoria técnica e financeira

Corrigido:

- AUD-01: variáveis `NEXT_PUBLIC_*` passadas ao build Docker como `ARG`; `scripts/verificar-bundle.sh` falha o build se achar chave secreta no resultado.
- AUD-02: deploy de produção só a partir da `main` (job `guarda` também no disparo manual); homologação só a partir da `develop`.
- AUD-03: `/api/health` (vivacidade) separado de `/api/ready` (prontidão, com teste do Supabase e tempo-limite de 3 s). A IA não afeta a prontidão.
- AUD-04: motor recusa NaN, Infinity, `number`, datas inexistentes, despesas negativas e percentuais fora da faixa; limite de desconto ausente bloqueia o Vendedor; arredondamento comercial para cima nos preços mínimos.
- AUD-05: `validadeMatematica` separada de `usoEmpresarial`; preço com dado estimado ou fictício nunca sai como definitivo.
- AUD-07: variáveis opcionais vazias contam como ausentes.
- AUD-08: proteção do último administrador cobre exclusão (inclusive em cascata), `truncate` e concorrência (migration nova); aplicação deixa de exigir `SUPABASE_SECRET_KEY`.
- AUD-09: RN-P01 e outras regras não validadas registradas como hipóteses H-01 a H-08; README, ROADMAP e página inicial atualizados.
- AUD-10: verificador de migrations ampliado; comentário não autoriza mais migration destrutiva (exige confirmação no disparo manual); CI impede alterar migration já versionada.

Adicionado:

- AUD-06: simulação da bateria usada (adicional sem devolução, benefício líquido, margem com e sem devolução).

### Adicionado (Fase 04)

- Versão da aplicação lida do `package.json` e exibida em `/api/health` e `/api/ready`.

- Motor financeiro em `src/modules/pricing-engine` com Decimal.js: preços de equilíbrio, preço-alvo, markup, margens, desconto, ponto de equilíbrio, rateio, vigências, qualidade dos dados e memória de cálculo.
- 38 testes do motor cobrindo os casos CT-01 a CT-22.
- Regra de lint que mantém o motor sem banco, rede, tela ou variáveis de ambiente.

## [0.1.0] - 2026-12-12

Fase 03: repositório, ambientes, CI/CD e base do banco. Primeira versão em produção.

### Adicionado

- Projeto Next.js 16 com TypeScript, Tailwind e saída `standalone` para Docker.
- Validação das variáveis de ambiente com Zod (`src/lib/env.ts`) e 5 testes.
- Endpoint `/api/health` que informa ambiente, versão e configuração pendente (na Fase 04.1 dividido em `/api/health` e `/api/ready`).
- Clientes Supabase para servidor e navegador com chave publicável.
- Migration `perfis_e_auditoria`: perfis (admin, gestor, vendedor), RLS, proteção do último administrador e log de auditoria imutável.
- 12 testes pgTAP das políticas de acesso.
- Workflows do GitHub Actions: CI, deploy de homologação e deploy de produção com aprovação.
- Dockerfile multi-estágio e `railway.json`.
- Documentação de negócio, regras, metodologia financeira, dicionário de dados, arquitetura, segurança, roadmap, ADRs, runbook e guia de configuração.

### Alterado

- Deploy na Railway passa a usar token de conta (`RAILWAY_API_TOKEN`) com `--project`, porque o token de projeto exige plano pago.
- Guia de configuração da Railway reescrito com o caminho validado na prática.

[Não publicado]: https://github.com/ruanbuchard/popo-pricing-intelligence/compare/v0.2.0...develop
[0.2.0]: https://github.com/ruanbuchard/popo-pricing-intelligence/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/ruanbuchard/popo-pricing-intelligence/releases/tag/v0.1.0
