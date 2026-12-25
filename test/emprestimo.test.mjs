import assert from "node:assert/strict";
import { test } from "node:test";
import { deveAvisarHoje, diasDeAtraso, diasParaDevolver, diasRestantes, extratoDaMulta, livrosQueAindaPode, maioresMultas, motivoParaNaoRenovar, multa, multaEmReais, multaTotal, podeEmprestar, podeRenovar, prazoAposRenovacao, prazoDeDevolucao, situacaoDoLeitor, ultimoDiaParaRenovar, vencemAte } from "../src/emprestimo.mjs";

const livros = (quantos, emprestadoEm) => Array.from({ length: quantos }, () => ({ emprestadoEm }));

test("EMP-03 e EMP-08: lista quem vence de hoje até o limite, do prazo mais próximo ao mais distante", () => {
  const atrasado = { leitor: "Ana", emprestadoEm: "2026-03-05" };
  const venceHoje = { leitor: "Bia", emprestadoEm: "2026-03-06" };
  const noLimite = { leitor: "Caio", emprestadoEm: "2026-03-09" };
  const depois = { leitor: "Davi", emprestadoEm: "2026-03-10" };
  const renovado = { leitor: "Eva", emprestadoEm: "2026-02-01", renovadoEm: "2026-03-07" };
  const renovadoDepois = { leitor: "Fábio", emprestadoEm: "2026-03-06", renovadoEm: "2026-03-15" };
  const entrada = [noLimite, atrasado, depois, renovado, renovadoDepois, venceHoje];
  const copia = [...entrada];
  assert.deepEqual(vencemAte(entrada, "2026-03-20", 3), [venceHoje, renovado, noLimite]);
  assert.deepEqual(vencemAte(entrada, "2026-03-20", 0), [venceHoje]);
  assert.deepEqual(entrada, copia);
});

test("EMP-08: com o mesmo prazo vigente, mantém a ordem de entrada", () => {
  const entrada = [
    { leitor: "Caio", emprestadoEm: "2026-03-08" },
    { leitor: "Ana", emprestadoEm: "2026-03-01", renovadoEm: "2026-03-08" },
    { leitor: "Bia", emprestadoEm: "2026-03-08" },
  ];
  assert.deepEqual(vencemAte(entrada, "2026-03-20", 3), entrada);
});

test("EMP-01: com 2 livros pode pegar o terceiro", () => {
  assert.deepEqual(podeEmprestar(livros(2, "2026-01-10"), "2026-01-12"), { pode: true, motivo: null });
});

test("EMP-01: com 3 livros não pega o quarto", () => {
  assert.deepEqual(podeEmprestar(livros(3, "2026-01-10"), "2026-01-12"), { pode: false, motivo: "limite de livros" });
});

test("EMP-02: o prazo é de 14 dias e atravessa o fim do mês", () => {
  assert.equal(prazoDeDevolucao("2026-01-25"), "2026-02-08");
});

test("EMP-03: no dia do prazo ainda pode pegar outro livro", () => {
  assert.equal(podeEmprestar(livros(1, "2026-01-01"), "2026-01-15").pode, true);
});

test("EMP-03: um dia depois do prazo não pega outro livro", () => {
  assert.deepEqual(podeEmprestar(livros(1, "2026-01-01"), "2026-01-16"), { pode: false, motivo: "livro atrasado" });
});

test("EMP-04: devolução antecipada não gera atraso nem multa", () => {
  assert.equal(diasDeAtraso("2026-01-01", "2026-01-05"), 0);
  assert.equal(multa("2026-01-01", "2026-01-05"), 0);
});

test("EMP-04: 3 dias de atraso custam 150 centavos", () => {
  assert.equal(multa("2026-01-01", "2026-01-18"), 150);
});

test("EMP-04: a multa chega ao teto com 40 dias e não passa dele", () => {
  assert.equal(multa("2026-01-01", "2026-02-23"), 1950);
  assert.equal(multa("2026-01-01", "2026-02-24"), 2000);
  assert.equal(multa("2026-01-01", "2026-06-01"), 2000);
});

test("EMP-04: a soma de vários livros aplica o teto por livro, não à soma", () => {
  const atrasado3Dias = { emprestadoEm: "2026-01-01", devolvidoEm: "2026-01-18" };
  const noTeto = { emprestadoEm: "2026-01-01", devolvidoEm: "2026-06-01" };
  const noPrazo = { emprestadoEm: "2026-01-01", devolvidoEm: "2026-01-15" };
  assert.equal(multaTotal([atrasado3Dias, noTeto, noTeto, noPrazo]), 4150);
});

test("EMP-04: a soma de uma lista vazia é 0", () => {
  assert.equal(multaTotal([]), 0);
});

test("EMP-06: renova no dia do prazo, mas não atrasado nem pela segunda vez", () => {
  const livro = { emprestadoEm: "2026-01-01", renovacoes: 0 };
  assert.equal(podeRenovar(livro, "2026-01-10"), true);
  assert.equal(podeRenovar(livro, "2026-01-15"), true);
  assert.equal(podeRenovar(livro, "2026-01-16"), false);
  assert.equal(podeRenovar({ ...livro, renovacoes: 1 }, "2026-01-10"), false);
});

test("EMP-02 e EMP-06: o último dia para renovar é o do prazo, e não existe depois de renovado", () => {
  const livro = { emprestadoEm: "2026-12-25", renovacoes: 0 };
  const ultimoDia = ultimoDiaParaRenovar(livro);
  assert.equal(ultimoDia, "2027-01-08");
  assert.equal(podeRenovar(livro, ultimoDia), true);
  assert.equal(podeRenovar(livro, "2027-01-09"), false);
  assert.equal(ultimoDiaParaRenovar({ ...livro, renovadoEm: "2027-01-02", renovacoes: 1 }), null);
});

test("EMP-07: novo prazo depois da renovação, o novo prazo é de 14 dias a partir da renovação", () => {
  assert.equal(prazoAposRenovacao("2026-01-01", "2026-01-10"), "2026-01-24");
  assert.equal(prazoAposRenovacao("2026-01-01", "2026-01-15"), "2026-01-29");
});

test("EMP-07: novo prazo depois da renovação, renovação com o livro atrasado não tem novo prazo", () => {
  assert.equal(prazoAposRenovacao("2026-01-01", "2026-01-16"), null);
});

test("EMP-05: mostra os dias que faltam e nunca fica negativo", () => {
  assert.equal(diasRestantes("2026-01-01", "2026-01-05"), 10);
  assert.equal(diasRestantes("2026-01-01", "2026-01-15"), 0);
  assert.equal(diasRestantes("2026-01-01", "2026-02-01"), 0);
});

test("EMP-10: o balcão vê os dias que faltam, zero no dia do prazo e negativo no atraso", () => {
  const livro = { emprestadoEm: "2026-03-01", renovadoEm: null };
  const casos = [["2026-03-01", 14], ["2026-03-14", 1], ["2026-03-15", 0], ["2026-03-16", -1], ["2026-03-20", -5]];
  for (const [hoje, dias] of casos) assert.equal(diasParaDevolver(livro, hoje), dias);
});

test("EMP-10 e EMP-08: em livro renovado, o balcão conta do novo prazo", () => {
  const livro = { emprestadoEm: "2026-03-01", renovadoEm: "2026-03-10" };
  const casos = [["2026-03-16", 8], ["2026-03-24", 0], ["2026-03-27", -3]];
  for (const [hoje, dias] of casos) assert.equal(diasParaDevolver(livro, hoje), dias);
});

test("EMP-06: diz por que não pode renovar", () => {
  const livro = { emprestadoEm: "2026-01-01", renovacoes: 0 };
  assert.equal(motivoParaNaoRenovar(livro, "2026-01-10"), null);
  assert.equal(motivoParaNaoRenovar(livro, "2026-01-16"), "livro atrasado");
  assert.equal(motivoParaNaoRenovar(livro, "2026-01-15"), null);
  assert.equal(motivoParaNaoRenovar({ ...livro, renovacoes: 1 }, "2026-01-10"), "já renovado");
  assert.equal(motivoParaNaoRenovar({ ...livro, renovacoes: 1 }, "2026-01-16"), "livro atrasado");
});

const renovado = { emprestadoEm: "2026-01-01", renovadoEm: "2026-01-10", renovacoes: 1 };

test("EMP-08: livro renovado não aparece atrasado no balcão nem bloqueia o leitor", () => {
  assert.deepEqual(situacaoDoLeitor([renovado], "2026-01-20"), { abertos: 1, atrasados: 0, multa: 0, podePegar: true });
  assert.deepEqual(podeEmprestar([renovado], "2026-01-24"), { pode: true, motivo: null });
  assert.equal(livrosQueAindaPode([renovado], "2026-01-20"), 2);
  assert.equal(motivoParaNaoRenovar(renovado, "2026-01-20"), "já renovado");
  assert.equal(diasRestantes("2026-01-01", "2026-01-20", "2026-01-10"), 4);
  assert.equal(diasDeAtraso("2026-01-01", "2026-01-20", "2026-01-10"), 0);
});

test("EMP-08: depois do novo prazo, atraso, multa e bloqueio contam da renovação", () => {
  assert.deepEqual(situacaoDoLeitor([renovado], "2026-01-25"), { abertos: 1, atrasados: 1, multa: 50, podePegar: false });
  assert.deepEqual(podeEmprestar([renovado], "2026-01-25"), { pode: false, motivo: "livro atrasado" });
  assert.equal(livrosQueAindaPode([renovado], "2026-01-25"), 0);
  assert.equal(motivoParaNaoRenovar(renovado, "2026-01-25"), "livro atrasado");
  assert.equal(multa("2026-01-01", "2026-01-25", "2026-01-10"), 50);
  assert.equal(multaTotal([{ ...renovado, devolvidoEm: "2026-01-25" }]), 50);
});

// Todos os dias, de 01/03 a 29/04/2026, em que o aviso sairia.
const diasDeAviso = (emprestimo) => Array.from({ length: 60 }, (_, i) => new Date(Date.UTC(2026, 2, 1 + i)).toISOString().slice(0, 10))
  .filter((hoje) => deveAvisarHoje(emprestimo, hoje));

test("EMP-09: o aviso sai uma única vez, 2 dias antes do prazo, e nunca com atraso", () => {
  assert.deepEqual(diasDeAviso({ emprestadoEm: "2026-03-01" }), ["2026-03-13"]);
});

test("EMP-09: livro renovado é avisado 2 dias antes do novo prazo, não do antigo", () => {
  assert.deepEqual(diasDeAviso({ emprestadoEm: "2026-03-01", renovadoEm: "2026-03-10" }), ["2026-03-22"]);
  // Renovado depois do primeiro aviso (13/03): a função passa a apontar só o aviso do novo prazo.
  assert.deepEqual(diasDeAviso({ emprestadoEm: "2026-03-01", renovadoEm: "2026-03-14" }), ["2026-03-26"]);
});

test("EMP-03, EMP-04 e EMP-08: o extrato mostra só os livros com atraso, na ordem, com o teto por livro", () => {
  const devolucoes = [
    { titulo: "No teto", emprestadoEm: "2026-03-01", devolvidoEm: "2026-04-25" },
    { titulo: "No dia do prazo", emprestadoEm: "2026-03-01", devolvidoEm: "2026-03-15" },
    { titulo: "Renovado atrasado", emprestadoEm: "2026-03-01", renovadoEm: "2026-03-10", devolvidoEm: "2026-03-25" },
    { titulo: "Renovado no prazo", emprestadoEm: "2026-03-01", renovadoEm: "2026-03-10", devolvidoEm: "2026-03-24" },
  ];
  const extrato = extratoDaMulta(devolucoes);
  assert.deepEqual(extrato, {
    linhas: [
      { titulo: "No teto", dias: 41, valor: 2000 },
      { titulo: "Renovado atrasado", dias: 1, valor: 50 },
    ],
    total: 2050,
  });
  assert.equal(extrato.total, multaTotal(devolucoes));
  assert.deepEqual(extratoDaMulta([]), { linhas: [], total: 0 });
});

test("EMP-01 e EMP-03: diz quantos livros o leitor ainda pode pegar", () => {
  assert.equal(livrosQueAindaPode([], "2026-01-12"), 3);
  assert.equal(livrosQueAindaPode(livros(2, "2026-01-10"), "2026-01-12"), 1);
  assert.equal(livrosQueAindaPode(livros(3, "2026-01-10"), "2026-01-12"), 0);
  assert.equal(livrosQueAindaPode(livros(4, "2026-01-10"), "2026-01-12"), 0);
  assert.equal(livrosQueAindaPode(livros(1, "2026-01-01"), "2026-01-15"), 2);
  assert.equal(livrosQueAindaPode(livros(1, "2026-01-01"), "2026-01-16"), 0);
});

test("EMP-01 e EMP-03: resume a situação do leitor sem atraso", () => {
  assert.deepEqual(situacaoDoLeitor([], "2026-01-12"), { abertos: 0, atrasados: 0, multa: 0, podePegar: true });
  assert.deepEqual(situacaoDoLeitor(livros(2, "2026-01-01"), "2026-01-15"), { abertos: 2, atrasados: 0, multa: 0, podePegar: true });
  assert.deepEqual(situacaoDoLeitor(livros(3, "2026-01-10"), "2026-01-12"), { abertos: 3, atrasados: 0, multa: 0, podePegar: false });
});

test("EMP-04 e EMP-08: lista os leitores com as maiores multas, com desempate por nome e corte", () => {
  const leitores = [
    { nome: "bia", emprestimos: [{ emprestadoEm: "2026-03-05", renovadoEm: null }] },
    { nome: "Sem atraso", emprestimos: [{ emprestadoEm: "2026-01-01", renovadoEm: "2026-03-06" }] },
    { nome: "Álvaro", emprestimos: [{ emprestadoEm: "2026-01-01", renovadoEm: "2026-03-05" }] },
    { nome: "Zélia", emprestimos: [{ emprestadoEm: "2026-01-01", renovadoEm: null }, { emprestadoEm: "2026-03-05", renovadoEm: null }] },
    { nome: "Sem livro", emprestimos: [] },
  ];
  const copia = structuredClone(leitores);
  const todos = [{ nome: "Zélia", multa: 2050 }, { nome: "Álvaro", multa: 50 }, { nome: "bia", multa: 50 }];
  assert.deepEqual(maioresMultas(leitores, "2026-03-20", 10), todos);
  assert.deepEqual(maioresMultas(leitores, "2026-03-20", 2), todos.slice(0, 2));
  assert.deepEqual(maioresMultas(leitores, "2026-03-20", 0), []);
  assert.deepEqual(leitores, copia);
});

test("EMP-03 e EMP-04: resume atrasos com o teto da multa por livro", () => {
  const emprestimos = [...livros(2, "2026-01-01"), ...livros(1, "2026-05-31")];
  assert.deepEqual(situacaoDoLeitor(emprestimos, "2026-06-01"), { abertos: 3, atrasados: 2, multa: 4000, podePegar: false });
  assert.deepEqual(situacaoDoLeitor(livros(1, "2026-01-01"), "2026-01-16"), { abertos: 1, atrasados: 1, multa: 50, podePegar: false });
});

test("escreve a multa em reais, com milhar, centavos e espaço comum", () => {
  const casos = [[0, "0,00"], [1, "0,01"], [50, "0,50"], [2000, "20,00"], [99999, "999,99"], [100000, "1.000,00"], [123456, "1.234,56"], [123456789, "1.234.567,89"]];
  for (const [centavos, texto] of casos) assert.equal(multaEmReais(centavos), `R$\u0020${texto}`);
});

test("recusa multa negativa ou que não é número inteiro", () => {
  for (const valor of [-1, 10.5, "50", NaN, Infinity, null, undefined, 50n]) {
    assert.throws(() => multaEmReais(valor), { message: "valor inválido" });
  }
});
