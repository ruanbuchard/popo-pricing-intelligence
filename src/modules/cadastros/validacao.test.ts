import { describe, expect, it } from "vitest";
import { ENTIDADES } from "./entidades";
import { lerNumeroBR, validarCriacao } from "./validacao";

const ler = (t: string) => {
  const r = lerNumeroBR(t);
  return r.ok ? r.valor : "INVALIDO";
};

describe("F05-R03: lerNumeroBR", () => {
  it("lê valores com vírgula decimal", () => {
    expect(ler("350,00")).toBe("350");
    expect(ler("0,01")).toBe("0.01");
    expect(ler("1,2345")).toBe("1.2345");
    expect(ler("500")).toBe("500");
  });
  it("lê separador de milhar em grupos de 3", () => {
    expect(ler("1.250,50")).toBe("1250.5");
    expect(ler("10.000,00")).toBe("10000");
    expect(ler("1.234.567,89")).toBe("1234567.89");
    expect(ler("1.250")).toBe("1250");
  });
  it("aceita R$, % e espaços nas pontas", () => {
    expect(ler(" R$ 1.250,50 ")).toBe("1250.5");
    expect(ler("2,5%")).toBe("2.5");
    expect(ler("2,5 %")).toBe("2.5");
  });
  it("vazio é ausente (null), nunca zero", () => {
    expect(ler("")).toBeNull();
    expect(ler("   ")).toBeNull();
    expect(ler("R$")).toBeNull();
  });
  it("recusa ponto como separador decimal (ambíguo no padrão brasileiro)", () => {
    expect(ler("12.5")).toBe("INVALIDO");
    expect(ler("1.25")).toBe("INVALIDO");
    expect(ler("0.01")).toBe("INVALIDO");
  });
  it("recusa milhar mal formado e textos inválidos", () => {
    for (const t of ["1.2345,00", "12.34,5", "1,234,56", "abc", "1e3", "--1", "1,", ",5", "1 000", "NaN", "Infinity", "0x10"]) {
      expect(ler(t), t).toBe("INVALIDO");
    }
  });
  it("lê negativos para que a validação do campo explique o erro", () => {
    expect(ler("-10,50")).toBe("-10.5");
  });
  it("preserva precisão além do que o JavaScript number guarda", () => {
    expect(ler("9.999.999.999,9999")).toBe("9999999999.9999");
    expect(ler("0,000001")).toBe("0.000001");
    expect(ler("12.345.678.901.234.567,89")).toBe("12345678901234567.89");
  });
});

function form(campos: Record<string, string>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(campos)) f.set(k, v);
  return f;
}

const QUALIDADE = { status_dado: "ficticia", origem: "Teste", data_referencia: "2026-12-14", responsavel: "Teste", vigencia_inicio: "2026-12-14" };

describe("F05-R03: validação de moeda e percentual nos formulários", () => {
  it("percentual digitado em % vira fração com até 6 casas", () => {
    const r = validarCriacao(ENTIDADES.tributos_venda, form({ nome: "Tributo", taxa: "1,2345", ...QUALIDADE }));
    expect(r.ok && r.dados.taxa).toBe("0.012345");
  });
  it("percentual com mais de 4 casas é recusado (coluna numeric(9,6))", () => {
    const r = validarCriacao(ENTIDADES.tributos_venda, form({ nome: "Tributo", taxa: "1,23456", ...QUALIDADE }));
    expect(!r.ok && r.erros.taxa).toContain("4 casas");
  });
  it("percentual de 100% ou negativo é recusado", () => {
    expect(validarCriacao(ENTIDADES.tributos_venda, form({ nome: "Tributo", taxa: "100", ...QUALIDADE })).ok).toBe(false);
    expect(validarCriacao(ENTIDADES.tributos_venda, form({ nome: "Tributo", taxa: "-1", ...QUALIDADE })).ok).toBe(false);
  });
  it("moeda com milhar e duas casas", () => {
    const r = validarCriacao(ENTIDADES.faturamento_previsto, form({ valor_mensal: "200.000,00", ...QUALIDADE }));
    expect(r.ok && r.dados.valor_mensal).toBe("200000");
  });
  it("moeda com 3 casas é recusada; custo aceita até 4", () => {
    expect(validarCriacao(ENTIDADES.faturamento_previsto, form({ valor_mensal: "1,001", ...QUALIDADE })).ok).toBe(false);
    const r = validarCriacao(
      ENTIDADES.custos_aquisicao,
      form({ produto_id: "d0000000-0000-0000-0000-00000000a003", custo_unitario: "350,1234", ...QUALIDADE }),
    );
    expect(r.ok && r.dados.custo_unitario).toBe("350.1234");
  });
  it("moeda negativa ou acima do limite do banco é recusada", () => {
    expect(validarCriacao(ENTIDADES.faturamento_previsto, form({ valor_mensal: "-1,00", ...QUALIDADE })).ok).toBe(false);
    expect(validarCriacao(ENTIDADES.faturamento_previsto, form({ valor_mensal: "10.000.000.000,00", ...QUALIDADE })).ok).toBe(false);
    expect(validarCriacao(ENTIDADES.faturamento_previsto, form({ valor_mensal: "9.999.999.999,99", ...QUALIDADE })).ok).toBe(true);
  });
  it("valor ausente exige status pendente; pendente exige valor vazio", () => {
    const vazio = validarCriacao(ENTIDADES.faturamento_previsto, form({ valor_mensal: "", ...QUALIDADE }));
    expect(!vazio.ok && vazio.erros.valor_mensal).toContain("nunca vira zero");
    const pendente = validarCriacao(ENTIDADES.faturamento_previsto, form({ valor_mensal: "", ...QUALIDADE, status_dado: "pendente" }));
    expect(pendente.ok && pendente.dados.valor_mensal).toBeNull();
  });
});

describe("Custo efetivo detalhado (Fase 10)", () => {
  const VOL60 = "d0000000-0000-0000-0000-00000000a003";
  it("sem componentes, o custo consolidado continua valendo", () => {
    const r = validarCriacao(ENTIDADES.custos_aquisicao, form({ produto_id: VOL60, custo_unitario: "350,00", ...QUALIDADE }));
    expect(r.ok && r.dados.custo_unitario).toBe("350");
    expect(r.ok && r.dados.frete).toBeNull();
  });
  it("com componentes e custo vazio, o servidor calcula a soma (355)", () => {
    const r = validarCriacao(
      ENTIDADES.custos_aquisicao,
      form({ produto_id: VOL60, custo_unitario: "", valor_mercadoria: "350,00", frete: "8,00", tributos_nao_recuperaveis: "5,00", outras_despesas_aquisicao: "2,00", desconto_fornecedor: "10,00", ...QUALIDADE }),
    );
    expect(r.ok && r.dados.custo_unitario).toBe("355");
  });
  it("custo informado diferente da soma é recusado (evita contar duas vezes)", () => {
    const r = validarCriacao(ENTIDADES.custos_aquisicao, form({ produto_id: VOL60, custo_unitario: "358,00", valor_mercadoria: "350,00", frete: "8,00", desconto_fornecedor: "10,00", ...QUALIDADE }));
    expect(!r.ok && r.erros.custo_unitario).toContain("348,00");
  });
  it("componente sem o valor da mercadoria é recusado", () => {
    const r = validarCriacao(ENTIDADES.custos_aquisicao, form({ produto_id: VOL60, custo_unitario: "", frete: "8,00", ...QUALIDADE }));
    expect(r.ok).toBe(false);
  });
  it("custo pendente não aceita componentes", () => {
    const r = validarCriacao(ENTIDADES.custos_aquisicao, form({ produto_id: VOL60, custo_unitario: "", frete: "8,00", ...QUALIDADE, status_dado: "pendente" }));
    expect(!r.ok && r.erros.frete).toContain("pendente");
  });
});

describe("Despesa variável em reais por unidade (Fase 10)", () => {
  it("aceita valor em reais e exige vigência", () => {
    const r = validarCriacao(ENTIDADES.despesas_variaveis_unitarias, form({ nome: "Embalagem", valor_unitario: "2,50", ...QUALIDADE }));
    expect(r.ok && r.dados.valor_unitario).toBe("2.5");
  });
});
