import Link from "next/link";
import { classesBotao } from "@/components/ui/botao";

export default function NaoEncontrada() {
  return (
    <main id="conteudo" className="mx-auto mt-16 max-w-xl px-4">
      <p className="text-xs font-semibold tracking-wide text-primaria uppercase">Página não encontrada</p>
      <h1 className="mt-1 text-2xl font-semibold text-texto">Este endereço não existe</h1>
      <p className="mt-2 text-sm text-suave">Confira o endereço ou volte ao dashboard. Pelo menu lateral você chega a todas as telas.</p>
      <Link href="/" className={`${classesBotao("primario")} mt-4`}>Ir para o dashboard</Link>
    </main>
  );
}
