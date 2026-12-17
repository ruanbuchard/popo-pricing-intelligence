import { describe, expect, it } from "vitest";
import { Decimal } from "@/modules/pricing-engine";
import { leituraMargemSeguranca } from "./margem-seguranca";

describe("QA-03: leitura da margem de segurança conforme o sinal", () => {
  it("positiva: folga em reais e texto de quanto pode cair", () => {
    // Caso A3 da validação: faturamento 100.000, PE 60.000 → margem 40.000.
    const l = leituraMargemSeguranca(new Decimal("100000").minus("60000"), null);
    expect(l).toMatchObject({ situacao: "folga", destaque: "Folga sobre o equilíbrio: R$ 40.000,00" });
    expect(l.ajuda).toContain("pode cair antes do prejuízo");
  });

  it("negativa: diz que a projeção está abaixo do equilíbrio e mostra a distância em reais (valor absoluto)", () => {
    // Caso A5: faturamento 5.000; MC 725 (14,5%); fixas 30.000 → PE 206.896,55...; margem = 5.000 − PE.
    const pe = new Decimal("30000").div(new Decimal("725").div("5000"));
    const l = leituraMargemSeguranca(new Decimal("5000").minus(pe), null);
    expect(l.situacao).toBe("abaixo");
    expect(l.destaque).toBe("Abaixo do equilíbrio em R$ 201.896,55");
    expect(l.ajuda).toContain("já está abaixo do ponto de equilíbrio");
    expect(l.ajuda).not.toContain("pode cair antes");
  });

  it("zero: exatamente no equilíbrio", () => {
    expect(leituraMargemSeguranca(new Decimal(0), null)).toMatchObject({ situacao: "equilibrio", destaque: "Exatamente no equilíbrio" });
  });

  it("indisponível: mostra o motivo do motor", () => {
    expect(leituraMargemSeguranca(null, "Depende do ponto de equilíbrio.")).toEqual({ destaque: null, ajuda: "Depende do ponto de equilíbrio.", situacao: "indisponivel" });
  });
});
