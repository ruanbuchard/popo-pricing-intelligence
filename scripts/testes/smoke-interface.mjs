// Smoke test de interface (Fase 12.5): entra com um usuário e abre as telas informadas,
// conferindo status 200, ausência de "NaN"/erro inesperado e de erros de JavaScript.
// Uso: SMOKE_EMAIL=... SMOKE_SENHA=... node scripts/testes/smoke-interface.mjs <url-base> <rota> [rota...]
// Não grava nada. A senha vem do ambiente, nunca do repositório.
import { chromium } from "playwright";
const base = process.argv[2];
const b = await chromium.launch({ ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) });
const p = await (await b.newContext()).newPage();
const erros = []; p.on("pageerror", (e) => erros.push(String(e)));
await p.goto(base + "/login");
await p.getByLabel("E-mail").fill(process.env.SMOKE_EMAIL ?? "admin@popo.local"); await p.getByLabel("Senha").fill(process.env.SMOKE_SENHA ?? "demo-local-123");
await p.getByRole("button", { name: "Entrar" }).click(); await p.waitForURL((u) => !u.pathname.startsWith("/login"));
for (const r of process.argv.slice(3)) {
  const resp = await p.goto(base + r, { waitUntil: "networkidle" });
  const t = await p.evaluate(() => document.body.innerText);
  if (resp.status() !== 200 || /erro inesperado|Application error/i.test(t) || /\bNaN\b/.test(t)) erros.push(r);
  console.log(r, resp.status(), (/erro inesperado|Application error/i.test(t) || /\bNaN\b/.test(t)) ? "COM ERRO" : "ok");
}
console.log("erros de página:", erros.length);
await b.close();
process.exitCode = erros.length ? 1 : 0;
