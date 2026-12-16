"use client";

import {
  BadgePercent, BatteryCharging, Bot, Calculator, ClipboardList, CreditCard, Factory, FileSpreadsheet, Gauge, PiggyBank, TrendingUp, History,
  Landmark, type LucideIcon, Receipt, Recycle, Settings, SlidersHorizontal, Upload, Wallet,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Papel } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { type IconeNav, NAVEGACAO } from "./navegacao";

const ICONES: Record<IconeNav, LucideIcon> = {
  dashboard: Gauge, precificacao: Calculator, simulador: SlidersHorizontal, dre: FileSpreadsheet, rentabilidade: TrendingUp, investimentos: PiggyBank, ia: Bot, baterias: BatteryCharging,
  fornecedores: Factory, custos: History, tributos: Landmark, variaveis: BadgePercent, fixas: Wallet,
  pagamento: CreditCard, usadas: Recycle, politica: Receipt, auditoria: ClipboardList, importacao: Upload, configuracoes: Settings,
};

export function MenuLateral({ papel }: { papel: Papel }) {
  const atual = usePathname();
  return (
    <nav aria-label="Menu principal" className="flex flex-col gap-5 px-3 py-4">
      {NAVEGACAO.map(({ grupo, itens }) => (
        <div key={grupo}>
          <p className="px-2 pb-1.5 text-[11px] font-semibold tracking-wide text-white/65 uppercase">{grupo}</p>
          <ul className="flex flex-col gap-0.5">
            {itens.map((item) => {
              const Icone = ICONES[item.icone];
              const ativo = item.href === "/" ? atual === "/" : atual.startsWith(item.href);
              const restrito = item.papeis !== undefined && !item.papeis.includes(papel);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={ativo ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm transition-colors",
                      ativo ? "bg-white/12 font-medium text-white" : "text-white/75 hover:bg-white/8 hover:text-white",
                      restrito && "opacity-50",
                    )}
                  >
                    <Icone className="size-4 shrink-0" aria-hidden />
                    <span className="flex-1 leading-snug">{item.rotulo}</span>
                    {item.emDesenvolvimento ? (
                      <span className="rounded bg-white/10 px-1.5 py-px text-[10px] text-white/75" title={`Em desenvolvimento: ${item.emDesenvolvimento}`}>
                        {item.emDesenvolvimento.replace("Fase ", "F")}
                      </span>
                    ) : null}
                    {restrito ? <span className="sr-only">(acesso restrito)</span> : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
