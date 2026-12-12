import { describe, expect, it } from "vitest";
import pacote from "../../package.json";
import { versaoAplicacao } from "./versao";

describe("versaoAplicacao", () => {
  it("usa a versao do package.json quando APP_VERSION nao existe", () => {
    expect(versaoAplicacao({})).toBe(pacote.version);
  });
  it("trata APP_VERSION vazia como ausente", () => {
    expect(versaoAplicacao({ APP_VERSION: " " })).toBe(pacote.version);
  });
  it("da prioridade a APP_VERSION preenchida", () => {
    expect(versaoAplicacao({ APP_VERSION: "9.9.9" })).toBe("9.9.9");
  });
});
