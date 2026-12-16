# Popô Design System

Versão 1.0.0-rc.4 (UX-3). Guia dos tokens e componentes da interface do Popô Pricing Intelligence.
A regra é reutilizar: antes de escrever classes novas numa tela, procure aqui um componente que já resolve o caso.

## 1. Identidade

- Nome: **Popô Pricing Intelligence**.
- Azul-marinho corporativo no menu lateral; azul institucional nas ações e links; fundo claro.
- Tipografia **Geist** (texto) e **Geist Mono** (código). Números financeiros sempre com `tabular-nums`.
- Cards discretos: borda fina, sombra mínima, cantos `rounded-lg`.

## 2. Tokens (`src/app/globals.css`, bloco `@theme`)

| Token | Valor | Uso |
|---|---|---|
| `fundo` | #f5f7fa | Fundo da aplicação e de áreas secundárias |
| `borda` | #e3e8ef | Bordas de cards, tabelas e campos |
| `texto` | #0f172a | Texto principal |
| `suave` | #5b6779 | Texto secundário, rótulos e ajudas (contraste AA sobre branco e `fundo`) |
| `marinho-950` a `marinho-700` | #0b1630 a #233a68 | Menu lateral e cabeçalho de marca |
| `primaria` / `primaria-escura` / `primaria-clara` | #1d4ed8 / #1e40af / #e8efff | Ações, links, aba ativa, destaque institucional |
| `positivo` / `positivo-claro` | #166534 / #e7f6ec | Situação favorável (só quando a meta é atingida) |
| `atencao` / `atencao-claro` | #92400e / #fdf3e1 | Ponto de atenção, dados fictícios |
| `negativo` / `negativo-claro` | #b91c1c / #fdecec | Situação crítica, erro |

Não use opacidade (`/70`, `/45`) em textos: foi a principal causa das falhas de contraste corrigidas na UX-1.

## 3. Componentes

| Componente | Arquivo | Quando usar |
|---|---|---|
| `Card`, `CabecalhoCard` | `ui/card.tsx` | Todo bloco de conteúdo. O cabeçalho leva título (h2), descrição e ações. |
| `Kpi` | `ui/kpi.tsx` | Indicador com valor grande. Com `href`, o card inteiro vira atalho para **exatamente** os registros que formam o número. Com `tom`, mostra ícone e rótulo acessível além da cor. |
| `CartaoIndicador` | `analise/blocos.tsx` | `Kpi` + qualidade do número (status do dado e uso permitido). Usado na Precificação, DRE e visão executiva. |
| `Abas` | `ui/abas.tsx` | Visões da mesma tela. Cada aba é um link e o estado fica na URL (`aria-current="page"`). |
| `BarraContexto` | `ui/barra-contexto.tsx` | Mostra o recorte da análise em uma linha e guarda o formulário em "Alterar filtros". |
| `Botao`, `classesBotao` | `ui/botao.tsx` | Variantes `primario`, `secundario`, `perigo`, `fantasma`. Para links com aparência de botão, use `classesBotao`. |
| `AcaoConfirmada` | `ui/acao-confirmada.tsx` | Ações que mudam dados (inativar, arquivar): confirmação em dois passos, Esc cancela. |
| `Rotulo`, `Entrada`, `Selecao` | `ui/campo.tsx` | Campos de formulário, sempre com rótulo associado. |
| `Selo`, `SeloQualidade` | `ui/selo.tsx` | Status curto com texto. `SeloQualidade` mostra Confirmada, Estimada, Fictícia ou Pendente. |
| `Aviso`, `Nota` | `analise/blocos.tsx` | Mensagens com ícone e tom (`positivo`, `atencao`, `negativo`, `neutro`). |
| `AvisoExpansivel` | `analise/blocos.tsx` | Resumo sempre visível (ícone, texto e contagem) com o detalhe recolhido. Usado na Central de riscos. |
| `EscolhaProjecao` | `analise/escolha-projecao.tsx` | Seletor de projeção da visão executiva, DRE e rentabilidade. Sem projeção válida, mostra "Escolha uma projeção" e não escolhe nenhuma no lugar do usuário. |
| `ReguaPrecos` | `analise/regua-precos.tsx` | Régua do preço atual frente a cobertura, equilíbrio e preço-alvo. Cor só no preço atual, conforme a situação calculada; referências neutras. Lógica pura e testada em `modules/analise/regua-precos.ts`. |
| `AvisoFicticio` | `app/aviso-ficticio.tsx` | Identificação permanente de dados fictícios no cabeçalho das telas de análise. |
| Estados | `app/(app)/loading.tsx`, `error.tsx`, `app/not-found.tsx` | Carregamento, erro com nova tentativa e página inexistente. |

## 4. Regras de apresentação financeira

1. **Status nunca só por cor.** Todo status tem texto (selo) ou ícone com rótulo.
2. **Qualidade dos dados.** O ambiente fica identificado (selo de ambiente e `AvisoFicticio`). Em listas, a qualidade predominante pode ser informada uma vez; linhas com qualidade diferente mantêm o selo, e **Pendente nunca é escondido**. Leitores de tela continuam recebendo a qualidade de cada item.
3. **Atalhos.** Um indicador clicável leva aos registros que o fundamentam, preservando data, modalidade, base de custo e filtros. Nada de botões sem função.
4. **Indicadores exclusivos × sobrepostos.** Quando uma bateria pode estar em mais de um indicador, isso é dito na tela. Situações exclusivas ficam na Central de riscos e oportunidades.
5. **Projeção não é resultado realizado.** Toda tela com projeção diz isso perto dos números.
6. **Gráficos** sempre com "Ver os dados em tabela" e legenda em texto; nada de gráfico que repete a mesma informação de outro bloco.
7. **Cores da régua de preços.** Vermelho só para situação crítica comprovada pelo motor, âmbar para atenção, verde só para meta atingida. O preço-alvo, sozinho, é sempre neutro ou azul. Sem dados suficientes, nada de cor nem conclusão.
8. **Formatação brasileira**: R$ 1.234,56, 15,60%, datas dd/mm/aaaa.

## 5. Acessibilidade

- Foco visível (contorno azul de 2 px) e link "Pular para o conteúdo".
- Tabelas com rolagem horizontal recebem foco (`tabIndex=0`, `role="region"`, nome acessível).
- Links dentro de texto sempre sublinhados.
- Animações respeitam "reduzir movimento".
- Verificação automática com axe-core (WCAG 2.0, 2.1 e 2.2, A e AA) em 390, 1024, 1440 e 1920 px. Teste automático não comprova conformidade integral: leitor de tela e revisão manual continuam pendentes.
