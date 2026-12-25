import assert from "node:assert/strict";
import { test } from "node:test";
import { buscar, buscarDisponiveis } from "../src/acervo.mjs";

const livro = (titulo, autor = "Ana") => ({ titulo, autor });
const titulos = (livros) => livros.map((l) => l.titulo);

const bras = livro("Memórias Póstumas", "Machado de Assis");
const casmurro = livro("Dom Casmurro", "Machado de Assis");
const sargento = livro("Memórias de um Sargento", "Manuel Antônio de Almeida");
const acervo = [bras, casmurro, sargento];

test("busca não diferencia maiúscula nem acento, no texto e nos campos", () => {
  assert.deepEqual(buscar(acervo, "POSTUMAS"), [bras]);
  assert.deepEqual(buscar(acervo, "antonio"), [sargento]);
  assert.deepEqual(buscar([livro("Capitaes da Areia")], "CAPITÃES"), [livro("Capitaes da Areia")]);
});

test("busca aceita parte da palavra e exige todas, somando título e autor", () => {
  assert.deepEqual(buscar(acervo, "  assis   mem "), [bras]);
  assert.deepEqual(buscar(acervo, "memorias inexistente"), []);
});

test("palavra não se forma juntando o fim do título com o começo do autor", () => {
  assert.deepEqual(buscar([casmurro], "casmurromachado"), []);
});

test("busca vazia ou só com espaços não encontra nada", () => {
  assert.deepEqual(buscar(acervo, ""), []);
  assert.deepEqual(buscar(acervo, " \t "), []);
});

test("resultado vem por título, sem diferenciar acento e maiúscula", () => {
  const livros = [livro("zebra"), livro("Água Viva"), livro("Bala de Prata"), livro("abacate")];
  assert.deepEqual(titulos(buscar(livros, "ana")), ["abacate", "Água Viva", "Bala de Prata", "zebra"]);
});

test("títulos iguais, a menos de acento e maiúscula, ficam na ordem em que vieram", () => {
  const livros = [livro("Órfãos", "Ana 1"), livro("orfaos", "Ana 2"), livro("ORFÃOS", "Ana 3")];
  assert.deepEqual(buscar(livros, "ana"), livros);
});

test("busca de disponíveis só traz quem tem exemplar na estante, pelas regras da busca", () => {
  const com = (titulo, exemplares, emprestados) => ({ ...livro(titulo), exemplares, emprestados });
  const livros = Object.freeze([
    com("Zebra", 3, 2),
    com("Sem Sobra", 2, 2),
    com("Sem Exemplar", 0, 0),
    com("Emprestado a Mais", 1, 2),
    com("Água Viva", 1, 0),
  ]);
  assert.deepEqual(titulos(buscarDisponiveis(livros, "ANA")), ["Água Viva", "Zebra"]);
  assert.deepEqual(titulos(buscarDisponiveis(livros, "zeb")), ["Zebra"]);
  assert.deepEqual(buscarDisponiveis(livros, "  "), []);
});

test("busca não altera a lista recebida", () => {
  const livros = Object.freeze([Object.freeze(livro("Zebra")), Object.freeze(livro("Abacate"))]);
  assert.deepEqual(titulos(buscar(livros, "ana")), ["Abacate", "Zebra"]);
  assert.deepEqual(titulos(livros), ["Zebra", "Abacate"]);
});
