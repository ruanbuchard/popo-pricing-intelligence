# Roteiro de demonstração (5 a 10 minutos)

Ambiente: **homologação** (v0.9.0), com dados fictícios e a OpenAI ativa. Produção fica de fora da demonstração.

Antes de começar:

- Entre como Administrador ou Gestor e deixe a data de referência em **14/12/2026**.
- Abra as abas na ordem: Dashboard, Precificação (VOL-60), Simulador (VOL-60), Analista IA.
- Rode uma análise de IA uns minutos antes, para "aquecer" o ambiente. A análise real leva de 20 a 40 segundos.
- Tenha à mão o GitHub (repositório, aba Actions e um Pull Request) para a Etapa 7.

Frase para guiar tudo: **"O código calcula. Os dados fundamentam. A inteligência artificial interpreta. O gestor decide."**

Os valores abaixo são da base fictícia de demonstração. Se alguém alterou os cadastros em homologação, os números podem mudar.

---

## Etapa 1 — Problema empresarial (1 min)

> "Em uma revenda de baterias, o preço costuma nascer do custo mais uma margem de cabeça. Ficam de fora os tributos, a comissão, a garantia, a taxa da maquininha, que muda do PIX para o crédito em 10x, e a parte das despesas fixas que cada venda precisa pagar. Resultado: o dono não sabe quais produtos dão resultado, quanto reajustar, nem quanto custa um desconto."

## Etapa 2 — Solução (30 s)

> "O Popô Pricing Intelligence calcula, para cada bateria, o preço que cobre os custos e o preço que atinge a meta, mostra a qualidade de cada dado e usa IA só para interpretar os resultados. Tudo aqui é fictício: nenhum número representa a Popô Baterias."

Aponte o selo **Dados fictícios** no topo da tela.

## Etapa 3 — Dashboard (1 min)

Mostre:

1. Os indicadores do topo: produtos abaixo do equilíbrio e abaixo do preço-alvo, margem de contribuição média.
2. O ranking de atenção financeira e a central de riscos.
3. O **TEN-100** com dados pendentes: "Sem custo e preço, o sistema não inventa número. O produto aparece como pendente, e nada vira zero."
4. Troque a modalidade de recebimento para crédito em 10x: os indicadores mudam porque a taxa muda.

## Etapa 4 — Precificação da VOL-60 (1 min 30 s)

Selecione **VOL-60 · Voltara V60 Plus**, custo de aquisição, crédito à vista.

| Indicador | Valor (fictício) |
| --- | --- |
| Custo de aquisição | R$ 350,00 |
| Preço atual de tabela | R$ 500,00 |
| Margem de contribuição | R$ 72,50 (14,50% do preço) |
| Equilíbrio operacional estimado | R$ 503,60 |
| Preço-alvo | R$ 588,24 |
| Reajuste necessário | 17,65% |

Fala sugerida:

> "A VOL-60 paga seus custos variáveis, mas não cobre a parte estimada das despesas fixas: o preço atual está abaixo do equilíbrio operacional de R$ 503,60. Para atingir a margem desejada, precisaria de R$ 588,24, um reajuste de 17,65%."

Desça até **Precificação por modalidade de recebimento**:

> "Mesma bateria, mesmo custo, mesma meta. Só muda a taxa: no PIX o preço-alvo é R$ 564,52; no crédito em 10x, R$ 660,38."

Abra **Entenda o cálculo** para mostrar que cada número tem memória de cálculo.

## Etapa 5 — Simulador (1 min)

Abra o simulador com a VOL-60 e clique no atalho **10%**.

> "Um desconto de 10% derruba o preço para R$ 450,00. A margem de contribuição cai de R$ 72,50 para R$ 30,25, uma redução de 58,28%. Para manter a mesma contribuição total, seria preciso vender 139,67% a mais."

Aponte a diferença entre variação percentual e pontos percentuais, que a própria tela explica.

## Etapa 6 — Inteligência artificial (2 min)

Na tela **Analista IA**, escolha "Catálogo" e a pergunta rápida "Quais produtos exigem maior atenção?" (ou volte ao simulador e clique em **Interpretar esta simulação com IA**).

Enquanto processa (20 a 40 s):

> "O servidor monta um contexto com cerca de 100 indicadores que o motor já calculou. A IA recebe só esses resultados, sem acesso ao banco, sem ferramentas e sem poder alterar nada."

Com a resposta na tela, mostre:

1. O selo **Gerado por IA**, o modelo e a versão do prompt.
2. As **recomendações priorizadas**, cada uma com as evidências oficiais logo abaixo (os valores vêm do motor, não do texto da IA).
3. Os selos **Condicionada a hipótese ou pendência** e a seção **Afirmações não validadas**, quando aparecerem: "O sistema confere a resposta. O que não tem evidência não aparece como fato."
4. **Hipóteses** e **Limitações** ao final.
5. **Dados utilizados nesta análise**: indicadores enviados e tokens consumidos (cerca de 2 centavos de dólar por análise).

> "A IA não decide e não muda preços. A decisão é do gestor."

## Etapa 7 — Engenharia (1 min 30 s)

Mostre rapidamente:

- **GitHub:** branches `develop` (homologação) e `main` (produção); um Pull Request com o CI verde.
- **CI/CD:** a cada Pull Request rodam lint, tipos, testes unitários e de integração, pgTAP, Playwright, build e varredura de segredos no bundle. A `develop` publica a homologação; a `main` exige aprovação manual.
- **Supabase:** PostgreSQL com autenticação e regras de acesso por linha (RLS) para cada perfil.
- **Railway:** hospeda a aplicação em contêiner Docker, um ambiente por branch.
- **OpenAI:** só em homologação, chave com permissão mínima e limite de gasto, `store: false`.
- **Testes:** motor financeiro testado com valores calculados à parte; avaliação real da IA com 8 casos.
- **Segurança e separação de ambientes:** cada ambiente com banco e chaves próprios; produção sem IA e sem dados fictícios.

## Etapa 8 — Evolução futura (30 s)

Deixe claro o que existe e o que é plano:

| Implementado (homologação, v0.11.0) | Planejado |
| --- | --- |
| Precificação, preço por modalidade, simulador, dashboard, cadastros com vigência, analista IA | Fase 12: implantação com dados reais, validação contábil e tributária |
| DRE gerencial, lucratividade, ponto de equilíbrio, margem de segurança, GAO (Fase 10) | |
| Rentabilidade sobre o capital, ROI, payback, VPL, TIR e comparação de investimentos (Fase 11) | |

Para a demonstração estável, a referência continua sendo a pré-release v0.9.0; as Fases 10 e 11 entram como "evolução já construída em homologação".

> "A versão 1.0 só será declarada depois da implantação com dados reais."

---

## Perguntas prováveis

- **"E se a IA inventar um número?"** Cada número precisa vir das evidências citadas no próprio item; o que não vier é retirado do texto, e afirmações sem evidência aparecem separadas como não validadas. Isso reduz o risco, mas não o elimina, e por isso a decisão continua com o gestor.
- **"Por que não deixar a IA calcular?"** Modelos de linguagem não são calculadoras confiáveis. O cálculo é feito com `Decimal.js` e testado; a IA só interpreta.
- **"Quanto custa?"** Cerca de US$ 0,016 por análise do catálogo, com limite rígido de US$ 5 no projeto de homologação.
- **"Os dados são reais?"** Não. Todos são fictícios. A Fase 12 trata da implantação com dados reais.

## Plano B

- Se a OpenAI demorar ou falhar, a tela mostra a mensagem de indisponibilidade e todo o resto continua funcionando. Mostre isso como ponto positivo e use as capturas de `docs/evidencias/fase-08` e `fase-09`.
- Se a homologação estiver fora do ar, use as capturas e o repositório.

## Roteiro opcional da Fase 11 (2 min, homologação)

1. **Rentabilidade**, projeção REF-2027-01: "A empresa projeta R$ 20 mil de resultado sobre R$ 200 mil de faturamento: margem de 10%, isso é lucratividade. Com R$ 320 mil de capital operacional, o retorno é 6,25% no mês: isso é rentabilidade. Margem 10% × giro 0,625 = 6,25%."
2. **ROI e investimentos**, INV-CAMPANHA: "R$ 10 mil investidos, R$ 6 mil de fluxo em cada um dos dois meses. ROI 20% em 2 meses, payback 2 meses, VPL R$ 413,22 a 10% ao mês e TIR 13,07% ao mês."
3. **Sensibilidade**, benefícios −20%: "O ROI vira −4% e o investimento não se recupera no horizonte. Nada foi gravado."
4. **Comparação** dos três projetos: "O sistema não elege o maior ROI; ele mostra que os horizontes e as taxas são diferentes."
5. **Analista IA**: pergunta rápida "O que representa um VPL negativo?" no INV-SISTEMA.

> "O código calcula. Os dados fundamentam. A inteligência artificial interpreta. O gestor decide."
