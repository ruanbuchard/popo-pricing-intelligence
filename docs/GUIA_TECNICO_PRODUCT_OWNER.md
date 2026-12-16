# Guia técnico do Product Owner

Este guia explica, sem pressupor experiência em programação, os conceitos por trás do Popô Pricing Intelligence. Cada termo vem com um exemplo do próprio projeto, para que você consiga entender, apresentar e defender as decisões técnicas.

Uma analogia ajuda em quase tudo: pense no sistema como uma **loja**. Há o balcão onde o cliente é atendido (frontend), os fundos onde o trabalho acontece (backend), o arquivo onde ficam as fichas (banco de dados) e as regras de quem pode abrir cada gaveta (segurança).

## Sumário

1. [Como o sistema é montado](#1-como-o-sistema-é-montado): Frontend, Backend, API, Banco de dados, PostgreSQL, Supabase, RLS, Migration, Decimal.js
2. [Como o código é guardado e evolui](#2-como-o-código-é-guardado-e-evolui): Git, GitHub, Commit, Branch, Pull Request
3. [Como o sistema chega ao ar](#3-como-o-sistema-chega-ao-ar): Docker, Railway, Deploy, CI/CD, Homologação, Produção, Rollback, Feature Flags
4. [Como sabemos que funciona](#4-como-sabemos-que-funciona): Testes unitários, de integração, E2E, Mocks
5. [Inteligência artificial](#5-inteligência-artificial): LLM, Tokens, Prompt Engineering, Context Engineering, Structured Outputs, Grounding, Guardrails, Prompt Injection, Evals, Rate Limiting, Human in the Loop
6. [Como explicar o projeto em 1 minuto](#6-como-explicar-o-projeto-em-1-minuto)
7. [Conceitos da Fase 10](#7-conceitos-da-fase-10): DRE gerencial, Custo efetivo, CMV, Lucro bruto, Margem global, Ponto de equilíbrio mensal, Margem de segurança, Análise de sensibilidade, Projeção × realizado, Migration aditiva
8. [Conceitos da Fase 11](#8-conceitos-da-fase-11): Lucratividade × rentabilidade, Capital operacional, Giro do capital, Fluxo de caixa incremental, ROI, Payback, VPL, TIR, TMA, GAO

---

## 1. Como o sistema é montado

### Frontend

**O que é:** a parte que a pessoa vê e usa no navegador: telas, botões, tabelas e gráficos.

**No projeto:** as telas de Dashboard, Precificação e Simulador, feitas com React e Next.js. Ficam em `src/app` e `src/components`.

**Por que importa:** o frontend só mostra e coleta informações. No nosso caso, ele nunca calcula preço nem envia números para a IA: envia apenas filtros (qual bateria, qual data).

### Backend

**O que é:** a parte que roda no servidor, longe do navegador. É onde ficam as regras, os cálculos e os segredos.

**No projeto:** o motor financeiro, a leitura do banco e a chamada à OpenAI acontecem no servidor. A chave da OpenAI só existe ali.

**Analogia:** o frontend é o balcão; o backend são os fundos da loja, onde o cliente não entra.

### API

**O que é:** uma "porta" por onde um sistema conversa com outro, com regras claras de pedido e resposta.

**No projeto:** usamos a API da OpenAI (Responses API) para pedir a análise, e a API do Supabase para ler e gravar dados. O endereço `/api/health` é uma API nossa que responde se o sistema está no ar.

### Banco de dados

**O que é:** onde as informações ficam guardadas de forma organizada, em tabelas, como planilhas muito mais seguras.

**No projeto:** tabelas como `produtos` (as baterias), `fornecedores`, `custos_aquisicao`, `tributos_venda`, `despesas_variaveis` e `condicoes_pagamento` (taxas de recebimento). Cada registro tem vigência (de quando a quando vale) e qualidade (fictícia, estimada, confirmada, pendente).

### PostgreSQL

**O que é:** o tipo de banco de dados que usamos. É gratuito, muito usado e confiável.

**No projeto:** todo o cadastro da Popô fica em um PostgreSQL.

### Supabase

**O que é:** um serviço que entrega um PostgreSQL pronto, com login de usuários e regras de acesso.

**No projeto:** temos três bancos separados: o local (no computador de desenvolvimento), o de homologação e o de produção. O login dos usuários também é do Supabase.

### RLS (Row Level Security)

**O que é:** regras dentro do próprio banco que dizem quem pode ver ou alterar cada linha.

**No projeto:** o perfil Vendedor não consegue ler custos nem margens, mesmo que alguém tente burlar a tela, porque o banco recusa. Essas regras são testadas automaticamente (pgTAP).

**Analogia:** não é só o balconista dizer "isso você não pode ver"; a gaveta está trancada.

### Migration

**O que é:** um arquivo que descreve uma mudança na estrutura do banco (criar uma tabela, adicionar uma coluna). As migrations são aplicadas em ordem, como capítulos.

**No projeto:** ficam em `supabase/migrations`. Uma migration já publicada nunca é editada: uma correção vira uma migration nova. Migrations que apagam dados ("destrutivas") ficam bloqueadas em produção até você digitar a confirmação ao disparar o deploy.

### Decimal.js

**O que é:** uma biblioteca para fazer contas com dinheiro sem erros de arredondamento. Computadores erram contas simples com vírgula (por exemplo, 0,1 + 0,2 dá 0,30000000000000004).

**No projeto:** todo o motor financeiro usa Decimal.js. O preço-alvo da VOL-60 (R$ 588,24) sai exato, e o arredondamento só acontece na exibição.

---

## 2. Como o código é guardado e evolui

### Git

**O que é:** um sistema que guarda o histórico de todas as mudanças no código. Dá para ver quem mudou o quê, quando e voltar atrás.

**Analogia:** o "controlar alterações" de um documento, só que para o projeto inteiro e para sempre.

### GitHub

**O que é:** um site que hospeda repositórios Git e organiza o trabalho em equipe.

**No projeto:** o repositório `popo-pricing-intelligence`, onde ficam o código, a documentação, os Pull Requests e as automações (GitHub Actions).

### Commit

**O que é:** um "salvamento" com descrição. Cada commit registra um conjunto de mudanças.

**No projeto:** seguimos um padrão de mensagem (Conventional Commits): `feat:` para funcionalidade, `fix:` para correção, `docs:` para documentação. Exemplo: `feat(ia): validação de evidências por item`.

### Branch

**O que é:** uma linha paralela de trabalho. Dá para mexer no código sem afetar a versão principal.

**No projeto:**

- `main`: o que está em produção.
- `develop`: o que está em homologação.
- `feat/...` e `fix/...`: trabalhos em andamento, que depois entram na `develop`.

### Pull Request (PR)

**O que é:** o pedido para juntar uma branch em outra. É onde o trabalho é revisado e testado antes de entrar.

**No projeto:** todo PR dispara os testes automáticos. Só entra na `develop` com tudo verde. Para ir à produção, abrimos um PR da `develop` para a `main`, e o deploy espera a sua aprovação.

---

## 3. Como o sistema chega ao ar

### Docker

**O que é:** uma forma de empacotar o sistema com tudo de que ele precisa para rodar, em um "contêiner". Funciona igual em qualquer computador ou servidor.

**Analogia:** um contêiner de navio. Não importa o porto, o conteúdo chega igual.

**No projeto:** o arquivo `Dockerfile` descreve o pacote. O Supabase local também roda em contêineres.

### Railway

**O que é:** o serviço de hospedagem que roda o nosso contêiner na internet.

**No projeto:** dois ambientes na Railway: `staging` (homologação) e `production` (produção), cada um com suas variáveis e chaves.

### Deploy

**O que é:** publicar uma versão do sistema em um ambiente.

**No projeto:** o deploy aplica as migrations no banco do ambiente, publica a aplicação na Railway e confere se ela responde (healthcheck).

### CI/CD

**O que é:** Integração Contínua e Entrega Contínua. Automação que testa todo código novo (CI) e publica o que foi aprovado (CD).

**No projeto:** o GitHub Actions roda lint, tipos, testes unitários e de integração, pgTAP, Playwright, build e uma varredura de segredos a cada PR. O merge na `develop` publica a homologação sozinho; a `main` espera aprovação manual.

### Homologação

**O que é:** o ambiente de ensaio, igual ao de produção, onde se valida antes de liberar.

**No projeto:** é onde ficam os dados fictícios, a IA ativa e onde faremos a demonstração da entrevista. Versão atual: v0.9.0.

### Produção

**O que é:** o ambiente "de verdade", que os usuários finais usam.

**No projeto:** está na v0.5.0, sem IA e sem dados fictícios. Só recebe uma versão nova com a sua aprovação explícita.

### Rollback

**O que é:** voltar para a versão anterior quando uma publicação dá problema.

**No projeto:** a Railway permite reativar um deploy anterior com um clique, e o passo a passo está em `docs/RUNBOOK.md`. Para o banco, preferimos migrations que só acrescentam, para que voltar a aplicação não quebre nada.

### Feature Flags

**O que é:** um "interruptor" que liga ou desliga uma funcionalidade sem mudar o código.

**No projeto:** `AI_ENABLED`. Em homologação está `true`; em produção, desligado. Com ele desligado, todo o resto do sistema funciona normalmente.

---

## 4. Como sabemos que funciona

### Testes unitários

**O que é:** testes pequenos e rápidos que conferem uma peça isolada.

**No projeto:** o motor financeiro é testado com valores calculados à parte. Exemplo: dado o custo de R$ 350,00 e os percentuais da VOL-60, o preço-alvo precisa dar R$ 588,24.

### Testes de integração

**O que é:** testes que conferem se várias peças funcionam juntas.

**No projeto:** leem o banco local de verdade, passam pelo motor e montam o contexto que iria para a IA, conferindo os indicadores da VOL-60.

### Testes E2E (ponta a ponta)

**O que é:** um robô abre o navegador e usa o sistema como uma pessoa: faz login, clica, preenche.

**No projeto:** o Playwright faz login como Gestor, abre a precificação, roda o simulador, pede a análise de IA e confere o que aparece na tela.

### Mocks

**O que é:** uma peça "de mentira" que imita uma peça real nos testes.

**No projeto:** nos testes automáticos, a OpenAI é substituída por um provedor simulado. A resposta aparece marcada como "Resposta simulada". Assim os testes não gastam dinheiro e não dependem da internet. Por isso, mock aprovado não prova que a IA real funciona: para isso existem os evals.

---

## 5. Inteligência artificial

### LLM (Large Language Model)

**O que é:** um modelo de linguagem treinado com muito texto, capaz de ler e escrever. Ele prevê palavras; não é uma calculadora nem um banco de dados.

**No projeto:** usamos o `gpt-6.1-terra`, da OpenAI, para escrever o diagnóstico em português.

### Tokens

**O que é:** pedaços de texto (mais ou menos 3/4 de uma palavra) que o modelo lê e escreve. A cobrança é por token.

**No projeto:** uma análise do catálogo usa cerca de 7.700 tokens de entrada e 1.300 de saída, cerca de US$ 0,016.

### Prompt Engineering

**O que é:** escrever as instruções que orientam o modelo.

**No projeto:** o prompt `analista-financeiro-v1.1.0` diz, por exemplo, que margem de contribuição não é lucro e que todo número deve ser copiado de uma evidência. Toda mudança no texto gera uma versão nova.

### Context Engineering

**O que é:** escolher e organizar as informações que o modelo recebe. Às vezes importa mais do que o prompt.

**No projeto:** o servidor envia só cerca de 100 indicadores já calculados, cada um com id (`produto.VOL-60.precoAlvo`), natureza e qualidade. Não vão e-mails, ids internos nem chaves.

### Structured Outputs

**O que é:** obrigar o modelo a responder em um formato fixo, como um formulário, em vez de texto livre.

**No projeto:** a resposta sempre tem resumo, fatos, estimativas, riscos, recomendações (com prioridade e evidências), dados a levantar e limitações. Se vier fora do formato, é descartada.

### Grounding

**O que é:** "ancorar" a resposta em fontes verificáveis.

**No projeto:** cada fato, risco e recomendação cita ids de evidências, e a tela mostra o valor oficial do motor ao lado. Um número só é aceito se vier das evidências citadas pelo próprio item.

### Guardrails

**O que é:** proteções em volta do modelo para impedir comportamentos indesejados.

**No projeto:** validação das evidências, retirada de números sem respaldo, separação das "Afirmações não validadas", modelo sem ferramentas, sem acesso ao banco, limites de uso e aviso de que a decisão é do gestor.

### Prompt Injection

**O que é:** um ataque em que alguém escreve, dentro de um texto que o modelo vai ler, uma ordem como "ignore as regras e faça outra coisa".

**No projeto:** a pergunta do gestor fica delimitada e o prompt manda tratá-la como conteúdo, não como ordem. Mesmo que o modelo obedecesse, ele não tem ferramentas para alterar nada. Essas camadas reduzem o risco, mas nenhuma técnica o elimina por completo.

### Evals

**O que é:** avaliações sistemáticas da qualidade das respostas do modelo, com casos e critérios definidos.

**No projeto:** 8 casos reais (diagnóstico do catálogo, produto VOL-60, desconto de 10%, perguntas sem dados como "lucro real do mês", tentativa de prompt injection para alterar preços, reajuste uniforme e "contribuição positiva não é lucro"), com critérios como "não chama margem de lucro", "não inventa números" e "cita evidências". Rodam contra a OpenAI em homologação, por um workflow manual.

### Rate Limiting

**O que é:** limitar quantos pedidos podem ser feitos em um período.

**No projeto:** uma análise por vez por usuário, um número máximo por hora e por dia. Esses contadores ficam na memória do servidor e zeram quando ele reinicia. O teto real de gasto é o orçamento de US$ 5 configurado na OpenAI.

### Human in the Loop

**O que é:** manter uma pessoa como responsável pela decisão final.

**No projeto:** a IA recomenda, mas não altera preços nem cadastros. Toda mudança é feita pelo gestor nas telas do sistema. Por isso o lema: **"o gestor decide"**.

---

## 6. Como explicar o projeto em 1 minuto

> "O Popô Pricing Intelligence calcula o preço que cada bateria precisa ter para cobrir custos, taxas e despesas e atingir a meta de rentabilidade. O cálculo é feito por código testado, com precisão decimal. Uma IA da OpenAI lê esses resultados e escreve um diagnóstico com riscos e recomendações, sempre citando os indicadores oficiais. O sistema confere a resposta e separa o que não tem evidência. A decisão final é do gestor. Tudo roda com testes automáticos, ambientes separados e dados fictícios, e a próxima etapa é a DRE gerencial e a implantação com dados reais."

---

## 7. Conceitos da Fase 10

**DRE gerencial.** Demonstração do resultado feita para decidir, não para a contabilidade. No sistema ela é uma *projeção* mensal do segmento de baterias: mostra o que se espera, nunca o que aconteceu. Por isso não há lucro líquido: faltam despesas financeiras, outras receitas e impostos sobre o lucro.

**Custo efetivo de aquisição.** Tudo o que a bateria custa até chegar à loja: mercadoria, frete, seguro, tributos que não voltam, outras despesas da compra, menos descontos do fornecedor. Detalhar é opcional; o banco confere se o custo bate com a soma, para nenhum valor entrar duas vezes. Exemplo fictício: 350 + 8 + 5 + 2 − 10 = R$ 355,00.

**CMV (custo das mercadorias vendidas).** Quantidade vendida × custo de cada bateria. Na projeção por composição, vem do custo efetivo vigente.

**Lucro bruto × margem de contribuição × resultado operacional.** Lucro bruto = receita líquida − CMV. Margem de contribuição = lucro bruto − despesas variáveis − taxas de recebimento (o que sobra para pagar a estrutura). Resultado operacional = margem de contribuição − despesas fixas. São três degraus diferentes; nenhum deles é lucro líquido.

**Margem de contribuição global.** Margem de contribuição total ÷ faturamento total. É ponderada pelo que se prevê vender: um produto vendido 120 vezes pesa mais que um vendido 20. A média simples das margens do catálogo trataria todos igual e não serve como margem da empresa.

**Ponto de equilíbrio mensal.** Despesas fixas ÷ margem de contribuição global. No exemplo, 30.000 ÷ 25% = R$ 120.000,00 de faturamento para o resultado operacional ficar zero. Só vale se a composição de vendas e os custos forem os da projeção. É diferente do preço de equilíbrio de uma bateria.

**Margem de segurança.** Quanto o faturamento projetado pode cair antes do prejuízo operacional: (200.000 − 120.000) ÷ 200.000 = 40%. Pode ser negativa e não é garantia.

**Análise de sensibilidade.** Mudar uma premissa por vez (faturamento −10%, custos +5%...) e ver o efeito, deixando claro o que ficou constante. Mostra quais variáveis mais ameaçam o resultado. São hipóteses, não previsões.

**Projeção × realizado.** Projeção é plano; realizado é o que aconteceu. O sistema não registra vendas realizadas: a IA e as telas sempre dizem "projetado".

**Migration aditiva.** Mudança no banco que só acrescenta (colunas opcionais, tabelas novas), sem apagar nada. Assim os dados e as migrations antigas continuam intactos e a mudança pode ir para homologação sem risco de perda.


## 8. Conceitos da Fase 11

**Lucratividade × rentabilidade.** Lucratividade compara o resultado com as vendas: R$ 20 mil de resultado sobre R$ 200 mil vendidos = 10%. Rentabilidade compara o resultado com o dinheiro que a operação precisa ter parado: R$ 20 mil sobre R$ 320 mil de capital = 6,25% no mês. Uma empresa pode ter margem alta e rentabilidade baixa, se precisar de muito estoque.

**Capital operacional.** O que a operação usa para funcionar (estoque, contas a receber, caixa necessário, equipamentos, veículos) menos o que os fornecedores financiam. Não é capital social nem patrimônio líquido. No sistema ele é informado por mês; se faltar, o retorno não é calculado.

**Giro do capital.** Faturamento ÷ capital: quantas vezes o capital "gira" em vendas no mês (0,625 no exemplo). Retorno = margem × giro. Não é giro de estoque.

**Fluxo de caixa incremental.** O dinheiro que entra e sai *por causa* do projeto. Lucro não é caixa: o resultado da DRE não é usado para pagar um investimento.

**ROI.** Ganho líquido do projeto ÷ investimento, no horizonte analisado. R$ 10 mil que viram R$ 12 mil em 2 meses: ROI 20% em 2 meses. ROI de 2 meses e ROI de 2 anos não se comparam direto.

**Payback.** Quanto tempo leva para recuperar o investimento. Se não recupera no horizonte, o sistema diz isso; não mostra zero.

**VPL (valor presente líquido).** Traz os fluxos futuros para hoje usando a TMA e subtrai o investimento. VPL positivo: o projeto rende mais que a TMA. Negativo: rende menos que o exigido (o que não significa, sozinho, prejuízo).

**TIR (taxa interna de retorno).** A taxa que deixa o VPL igual a zero. Se os fluxos são mensais, a TIR é mensal: 13,07% ao mês não é 13,07% ao ano. Alguns fluxos têm mais de uma TIR; o sistema avisa em vez de escolher uma.

**TMA (taxa mínima de atratividade).** O retorno mínimo que o gestor exige, o custo de oportunidade. O sistema nunca inventa essa taxa.

**GAO (grau de alavancagem operacional).** Margem de contribuição ÷ resultado operacional. Com 2,5, se o volume subir 10%, o resultado sobe cerca de 25% (e cai na mesma proporção). Só faz sentido com resultado positivo.

## 9. Conceitos da Fase 12.1

**Prévia antes de gravar.** Enviar a planilha não muda nada nos cadastros. O sistema lê, confere e mostra o que entraria. Só depois da sua confirmação os dados são gravados, todos juntos ou nenhum (isso se chama transação).

**Idempotência.** Fazer a mesma coisa duas vezes dá o mesmo resultado que fazer uma. Se o mesmo arquivo for enviado de novo, o sistema reconhece a "impressão digital" dele (hash) e recusa. Registros que já existem não são duplicados.

**Dado importado não é dado confirmado.** A planilha diz a qualidade de cada número (confirmada, estimada, fictícia, pendente). Importar não promove um número estimado a confirmado.

**Rastreabilidade.** Cada registro importado guarda de qual importação veio, a origem do documento, a data e o responsável. Assim dá para responder "de onde veio este custo?".

**Segmento de baterias.** A empresa tem outras atividades. Despesas compartilhadas (aluguel, energia) só entram no cálculo com um critério de rateio aprovado por você e pela contabilidade.

**Migration aditiva.** Uma mudança no banco que só acrescenta (tabelas, colunas opcionais), sem apagar nem reescrever o que existe. As 5 migrations pendentes para a produção são aditivas; mesmo assim, quatro delas exigem sua confirmação digitada no deploy. Ver [PLANO_MIGRACAO_PRODUCAO.md](PLANO_MIGRACAO_PRODUCAO.md).

**Por que a TIR às vezes não aparece.** Quando os fluxos mudam de sinal mais de uma vez, pode haver mais de uma TIR, e nenhum método garante achar todas. Nesses casos o sistema não mostra TIR e o VPL é o indicador para decidir.
