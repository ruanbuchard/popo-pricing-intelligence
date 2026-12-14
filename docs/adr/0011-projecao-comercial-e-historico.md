# ADR 0011: Projeção comercial por funções e histórico de simulações adiado

- Situação: aceita
- Data: 2026-12-14
- Substitui em parte: [ADR 0006](0006-retrato-calculo-lista-vendedor.md)

## Contexto

A ADR 0006 previa duas tabelas: `tabela_precos_vendedor` (preços publicados pelo gestor) e `calculos_preco` (retrato de cada cálculo). Na Fase 06 o Vendedor precisa consultar preço, limite de desconto e adicional da bateria usada sem receber custo, margem, despesa, taxa nem benefício. O RLS filtra linhas, não colunas, então o Vendedor não pode ler as tabelas financeiras.

## Decisão

1. **Projeção comercial por funções** (`comercial_produtos`, `comercial_politica` e `comercial_condicoes`), em vez de uma tabela publicada:
   - São `SECURITY DEFINER` com `search_path` vazio, nomes qualificados, sem SQL dinâmico, sem parâmetros de texto livre e sem escrita.
   - Devolvem só colunas comerciais: não há coluna de custo, margem, taxa ou benefício para vazar.
   - Exigem perfil ativo (`private.papel_atual()`). `anon` e `PUBLIC` não executam.
   - Leem sempre o preço vigente na data. Não existe publicação para sincronizar.
2. **Histórico de simulações adiado.** A Fase 06 não grava simulações. O resultado da análise já sai estruturado (produto, contexto, parâmetros com status e origem, indicadores, cenários, qualidade, faltantes, hipóteses, limitações e versão do motor). Esse mesmo formato será gravado em `calculos_preco` quando o histórico entrar, sem retrabalho.

## Por que

- A tabela publicada exigiria um fluxo de publicação e sincronização que o MVP não precisa. Haveria o risco de o Vendedor ver um preço desatualizado.
- Gravar cada simulação transformaria o simulador num registro de vendas, que está fora do escopo da Fase 06 (seção 12 do pedido).

## Consequências

- O Vendedor vê o preço vigente sem atraso. Os testes pgTAP conferem as colunas devolvidas e os privilégios.
- O limite de desconto do Vendedor é só comercial: o servidor não compara o preço com o equilíbrio da contribuição na tela do Vendedor, porque isso exigiria o custo. Cabe ao gestor configurar um limite compatível com as margens. A tela do gestor mostra quando um desconto fica abaixo do equilíbrio.
- Enquanto o histórico não existir, uma simulação não pode ser reconsultada depois. A memória de cálculo mostra os dados e as versões usadas no momento.
