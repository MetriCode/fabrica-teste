// Verificação única do projeto: roda igual na máquina e no CI.
// Saída: 0 = aprovado, 1 = reprovado (problema no código), 2 = erro da fábrica (problema aqui).
import { spawnSync } from "node:child_process";
import { appendFileSync, existsSync, readFileSync } from "node:fs";

// Dentro de um hook, o git passa variáveis GIT_* que desviariam os comandos para outro repositório.
const ambiente = Object.fromEntries(
  Object.entries(process.env).filter(([nome]) => !nome.startsWith("GIT_") && nome !== "NODE_TEST_CONTEXT"),
);

function rodar(programa, argumentos, limiteMs = 60_000) {
  const r = spawnSync(programa, argumentos, {
    encoding: "utf8", env: ambiente, timeout: limiteMs, maxBuffer: 64 * 1024 * 1024,
  });
  if (r.error && r.error.code !== "ETIMEDOUT") throw r.error;
  return { codigo: r.status, saida: `${r.stdout}${r.stderr}`, estourou: r.error?.code === "ETIMEDOUT" };
}

function arquivosDoGit() {
  const r = rodar("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"]);
  if (r.codigo !== 0) throw new Error(`git ls-files falhou: ${r.saida.trim()}`);
  return r.saida.split("\0").filter((a) => a && existsSync(a));
}

function sintaxe(arquivos) {
  return arquivos.filter((a) => a.endsWith(".mjs")).flatMap((a) => {
    const r = rodar(process.execPath, ["--check", a]);
    return r.codigo === 0 ? [] : [`${a} não é código válido:\n${r.saida.trim()}`];
  });
}

function testes(arquivos) {
  const alvos = arquivos.filter((a) => /^test\/.*\.test\.mjs$/.test(a));
  if (alvos.length === 0) return ["não há nenhum arquivo de teste em test/"];
  const r = rodar(process.execPath, ["--test", "--test-reporter=tap", ...alvos], 5 * 60_000);
  if (r.estourou) return ["os testes passaram de 5 minutos e foram interrompidos"];
  const total = (nome) => Number(r.saida.match(new RegExp(`^# ${nome} (\\d+)$`, "m"))?.[1] ?? NaN);
  if (Number.isNaN(total("tests"))) throw new Error(`não entendi a saída dos testes:\n${r.saida.slice(-2000)}`);
  const problemas = [];
  if (r.codigo !== 0) {
    const falhas = [...r.saida.matchAll(/^\s*not ok \d+ - (.+)$/gm)].map((m) => m[1]);
    problemas.push(`testes falhando: ${falhas.join("; ") || "veja a saída"}`);
  }
  if (total("pass") === 0) problemas.push("nenhum teste passou");
  // Teste pulado deixa a regra sem prova e o resultado verde.
  if (total("skipped") + total("todo") > 0) problemas.push("há teste pulado ou marcado como pendente");
  return problemas;
}

function regrasComTeste(arquivos) {
  const codigos = (filtro, padrao) => new Set(arquivos.filter(filtro)
    .flatMap((a) => [...readFileSync(a, "utf8").matchAll(padrao)].map((m) => m[1])));
  const naSpec = codigos((a) => a.startsWith("docs/specs/"), /^- \*\*([A-Z]{2,5}-\d{2}):\*\*/gm);
  const nosTestes = codigos((a) => /^test\/.*\.test\.mjs$/.test(a), /^test\("([A-Z]{2,5}-\d{2}):/gm);
  return [
    ...[...naSpec].filter((c) => !nosTestes.has(c)).map((c) => `a regra ${c} da spec não tem teste`),
    ...[...nosTestes].filter((c) => !naSpec.has(c)).map((c) => `um teste cita ${c}, que não existe na spec`),
  ];
}

const SEGREDOS = [
  ["chave privada", /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ["token do GitHub", /\b(gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{50,})/],
  ["chave de API", /\bsk-[A-Za-z0-9_-]{20,}/],
  ["chave da AWS", /\bAKIA[0-9A-Z]{16}\b/],
];

function segredos(arquivos) {
  return arquivos.flatMap((a) => {
    if (/(^|\/)\.env(\.|$)/.test(a) && !a.endsWith(".env.example")) return [`${a} não pode entrar no repositório`];
    // Mostra só o lugar: repetir o valor no log público seria outro vazamento.
    return readFileSync(a, "utf8").split("\n").flatMap((linha, i) =>
      SEGREDOS.filter(([, padrao]) => padrao.test(linha)).map(([nome]) => `${a}:${i + 1} parece ter ${nome}`));
  });
}

function terminar(codigo, resultado, detalhes) {
  const texto = [`RESULTADO: ${resultado}`, ...detalhes.map((d) => `- ${d}`)].join("\n");
  console.log(texto);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${texto}\n`);
  process.exit(codigo);
}

try {
  const arquivos = arquivosDoGit();
  const problemas = [];
  for (const checagem of [sintaxe, testes, regrasComTeste, segredos]) {
    const inicio = Date.now();
    const achados = checagem(arquivos);
    console.log(`${achados.length === 0 ? "ok     " : "FALHOU "} ${checagem.name} (${Date.now() - inicio} ms)`);
    problemas.push(...achados);
  }
  if (problemas.length > 0) terminar(1, "reprovado", problemas);
  terminar(0, "aprovado", []);
} catch (erro) {
  terminar(2, "erro da fábrica", [erro.message]);
}
