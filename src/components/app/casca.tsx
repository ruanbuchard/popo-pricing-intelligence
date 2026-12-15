import { BatteryCharging, LogOut } from "lucide-react";
import type { ReactNode } from "react";
import { sair } from "@/app/login/acoes";
import { Selo } from "@/components/ui/selo";
import { ROTULO_PAPEL, type UsuarioAtual } from "@/lib/auth";
import { checkServerEnv } from "@/lib/env";
import { versaoAplicacao } from "@/lib/versao";
import { AvisoFicticio } from "./aviso-ficticio";
import { MenuLateral } from "./menu-lateral";

const AMBIENTES: Record<string, { rotulo: string; tom: "azul" | "ambar" | "verde" }> = {
  development: { rotulo: "Desenvolvimento", tom: "azul" },
  staging: { rotulo: "Homologação", tom: "ambar" },
  production: { rotulo: "Produção", tom: "verde" },
};

export function Casca({ usuario, children }: { usuario: UsuarioAtual; children: ReactNode }) {
  const env = checkServerEnv();
  const ambiente = AMBIENTES[env.ok ? env.env.APP_ENV : ""] ?? { rotulo: "Desconhecido", tom: "ambar" as const };
  const iniciais = usuario.nome.split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("");
  return (
    <div className="flex min-h-screen">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2">
        Pular para o conteúdo
      </a>
      <aside className="hidden w-64 shrink-0 flex-col bg-marinho-900 text-white lg:flex">
        <div className="flex h-14 items-center gap-2.5 border-b border-white/10 px-5">
          <span className="flex size-8 items-center justify-center rounded-md bg-primaria">
            <BatteryCharging className="size-4" aria-hidden />
          </span>
          <div className="leading-tight">
            <p className="text-sm font-semibold">Popô Pricing</p>
            <p className="text-[11px] text-white/55">Intelligence</p>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto">
          <MenuLateral papel={usuario.papel} />
        </div>
        <div className="border-t border-white/10 px-5 py-3 text-[11px] text-white/50">Versão {versaoAplicacao()}</div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 flex h-14 items-center gap-3 border-b border-borda bg-white/95 px-4 backdrop-blur lg:px-6">
          <details className="relative lg:hidden">
            <summary className="cursor-pointer list-none rounded-md border border-borda px-2.5 py-1.5 text-sm">Menu</summary>
            <div className="absolute top-10 left-0 z-20 max-h-[80vh] w-64 overflow-y-auto rounded-lg bg-marinho-900 shadow-lg">
              <MenuLateral papel={usuario.papel} />
            </div>
          </details>
          <div className="hidden sm:block">
            <AvisoFicticio compacto />
          </div>
          <div className="ml-auto flex items-center gap-3">
            <Selo tom={ambiente.tom} titulo="Ambiente da aplicação">
              {ambiente.rotulo}
            </Selo>
            <span className="hidden text-xs text-suave md:inline">v{versaoAplicacao()}</span>
            <div className="flex items-center gap-2.5 border-l border-borda pl-3">
              <span aria-hidden className="flex size-8 items-center justify-center rounded-full bg-primaria-clara text-xs font-semibold text-primaria-escura">
                {iniciais}
              </span>
              <div className="hidden leading-tight sm:block">
                <p className="text-sm font-medium">{usuario.nome}</p>
                <p className="text-xs text-suave">{ROTULO_PAPEL[usuario.papel]}</p>
              </div>
              <form action={sair}>
                <button type="submit" className="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm text-suave hover:bg-fundo hover:text-texto" title="Sair">
                  <LogOut className="size-4" aria-hidden />
                  <span className="sr-only md:not-sr-only">Sair</span>
                </button>
              </form>
            </div>
          </div>
        </header>
        <main id="conteudo" className="min-w-0 flex-1 px-4 py-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
