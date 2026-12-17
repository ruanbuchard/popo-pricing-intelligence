import { describe, expect, it } from "vitest";
import { ev } from "./contexto";

describe("QA-04: evidências numéricas exibidas no padrão brasileiro", () => {
  it("quantidade fracionária (Payback interpolado) usa vírgula, sem arredondar", () => {
    expect(ev("x.paybackInterpolado", "Payback interpolado", "1.67", "quantidade", "estimativa").exibicao).toBe("1,67");
    expect(ev("x", "y", "-0.5", "quantidade", "estimativa").exibicao).toBe("-0,5");
  });

  it("quantidades inteiras ficam como estão; o valor bruto não muda", () => {
    const e = ev("x", "Produtos ativos", 10, "quantidade", "fato_simulado");
    expect(e.exibicao).toBe("10");
    expect(e.valor).toBe("10");
    expect(ev("x", "y", "1.67", "quantidade", "estimativa").valor).toBe("1.67");
  });
});
