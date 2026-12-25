import assert from "node:assert/strict";
import { test } from "node:test";
import { cancelar, conferirVencidas, devolver, podeReservar, posicaoNaFila, reservar, retirar } from "../src/reserva.mjs";

const emprestimo = (leitor, emprestadoEm = "2026-01-01") => ({ leitor, emprestadoEm });
const esperando = (leitor) => ({ leitor, criadaEm: "2026-01-02", situacao: "esperando", separadoEm: null });
const separado = (leitor, separadoEm = "2026-01-10") => ({ ...esperando(leitor), situacao: "separado", separadoEm });
const livro = (emprestados = [], reservas = [], exemplares = 1) => ({ exemplares, emprestados, reservas });
const situacoes = (l) => l.reservas.map((r) => [r.leitor, r.situacao, r.separadoEm]);

// Congela o estado: qualquer alteração no que a função recebeu lança TypeError.
function congelar(valor) {
  if (valor && typeof valor === "object") Object.values(valor).forEach(congelar);
  return Object.freeze(valor);
}

test("RES-01: não reserva livro disponível", () => {
  assert.deepEqual(podeReservar(livro(), "ana", 0), { pode: false, motivo: "livro disponível" });
  assert.deepEqual(podeReservar(livro([emprestimo("bia")], [], 2), "ana", 0), { pode: false, motivo: "livro disponível" });
  assert.throws(() => reservar(livro(), "ana", 0, "2026-01-05"), { message: "livro disponível" });
});

test("RES-01: exemplar separado para outro leitor não conta como disponível", () => {
  assert.deepEqual(podeReservar(livro([], [separado("bia")]), "ana", 0), { pode: true, motivo: null });
});

test("RES-02: no máximo 2 reservas ativas", () => {
  const emprestado = livro([emprestimo("bia")]);
  assert.equal(podeReservar(emprestado, "ana", 1).pode, true);
  assert.deepEqual(podeReservar(emprestado, "ana", 2), { pode: false, motivo: "limite de reservas" });
});

test("RES-02: só uma reserva ativa por livro, e esse motivo vem antes do limite", () => {
  for (const reserva of [esperando("ana"), separado("ana")]) {
    const l = livro([emprestimo("bia")], [reserva], reserva.situacao === "separado" ? 2 : 1);
    assert.deepEqual(podeReservar(l, "ana", 2), { pode: false, motivo: "já reservou" });
  }
});

test("RES-02: reserva encerrada não impede reservar de novo", () => {
  for (const situacao of ["retirado", "vencido", "cancelado"]) {
    const l = livro([emprestimo("bia")], [{ ...esperando("ana"), situacao }]);
    assert.equal(podeReservar(l, "ana", 0).pode, true, situacao);
  }
});

test("RES-03: quem está com o livro não reserva, e esse motivo vem antes dos de reserva", () => {
  const l = livro([emprestimo("ana")], [esperando("ana")]);
  assert.deepEqual(podeReservar(l, "ana", 2), { pode: false, motivo: "já está com o livro" });
});

test("RES-04: a reserva entra no fim da fila, sem alterar o estado recebido", () => {
  const antes = congelar(livro([emprestimo("bia")], [esperando("caio")]));
  const depois = reservar(antes, "ana", 0, "2026-01-05");
  assert.deepEqual(depois.reservas, [esperando("caio"), { leitor: "ana", criadaEm: "2026-01-05", situacao: "esperando", separadoEm: null }]);
});

test("RES-04: a devolução separa o exemplar para o primeiro que ainda espera", () => {
  const fila = [{ ...esperando("caio"), situacao: "cancelado" }, esperando("ana"), esperando("duda")];
  const depois = devolver(congelar(livro([emprestimo("bia")], fila)), "bia", "2026-01-10");
  assert.deepEqual(depois.emprestados, []);
  assert.deepEqual(situacoes(depois), [["caio", "cancelado", null], ["ana", "separado", "2026-01-10"], ["duda", "esperando", null]]);
});

test("RES-04: devolução sem fila só tira o empréstimo, e quem não está com o livro não devolve", () => {
  assert.deepEqual(devolver(livro([emprestimo("bia")]), "bia", "2026-01-10"), livro());
  assert.throws(() => devolver(livro([emprestimo("bia")]), "ana", "2026-01-10"), Error);
});

test("RES-05: no terceiro dia ainda está separado e pode retirar", () => {
  const l = congelar(livro([], [separado("ana")]));
  assert.deepEqual(conferirVencidas(l, "2026-01-13"), l);
  const depois = retirar(l, "ana", [], "2026-01-13");
  assert.deepEqual(depois.emprestados, [emprestimo("ana", "2026-01-13")]);
  assert.deepEqual(situacoes(depois), [["ana", "retirado", "2026-01-10"]]);
});

test("RES-05: depois do prazo vence e passa ao próximo a partir da conferência", () => {
  const l = congelar(livro([], [separado("ana"), esperando("bia")]));
  const depois = conferirVencidas(l, "2026-01-20");
  assert.deepEqual(situacoes(depois), [["ana", "vencido", "2026-01-10"], ["bia", "separado", "2026-01-20"]]);
});

test("RES-05: várias vencidas passam cada exemplar para um próximo", () => {
  const l = livro([], [separado("ana"), separado("bia"), esperando("caio"), esperando("duda")], 2);
  assert.deepEqual(situacoes(conferirVencidas(l, "2026-01-14")).map((s) => s[1]), ["vencido", "vencido", "separado", "separado"]);
});

test("RES-05: retirar confere as vencidas antes", () => {
  assert.throws(() => retirar(livro([], [separado("ana")]), "ana", [], "2026-01-14"), Error);
  const depois = retirar(livro([], [separado("ana"), esperando("bia")]), "bia", [], "2026-01-14");
  assert.deepEqual(situacoes(depois), [["ana", "vencido", "2026-01-10"], ["bia", "retirado", "2026-01-14"]]);
});

test("RES-05: quem só está esperando não retira", () => {
  assert.throws(() => retirar(livro([emprestimo("bia")], [esperando("ana")]), "ana", [], "2026-01-05"), Error);
});

test("RES-06: atrasado entra na fila, mas não retira", () => {
  assert.equal(reservar(livro([emprestimo("bia")]), "ana", 0, "2026-03-01").reservas.length, 1);
  const atrasado = [{ emprestadoEm: "2025-12-01" }];
  assert.throws(() => retirar(livro([], [separado("ana")]), "ana", atrasado, "2026-01-11"), { message: "livro atrasado" });
});

test("RES-06: o limite de livros do empréstimo também vale na retirada", () => {
  const tres = Array.from({ length: 3 }, () => ({ emprestadoEm: "2026-01-05" }));
  assert.throws(() => retirar(livro([], [separado("ana")]), "ana", tres, "2026-01-11"), { message: "limite de livros" });
});

test("EMP-08: quem renovou e está no novo prazo retira o exemplar reservado", () => {
  const abertos = [{ emprestadoEm: "2025-12-20", renovadoEm: "2026-01-02", renovacoes: 1 }];
  const depois = retirar(livro([], [separado("ana")]), "ana", abertos, "2026-01-11");
  assert.deepEqual(situacoes(depois), [["ana", "retirado", "2026-01-10"]]);
});

test("RES-07: cancelar o separado passa o exemplar ao próximo", () => {
  const l = congelar(livro([], [separado("ana"), esperando("bia")]));
  const depois = cancelar(l, "ana", "2026-01-11");
  assert.deepEqual(situacoes(depois), [["ana", "cancelado", "2026-01-10"], ["bia", "separado", "2026-01-11"]]);
});

test("RES-07: cancelar quem espera não separa nada, e sem reserva ativa lança erro", () => {
  const l = livro([emprestimo("caio")], [esperando("ana"), esperando("bia")]);
  const depois = cancelar(l, "ana", "2026-01-11");
  assert.deepEqual(situacoes(depois), [["ana", "cancelado", null], ["bia", "esperando", null]]);
  assert.throws(() => cancelar(depois, "ana", "2026-01-11"), Error);
});

test("RES-04: a posição conta só quem ainda espera, na ordem de chegada", () => {
  const fila = [{ ...esperando("ana"), situacao: "cancelado" }, separado("bia"), esperando("caio"), esperando("ana")];
  const l = congelar(livro([], fila));
  assert.deepEqual(["bia", "caio", "ana"].map((leitor) => posicaoNaFila(l, leitor)), [0, 1, 2]);
});

test("RES-04: sem reserva ativa a posição é null", () => {
  for (const situacao of ["retirado", "vencido", "cancelado"]) {
    const l = livro([emprestimo("bia")], [{ ...esperando("ana"), situacao }]);
    assert.equal(posicaoNaFila(l, "ana"), null, situacao);
  }
  assert.equal(posicaoNaFila(livro(), "ana"), null);
});
