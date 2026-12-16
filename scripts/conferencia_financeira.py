#!/usr/bin/env python3
"""
Conferência financeira INDEPENDENTE (Fase 12.3).

Recalcula, sem usar o código TypeScript do sistema, os indicadores dos cenários
fictícios da demonstração. Usa só a biblioteca padrão do Python (decimal).
Os parâmetros abaixo são copiados da carga de demonstração
(supabase/demo/dados_ficticios.sql); nada aqui representa a Popô Baterias.

Uso: python3 -I scripts/conferencia_financeira.py [--json]
"""
import json
import sys
from decimal import ROUND_HALF_UP, Decimal as D, getcontext

getcontext().prec = 40
C = D("0.01")


def r2(x: D) -> D:
    return x.quantize(C, ROUND_HALF_UP)


PRECO = {"VOL-45": D(400), "VOL-50": D(430), "VOL-60": D(500), "KRO-60E": D(600), "KRO-70": D(560),
         "KRO-75A": D(880), "TEN-90": D(750), "TEN-M5": D(130), "VOL-M8": D(180)}
CUSTO_2026 = {"VOL-45": D(280), "VOL-50": D(300), "VOL-60": D(350), "KRO-60E": D(420), "KRO-70": D(390),
              "KRO-75A": D(610), "TEN-90": D(520), "TEN-M5": D(85), "VOL-M8": D(120)}
# 2027-01: VOL-60 com custo efetivo detalhado 350 + 8 + 5 + 2 − 10 = 355.
CUSTO_2027_01 = dict(CUSTO_2026, **{"VOL-60": D(355)})
# 2027-07: reajuste fictício de 4% da Voltara (aquisição).
CUSTO_2027_07 = dict(CUSTO_2027_01, **{"VOL-45": D("291.20"), "VOL-50": D("312.00"), "VOL-60": D("369.00"), "VOL-M8": D("124.80")})
TRIBUTOS = D("0.10")
DESP_VAR = D("0.02") + D("0.01")
DESP_UNIT = D("1.50")
MODALIDADES = {"PIX": (D("0.35"), D("0")), "DEBITO": (D("0.15"), D("0.012")), "CREDITO-VISTA": (D("0.20"), D("0.025")),
               "CREDITO-3X": (D("0.15"), D("0.04")), "CREDITO-6X": (D("0.10"), D("0.06")), "CREDITO-10X": (D("0.05"), D("0.09"))}
FIXAS = D(8000) + D(15000) + D(2000) + D(2500) + D(2500)

# Composição de janeiro (MIX-2027-01): quantidade e desconto por item.
BASE = {"VOL-45": (80, D(0)), "VOL-50": (60, D(0)), "VOL-60": (120, D("0.03")), "KRO-60E": (40, D(0)), "KRO-70": (50, D(0)),
        "KRO-75A": (20, D(0)), "TEN-90": (25, D(0)), "TEN-M5": (30, D(0)), "VOL-M8": (30, D(0))}
# Sazonalidade fictícia do plano anual 2027 (inverno e fim de ano mais fortes).
SAZONALIDADE = [D("1.00"), D("0.85"), D("0.90"), D("0.90"), D("1.00"), D("1.15"), D("1.20"), D("1.10"), D("0.95"), D("0.95"), D("1.00"), D("1.10")]


def quantidades(mes: int) -> dict:
    f = SAZONALIDADE[mes - 1]
    return {k: (int((D(q) * f).quantize(D(1), ROUND_HALF_UP)), d) for k, (q, d) in BASE.items()}


def dre_composicao(itens: dict, custos: dict) -> dict:
    rb = sum(D(q) * PRECO[k] for k, (q, d) in itens.items())
    fat = sum(D(q) * r2(PRECO[k] * (1 - d)) for k, (q, d) in itens.items())
    qtd = sum(D(q) for q, _ in itens.values())
    cmv = sum(D(q) * custos[k] for k, (q, _) in itens.items())
    taxa_mod = sum(p * t for p, t in MODALIDADES.values())
    rb, desc = r2(rb), r2(rb - fat)
    trib, cmv = r2(fat * TRIBUTOS), r2(cmv)
    dv = r2(fat * DESP_VAR) + r2(qtd * DESP_UNIT)
    tx, df = r2(fat * taxa_mod), r2(FIXAS)
    fat_l = rb - desc
    rl = fat_l - trib
    lb = rl - cmv
    mc = lb - dv - tx
    ro = mc - df
    mc_pct = mc / fat_l
    pe = df / mc_pct if mc > 0 else None
    return {
        "quantidade": int(qtd), "faturamento": fat_l, "tributos": trib, "cmv": cmv, "despesasVariaveis": dv, "taxasFinanceiras": tx,
        "margemContribuicao": mc, "despesasFixas": df, "resultadoOperacional": ro,
        "margemContribuicaoPct": mc_pct, "margemOperacionalPct": ro / fat_l,
        "pontoEquilibrio": pe, "margemSegurancaPct": (fat_l - pe) / fat_l if pe is not None else None,
        "gao": mc / ro if ro > 0 else None,
    }


def plano_anual() -> list:
    out = []
    for m in range(1, 13):
        custos = CUSTO_2027_07 if m >= 7 else CUSTO_2027_01
        out.append({"mes": f"2027-{m:02d}", **dre_composicao(quantidades(m), custos)})
    return out


def capital(mes: int) -> D:
    f = SAZONALIDADE[mes % 12]  # estoque acompanha a demanda do mês seguinte
    estoque = r2(D(200000) * f)
    fornecedores = r2(D(90000) * f)
    return estoque + D(40000) + D(30000) + D(50000) + D(30000) + D(60000) - fornecedores


def investimento(inicial: D, fluxos: list, tma: D) -> dict:
    acumulado, payback = -inicial, None
    for i, f in enumerate(fluxos, 1):
        acumulado += f
        if payback is None and acumulado >= 0:
            payback = i
    vpl = -inicial + sum(f / (1 + tma) ** t for t, f in enumerate(fluxos, 1))
    roi = (sum(fluxos) - inicial) / inicial
    # TIR por bisseção (fluxo convencional).
    lo, hi = D("-0.99"), D(10)
    npv = lambda r: -inicial + sum(f / (1 + r) ** t for t, f in enumerate(fluxos, 1))
    for _ in range(300):
        mid = (lo + hi) / 2
        if npv(mid) > 0:
            lo = mid
        else:
            hi = mid
    return {"roi": roi, "payback": payback, "vpl": vpl, "tir": (lo + hi) / 2}


def conferir() -> dict:
    jan_mix = dre_composicao(BASE, CUSTO_2027_01)
    ref = {"faturamento": D(200000), "rl": D(180000), "cmv": D(119000), "dv": D(6000), "tx": D(5000), "df": D(30000)}
    mc_ref = ref["rl"] - ref["cmv"] - ref["dv"] - ref["tx"]
    ro_ref = mc_ref - ref["df"]
    tma_testador = (1 + D("0.12")) ** (D(1) / 12) - 1
    return {
        "MIX-2027-01": jan_mix,
        "REF-2027-01": {"margemContribuicao": mc_ref, "resultadoOperacional": ro_ref, "pontoEquilibrio": ref["df"] / (mc_ref / ref["faturamento"]),
                         "gao": mc_ref / ro_ref, "rentabilidadeMensal": ro_ref / D(320000), "giro": ref["faturamento"] / D(320000)},
        "PLANO-2027": plano_anual(),
        "CAPITAL-2027": {f"2027-{m:02d}": capital(m) for m in range(1, 13)},
        "INV-CAMPANHA": investimento(D(10000), [D(6000), D(6000)], D("0.10")),
        "INV-TESTADOR": investimento(D(30000), [D(3000)] * 12, tma_testador),
        "INV-SISTEMA": investimento(D(24000), [D(1000)] * 24, D("0.015")),
    }


if __name__ == "__main__":
    res = conferir()
    conv = lambda o: str(o) if isinstance(o, D) else o
    if "--json" in sys.argv:
        print(json.dumps(res, default=conv, indent=1))
    else:
        j = res["MIX-2027-01"]
        print("MIX-2027-01 resultado operacional:", r2(j["resultadoOperacional"]))
        tot_fat = tot_ro = D(0)
        for m in res["PLANO-2027"]:
            tot_fat += m["faturamento"]; tot_ro += m["resultadoOperacional"]
            print(m["mes"], m["quantidade"], r2(m["faturamento"]), r2(m["margemContribuicao"]), r2(m["resultadoOperacional"]),
                  "PE", r2(m["pontoEquilibrio"]) if m["pontoEquilibrio"] else "-", "MS%", (m["margemSegurancaPct"] * 100).quantize(C) if m["margemSegurancaPct"] is not None else "-")
        print("Ano: faturamento", r2(tot_fat), "resultado operacional", r2(tot_ro))
        for k in ("REF-2027-01", "INV-CAMPANHA", "INV-TESTADOR", "INV-SISTEMA"):
            print(k, {a: (r2(b) if isinstance(b, D) and abs(b) > 1 else (b.quantize(D("0.000001")) if isinstance(b, D) else b)) for a, b in res[k].items()})
        print("Capital:", {k: str(v) for k, v in res["CAPITAL-2027"].items()})
