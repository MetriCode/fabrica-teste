// O verify decide o que entra na main, então ele também precisa de prova.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";

const VERIFY = resolve("scripts/verify.mjs");
const SPEC = "- **ABC-01:** um mais um é dois.\n";
const teste = (corpo, nome = "ABC-01: soma") =>
  `import assert from "node:assert/strict";\nimport { test } from "node:test";\ntest("${nome}", ${corpo});\n`;
const BOM = { "docs/specs/a.md": SPEC, "test/a.test.mjs": teste("() => assert.equal(1 + 1, 2)") };

function verificar(arquivos, { git = true } = {}) {
  const pasta = mkdtempSync(join(tmpdir(), "verify-"));
  try {
    for (const [nome, conteudo] of Object.entries(arquivos)) {
      mkdirSync(dirname(join(pasta, nome)), { recursive: true });
      writeFileSync(join(pasta, nome), conteudo);
    }
    const limpo = Object.fromEntries(Object.entries(process.env)
      .filter(([n]) => !n.startsWith("GIT_") && n !== "GITHUB_STEP_SUMMARY" && n !== "NODE_TEST_CONTEXT"));
    if (git) assert.equal(spawnSync("git", ["init", "-q"], { cwd: pasta, env: limpo }).status, 0);
    const r = spawnSync(process.execPath, [VERIFY], { cwd: pasta, encoding: "utf8", env: limpo });
    return { codigo: r.status, saida: r.stdout };
  } finally {
    rmSync(pasta, { recursive: true, force: true });
  }
}

test("aprova um projeto correto", () => {
  const r = verificar(BOM);
  assert.equal(r.codigo, 0, r.saida);
  assert.match(r.saida, /RESULTADO: aprovado/);
  assert.match(r.saida, /^ok\s+testes \(\d+ ms\)$/m);
});

for (const [nome, mudanca, motivo] of [
  ["teste falhando", { "test/a.test.mjs": teste("() => assert.equal(1 + 1, 3)") }, /testes falhando: .*ABC-01/],
  ["teste pulado", { "test/a.test.mjs": teste("{ skip: true }, () => {}") + teste("() => {}", "ABC-01: outro").split("\n").slice(2).join("\n") }, /teste pulado/],
  ["código com sintaxe quebrada", { "src/a.mjs": "export const = 1;\n" }, /src\/a\.mjs não é código válido/],
  ["regra sem teste", { "docs/specs/a.md": `${SPEC}- **ABC-02:** outra regra.\n` }, /ABC-02 da spec não tem teste/],
  ["teste que cita regra inexistente", { "docs/specs/a.md": "sem regras\n" }, /ABC-01, que não existe/],
  ["arquivo .env", { ".env": "A=1\n" }, /\.env não pode entrar/],
]) {
  test(`reprova ${nome}`, () => {
    const r = verificar({ ...BOM, ...mudanca });
    assert.equal(r.codigo, 1, r.saida);
    assert.match(r.saida, motivo);
  });
}

test("reprova projeto sem nenhum teste", () => {
  const r = verificar({ "src/a.mjs": "export const a = 1;\n" });
  assert.equal(r.codigo, 1, r.saida);
  assert.match(r.saida, /nenhum arquivo de teste/);
});

test("reprova um segredo e não repete o valor na saída", () => {
  const falso = ["ghp", "a1B2".repeat(9)].join("_");
  const r = verificar({ ...BOM, "src/a.mjs": `export const t = "${falso}";\n` });
  assert.equal(r.codigo, 1, r.saida);
  assert.match(r.saida, /src\/a\.mjs:1 parece ter token do GitHub/);
  assert.ok(!r.saida.includes(falso));
});

test("fora de um repositório git, o erro é da fábrica e não do código", () => {
  const r = verificar(BOM, { git: false });
  assert.equal(r.codigo, 2, r.saida);
  assert.match(r.saida, /RESULTADO: erro da fábrica/);
});
