import { describe, expect, it } from "vitest";
import {
  analisarInvestimento,
  aplicarAjustesInvestimento,
  compararInvestimentos,
  converterTaxa,
  Decimal,
  MSG_NAO_RECUPERADO,
  taxaInternaRetorno,
  type EntradaInvestimento,
} from "./index";

// Valores esperados calculados à parte (Python decimal, precisão 40), nunca pelo próprio motor.
const constante = (n: number, b: string, c = "0") => Array.from({ length: n }, () => ({ beneficio: b, custo: c }));
const proj = (over: Partial<EntradaInvestimento> = {}): EntradaInvestimento => ({
  investimentoInicial: "10000",
  periodicidade: "mensal",
  periodos: constante(2, "6000"),
  valorResidual: "0",
  tma: "0.10",
  tmaPeriodicidade: "mensal",
  ...over,
});
const f = (d: Decimal | null, n = 2) => (d === null ? null : d.toFixed(n));

describe("Cenário obrigatório: 10.000; 6.000 + 6.000; TMA 10% a.m.", () => {
  const r = analisarInvestimento(proj());
  it("ROI acumulado 20%", () => {
    expect(f(r.ganhoLiquido)).toBe("2000.00");
    expect(f(r.roi, 4)).toBe("0.2000");
  });
  it("Payback simples 2 meses; interpolado ≈ 1,67 só sob fluxo uniforme", () => {
    expect(r.paybackSimples.periodo).toBe(2);
    expect(f(r.paybackSimples.interpolado, 4)).toBe("1.6667");
  });
  it("VPL ≈ R$ 413,22", () => expect(f(r.vpl, 6)).toBe("413.223140"));
  it("TIR mensal ≈ 13,07% (única, fluxo convencional)", () => {
    expect(r.tir.situacao).toBe("unica");
    expect(f(r.tir.valor, 8)).toBe("0.13066239");
    expect(f(r.tir.anualEquivalente, 4)).toBe("3.3651"); // (1,1307)^12 − 1: não confundir com 13,07% ao ano
  });
  it("investimento aparece uma única vez (período 0)", () => {
    expect(r.fluxos.map((x) => x.toFixed(0))).toEqual(["-10000", "6000", "6000"]);
  });
});

describe("ROI", () => {
  it("exemplo: 5.000 investidos, 8.000 de benefício líquido → ganho 3.000, ROI 60%", () => {
    const r = analisarInvestimento(proj({ investimentoInicial: "5000", periodos: [{ beneficio: "5000", custo: "0" }, { beneficio: "3000", custo: "0" }], tma: null }));
    expect(f(r.beneficioLiquidoAcumulado)).toBe("8000.00");
    expect(f(r.ganhoLiquido)).toBe("3000.00");
    expect(f(r.roi, 4)).toBe("0.6000");
  });
  it("ROI negativo é válido", () => {
    const r = analisarInvestimento(proj({ periodos: constante(2, "3000", "500") }));
    expect(f(r.roi, 4)).toBe("-0.5000");
  });
  it("investimento nulo, negativo ou ausente: indisponível", () => {
    for (const v of ["0", "-1", null]) {
      const r = analisarInvestimento(proj({ investimentoInicial: v }));
      expect(r.roi).toBeNull();
      expect(r.erros.length).toBeGreaterThan(0);
    }
  });
});

describe("Payback", () => {
  it("30.000 com 3.000 por mês: 10 meses", () => {
    expect(analisarInvestimento(proj({ investimentoInicial: "30000", periodos: constante(12, "3000"), tma: null })).paybackSimples.periodo).toBe(10);
  });
  it("não recuperado no horizonte não é zero", () => {
    const r = analisarInvestimento(proj({ investimentoInicial: "30000", periodos: constante(6, "3000"), tma: null }));
    expect(r.paybackSimples.periodo).toBeNull();
    expect(r.paybackSimples.mensagem).toBe(MSG_NAO_RECUPERADO);
  });
  it("fluxo variável", () => {
    const r = analisarInvestimento(proj({ investimentoInicial: "10000", periodos: [{ beneficio: "1000", custo: "0" }, { beneficio: "4000", custo: "0" }, { beneficio: "8000", custo: "0" }], tma: null }));
    expect(r.paybackSimples.periodo).toBe(3);
    expect(f(r.paybackSimples.interpolado, 4)).toBe("2.6250"); // 2 + 5.000/8.000
  });
  it("Payback descontado com TMA 1% a.m.: 11º mês (interpolado ≈ 10,59)", () => {
    const r = analisarInvestimento(proj({ investimentoInicial: "30000", periodos: constante(12, "3000"), tma: "0.01" }));
    expect(r.paybackDescontado!.periodo).toBe(11);
    expect(f(r.paybackDescontado!.interpolado, 4)).toBe("10.5898");
    expect(f(r.vpl, 6)).toBe("3765.232420");
  });
});

describe("VPL e taxas", () => {
  it("taxa zero: VPL = soma dos fluxos − investimento", () => {
    expect(f(analisarInvestimento(proj({ tma: "0" })).vpl)).toBe("2000.00");
  });
  it("TMA ausente: VPL não é calculado (taxa nunca presumida)", () => {
    const r = analisarInvestimento(proj({ tma: null }));
    expect(r.vpl).toBeNull();
    expect(r.avisos.join(" ")).toContain("nunca é presumida");
  });
  it("taxa anual em fluxos mensais é convertida: (1,12)^(1/12) − 1", () => {
    expect(converterTaxa(new Decimal("0.12"), "anual", "mensal").toFixed(10)).toBe("0.0094887929");
    const r = analisarInvestimento(proj({ tma: "0.12", tmaPeriodicidade: "anual" }));
    expect(r.taxaConvertida).toContain("(1 + taxa anual)^(1/12)");
    expect(f(r.taxaPeriodo, 10)).toBe("0.0094887929");
  });
  it("taxa ≤ −100% é inválida", () => {
    expect(analisarInvestimento(proj({ tma: "-1" })).erros.join(" ")).toContain("Taxa mínima");
  });
  it("valor residual entra no último período", () => {
    const r = analisarInvestimento(proj({ valorResidual: "1000", tma: "0" }));
    expect(f(r.vpl)).toBe("3000.00");
    expect(r.fluxos.at(-1)!.toFixed(0)).toBe("7000");
  });
  it("capital de giro adicional soma ao desembolso inicial, sem duplicar o investimento", () => {
    const r = analisarInvestimento(proj({ capitalGiroAdicional: "2000", tma: "0" }));
    expect(r.fluxos[0]!.toFixed(0)).toBe("-12000");
    expect(f(r.ganhoLiquido)).toBe("0.00");
  });
});

describe("TIR: casos não convencionais", () => {
  it("sem mudança de sinal", () => {
    expect(taxaInternaRetorno([new Decimal(100), new Decimal(50)], "mensal").situacao).toBe("sem_mudanca_de_sinal");
  });
  it("duas mudanças de sinal com duas raízes (10% e 20%): nenhuma TIR única", () => {
    // −100 + 230/(1+r) − 132/(1+r)² = 0 → r = 10% ou r = 20%
    const t = taxaInternaRetorno([new Decimal(-100), new Decimal(230), new Decimal(-132)], "mensal");
    expect(t.situacao).toBe("multiplas_possiveis");
    expect(t.valor).toBeNull();
    expect(t.candidatas.map((c) => c.toFixed(6))).toEqual(["0.100000", "0.200000"]);
  });
});

describe("Sensibilidade e comparação", () => {
  it("benefícios −20% e atraso de 1 mês, sem alterar o projeto", () => {
    const base = proj({ periodos: constante(3, "6000"), tma: "0" });
    const { entrada } = aplicarAjustesInvestimento(base, { beneficios: "-0.20", atraso: 1 });
    expect(entrada.periodos.map((p) => p.beneficio)).toEqual(["0", "4800", "4800"]);
    expect(base.periodos[0]!.beneficio).toBe("6000");
    expect(f(analisarInvestimento(entrada).ganhoLiquido)).toBe("-400.00");
  });
  it("investimento +10% e nova TMA", () => {
    const { entrada } = aplicarAjustesInvestimento(proj(), { investimento: "0.10", tma: "0.02" });
    expect(entrada.investimentoInicial).toBe("11000");
    expect(entrada.tma).toBe("0.02");
  });
  it("comparação aponta horizontes diferentes e não elege o maior ROI", () => {
    const a = analisarInvestimento(proj());
    const b = analisarInvestimento(proj({ periodos: constante(6, "3000") }));
    const avisos = compararInvestimentos([
      { codigo: "A", nome: "A", resultado: a, tmaInformada: "0.10" },
      { codigo: "B", nome: "B", resultado: b, tmaInformada: "0.10" },
    ]);
    expect(avisos.join(" ")).toContain("horizontes diferentes");
    expect(avisos.join(" ")).toContain("não é automaticamente o melhor");
  });
});

describe("F11-R03: payback com fluxos negativos depois da recuperação", () => {
  it("mantém o primeiro momento de recuperação e alerta quando o acumulado volta a ficar negativo", () => {
    // −10.000; +6.000; +6.000 (acumulado +2.000, recupera no 2); −5.000 (acumulado −3.000).
    const r = analisarInvestimento(proj({ periodos: [{ beneficio: "6000", custo: "0" }, { beneficio: "6000", custo: "0" }, { beneficio: "0", custo: "5000" }] }));
    expect(r.paybackSimples.periodo).toBe(2);
    expect(r.avisos.some((a) => a.includes("volta a ficar negativo"))).toBe(true);
  });

  it("sem recaída, não há alerta", () => {
    const r = analisarInvestimento(proj({}));
    expect(r.avisos.some((a) => a.includes("volta a ficar negativo"))).toBe(false);
  });

  it("recaída que se recupera de novo continua com o primeiro payback e o alerta", () => {
    const r = analisarInvestimento(proj({ periodos: [{ beneficio: "6000", custo: "0" }, { beneficio: "6000", custo: "0" }, { beneficio: "0", custo: "5000" }, { beneficio: "9000", custo: "0" }] }));
    expect(r.paybackSimples.periodo).toBe(2);
    expect(r.avisos.some((a) => a.includes("volta a ficar negativo"))).toBe(true);
    // Fluxos não convencionais (duas trocas de sinal): nenhuma TIR única é apresentada.
    expect(r.tir.valor).toBeNull();
    expect(r.tir.mensagem).toContain("VPL");
  });
});
