-- Carga de demonstracao: dados SINTETICOS e ficticios (Fase 05).
-- Marcas, fornecedores, custos, taxas e despesas sao inventados. Nada aqui
-- representa a Popo Baterias.
--
-- Seguranca da carga:
-- - Idempotente: ids fixos e "on conflict do nothing". Rodar de novo nao duplica.
-- - Nao destrutiva: so insere. Nao apaga nada. A unica alteracao (Fase 07)
--   encerra a vigencia de modalidades da propria carga, ainda nao editadas,
--   para registrar o mesmo dado com o nome acentuado.
-- - Restrita: recusa rodar se popo.ambiente nao for 'local' ou 'staging'.
--   Em homologacao, o workflow de deploy define popo.ambiente = 'staging'.
--   O workflow de producao nunca executa este arquivo.

do $$
begin
  if coalesce(current_setting('popo.ambiente', true), '') not in ('local', 'staging') then
    raise exception 'Carga de demonstracao recusada: ambiente nao autorizado (popo.ambiente = %).',
      coalesce(current_setting('popo.ambiente', true), 'vazio');
  end if;
end;
$$;

insert into public.fornecedores (id, codigo, nome, contato, observacoes) values
 ('d0000000-0000-0000-0000-00000000f001', 'FORN-ALFA', 'Distribuidora Alfa Energia (ficticia)', 'contato@alfa.exemplo', 'Fornecedor ficticio'),
 ('d0000000-0000-0000-0000-00000000f002', 'FORN-BETA', 'Beta Acumuladores (ficticia)', 'vendas@beta.exemplo', 'Fornecedor ficticio'),
 ('d0000000-0000-0000-0000-00000000f003', 'FORN-GAMA', 'Gama Power Distribuidora (ficticia)', 'comercial@gama.exemplo', 'Fornecedor ficticio')
on conflict do nothing;

insert into public.categorias_devolucao (id, codigo, nome) values
 ('d0000000-0000-0000-0000-00000000c001', 'MOTO', 'Motocicleta'),
 ('d0000000-0000-0000-0000-00000000c002', 'P45', 'Automotiva ate 45 Ah'),
 ('d0000000-0000-0000-0000-00000000c003', 'P60', 'Automotiva 46 a 60 Ah'),
 ('d0000000-0000-0000-0000-00000000c004', 'P75', 'Automotiva 61 a 75 Ah'),
 ('d0000000-0000-0000-0000-00000000c005', 'P100', 'Automotiva 76 a 100 Ah')
on conflict do nothing;

insert into public.produtos (id, codigo, marca, modelo, descricao, categoria, capacidade_ah, tecnologia, fornecedor_id, categoria_devolucao_id) values
 ('d0000000-0000-0000-0000-00000000a001', 'VOL-45', 'Voltara', 'V45 Start', 'Bateria automotiva 45 Ah', 'automotiva', 45, 'chumbo_acido', 'd0000000-0000-0000-0000-00000000f001', 'd0000000-0000-0000-0000-00000000c002'),
 ('d0000000-0000-0000-0000-00000000a002', 'VOL-50', 'Voltara', 'V50 Start', 'Bateria automotiva 50 Ah', 'automotiva', 50, 'chumbo_acido', 'd0000000-0000-0000-0000-00000000f001', 'd0000000-0000-0000-0000-00000000c003'),
 ('d0000000-0000-0000-0000-00000000a003', 'VOL-60', 'Voltara', 'V60 Plus', 'Bateria automotiva 60 Ah (referencia da demonstracao)', 'automotiva', 60, 'chumbo_acido', 'd0000000-0000-0000-0000-00000000f001', 'd0000000-0000-0000-0000-00000000c003'),
 ('d0000000-0000-0000-0000-00000000a004', 'KRO-60E', 'Kronna', 'K60 EFB', 'Bateria 60 Ah EFB para start-stop', 'automotiva', 60, 'efb', 'd0000000-0000-0000-0000-00000000f002', 'd0000000-0000-0000-0000-00000000c003'),
 ('d0000000-0000-0000-0000-00000000a005', 'KRO-70', 'Kronna', 'K70', 'Bateria automotiva 70 Ah', 'automotiva', 70, 'chumbo_acido', 'd0000000-0000-0000-0000-00000000f002', 'd0000000-0000-0000-0000-00000000c004'),
 ('d0000000-0000-0000-0000-00000000a006', 'KRO-75A', 'Kronna', 'K75 AGM', 'Bateria 75 Ah AGM', 'automotiva', 75, 'agm', 'd0000000-0000-0000-0000-00000000f002', 'd0000000-0000-0000-0000-00000000c004'),
 ('d0000000-0000-0000-0000-00000000a007', 'TEN-90', 'Tenora', 'T90 Heavy', 'Bateria automotiva 90 Ah', 'automotiva', 90, 'chumbo_acido', 'd0000000-0000-0000-0000-00000000f003', 'd0000000-0000-0000-0000-00000000c005'),
 ('d0000000-0000-0000-0000-00000000a008', 'TEN-100', 'Tenora', 'T100 Heavy', 'Bateria 100 Ah com dados pendentes (demonstra a qualidade dos dados)', 'automotiva', 100, 'chumbo_acido', 'd0000000-0000-0000-0000-00000000f003', 'd0000000-0000-0000-0000-00000000c005'),
 ('d0000000-0000-0000-0000-00000000a009', 'TEN-M5', 'Tenora', 'TM5', 'Bateria de motocicleta 5 Ah', 'motocicleta', 5, 'chumbo_acido', 'd0000000-0000-0000-0000-00000000f003', 'd0000000-0000-0000-0000-00000000c001'),
 ('d0000000-0000-0000-0000-00000000a010', 'VOL-M8', 'Voltara', 'VM8', 'Bateria de motocicleta 8 Ah', 'motocicleta', 8, 'agm', 'd0000000-0000-0000-0000-00000000f001', 'd0000000-0000-0000-0000-00000000c001')
on conflict do nothing;

insert into public.custos_aquisicao (id, produto_id, fornecedor_id, vigencia_inicio, custo_unitario, status_dado, origem, data_referencia, responsavel) values
 ('d0000000-0000-0000-0001-00000000a001', 'd0000000-0000-0000-0000-00000000a001', 'd0000000-0000-0000-0000-00000000f001', '2026-01-01', 280.00, 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-01-01', 'Carga de demonstracao'),
 ('d0000000-0000-0000-0001-00000000a002', 'd0000000-0000-0000-0000-00000000a002', 'd0000000-0000-0000-0000-00000000f001', '2026-01-01', 300.00, 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-01-01', 'Carga de demonstracao'),
 ('d0000000-0000-0000-0001-00000000a003', 'd0000000-0000-0000-0000-00000000a003', 'd0000000-0000-0000-0000-00000000f001', '2026-01-01', 350.00, 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-01-01', 'Carga de demonstracao'),
 ('d0000000-0000-0000-0001-00000000a004', 'd0000000-0000-0000-0000-00000000a004', 'd0000000-0000-0000-0000-00000000f002', '2026-01-01', 420.00, 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-01-01', 'Carga de demonstracao'),
 ('d0000000-0000-0000-0001-00000000a005', 'd0000000-0000-0000-0000-00000000a005', 'd0000000-0000-0000-0000-00000000f002', '2026-01-01', 390.00, 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-01-01', 'Carga de demonstracao'),
 ('d0000000-0000-0000-0001-00000000a006', 'd0000000-0000-0000-0000-00000000a006', 'd0000000-0000-0000-0000-00000000f002', '2026-01-01', 610.00, 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-01-01', 'Carga de demonstracao'),
 ('d0000000-0000-0000-0001-00000000a007', 'd0000000-0000-0000-0000-00000000a007', 'd0000000-0000-0000-0000-00000000f003', '2026-01-01', 520.00, 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-01-01', 'Carga de demonstracao'),
 ('d0000000-0000-0000-0001-00000000a008', 'd0000000-0000-0000-0000-00000000a008', 'd0000000-0000-0000-0000-00000000f003', '2026-01-01', null, 'pendente', 'Aguardando cotacao (demonstracao)', '2026-01-01', 'Carga de demonstracao'),
 ('d0000000-0000-0000-0001-00000000a009', 'd0000000-0000-0000-0000-00000000a009', 'd0000000-0000-0000-0000-00000000f003', '2026-01-01', 85.00, 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-01-01', 'Carga de demonstracao'),
 ('d0000000-0000-0000-0001-00000000a010', 'd0000000-0000-0000-0000-00000000a010', 'd0000000-0000-0000-0000-00000000f001', '2026-01-01', 120.00, 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-01-01', 'Carga de demonstracao')
on conflict do nothing;

insert into public.custos_reposicao (id, produto_id, fornecedor_id, vigencia_inicio, custo_unitario, status_dado, origem, data_referencia, responsavel) values
 ('d0000000-0000-0000-0002-00000000a001', 'd0000000-0000-0000-0000-00000000a001', 'd0000000-0000-0000-0000-00000000f001', '2026-01-01', 290.00, 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-01-01', 'Carga de demonstracao'),
 ('d0000000-0000-0000-0002-00000000a002', 'd0000000-0000-0000-0000-00000000a002', 'd0000000-0000-0000-0000-00000000f001', '2026-01-01', 312.00, 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-01-01', 'Carga de demonstracao'),
 ('d0000000-0000-0000-0002-00000000a003', 'd0000000-0000-0000-0000-00000000a003', 'd0000000-0000-0000-0000-00000000f001', '2026-01-01', 365.00, 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-01-01', 'Carga de demonstracao'),
 ('d0000000-0000-0000-0002-00000000a004', 'd0000000-0000-0000-0000-00000000a004', 'd0000000-0000-0000-0000-00000000f002', '2026-01-01', 436.00, 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-01-01', 'Carga de demonstracao'),
 ('d0000000-0000-0000-0002-00000000a005', 'd0000000-0000-0000-0000-00000000a005', 'd0000000-0000-0000-0000-00000000f002', '2026-01-01', 405.00, 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-01-01', 'Carga de demonstracao'),
 ('d0000000-0000-0000-0002-00000000a006', 'd0000000-0000-0000-0000-00000000a006', 'd0000000-0000-0000-0000-00000000f002', '2026-01-01', 640.00, 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-01-01', 'Carga de demonstracao'),
 ('d0000000-0000-0000-0002-00000000a007', 'd0000000-0000-0000-0000-00000000a007', 'd0000000-0000-0000-0000-00000000f003', '2026-01-01', 545.00, 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-01-01', 'Carga de demonstracao'),
 ('d0000000-0000-0000-0002-00000000a008', 'd0000000-0000-0000-0000-00000000a008', 'd0000000-0000-0000-0000-00000000f003', '2026-01-01', null, 'pendente', 'Aguardando cotacao (demonstracao)', '2026-01-01', 'Carga de demonstracao'),
 ('d0000000-0000-0000-0002-00000000a009', 'd0000000-0000-0000-0000-00000000a009', 'd0000000-0000-0000-0000-00000000f003', '2026-01-01', 90.00, 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-01-01', 'Carga de demonstracao'),
 ('d0000000-0000-0000-0002-00000000a010', 'd0000000-0000-0000-0000-00000000a010', 'd0000000-0000-0000-0000-00000000f001', '2026-01-01', 126.00, 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-01-01', 'Carga de demonstracao')
on conflict do nothing;

insert into public.precos_tabela (id, produto_id, preco, vigencia_inicio, status_dado, origem, data_referencia, responsavel) values
 ('d0000000-0000-0000-0003-00000000a001', 'd0000000-0000-0000-0000-00000000a001', 400.00, '2026-01-01', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-01-01', 'Carga de demonstracao'),
 ('d0000000-0000-0000-0003-00000000a002', 'd0000000-0000-0000-0000-00000000a002', 430.00, '2026-01-01', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-01-01', 'Carga de demonstracao'),
 ('d0000000-0000-0000-0003-00000000a003', 'd0000000-0000-0000-0000-00000000a003', 500.00, '2026-01-01', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-01-01', 'Carga de demonstracao'),
 ('d0000000-0000-0000-0003-00000000a004', 'd0000000-0000-0000-0000-00000000a004', 600.00, '2026-01-01', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-01-01', 'Carga de demonstracao'),
 ('d0000000-0000-0000-0003-00000000a005', 'd0000000-0000-0000-0000-00000000a005', 560.00, '2026-01-01', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-01-01', 'Carga de demonstracao'),
 ('d0000000-0000-0000-0003-00000000a006', 'd0000000-0000-0000-0000-00000000a006', 880.00, '2026-01-01', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-01-01', 'Carga de demonstracao'),
 ('d0000000-0000-0000-0003-00000000a007', 'd0000000-0000-0000-0000-00000000a007', 750.00, '2026-01-01', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-01-01', 'Carga de demonstracao'),
 ('d0000000-0000-0000-0003-00000000a008', 'd0000000-0000-0000-0000-00000000a008', null, '2026-01-01', 'pendente', 'Aguardando cotacao (demonstracao)', '2026-01-01', 'Carga de demonstracao'),
 ('d0000000-0000-0000-0003-00000000a009', 'd0000000-0000-0000-0000-00000000a009', 130.00, '2026-01-01', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-01-01', 'Carga de demonstracao'),
 ('d0000000-0000-0000-0003-00000000a010', 'd0000000-0000-0000-0000-00000000a010', 180.00, '2026-01-01', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-01-01', 'Carga de demonstracao')
on conflict do nothing;

-- Prazo D+1 do cartao: hipotese H-01, confirmada verbalmente, sem documento.
insert into public.condicoes_pagamento (id, codigo, nome, modalidade, parcelas, taxa_efetiva, prazo_recebimento_dias, vigencia_inicio, status_dado, origem, data_referencia, responsavel, observacoes) values
 ('d0000000-0000-0000-0000-00000000e001', 'PIX', 'PIX', 'pix', 1, 0.000000, 0, '2026-01-01', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-01-01', 'Carga de demonstracao', null),
 ('d0000000-0000-0000-0000-00000000e002', 'DEBITO', 'Cartao de debito', 'debito', 1, 0.012000, 1, '2026-01-01', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-01-01', 'Carga de demonstracao', 'Recebimento D+1 (H-01, evidencia documental pendente)'),
 ('d0000000-0000-0000-0000-00000000e003', 'CREDITO-VISTA', 'Credito a vista', 'credito_vista', 1, 0.025000, 1, '2026-01-01', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-01-01', 'Carga de demonstracao', 'Recebimento D+1 (H-01, evidencia documental pendente)'),
 ('d0000000-0000-0000-0000-00000000e004', 'CREDITO-3X', 'Credito em 3x', 'credito_parcelado', 3, 0.040000, 1, '2026-01-01', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-01-01', 'Carga de demonstracao', 'Recebimento D+1 (H-01, evidencia documental pendente)'),
 ('d0000000-0000-0000-0000-00000000e005', 'CREDITO-6X', 'Credito em 6x', 'credito_parcelado', 6, 0.060000, 1, '2026-01-01', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-01-01', 'Carga de demonstracao', 'Recebimento D+1 (H-01, evidencia documental pendente)'),
 ('d0000000-0000-0000-0000-00000000e006', 'CREDITO-10X', 'Credito em 10x', 'credito_parcelado', 10, 0.090000, 1, '2026-01-01', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-01-01', 'Carga de demonstracao', 'Recebimento D+1 (H-01, evidencia documental pendente)')
on conflict do nothing;

-- Fase 07: nomes de exibicao com acentuacao. O banco nao deixa editar o nome
-- de um registro com vigencia (so vigencia_fim e observacoes), entao seguimos
-- a propria regra do sistema: encerra o registro de demonstracao em 30/11/2026
-- e registra outro, com a mesma taxa, a partir de 01/12/2026.
-- So age se o registro de demonstracao ainda estiver aberto e com o nome
-- original: se o usuario ja encerrou ou substituiu a modalidade, nada muda.
-- Idempotente: na segunda execucao o registro original ja esta encerrado.
do $$
declare
  r record;
begin
  for r in
    select * from (values
      ('d0000000-0000-0000-0000-00000000e002'::uuid, 'd0000000-0000-0000-0005-00000000e002'::uuid, 'Cartao de debito', 'Cartão de débito'),
      ('d0000000-0000-0000-0000-00000000e003'::uuid, 'd0000000-0000-0000-0005-00000000e003'::uuid, 'Credito a vista', 'Crédito à vista'),
      ('d0000000-0000-0000-0000-00000000e004'::uuid, 'd0000000-0000-0000-0005-00000000e004'::uuid, 'Credito em 3x', 'Crédito em 3x'),
      ('d0000000-0000-0000-0000-00000000e005'::uuid, 'd0000000-0000-0000-0005-00000000e005'::uuid, 'Credito em 6x', 'Crédito em 6x'),
      ('d0000000-0000-0000-0000-00000000e006'::uuid, 'd0000000-0000-0000-0005-00000000e006'::uuid, 'Credito em 10x', 'Crédito em 10x')
    ) as v(id_original, id_novo, nome_original, nome_novo)
  loop
    if exists (
      select 1 from public.condicoes_pagamento c
      where c.id = r.id_original and c.nome = r.nome_original and c.vigencia_fim is null
    ) and not exists (select 1 from public.condicoes_pagamento where id = r.id_novo) then
      update public.condicoes_pagamento set vigencia_fim = '2026-11-30' where id = r.id_original;
      insert into public.condicoes_pagamento (id, codigo, nome, modalidade, parcelas, taxa_efetiva, prazo_recebimento_dias, vigencia_inicio, status_dado, origem, data_referencia, responsavel, observacoes)
      select r.id_novo, codigo, r.nome_novo, modalidade, parcelas, taxa_efetiva, prazo_recebimento_dias, '2026-12-01', status_dado,
             'Carga de demonstracao (Fase 07: nome com acentuacao)', '2026-12-01', 'Carga de demonstracao', observacoes
      from public.condicoes_pagamento where id = r.id_original;
    end if;
  end loop;
end;
$$;


insert into public.tributos_venda (id, nome, taxa, vigencia_inicio, status_dado, origem, data_referencia, responsavel, observacoes) values
 ('d0000000-0000-0000-0000-000000007001', 'Tributo simulado sobre a venda', 0.100000, '2026-01-01', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-01-01', 'Carga de demonstracao', 'Percentual ficticio: o regime tributario real nao e presumido')
on conflict do nothing;
insert into public.despesas_variaveis (id, nome, taxa, vigencia_inicio, status_dado, origem, data_referencia, responsavel) values
 ('d0000000-0000-0000-0000-000000008001', 'Comissao de vendas', 0.020000, '2026-01-01', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-01-01', 'Carga de demonstracao'),
 ('d0000000-0000-0000-0000-000000008002', 'Provisao de garantia', 0.010000, '2026-01-01', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-01-01', 'Carga de demonstracao')
on conflict do nothing;
-- Despesas fixas do segmento de baterias: R$ 30.000,00 por mes.
insert into public.despesas_fixas (id, categoria, valor_mensal, eh_financeira, vigencia_inicio, status_dado, origem, data_referencia, responsavel) values
 ('d0000000-0000-0000-0000-000000009001', 'Aluguel', 8000.0000, false, '2026-01-01', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-01-01', 'Carga de demonstracao'),
 ('d0000000-0000-0000-0000-000000009002', 'Folha de pagamento', 15000.0000, false, '2026-01-01', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-01-01', 'Carga de demonstracao'),
 ('d0000000-0000-0000-0000-000000009003', 'Energia e agua', 2000.0000, false, '2026-01-01', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-01-01', 'Carga de demonstracao'),
 ('d0000000-0000-0000-0000-000000009004', 'Sistemas e contabilidade', 2500.0000, false, '2026-01-01', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-01-01', 'Carga de demonstracao'),
 ('d0000000-0000-0000-0000-000000009005', 'Outras despesas administrativas', 2500.0000, false, '2026-01-01', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-01-01', 'Carga de demonstracao')
on conflict do nothing;
-- Faturamento previsto do segmento: R$ 200.000,00 por mes. Rateio estimado: 30.000 / 200.000 = 15%.
insert into public.faturamento_previsto (id, valor_mensal, vigencia_inicio, status_dado, origem, data_referencia, responsavel) values
 ('d0000000-0000-0000-0000-00000000b001', 200000.0000, '2026-01-01', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-01-01', 'Carga de demonstracao')
on conflict do nothing;
insert into public.politicas_preco (id, margem_desejada, desconto_maximo_vendedor, base_custo, condicao_pagamento_referencia, vigencia_inicio, status_dado, origem, data_referencia, responsavel) values
 ('d0000000-0000-0000-0000-00000000b101', 0.100000, 0.050000, 'aquisicao', 'CREDITO-VISTA', '2026-01-01', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-01-01', 'Carga de demonstracao')
on conflict do nothing;

-- Bateria usada (REV-06): P60 com adicional R$ 70,00 e beneficio liquido R$ 70,00.
insert into public.regras_bateria_usada (id, categoria_devolucao_id, adicional_sem_devolucao, beneficio_liquido, percentual_despesas_adicional, vigencia_inicio, status_dado, origem, data_referencia, responsavel) values
 ('d0000000-0000-0000-0004-00000000c001', 'd0000000-0000-0000-0000-00000000c001', 25.0000, 20.0000, 0.150000, '2026-01-01', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-01-01', 'Carga de demonstracao'),
 ('d0000000-0000-0000-0004-00000000c002', 'd0000000-0000-0000-0000-00000000c002', 60.0000, 55.0000, 0.150000, '2026-01-01', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-01-01', 'Carga de demonstracao'),
 ('d0000000-0000-0000-0004-00000000c003', 'd0000000-0000-0000-0000-00000000c003', 70.0000, 70.0000, 0.150000, '2026-01-01', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-01-01', 'Carga de demonstracao'),
 ('d0000000-0000-0000-0004-00000000c004', 'd0000000-0000-0000-0000-00000000c004', 80.0000, 80.0000, 0.150000, '2026-01-01', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-01-01', 'Carga de demonstracao'),
 ('d0000000-0000-0000-0004-00000000c005', 'd0000000-0000-0000-0000-00000000c005', 100.0000, 95.0000, 0.150000, '2026-01-01', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-01-01', 'Carga de demonstracao')
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- Fase 10: custo efetivo detalhado, despesa variavel em reais e projecoes.
-- Tudo comeca em 01/01/2027, para preservar os cenarios da v0.9.0 na data
-- padrao da demonstracao (14/12/2026).
-- ---------------------------------------------------------------------------
-- VOL-60: 350,00 + frete 8,00 + tributos nao recuperaveis 5,00 + outras 2,00 - desconto 10,00 = 355,00.
insert into public.custos_aquisicao (id, produto_id, fornecedor_id, vigencia_inicio, custo_unitario, valor_mercadoria, frete,
  tributos_nao_recuperaveis, outras_despesas_aquisicao, desconto_fornecedor, status_dado, origem, data_referencia, responsavel) values
 ('d0000000-0000-0000-0010-00000000a003', 'd0000000-0000-0000-0000-00000000a003', 'd0000000-0000-0000-0000-00000000f001', '2027-01-01',
  355.0000, 350.0000, 8.0000, 5.0000, 2.0000, 10.0000, 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-12-15', 'Carga de demonstracao')
on conflict do nothing;

insert into public.despesas_variaveis_unitarias (id, nome, valor_unitario, vigencia_inicio, status_dado, origem, data_referencia, responsavel) values
 ('d0000000-0000-0000-0010-000000008101', 'Embalagem e etiqueta', 1.5000, '2027-01-01', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-12-15', 'Carga de demonstracao')
on conflict do nothing;

-- Projecao agregada informada pelo gestor (cenario de referencia da Fase 10).
-- Nao decorre dos produtos do catalogo: e um conjunto de valores digitados.
insert into public.projecoes_resultado (id, codigo, nome, competencia, modo, receita_bruta, descontos, tributos, cmv,
  despesas_variaveis, taxas_financeiras, despesas_fixas, status_dado, origem, data_referencia, responsavel, observacoes) values
 ('d0000000-0000-0000-0010-00000000d001', 'REF-2027-01', 'Cenário de referência (valores agregados)', '2027-01-01', 'consolidado',
  200000.0000, 0, 20000.0000, 119000.0000, 6000.0000, 5000.0000, 30000.0000,
  'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-12-15', 'Carga de demonstracao',
  'Projeção agregada informada. Não representa resultado realizado.'),
 ('d0000000-0000-0000-0010-00000000d002', 'MIX-2027-01', 'Composição prevista de vendas', '2027-01-01', 'composicao',
  null, null, null, null, null, null, null,
  'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-12-15', 'Carga de demonstracao',
  'Preços e custos vigentes na competência; despesas fixas do segmento vigentes.')
on conflict do nothing;

-- Itens: preco e custo vazios = tabela e custo efetivo vigentes na competencia.
insert into public.projecao_itens (id, projecao_id, produto_id, quantidade, desconto) values
 ('d0000000-0000-0000-0011-00000000a001', 'd0000000-0000-0000-0010-00000000d002', 'd0000000-0000-0000-0000-00000000a001', 80, 0),
 ('d0000000-0000-0000-0011-00000000a002', 'd0000000-0000-0000-0010-00000000d002', 'd0000000-0000-0000-0000-00000000a002', 60, 0),
 ('d0000000-0000-0000-0011-00000000a003', 'd0000000-0000-0000-0010-00000000d002', 'd0000000-0000-0000-0000-00000000a003', 120, 0.03),
 ('d0000000-0000-0000-0011-00000000a004', 'd0000000-0000-0000-0010-00000000d002', 'd0000000-0000-0000-0000-00000000a004', 40, 0),
 ('d0000000-0000-0000-0011-00000000a005', 'd0000000-0000-0000-0010-00000000d002', 'd0000000-0000-0000-0000-00000000a005', 50, 0),
 ('d0000000-0000-0000-0011-00000000a006', 'd0000000-0000-0000-0010-00000000d002', 'd0000000-0000-0000-0000-00000000a006', 20, 0),
 ('d0000000-0000-0000-0011-00000000a007', 'd0000000-0000-0000-0010-00000000d002', 'd0000000-0000-0000-0000-00000000a007', 25, 0),
 ('d0000000-0000-0000-0011-00000000a009', 'd0000000-0000-0000-0010-00000000d002', 'd0000000-0000-0000-0000-00000000a009', 30, 0),
 ('d0000000-0000-0000-0011-00000000a010', 'd0000000-0000-0000-0010-00000000d002', 'd0000000-0000-0000-0000-00000000a010', 30, 0)
on conflict do nothing;

insert into public.projecao_modalidades (id, projecao_id, condicao_codigo, participacao) values
 ('d0000000-0000-0000-0012-00000000e001', 'd0000000-0000-0000-0010-00000000d002', 'PIX', 0.35),
 ('d0000000-0000-0000-0012-00000000e002', 'd0000000-0000-0000-0010-00000000d002', 'DEBITO', 0.15),
 ('d0000000-0000-0000-0012-00000000e003', 'd0000000-0000-0000-0010-00000000d002', 'CREDITO-VISTA', 0.20),
 ('d0000000-0000-0000-0012-00000000e004', 'd0000000-0000-0000-0010-00000000d002', 'CREDITO-3X', 0.15),
 ('d0000000-0000-0000-0012-00000000e005', 'd0000000-0000-0000-0010-00000000d002', 'CREDITO-6X', 0.10),
 ('d0000000-0000-0000-0012-00000000e006', 'd0000000-0000-0000-0010-00000000d002', 'CREDITO-10X', 0.05)
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- Fase 11: capital operacional e investimentos (dados sintéticos).
-- ---------------------------------------------------------------------------

-- Capital operacional de referência de janeiro de 2027 (cenário obrigatório):
-- 200.000 + 40.000 + 30.000 + 50.000 + 30.000 + 60.000 − 90.000 = 320.000.
insert into public.capital_operacional (id, segmento, competencia, momento, modo, estoque, contas_receber, disponibilidades, equipamentos,
  instalacoes, veiculos, outros_ativos, fornecedores, outros_passivos, criterio_avaliacao, status_dado, origem, data_referencia, responsavel, observacoes) values
 ('d0000000-0000-0000-0013-00000000c001', 'baterias', '2027-01-01', 'referencia', 'detalhado',
  200000.0000, 40000.0000, 30000.0000, 50000.0000, 30000.0000, 60000.0000, 0, 90000.0000, 0,
  'Estoque médio ao custo de aquisição; equipamentos, instalações e veículos pelo valor contábil líquido atribuído ao segmento.',
  'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-12-15', 'Carga de demonstracao',
  'Posição única de referência: não é capital médio do período. Dívidas financeiras não incluídas.')
on conflict do nothing;

-- Investimentos fictícios.
insert into public.investimentos (id, codigo, nome, categoria, descricao, investimento_inicial, capital_giro_adicional, data_inicio, horizonte,
  periodicidade, modo_fluxo, beneficio_constante, custo_constante, valor_residual, tma, tma_periodicidade, premissas,
  status_dado, origem, data_referencia, responsavel) values
 ('d0000000-0000-0000-0014-00000000f001', 'INV-CAMPANHA', 'Campanha de marketing de verão', 'marketing',
  'Campanha regional para baterias automotivas.', 10000.0000, 0, '2027-01-01', 2, 'mensal', 'variavel', null, null, 0, 0.100000, 'mensal',
  'Margem incremental atribuída à campanha: 6.000 por mês durante dois meses, no fim de cada mês. TMA ilustrativa.',
  'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-12-15', 'Carga de demonstracao'),
 ('d0000000-0000-0000-0014-00000000f002', 'INV-TESTADOR', 'Testador digital de baterias', 'equipamentos',
  'Equipamento para diagnóstico na loja.', 30000.0000, 0, '2027-01-01', 12, 'mensal', 'constante', 3500.0000, 500.0000, 0, 0.120000, 'anual',
  'Benefício líquido de 3.000 por mês (3.500 de margem incremental − 500 de manutenção). TMA anual convertida para mensal.',
  'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-12-15', 'Carga de demonstracao'),
 ('d0000000-0000-0000-0014-00000000f003', 'INV-SISTEMA', 'Sistema de agendamento on-line', 'tecnologia',
  'Agendamento de troca de baterias pelo site.', 24000.0000, 0, '2027-01-01', 24, 'mensal', 'constante', 1200.0000, 200.0000, 0, 0.015000, 'mensal',
  'Benefício líquido de 1.000 por mês durante 24 meses. Recupera o investimento só no último mês e tem VPL negativo à TMA de 1,5% a.m.',
  'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-12-15', 'Carga de demonstracao')
on conflict do nothing;

insert into public.investimento_fluxos (id, investimento_id, periodo, beneficio, custo) values
 ('d0000000-0000-0000-0015-00000000f101', 'd0000000-0000-0000-0014-00000000f001', 1, 6000.0000, 0),
 ('d0000000-0000-0000-0015-00000000f102', 'd0000000-0000-0000-0014-00000000f001', 2, 6000.0000, 0)
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- Fase 12.2: base empresarial demonstrativa (dados SINTETICOS).
-- Cenario independente "Plano anual 2027": 12 projecoes por composicao de
-- vendas (PLANO-2027-01 a 12), com sazonalidade ficticia, reajuste ficticio
-- de 4% da Voltara a partir de 01/07/2027 e capital operacional de
-- referencia de fevereiro a dezembro. E PLANEJAMENTO: nao e historico
-- realizado. Os cenarios anteriores (REF-2027-01, MIX-2027-01, capital de
-- 01/2027, investimentos e a data padrao 14/12/2026) nao mudam.
-- Conferencia independente: scripts/conferencia_financeira.py.
-- ---------------------------------------------------------------------------
-- Reajuste ficticio da Voltara em 01/07/2027 (aquisicao). VOL-60 detalhado:
-- 364,00 + frete 8,00 + tributos nao recuperaveis 5,00 + outras 2,00 - desconto 10,00 = 369,00.
insert into public.custos_aquisicao (id, produto_id, fornecedor_id, vigencia_inicio, custo_unitario, valor_mercadoria, frete,
  tributos_nao_recuperaveis, outras_despesas_aquisicao, desconto_fornecedor, status_dado, origem, data_referencia, responsavel, observacoes) values
 ('d0000000-0000-0000-0016-00000000a001', 'd0000000-0000-0000-0000-00000000a001', 'd0000000-0000-0000-0000-00000000f001', '2027-07-01', 291.2000, null, null, null, null, null, 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-12-16', 'Carga de demonstracao', 'Reajuste ficticio de 4% do fornecedor (Plano anual 2027)'),
 ('d0000000-0000-0000-0016-00000000a002', 'd0000000-0000-0000-0000-00000000a002', 'd0000000-0000-0000-0000-00000000f001', '2027-07-01', 312.0000, null, null, null, null, null, 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-12-16', 'Carga de demonstracao', 'Reajuste ficticio de 4% do fornecedor (Plano anual 2027)'),
 ('d0000000-0000-0000-0016-00000000a010', 'd0000000-0000-0000-0000-00000000a010', 'd0000000-0000-0000-0000-00000000f001', '2027-07-01', 124.8000, null, null, null, null, null, 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-12-16', 'Carga de demonstracao', 'Reajuste ficticio de 4% do fornecedor (Plano anual 2027)'),
 ('d0000000-0000-0000-0016-00000000a003', 'd0000000-0000-0000-0000-00000000a003', 'd0000000-0000-0000-0000-00000000f001', '2027-07-01', 369.0000, 364.0000, 8.0000, 5.0000, 2.0000, 10.0000, 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-12-16', 'Carga de demonstracao', 'Reajuste ficticio de 4% da mercadoria (Plano anual 2027)')
on conflict do nothing;

insert into public.custos_reposicao (id, produto_id, fornecedor_id, vigencia_inicio, custo_unitario, status_dado, origem, data_referencia, responsavel) values
 ('d0000000-0000-0000-0017-00000000a001', 'd0000000-0000-0000-0000-00000000a001', 'd0000000-0000-0000-0000-00000000f001', '2027-07-01', 301.6000, 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-12-16', 'Carga de demonstracao'),
 ('d0000000-0000-0000-0017-00000000a002', 'd0000000-0000-0000-0000-00000000a002', 'd0000000-0000-0000-0000-00000000f001', '2027-07-01', 324.4800, 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-12-16', 'Carga de demonstracao'),
 ('d0000000-0000-0000-0017-00000000a003', 'd0000000-0000-0000-0000-00000000a003', 'd0000000-0000-0000-0000-00000000f001', '2027-07-01', 379.6000, 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-12-16', 'Carga de demonstracao'),
 ('d0000000-0000-0000-0017-00000000a010', 'd0000000-0000-0000-0000-00000000a010', 'd0000000-0000-0000-0000-00000000f001', '2027-07-01', 131.0400, 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-12-16', 'Carga de demonstracao')
on conflict do nothing;

-- Projecoes mensais: quantidade = composicao de janeiro (MIX-2027-01) x sazonalidade, arredondada.
-- Sazonalidade: 01=1.00, 02=0.85, 03=0.90, 04=0.90, 05=1.00, 06=1.15, 07=1.20, 08=1.10, 09=0.95, 10=0.95, 11=1.00, 12=1.10.
insert into public.projecoes_resultado (id, codigo, nome, competencia, modo, status_dado, origem, data_referencia, responsavel, observacoes) values
 ('d0000000-0000-0000-0018-000000002701', 'PLANO-2027-01', 'Plano anual 2027: mês 01/2027', '2027-01-01', 'composicao', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-12-16', 'Carga de demonstracao', 'Cenário Plano anual 2027 (fictício): sazonalidade 1.00. Planejamento, não resultado realizado.'),
 ('d0000000-0000-0000-0018-000000002702', 'PLANO-2027-02', 'Plano anual 2027: mês 02/2027', '2027-02-01', 'composicao', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-12-16', 'Carga de demonstracao', 'Cenário Plano anual 2027 (fictício): sazonalidade 0.85. Planejamento, não resultado realizado.'),
 ('d0000000-0000-0000-0018-000000002703', 'PLANO-2027-03', 'Plano anual 2027: mês 03/2027', '2027-03-01', 'composicao', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-12-16', 'Carga de demonstracao', 'Cenário Plano anual 2027 (fictício): sazonalidade 0.90. Planejamento, não resultado realizado.'),
 ('d0000000-0000-0000-0018-000000002704', 'PLANO-2027-04', 'Plano anual 2027: mês 04/2027', '2027-04-01', 'composicao', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-12-16', 'Carga de demonstracao', 'Cenário Plano anual 2027 (fictício): sazonalidade 0.90. Planejamento, não resultado realizado.'),
 ('d0000000-0000-0000-0018-000000002705', 'PLANO-2027-05', 'Plano anual 2027: mês 05/2027', '2027-05-01', 'composicao', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-12-16', 'Carga de demonstracao', 'Cenário Plano anual 2027 (fictício): sazonalidade 1.00. Planejamento, não resultado realizado.'),
 ('d0000000-0000-0000-0018-000000002706', 'PLANO-2027-06', 'Plano anual 2027: mês 06/2027', '2027-06-01', 'composicao', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-12-16', 'Carga de demonstracao', 'Cenário Plano anual 2027 (fictício): sazonalidade 1.15. Planejamento, não resultado realizado.'),
 ('d0000000-0000-0000-0018-000000002707', 'PLANO-2027-07', 'Plano anual 2027: mês 07/2027', '2027-07-01', 'composicao', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-12-16', 'Carga de demonstracao', 'Cenário Plano anual 2027 (fictício): sazonalidade 1.20. Planejamento, não resultado realizado.'),
 ('d0000000-0000-0000-0018-000000002708', 'PLANO-2027-08', 'Plano anual 2027: mês 08/2027', '2027-08-01', 'composicao', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-12-16', 'Carga de demonstracao', 'Cenário Plano anual 2027 (fictício): sazonalidade 1.10. Planejamento, não resultado realizado.'),
 ('d0000000-0000-0000-0018-000000002709', 'PLANO-2027-09', 'Plano anual 2027: mês 09/2027', '2027-09-01', 'composicao', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-12-16', 'Carga de demonstracao', 'Cenário Plano anual 2027 (fictício): sazonalidade 0.95. Planejamento, não resultado realizado.'),
 ('d0000000-0000-0000-0018-000000002710', 'PLANO-2027-10', 'Plano anual 2027: mês 10/2027', '2027-10-01', 'composicao', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-12-16', 'Carga de demonstracao', 'Cenário Plano anual 2027 (fictício): sazonalidade 0.95. Planejamento, não resultado realizado.'),
 ('d0000000-0000-0000-0018-000000002711', 'PLANO-2027-11', 'Plano anual 2027: mês 11/2027', '2027-11-01', 'composicao', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-12-16', 'Carga de demonstracao', 'Cenário Plano anual 2027 (fictício): sazonalidade 1.00. Planejamento, não resultado realizado.'),
 ('d0000000-0000-0000-0018-000000002712', 'PLANO-2027-12', 'Plano anual 2027: mês 12/2027', '2027-12-01', 'composicao', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-12-16', 'Carga de demonstracao', 'Cenário Plano anual 2027 (fictício): sazonalidade 1.10. Planejamento, não resultado realizado.')
on conflict do nothing;

insert into public.projecao_itens (id, projecao_id, produto_id, quantidade, desconto) values
 ('d0000000-0000-0000-0019-000000270101', 'd0000000-0000-0000-0018-000000002701', 'd0000000-0000-0000-0000-00000000a001', 80, 0),
 ('d0000000-0000-0000-0019-000000270102', 'd0000000-0000-0000-0018-000000002701', 'd0000000-0000-0000-0000-00000000a002', 60, 0),
 ('d0000000-0000-0000-0019-000000270103', 'd0000000-0000-0000-0018-000000002701', 'd0000000-0000-0000-0000-00000000a003', 120, 0.03),
 ('d0000000-0000-0000-0019-000000270104', 'd0000000-0000-0000-0018-000000002701', 'd0000000-0000-0000-0000-00000000a004', 40, 0),
 ('d0000000-0000-0000-0019-000000270105', 'd0000000-0000-0000-0018-000000002701', 'd0000000-0000-0000-0000-00000000a005', 50, 0),
 ('d0000000-0000-0000-0019-000000270106', 'd0000000-0000-0000-0018-000000002701', 'd0000000-0000-0000-0000-00000000a006', 20, 0),
 ('d0000000-0000-0000-0019-000000270107', 'd0000000-0000-0000-0018-000000002701', 'd0000000-0000-0000-0000-00000000a007', 25, 0),
 ('d0000000-0000-0000-0019-000000270108', 'd0000000-0000-0000-0018-000000002701', 'd0000000-0000-0000-0000-00000000a009', 30, 0),
 ('d0000000-0000-0000-0019-000000270109', 'd0000000-0000-0000-0018-000000002701', 'd0000000-0000-0000-0000-00000000a010', 30, 0),
 ('d0000000-0000-0000-0019-000000270201', 'd0000000-0000-0000-0018-000000002702', 'd0000000-0000-0000-0000-00000000a001', 68, 0),
 ('d0000000-0000-0000-0019-000000270202', 'd0000000-0000-0000-0018-000000002702', 'd0000000-0000-0000-0000-00000000a002', 51, 0),
 ('d0000000-0000-0000-0019-000000270203', 'd0000000-0000-0000-0018-000000002702', 'd0000000-0000-0000-0000-00000000a003', 102, 0.03),
 ('d0000000-0000-0000-0019-000000270204', 'd0000000-0000-0000-0018-000000002702', 'd0000000-0000-0000-0000-00000000a004', 34, 0),
 ('d0000000-0000-0000-0019-000000270205', 'd0000000-0000-0000-0018-000000002702', 'd0000000-0000-0000-0000-00000000a005', 43, 0),
 ('d0000000-0000-0000-0019-000000270206', 'd0000000-0000-0000-0018-000000002702', 'd0000000-0000-0000-0000-00000000a006', 17, 0),
 ('d0000000-0000-0000-0019-000000270207', 'd0000000-0000-0000-0018-000000002702', 'd0000000-0000-0000-0000-00000000a007', 21, 0),
 ('d0000000-0000-0000-0019-000000270208', 'd0000000-0000-0000-0018-000000002702', 'd0000000-0000-0000-0000-00000000a009', 26, 0),
 ('d0000000-0000-0000-0019-000000270209', 'd0000000-0000-0000-0018-000000002702', 'd0000000-0000-0000-0000-00000000a010', 26, 0),
 ('d0000000-0000-0000-0019-000000270301', 'd0000000-0000-0000-0018-000000002703', 'd0000000-0000-0000-0000-00000000a001', 72, 0),
 ('d0000000-0000-0000-0019-000000270302', 'd0000000-0000-0000-0018-000000002703', 'd0000000-0000-0000-0000-00000000a002', 54, 0),
 ('d0000000-0000-0000-0019-000000270303', 'd0000000-0000-0000-0018-000000002703', 'd0000000-0000-0000-0000-00000000a003', 108, 0.03),
 ('d0000000-0000-0000-0019-000000270304', 'd0000000-0000-0000-0018-000000002703', 'd0000000-0000-0000-0000-00000000a004', 36, 0),
 ('d0000000-0000-0000-0019-000000270305', 'd0000000-0000-0000-0018-000000002703', 'd0000000-0000-0000-0000-00000000a005', 45, 0),
 ('d0000000-0000-0000-0019-000000270306', 'd0000000-0000-0000-0018-000000002703', 'd0000000-0000-0000-0000-00000000a006', 18, 0),
 ('d0000000-0000-0000-0019-000000270307', 'd0000000-0000-0000-0018-000000002703', 'd0000000-0000-0000-0000-00000000a007', 23, 0),
 ('d0000000-0000-0000-0019-000000270308', 'd0000000-0000-0000-0018-000000002703', 'd0000000-0000-0000-0000-00000000a009', 27, 0),
 ('d0000000-0000-0000-0019-000000270309', 'd0000000-0000-0000-0018-000000002703', 'd0000000-0000-0000-0000-00000000a010', 27, 0),
 ('d0000000-0000-0000-0019-000000270401', 'd0000000-0000-0000-0018-000000002704', 'd0000000-0000-0000-0000-00000000a001', 72, 0),
 ('d0000000-0000-0000-0019-000000270402', 'd0000000-0000-0000-0018-000000002704', 'd0000000-0000-0000-0000-00000000a002', 54, 0),
 ('d0000000-0000-0000-0019-000000270403', 'd0000000-0000-0000-0018-000000002704', 'd0000000-0000-0000-0000-00000000a003', 108, 0.03),
 ('d0000000-0000-0000-0019-000000270404', 'd0000000-0000-0000-0018-000000002704', 'd0000000-0000-0000-0000-00000000a004', 36, 0),
 ('d0000000-0000-0000-0019-000000270405', 'd0000000-0000-0000-0018-000000002704', 'd0000000-0000-0000-0000-00000000a005', 45, 0),
 ('d0000000-0000-0000-0019-000000270406', 'd0000000-0000-0000-0018-000000002704', 'd0000000-0000-0000-0000-00000000a006', 18, 0),
 ('d0000000-0000-0000-0019-000000270407', 'd0000000-0000-0000-0018-000000002704', 'd0000000-0000-0000-0000-00000000a007', 23, 0),
 ('d0000000-0000-0000-0019-000000270408', 'd0000000-0000-0000-0018-000000002704', 'd0000000-0000-0000-0000-00000000a009', 27, 0),
 ('d0000000-0000-0000-0019-000000270409', 'd0000000-0000-0000-0018-000000002704', 'd0000000-0000-0000-0000-00000000a010', 27, 0),
 ('d0000000-0000-0000-0019-000000270501', 'd0000000-0000-0000-0018-000000002705', 'd0000000-0000-0000-0000-00000000a001', 80, 0),
 ('d0000000-0000-0000-0019-000000270502', 'd0000000-0000-0000-0018-000000002705', 'd0000000-0000-0000-0000-00000000a002', 60, 0),
 ('d0000000-0000-0000-0019-000000270503', 'd0000000-0000-0000-0018-000000002705', 'd0000000-0000-0000-0000-00000000a003', 120, 0.03),
 ('d0000000-0000-0000-0019-000000270504', 'd0000000-0000-0000-0018-000000002705', 'd0000000-0000-0000-0000-00000000a004', 40, 0),
 ('d0000000-0000-0000-0019-000000270505', 'd0000000-0000-0000-0018-000000002705', 'd0000000-0000-0000-0000-00000000a005', 50, 0),
 ('d0000000-0000-0000-0019-000000270506', 'd0000000-0000-0000-0018-000000002705', 'd0000000-0000-0000-0000-00000000a006', 20, 0),
 ('d0000000-0000-0000-0019-000000270507', 'd0000000-0000-0000-0018-000000002705', 'd0000000-0000-0000-0000-00000000a007', 25, 0),
 ('d0000000-0000-0000-0019-000000270508', 'd0000000-0000-0000-0018-000000002705', 'd0000000-0000-0000-0000-00000000a009', 30, 0),
 ('d0000000-0000-0000-0019-000000270509', 'd0000000-0000-0000-0018-000000002705', 'd0000000-0000-0000-0000-00000000a010', 30, 0),
 ('d0000000-0000-0000-0019-000000270601', 'd0000000-0000-0000-0018-000000002706', 'd0000000-0000-0000-0000-00000000a001', 92, 0),
 ('d0000000-0000-0000-0019-000000270602', 'd0000000-0000-0000-0018-000000002706', 'd0000000-0000-0000-0000-00000000a002', 69, 0),
 ('d0000000-0000-0000-0019-000000270603', 'd0000000-0000-0000-0018-000000002706', 'd0000000-0000-0000-0000-00000000a003', 138, 0.03),
 ('d0000000-0000-0000-0019-000000270604', 'd0000000-0000-0000-0018-000000002706', 'd0000000-0000-0000-0000-00000000a004', 46, 0),
 ('d0000000-0000-0000-0019-000000270605', 'd0000000-0000-0000-0018-000000002706', 'd0000000-0000-0000-0000-00000000a005', 58, 0),
 ('d0000000-0000-0000-0019-000000270606', 'd0000000-0000-0000-0018-000000002706', 'd0000000-0000-0000-0000-00000000a006', 23, 0),
 ('d0000000-0000-0000-0019-000000270607', 'd0000000-0000-0000-0018-000000002706', 'd0000000-0000-0000-0000-00000000a007', 29, 0),
 ('d0000000-0000-0000-0019-000000270608', 'd0000000-0000-0000-0018-000000002706', 'd0000000-0000-0000-0000-00000000a009', 35, 0),
 ('d0000000-0000-0000-0019-000000270609', 'd0000000-0000-0000-0018-000000002706', 'd0000000-0000-0000-0000-00000000a010', 35, 0),
 ('d0000000-0000-0000-0019-000000270701', 'd0000000-0000-0000-0018-000000002707', 'd0000000-0000-0000-0000-00000000a001', 96, 0),
 ('d0000000-0000-0000-0019-000000270702', 'd0000000-0000-0000-0018-000000002707', 'd0000000-0000-0000-0000-00000000a002', 72, 0),
 ('d0000000-0000-0000-0019-000000270703', 'd0000000-0000-0000-0018-000000002707', 'd0000000-0000-0000-0000-00000000a003', 144, 0.03),
 ('d0000000-0000-0000-0019-000000270704', 'd0000000-0000-0000-0018-000000002707', 'd0000000-0000-0000-0000-00000000a004', 48, 0),
 ('d0000000-0000-0000-0019-000000270705', 'd0000000-0000-0000-0018-000000002707', 'd0000000-0000-0000-0000-00000000a005', 60, 0),
 ('d0000000-0000-0000-0019-000000270706', 'd0000000-0000-0000-0018-000000002707', 'd0000000-0000-0000-0000-00000000a006', 24, 0),
 ('d0000000-0000-0000-0019-000000270707', 'd0000000-0000-0000-0018-000000002707', 'd0000000-0000-0000-0000-00000000a007', 30, 0),
 ('d0000000-0000-0000-0019-000000270708', 'd0000000-0000-0000-0018-000000002707', 'd0000000-0000-0000-0000-00000000a009', 36, 0),
 ('d0000000-0000-0000-0019-000000270709', 'd0000000-0000-0000-0018-000000002707', 'd0000000-0000-0000-0000-00000000a010', 36, 0),
 ('d0000000-0000-0000-0019-000000270801', 'd0000000-0000-0000-0018-000000002708', 'd0000000-0000-0000-0000-00000000a001', 88, 0),
 ('d0000000-0000-0000-0019-000000270802', 'd0000000-0000-0000-0018-000000002708', 'd0000000-0000-0000-0000-00000000a002', 66, 0),
 ('d0000000-0000-0000-0019-000000270803', 'd0000000-0000-0000-0018-000000002708', 'd0000000-0000-0000-0000-00000000a003', 132, 0.03),
 ('d0000000-0000-0000-0019-000000270804', 'd0000000-0000-0000-0018-000000002708', 'd0000000-0000-0000-0000-00000000a004', 44, 0),
 ('d0000000-0000-0000-0019-000000270805', 'd0000000-0000-0000-0018-000000002708', 'd0000000-0000-0000-0000-00000000a005', 55, 0),
 ('d0000000-0000-0000-0019-000000270806', 'd0000000-0000-0000-0018-000000002708', 'd0000000-0000-0000-0000-00000000a006', 22, 0),
 ('d0000000-0000-0000-0019-000000270807', 'd0000000-0000-0000-0018-000000002708', 'd0000000-0000-0000-0000-00000000a007', 28, 0),
 ('d0000000-0000-0000-0019-000000270808', 'd0000000-0000-0000-0018-000000002708', 'd0000000-0000-0000-0000-00000000a009', 33, 0),
 ('d0000000-0000-0000-0019-000000270809', 'd0000000-0000-0000-0018-000000002708', 'd0000000-0000-0000-0000-00000000a010', 33, 0),
 ('d0000000-0000-0000-0019-000000270901', 'd0000000-0000-0000-0018-000000002709', 'd0000000-0000-0000-0000-00000000a001', 76, 0),
 ('d0000000-0000-0000-0019-000000270902', 'd0000000-0000-0000-0018-000000002709', 'd0000000-0000-0000-0000-00000000a002', 57, 0),
 ('d0000000-0000-0000-0019-000000270903', 'd0000000-0000-0000-0018-000000002709', 'd0000000-0000-0000-0000-00000000a003', 114, 0.03),
 ('d0000000-0000-0000-0019-000000270904', 'd0000000-0000-0000-0018-000000002709', 'd0000000-0000-0000-0000-00000000a004', 38, 0),
 ('d0000000-0000-0000-0019-000000270905', 'd0000000-0000-0000-0018-000000002709', 'd0000000-0000-0000-0000-00000000a005', 48, 0),
 ('d0000000-0000-0000-0019-000000270906', 'd0000000-0000-0000-0018-000000002709', 'd0000000-0000-0000-0000-00000000a006', 19, 0),
 ('d0000000-0000-0000-0019-000000270907', 'd0000000-0000-0000-0018-000000002709', 'd0000000-0000-0000-0000-00000000a007', 24, 0),
 ('d0000000-0000-0000-0019-000000270908', 'd0000000-0000-0000-0018-000000002709', 'd0000000-0000-0000-0000-00000000a009', 29, 0),
 ('d0000000-0000-0000-0019-000000270909', 'd0000000-0000-0000-0018-000000002709', 'd0000000-0000-0000-0000-00000000a010', 29, 0),
 ('d0000000-0000-0000-0019-000000271001', 'd0000000-0000-0000-0018-000000002710', 'd0000000-0000-0000-0000-00000000a001', 76, 0),
 ('d0000000-0000-0000-0019-000000271002', 'd0000000-0000-0000-0018-000000002710', 'd0000000-0000-0000-0000-00000000a002', 57, 0),
 ('d0000000-0000-0000-0019-000000271003', 'd0000000-0000-0000-0018-000000002710', 'd0000000-0000-0000-0000-00000000a003', 114, 0.03),
 ('d0000000-0000-0000-0019-000000271004', 'd0000000-0000-0000-0018-000000002710', 'd0000000-0000-0000-0000-00000000a004', 38, 0),
 ('d0000000-0000-0000-0019-000000271005', 'd0000000-0000-0000-0018-000000002710', 'd0000000-0000-0000-0000-00000000a005', 48, 0),
 ('d0000000-0000-0000-0019-000000271006', 'd0000000-0000-0000-0018-000000002710', 'd0000000-0000-0000-0000-00000000a006', 19, 0),
 ('d0000000-0000-0000-0019-000000271007', 'd0000000-0000-0000-0018-000000002710', 'd0000000-0000-0000-0000-00000000a007', 24, 0),
 ('d0000000-0000-0000-0019-000000271008', 'd0000000-0000-0000-0018-000000002710', 'd0000000-0000-0000-0000-00000000a009', 29, 0),
 ('d0000000-0000-0000-0019-000000271009', 'd0000000-0000-0000-0018-000000002710', 'd0000000-0000-0000-0000-00000000a010', 29, 0),
 ('d0000000-0000-0000-0019-000000271101', 'd0000000-0000-0000-0018-000000002711', 'd0000000-0000-0000-0000-00000000a001', 80, 0),
 ('d0000000-0000-0000-0019-000000271102', 'd0000000-0000-0000-0018-000000002711', 'd0000000-0000-0000-0000-00000000a002', 60, 0),
 ('d0000000-0000-0000-0019-000000271103', 'd0000000-0000-0000-0018-000000002711', 'd0000000-0000-0000-0000-00000000a003', 120, 0.03),
 ('d0000000-0000-0000-0019-000000271104', 'd0000000-0000-0000-0018-000000002711', 'd0000000-0000-0000-0000-00000000a004', 40, 0),
 ('d0000000-0000-0000-0019-000000271105', 'd0000000-0000-0000-0018-000000002711', 'd0000000-0000-0000-0000-00000000a005', 50, 0),
 ('d0000000-0000-0000-0019-000000271106', 'd0000000-0000-0000-0018-000000002711', 'd0000000-0000-0000-0000-00000000a006', 20, 0),
 ('d0000000-0000-0000-0019-000000271107', 'd0000000-0000-0000-0018-000000002711', 'd0000000-0000-0000-0000-00000000a007', 25, 0),
 ('d0000000-0000-0000-0019-000000271108', 'd0000000-0000-0000-0018-000000002711', 'd0000000-0000-0000-0000-00000000a009', 30, 0),
 ('d0000000-0000-0000-0019-000000271109', 'd0000000-0000-0000-0018-000000002711', 'd0000000-0000-0000-0000-00000000a010', 30, 0),
 ('d0000000-0000-0000-0019-000000271201', 'd0000000-0000-0000-0018-000000002712', 'd0000000-0000-0000-0000-00000000a001', 88, 0),
 ('d0000000-0000-0000-0019-000000271202', 'd0000000-0000-0000-0018-000000002712', 'd0000000-0000-0000-0000-00000000a002', 66, 0),
 ('d0000000-0000-0000-0019-000000271203', 'd0000000-0000-0000-0018-000000002712', 'd0000000-0000-0000-0000-00000000a003', 132, 0.03),
 ('d0000000-0000-0000-0019-000000271204', 'd0000000-0000-0000-0018-000000002712', 'd0000000-0000-0000-0000-00000000a004', 44, 0),
 ('d0000000-0000-0000-0019-000000271205', 'd0000000-0000-0000-0018-000000002712', 'd0000000-0000-0000-0000-00000000a005', 55, 0),
 ('d0000000-0000-0000-0019-000000271206', 'd0000000-0000-0000-0018-000000002712', 'd0000000-0000-0000-0000-00000000a006', 22, 0),
 ('d0000000-0000-0000-0019-000000271207', 'd0000000-0000-0000-0018-000000002712', 'd0000000-0000-0000-0000-00000000a007', 28, 0),
 ('d0000000-0000-0000-0019-000000271208', 'd0000000-0000-0000-0018-000000002712', 'd0000000-0000-0000-0000-00000000a009', 33, 0),
 ('d0000000-0000-0000-0019-000000271209', 'd0000000-0000-0000-0018-000000002712', 'd0000000-0000-0000-0000-00000000a010', 33, 0)
on conflict do nothing;

insert into public.projecao_modalidades (id, projecao_id, condicao_codigo, participacao) values
 ('d0000000-0000-0000-0020-000000270101', 'd0000000-0000-0000-0018-000000002701', 'PIX', 0.35),
 ('d0000000-0000-0000-0020-000000270102', 'd0000000-0000-0000-0018-000000002701', 'DEBITO', 0.15),
 ('d0000000-0000-0000-0020-000000270103', 'd0000000-0000-0000-0018-000000002701', 'CREDITO-VISTA', 0.20),
 ('d0000000-0000-0000-0020-000000270104', 'd0000000-0000-0000-0018-000000002701', 'CREDITO-3X', 0.15),
 ('d0000000-0000-0000-0020-000000270105', 'd0000000-0000-0000-0018-000000002701', 'CREDITO-6X', 0.10),
 ('d0000000-0000-0000-0020-000000270106', 'd0000000-0000-0000-0018-000000002701', 'CREDITO-10X', 0.05),
 ('d0000000-0000-0000-0020-000000270201', 'd0000000-0000-0000-0018-000000002702', 'PIX', 0.35),
 ('d0000000-0000-0000-0020-000000270202', 'd0000000-0000-0000-0018-000000002702', 'DEBITO', 0.15),
 ('d0000000-0000-0000-0020-000000270203', 'd0000000-0000-0000-0018-000000002702', 'CREDITO-VISTA', 0.20),
 ('d0000000-0000-0000-0020-000000270204', 'd0000000-0000-0000-0018-000000002702', 'CREDITO-3X', 0.15),
 ('d0000000-0000-0000-0020-000000270205', 'd0000000-0000-0000-0018-000000002702', 'CREDITO-6X', 0.10),
 ('d0000000-0000-0000-0020-000000270206', 'd0000000-0000-0000-0018-000000002702', 'CREDITO-10X', 0.05),
 ('d0000000-0000-0000-0020-000000270301', 'd0000000-0000-0000-0018-000000002703', 'PIX', 0.35),
 ('d0000000-0000-0000-0020-000000270302', 'd0000000-0000-0000-0018-000000002703', 'DEBITO', 0.15),
 ('d0000000-0000-0000-0020-000000270303', 'd0000000-0000-0000-0018-000000002703', 'CREDITO-VISTA', 0.20),
 ('d0000000-0000-0000-0020-000000270304', 'd0000000-0000-0000-0018-000000002703', 'CREDITO-3X', 0.15),
 ('d0000000-0000-0000-0020-000000270305', 'd0000000-0000-0000-0018-000000002703', 'CREDITO-6X', 0.10),
 ('d0000000-0000-0000-0020-000000270306', 'd0000000-0000-0000-0018-000000002703', 'CREDITO-10X', 0.05),
 ('d0000000-0000-0000-0020-000000270401', 'd0000000-0000-0000-0018-000000002704', 'PIX', 0.35),
 ('d0000000-0000-0000-0020-000000270402', 'd0000000-0000-0000-0018-000000002704', 'DEBITO', 0.15),
 ('d0000000-0000-0000-0020-000000270403', 'd0000000-0000-0000-0018-000000002704', 'CREDITO-VISTA', 0.20),
 ('d0000000-0000-0000-0020-000000270404', 'd0000000-0000-0000-0018-000000002704', 'CREDITO-3X', 0.15),
 ('d0000000-0000-0000-0020-000000270405', 'd0000000-0000-0000-0018-000000002704', 'CREDITO-6X', 0.10),
 ('d0000000-0000-0000-0020-000000270406', 'd0000000-0000-0000-0018-000000002704', 'CREDITO-10X', 0.05),
 ('d0000000-0000-0000-0020-000000270501', 'd0000000-0000-0000-0018-000000002705', 'PIX', 0.35),
 ('d0000000-0000-0000-0020-000000270502', 'd0000000-0000-0000-0018-000000002705', 'DEBITO', 0.15),
 ('d0000000-0000-0000-0020-000000270503', 'd0000000-0000-0000-0018-000000002705', 'CREDITO-VISTA', 0.20),
 ('d0000000-0000-0000-0020-000000270504', 'd0000000-0000-0000-0018-000000002705', 'CREDITO-3X', 0.15),
 ('d0000000-0000-0000-0020-000000270505', 'd0000000-0000-0000-0018-000000002705', 'CREDITO-6X', 0.10),
 ('d0000000-0000-0000-0020-000000270506', 'd0000000-0000-0000-0018-000000002705', 'CREDITO-10X', 0.05),
 ('d0000000-0000-0000-0020-000000270601', 'd0000000-0000-0000-0018-000000002706', 'PIX', 0.35),
 ('d0000000-0000-0000-0020-000000270602', 'd0000000-0000-0000-0018-000000002706', 'DEBITO', 0.15),
 ('d0000000-0000-0000-0020-000000270603', 'd0000000-0000-0000-0018-000000002706', 'CREDITO-VISTA', 0.20),
 ('d0000000-0000-0000-0020-000000270604', 'd0000000-0000-0000-0018-000000002706', 'CREDITO-3X', 0.15),
 ('d0000000-0000-0000-0020-000000270605', 'd0000000-0000-0000-0018-000000002706', 'CREDITO-6X', 0.10),
 ('d0000000-0000-0000-0020-000000270606', 'd0000000-0000-0000-0018-000000002706', 'CREDITO-10X', 0.05),
 ('d0000000-0000-0000-0020-000000270701', 'd0000000-0000-0000-0018-000000002707', 'PIX', 0.35),
 ('d0000000-0000-0000-0020-000000270702', 'd0000000-0000-0000-0018-000000002707', 'DEBITO', 0.15),
 ('d0000000-0000-0000-0020-000000270703', 'd0000000-0000-0000-0018-000000002707', 'CREDITO-VISTA', 0.20),
 ('d0000000-0000-0000-0020-000000270704', 'd0000000-0000-0000-0018-000000002707', 'CREDITO-3X', 0.15),
 ('d0000000-0000-0000-0020-000000270705', 'd0000000-0000-0000-0018-000000002707', 'CREDITO-6X', 0.10),
 ('d0000000-0000-0000-0020-000000270706', 'd0000000-0000-0000-0018-000000002707', 'CREDITO-10X', 0.05),
 ('d0000000-0000-0000-0020-000000270801', 'd0000000-0000-0000-0018-000000002708', 'PIX', 0.35),
 ('d0000000-0000-0000-0020-000000270802', 'd0000000-0000-0000-0018-000000002708', 'DEBITO', 0.15),
 ('d0000000-0000-0000-0020-000000270803', 'd0000000-0000-0000-0018-000000002708', 'CREDITO-VISTA', 0.20),
 ('d0000000-0000-0000-0020-000000270804', 'd0000000-0000-0000-0018-000000002708', 'CREDITO-3X', 0.15),
 ('d0000000-0000-0000-0020-000000270805', 'd0000000-0000-0000-0018-000000002708', 'CREDITO-6X', 0.10),
 ('d0000000-0000-0000-0020-000000270806', 'd0000000-0000-0000-0018-000000002708', 'CREDITO-10X', 0.05),
 ('d0000000-0000-0000-0020-000000270901', 'd0000000-0000-0000-0018-000000002709', 'PIX', 0.35),
 ('d0000000-0000-0000-0020-000000270902', 'd0000000-0000-0000-0018-000000002709', 'DEBITO', 0.15),
 ('d0000000-0000-0000-0020-000000270903', 'd0000000-0000-0000-0018-000000002709', 'CREDITO-VISTA', 0.20),
 ('d0000000-0000-0000-0020-000000270904', 'd0000000-0000-0000-0018-000000002709', 'CREDITO-3X', 0.15),
 ('d0000000-0000-0000-0020-000000270905', 'd0000000-0000-0000-0018-000000002709', 'CREDITO-6X', 0.10),
 ('d0000000-0000-0000-0020-000000270906', 'd0000000-0000-0000-0018-000000002709', 'CREDITO-10X', 0.05),
 ('d0000000-0000-0000-0020-000000271001', 'd0000000-0000-0000-0018-000000002710', 'PIX', 0.35),
 ('d0000000-0000-0000-0020-000000271002', 'd0000000-0000-0000-0018-000000002710', 'DEBITO', 0.15),
 ('d0000000-0000-0000-0020-000000271003', 'd0000000-0000-0000-0018-000000002710', 'CREDITO-VISTA', 0.20),
 ('d0000000-0000-0000-0020-000000271004', 'd0000000-0000-0000-0018-000000002710', 'CREDITO-3X', 0.15),
 ('d0000000-0000-0000-0020-000000271005', 'd0000000-0000-0000-0018-000000002710', 'CREDITO-6X', 0.10),
 ('d0000000-0000-0000-0020-000000271006', 'd0000000-0000-0000-0018-000000002710', 'CREDITO-10X', 0.05),
 ('d0000000-0000-0000-0020-000000271101', 'd0000000-0000-0000-0018-000000002711', 'PIX', 0.35),
 ('d0000000-0000-0000-0020-000000271102', 'd0000000-0000-0000-0018-000000002711', 'DEBITO', 0.15),
 ('d0000000-0000-0000-0020-000000271103', 'd0000000-0000-0000-0018-000000002711', 'CREDITO-VISTA', 0.20),
 ('d0000000-0000-0000-0020-000000271104', 'd0000000-0000-0000-0018-000000002711', 'CREDITO-3X', 0.15),
 ('d0000000-0000-0000-0020-000000271105', 'd0000000-0000-0000-0018-000000002711', 'CREDITO-6X', 0.10),
 ('d0000000-0000-0000-0020-000000271106', 'd0000000-0000-0000-0018-000000002711', 'CREDITO-10X', 0.05),
 ('d0000000-0000-0000-0020-000000271201', 'd0000000-0000-0000-0018-000000002712', 'PIX', 0.35),
 ('d0000000-0000-0000-0020-000000271202', 'd0000000-0000-0000-0018-000000002712', 'DEBITO', 0.15),
 ('d0000000-0000-0000-0020-000000271203', 'd0000000-0000-0000-0018-000000002712', 'CREDITO-VISTA', 0.20),
 ('d0000000-0000-0000-0020-000000271204', 'd0000000-0000-0000-0018-000000002712', 'CREDITO-3X', 0.15),
 ('d0000000-0000-0000-0020-000000271205', 'd0000000-0000-0000-0018-000000002712', 'CREDITO-6X', 0.10),
 ('d0000000-0000-0000-0020-000000271206', 'd0000000-0000-0000-0018-000000002712', 'CREDITO-10X', 0.05)
on conflict do nothing;

-- Capital operacional de referencia de 02 a 12/2027 (01/2027 ja existe: 320.000).
-- Estoque e fornecedores acompanham a sazonalidade do mes seguinte; demais componentes iguais a janeiro.
insert into public.capital_operacional (id, segmento, competencia, momento, modo, estoque, contas_receber, disponibilidades, equipamentos,
  instalacoes, veiculos, outros_ativos, fornecedores, outros_passivos, criterio_avaliacao, status_dado, origem, data_referencia, responsavel, observacoes) values
 ('d0000000-0000-0000-0021-000000002702', 'baterias', '2027-02-01', 'referencia', 'detalhado', 180000.0000, 40000.0000, 30000.0000, 50000.0000, 30000.0000, 60000.0000, 0, 81000.0000, 0,
  'Estoque ao custo de aquisicao, proporcional a demanda prevista do mes seguinte (ficticio).', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-12-16', 'Carga de demonstracao', 'Plano anual 2027 (ficticio). Posicao de referencia, nao capital medio.'),
 ('d0000000-0000-0000-0021-000000002703', 'baterias', '2027-03-01', 'referencia', 'detalhado', 180000.0000, 40000.0000, 30000.0000, 50000.0000, 30000.0000, 60000.0000, 0, 81000.0000, 0,
  'Estoque ao custo de aquisicao, proporcional a demanda prevista do mes seguinte (ficticio).', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-12-16', 'Carga de demonstracao', 'Plano anual 2027 (ficticio). Posicao de referencia, nao capital medio.'),
 ('d0000000-0000-0000-0021-000000002704', 'baterias', '2027-04-01', 'referencia', 'detalhado', 200000.0000, 40000.0000, 30000.0000, 50000.0000, 30000.0000, 60000.0000, 0, 90000.0000, 0,
  'Estoque ao custo de aquisicao, proporcional a demanda prevista do mes seguinte (ficticio).', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-12-16', 'Carga de demonstracao', 'Plano anual 2027 (ficticio). Posicao de referencia, nao capital medio.'),
 ('d0000000-0000-0000-0021-000000002705', 'baterias', '2027-05-01', 'referencia', 'detalhado', 230000.0000, 40000.0000, 30000.0000, 50000.0000, 30000.0000, 60000.0000, 0, 103500.0000, 0,
  'Estoque ao custo de aquisicao, proporcional a demanda prevista do mes seguinte (ficticio).', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-12-16', 'Carga de demonstracao', 'Plano anual 2027 (ficticio). Posicao de referencia, nao capital medio.'),
 ('d0000000-0000-0000-0021-000000002706', 'baterias', '2027-06-01', 'referencia', 'detalhado', 240000.0000, 40000.0000, 30000.0000, 50000.0000, 30000.0000, 60000.0000, 0, 108000.0000, 0,
  'Estoque ao custo de aquisicao, proporcional a demanda prevista do mes seguinte (ficticio).', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-12-16', 'Carga de demonstracao', 'Plano anual 2027 (ficticio). Posicao de referencia, nao capital medio.'),
 ('d0000000-0000-0000-0021-000000002707', 'baterias', '2027-07-01', 'referencia', 'detalhado', 220000.0000, 40000.0000, 30000.0000, 50000.0000, 30000.0000, 60000.0000, 0, 99000.0000, 0,
  'Estoque ao custo de aquisicao, proporcional a demanda prevista do mes seguinte (ficticio).', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-12-16', 'Carga de demonstracao', 'Plano anual 2027 (ficticio). Posicao de referencia, nao capital medio.'),
 ('d0000000-0000-0000-0021-000000002708', 'baterias', '2027-08-01', 'referencia', 'detalhado', 190000.0000, 40000.0000, 30000.0000, 50000.0000, 30000.0000, 60000.0000, 0, 85500.0000, 0,
  'Estoque ao custo de aquisicao, proporcional a demanda prevista do mes seguinte (ficticio).', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-12-16', 'Carga de demonstracao', 'Plano anual 2027 (ficticio). Posicao de referencia, nao capital medio.'),
 ('d0000000-0000-0000-0021-000000002709', 'baterias', '2027-09-01', 'referencia', 'detalhado', 190000.0000, 40000.0000, 30000.0000, 50000.0000, 30000.0000, 60000.0000, 0, 85500.0000, 0,
  'Estoque ao custo de aquisicao, proporcional a demanda prevista do mes seguinte (ficticio).', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-12-16', 'Carga de demonstracao', 'Plano anual 2027 (ficticio). Posicao de referencia, nao capital medio.'),
 ('d0000000-0000-0000-0021-000000002710', 'baterias', '2027-10-01', 'referencia', 'detalhado', 200000.0000, 40000.0000, 30000.0000, 50000.0000, 30000.0000, 60000.0000, 0, 90000.0000, 0,
  'Estoque ao custo de aquisicao, proporcional a demanda prevista do mes seguinte (ficticio).', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-12-16', 'Carga de demonstracao', 'Plano anual 2027 (ficticio). Posicao de referencia, nao capital medio.'),
 ('d0000000-0000-0000-0021-000000002711', 'baterias', '2027-11-01', 'referencia', 'detalhado', 220000.0000, 40000.0000, 30000.0000, 50000.0000, 30000.0000, 60000.0000, 0, 99000.0000, 0,
  'Estoque ao custo de aquisicao, proporcional a demanda prevista do mes seguinte (ficticio).', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-12-16', 'Carga de demonstracao', 'Plano anual 2027 (ficticio). Posicao de referencia, nao capital medio.'),
 ('d0000000-0000-0000-0021-000000002712', 'baterias', '2027-12-01', 'referencia', 'detalhado', 200000.0000, 40000.0000, 30000.0000, 50000.0000, 30000.0000, 60000.0000, 0, 90000.0000, 0,
  'Estoque ao custo de aquisicao, proporcional a demanda prevista do mes seguinte (ficticio).', 'ficticia', 'Carga de demonstracao (dados sinteticos)', '2026-12-16', 'Carga de demonstracao', 'Plano anual 2027 (ficticio). Posicao de referencia, nao capital medio.')
on conflict do nothing;
