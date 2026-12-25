// Regras em docs/specs/reserva.md. Datas em texto AAAA-MM-DD. Nenhuma função altera o estado recebido.
import { podeEmprestar } from "./emprestimo.mjs";

const DIA_MS = 24 * 60 * 60 * 1000;
const LIMITE_DE_RESERVAS = 2;
const DIAS_SEPARADO = 3;

const emMs = (data) => Date.parse(`${data}T00:00:00Z`);
const ativa = (r) => r.situacao === "esperando" || r.situacao === "separado";

const mudar = (livro, reserva, mudancas) => ({
  ...livro,
  reservas: livro.reservas.map((r) => (r === reserva ? { ...r, ...mudancas } : r)),
});

function separarProximo(livro, hoje) {
  const proxima = livro.reservas.find((r) => r.situacao === "esperando");
  return proxima ? mudar(livro, proxima, { situacao: "separado", separadoEm: hoje }) : livro;
}

export function podeReservar(livro, leitor, reservasAtivasDoLeitor) {
  const separados = livro.reservas.filter((r) => r.situacao === "separado").length;
  let motivo = null;
  if (livro.exemplares > livro.emprestados.length + separados) motivo = "livro disponível";
  else if (livro.emprestados.some((e) => e.leitor === leitor)) motivo = "já está com o livro";
  else if (livro.reservas.some((r) => r.leitor === leitor && ativa(r))) motivo = "já reservou";
  else if (reservasAtivasDoLeitor >= LIMITE_DE_RESERVAS) motivo = "limite de reservas";
  return { pode: motivo === null, motivo };
}

export function reservar(livro, leitor, reservasAtivasDoLeitor, hoje) {
  const { pode, motivo } = podeReservar(livro, leitor, reservasAtivasDoLeitor);
  if (!pode) throw new Error(motivo);
  const reserva = { leitor, criadaEm: hoje, situacao: "esperando", separadoEm: null };
  return { ...livro, reservas: [...livro.reservas, reserva] };
}

export function devolver(livro, leitor, hoje) {
  const emprestimo = livro.emprestados.find((e) => e.leitor === leitor);
  if (!emprestimo) throw new Error("leitor não está com o livro");
  return separarProximo({ ...livro, emprestados: livro.emprestados.filter((e) => e !== emprestimo) }, hoje);
}

export function conferirVencidas(livro, hoje) {
  const vencidas = livro.reservas.filter(
    (r) => r.situacao === "separado" && (emMs(hoje) - emMs(r.separadoEm)) / DIA_MS > DIAS_SEPARADO,
  );
  return vencidas.reduce((atual, r) => separarProximo(mudar(atual, r, { situacao: "vencido" }), hoje), livro);
}

export function retirar(livro, leitor, emprestimosAbertosDoLeitor, hoje) {
  const conferido = conferirVencidas(livro, hoje);
  const reserva = conferido.reservas.find((r) => r.leitor === leitor && r.situacao === "separado");
  if (!reserva) throw new Error("sem reserva separada");
  const { pode, motivo } = podeEmprestar(emprestimosAbertosDoLeitor, hoje);
  if (!pode) throw new Error(motivo);
  return {
    ...mudar(conferido, reserva, { situacao: "retirado" }),
    emprestados: [...conferido.emprestados, { leitor, emprestadoEm: hoje }],
  };
}

export function cancelar(livro, leitor, hoje) {
  const reserva = livro.reservas.find((r) => r.leitor === leitor && ativa(r));
  if (!reserva) throw new Error("sem reserva ativa");
  const cancelado = mudar(livro, reserva, { situacao: "cancelado" });
  return reserva.situacao === "separado" ? separarProximo(cancelado, hoje) : cancelado;
}

// 0 = exemplar separado; 1, 2, ... = lugar entre os que ainda esperam; null = sem reserva ativa.
export function posicaoNaFila(livro, leitor) {
  const reserva = livro.reservas.find((r) => r.leitor === leitor && ativa(r));
  if (!reserva) return null;
  if (reserva.situacao === "separado") return 0;
  return livro.reservas.filter((r) => r.situacao === "esperando").indexOf(reserva) + 1;
}
