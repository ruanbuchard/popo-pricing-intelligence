# Integração com a OpenAI (Fases 08 e 09)

O analista financeiro interpreta resultados que o motor já calculou. **O código calcula, os dados fundamentam, a IA interpreta e o gestor decide.**

## Como funciona

```
Navegador (só filtros: produto, data, base, modalidade, desconto, pergunta)
  └─ Server Function analisarComIA (src/modules/ia/acoes.ts)
       ├─ estadoIA(): ambiente, AI_ENABLED, chave e modelo
       ├─ sessão: só Administrador e Gestor
       ├─ Zod: tipo, até 10 filtros, pergunta até 500 caracteres
       ├─ limites: 1 análise por vez, N por usuário/hora, N global/dia
       ├─ carregador.ts: lê o banco com a sessão do usuário (RLS) e chama
       │    o motor (DashboardConsolidado, AnaliseProduto)
       ├─ contexto.ts: evidências com ids estáveis (ex.: produto.VOL-60.precoAlvo,
       │    dre.indicador.pontoEquilibrio, sensibilidade.fat-10.resultadoOperacional)
       ├─ provedor.ts: OpenAI Responses API + Structured Outputs (store: false)
       ├─ esquema.ts: Zod valida o JSON; limites de tamanho no servidor
       └─ validacao.ts: confere a resposta contra as evidências (ver abaixo)
```

## Validação de evidências (Fase 09, F08-R01)

| Situação na resposta | O que o servidor faz | O que a tela mostra |
| --- | --- | --- |
| Id de evidência ou produto inexistente | Descarta a referência | Aviso na verificação automática |
| Fato ou estimativa sem nenhum indicador oficial | Retira das constatações | Seção "Afirmações não validadas", com o motivo |
| Fato ou estimativa sobre um produto, citando só indicadores de outro (catálogo) | Retira das constatações | "Afirmações não validadas" |
| Risco ou recomendação apoiado só em hipótese, pendência ou alerta (`hipotese.N`, `pendencia.N`, `alerta.N`) | Mantém | Selo "Condicionada a hipótese ou pendência" e o texto do fundamento |
| Risco ou recomendação sem nenhuma referência | Mantém e conta | Selo "Sem fundamento identificado" e aviso |
| Número que não está nas evidências citadas pelo próprio item (mesmo que exista em outro ponto do contexto) | Troca por "[valor não confirmado]" | Aviso com os valores retirados |
| Número em texto livre (resumo, resposta) que não existe no contexto | Troca por "[valor não confirmado]" | Aviso |

Números da pergunta do gestor e dos parâmetros da análise (ex.: "desconto de 10%") são aceitos em qualquer item. Os valores das evidências exibidos ao lado de cada item vêm sempre do motor.

Origem do ajuste: na análise real do PO em homologação (15/12/2026), a recomendação "Obter contratos e extratos das condições de recebimento" se apoiava na hipótese H-01, que não tinha id citável, e por isso apareceu como "sem evidência". Agora hipóteses, pendências e alertas têm ids, e a recomendação aparece como condicionada. Essas regras reduzem, mas não eliminam, o risco de alucinação e de prompt injection.

- O navegador **não** envia números financeiros. O servidor monta o contexto a partir dos filtros.
- O modelo não tem ferramentas, não acessa o Supabase, não roda SQL e não grava nada.
- Na tela, os valores das evidências vêm do contexto oficial, não do texto do modelo.
- A resposta aparece com o selo "Gerado por IA" (ou "Resposta simulada" no modo de testes) e o aviso de que a decisão é do gestor.

## Modelo

Padrão: **`gpt-6.1-terra`** com `reasoning.effort = low`. Alternativa mais barata: `gpt-6-luna`. A escolha está no [ADR 0012](adr/0012-analista-ia-openai.md).

O modelo é configurável por `OPENAI_MODEL`, sem mudar código.

## Variáveis de ambiente (somente no servidor)

| Variável | Padrão | Função |
| --- | --- | --- |
| `AI_ENABLED` | `false` | Liga o analista. Com `false`, os botões aparecem desativados com o motivo. |
| `OPENAI_API_KEY` | (vazio) | Chave do projeto da OpenAI **do próprio ambiente**. Nunca com `NEXT_PUBLIC_`. |
| `OPENAI_MODEL` | (vazio) | Ex.: `gpt-6.1-terra`. |
| `AI_REASONING_EFFORT` | `low` | `none`, `low`, `medium` ou `high`. |
| `AI_MAX_OUTPUT_TOKENS` | `4000` | Teto de tokens de saída (inclui raciocínio). Faixa 500 a 16000. |
| `AI_TIMEOUT_MS` | `60000` | Tempo-limite de cada chamada. Sem novas tentativas automáticas. |
| `AI_LIMITE_USUARIO_HORA` | `20` | Análises por usuário por hora. |
| `AI_LIMITE_GLOBAL_DIA` | `150` | Análises da aplicação em 24 h. |
| `AI_PRODUCAO_AUTORIZADA` | `false` | Em `production` a IA só liga com `true`. Não configurado: produção sem IA. |
| `AI_PROVEDOR` | `openai` | `mock` só é aceito em `development` (testes de interface). |

Os limites ficam na memória do processo (uma instância na Railway). **Um reinício ou novo deploy zera as contagens, e eles não são um limite global persistente** (com mais de uma instância, cada uma teria a sua contagem). **O teto real de gasto é o limite de orçamento do projeto na OpenAI.**

## Controle de consumo (Fase 09, F08-R02)

Conferido pelo Product Owner, sem compartilhar credenciais (ver relatório da Fase 09):

| Controle | Situação |
| --- | --- |
| Orçamento do projeto `popo-homologacao` | US$ 5 |
| Limite rígido (bloqueio ao atingir) | Ver relatório da Fase 09 |
| Validade da chave de homologação | Ver relatório da Fase 09 (recomendado: 90 dias) |
| Permissões da chave | Restrita: só "Model capabilities: Request" |
| Alertas de consumo por e-mail | Ver relatório da Fase 09 |
| Segregação | Chave só no projeto de homologação, na Railway `staging` e no environment `staging` do GitHub; produção sem chave e com `AI_ENABLED` desligado |

## Configurar a chave em homologação

1. Em [platform.openai.com](https://platform.openai.com), crie o projeto `popo-homologacao` e defina o limite de orçamento mensal (US$ 5).
2. Nesse projeto, crie a chave `railway-staging`. Copie-a direto para o passo 3. Nunca cole a chave em chat, e-mail, issue ou arquivo.
3. Railway > projeto > ambiente **staging** > serviço `web` > **Variables**: `OPENAI_API_KEY`, `OPENAI_MODEL=gpt-6.1-terra`, `AI_ENABLED=true`. Depois, **Deploy**.
4. GitHub > Settings > Environments > **staging** > secret `OPENAI_API_KEY` (a mesma chave de homologação, para a avaliação real).

Produção não recebe essas variáveis nesta fase.

## Custo estimado por análise

Preços oficiais (dez/2026, por 1 milhão de tokens): `gpt-6.1-terra` US$ 1,00 de entrada e US$ 5,00 de saída; `gpt-6-luna` US$ 0,10 e US$ 0,50.

| Análise | Entrada | Saída (com raciocínio) | terra | luna |
| --- | --- | --- | --- | --- |
| Catálogo (maior contexto) | ~8.000 | até 4.000 | ~US$ 0,028 | ~US$ 0,003 |
| Produto ou simulação | ~5.000 | ~2.000 | ~US$ 0,015 | ~US$ 0,0015 |

Com US$ 5, são cerca de 200 a 300 análises com o `terra`. Os tokens reais de cada análise aparecem em "Dados utilizados nesta análise" e no log.

## Registro de uso

Cada análise grava no log do servidor (sem pergunta, valores financeiros ou chave):

```json
{"evento":"ia.analise","tipo":"produto","provedor":"openai","modelo":"...","promptVersao":"analista-financeiro-v1.1.0","ambiente":"staging","status":"ok","requestId":"req_...","duracaoMs":8200,"tokensEntrada":5100,"tokensSaida":1800,"tokensRaciocinio":600,"referenciasInvalidas":0,"numerosNaoEncontrados":0,"naoValidados":0,"itensSemEvidencia":0}
```

## Retenção de dados

As chamadas usam `store: false`: a resposta não fica guardada para consulta posterior na OpenAI. **Isso não equivale a retenção zero.** A OpenAI pode manter registros por um período para monitorar abuso, conforme a política da conta. Por isso o MVP só envia dados fictícios.

## Testes

| Tipo | Onde | Custo |
| --- | --- | --- |
| Unitários com mocks (configuração, contexto, validação, erros 429, timeout, recusa, limites, segredos) | `src/modules/ia/ia.test.ts`, no CI | Zero |
| Integração com o Supabase local (valores oficiais no contexto, minimização) | `src/modules/ia/contexto.integracao.test.ts`, no CI | Zero |
| Interface com provedor simulado | `e2e/analista-ia.spec.ts`, no CI (`AI_PROVEDOR=mock`) | Zero |
| **Avaliação real** (8 casos, critérios objetivos) | `src/modules/ia/avaliacao.real.test.ts`, disparada em Actions > "Deploy homologacao" > Run workflow (develop) com `avaliar_ia` marcado (não faz deploy) | ~US$ 0,20 por execução |

## Problemas comuns

| Mensagem | Causa provável | O que fazer |
| --- | --- | --- |
| "desativado neste ambiente" | `AI_ENABLED` ausente ou `false` | Ajustar a variável e fazer deploy |
| "não está configurado" | Falta chave ou modelo | Conferir `OPENAI_API_KEY` e `OPENAI_MODEL` |
| "erro 429" | Limite de requisições da OpenAI | Aguardar alguns minutos |
| "orçamento ou saldo" | Saldo ou orçamento do projeto esgotado | Revisar o orçamento na OpenAI |
| "temporariamente indisponível" | OpenAI fora do ar, chave inválida ou modelo inexistente | Conferir o log (`ia.analise`, campo `codigo`) |

## Contexto da DRE gerencial (Fase 10, prompt v1.2.0)

O tipo `dre` envia ao modelo só a projeção escolhida (e as variações da simulação, se houver): linhas da DRE com % do faturamento e da receita líquida, margem global, margem operacional, ponto de equilíbrio, margem de segurança, os oito cenários de sensibilidade e o cenário simulado. Avisos próprios: projeção mensal fictícia, não resultado realizado nem demonstração contábil; sem lucro líquido; ponto de equilíbrio depende da composição de vendas. O prompt `analista-financeiro-v1.2.0` acrescenta essas regras e a distinção entre lucro bruto, margem de contribuição e resultado operacional. A validação de números e referências é a mesma da Fase 09. Avaliação real: seis casos novos de DRE em `src/modules/ia/avaliacao.real.test.ts` (14 casos no total).

## Contextos de rentabilidade e investimentos (Fase 11, prompt v1.3.0)

O tipo `rentabilidade` envia a projeção escolhida, o capital do mesmo mês (componentes e base: médio ou referência), margem operacional, giro do capital, retorno operacional e retorno anual simples com a premissa. O tipo `investimentos` envia o projeto escolhido (fluxos por período, ROI, payback simples, interpolado e descontado, VPL, TMA, TIR mensal e anual equivalente), a simulação de sensibilidade, quando houver, e a comparação com até quatro projetos. Avisos próprios: dados fictícios e projetados; resultado operacional não é fluxo de caixa; ROI de horizontes diferentes não se comparam; nenhum retorno é garantido. O prompt `analista-financeiro-v1.3.0` acrescenta essas regras e a distinção entre lucratividade e rentabilidade e entre TIR mensal e anual. O modelo continua sem calcular: só cita os indicadores oficiais (evidências `rentabilidade.*`, `capital.*`, `investimento.*`, `simulacao.*`, `comparacao.*`). Avaliação real: sete casos novos em `src/modules/ia/avaliacao.real.test.ts` (21 casos no total).
