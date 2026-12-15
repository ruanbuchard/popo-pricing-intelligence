# ADR 0012: Arquitetura do analista financeiro com a OpenAI

- Situação: aceita
- Data: 2026-12-15
- Complementa: [ADR 0009](0009-ia-interpretacao.md)

## Contexto

A Fase 08 entrega um analista que interpreta os indicadores do motor financeiro. Os requisitos são: respostas previsíveis e verificáveis, nenhum número inventado, nenhuma ação sobre os dados, custo baixo e um sistema financeiro que funcione sem a IA.

## Decisão

1. **Módulo isolado** `src/modules/ia`, sem dependência no sentido inverso: o motor e as telas financeiras não importam o módulo de IA (só os botões o chamam).
2. **Responses API com Structured Outputs** (`text.format` com JSON Schema estrito gerado pelo Zod). O servidor valida de novo com Zod e aplica limites de tamanho.
3. **Contexto montado no servidor** a partir dos filtros, com a sessão do usuário (RLS). Cada indicador vira uma evidência com id estável. O modelo cita ids; o servidor descarta ids e produtos inexistentes e avisa sobre números que não constam do contexto. A interface mostra os valores oficiais a partir do contexto.
4. **Sem ferramentas, sem memória e sem armazenamento**: `store: false`, nenhuma `tool`, nenhum histórico de conversa, nenhuma migration nova.
5. **Prompt versionado** (`analista-financeiro-v1.0.0` na Fase 08, `v1.1.0` na Fase 09), registrado em cada análise.
6. **Controles de consumo proporcionais ao MVP**: análise só por clique, uma por vez por usuário, limite por hora e por dia em memória, `max_output_tokens`, timeout, `maxRetries: 0` e orçamento no projeto da OpenAI.
7. **Segregação**: em produção, a IA só liga com `AI_PRODUCAO_AUTORIZADA=true` (não configurado nesta fase). O provedor simulado só é aceito em `development`.
8. **Modelo**: `gpt-6.1-terra` com raciocínio `low`, configurável por `OPENAI_MODEL`.

## Escolha do modelo

Consultadas em 15/12/2026 as páginas oficiais de modelos, preços e descontinuações da OpenAI.

| Critério | `gpt-6.1-terra` (escolhido) | `gpt-6-luna` (alternativa) |
| --- | --- | --- |
| Preço por 1M tokens (entrada / saída) | US$ 1,00 / US$ 5,00 | US$ 0,10 / US$ 0,50 |
| Structured Outputs e Responses API | Sim | Sim |
| Qualidade em raciocínio financeiro e respeito a restrições | Maior | Menor |
| Latência com raciocínio `low` | Baixa a média | Baixa |
| Ciclo de vida | Atual, sem data de retirada | Atual, sem data de retirada |

Descartados: `gpt-5`, `gpt-5-mini` e `gpt-5-nano` (desligados em 11/12/2026) e a família `gpt-4o`/`gpt-4.1` (desligamento em 14/01/2027).

O custo do `terra` (~US$ 0,02 por análise) cabe no orçamento de US$ 5 da apresentação. Se a avaliação mostrar qualidade suficiente no `luna`, a troca é só uma variável.

## Alternativas descartadas

- RAG, banco vetorial, agentes, MCP, LangChain e text-to-SQL: aumentam o risco e o escopo sem necessidade; os dados já chegam estruturados.
- Navegador enviando os indicadores: permitiria manipular números; o contexto é sempre refeito no servidor.
- Gravar análises no banco: exigiria migration e política de retenção; fica para depois do MVP.

## Consequências

- Respostas verificáveis contra o motor, com custo e risco baixos.
- Os limites em memória zeram a cada reinício; o orçamento da OpenAI é o teto real.
- Uma resposta bem formada pode ainda ser fraca: a qualidade é medida pelos casos de avaliação real.
