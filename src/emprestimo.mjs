// Regras em docs/specs/emprestimo.md. Datas em texto AAAA-MM-DD; valores em centavos.
const DIA_MS = 24 * 60 * 60 * 1000;
const LIMITE_DE_LIVROS = 3;
const PRAZO_EM_DIAS = 14;
const MULTA_POR_DIA = 50;
const TETO_DA_MULTA = 2000;

const emMs = (data) => Date.parse(`${data}T00:00:00Z`);

export function prazoDeDevolucao(emprestadoEm) {
  return new Date(emMs(emprestadoEm) + PRAZO_EM_DIAS * DIA_MS).toISOString().slice(0, 10);
}

export function diasDeAtraso(emprestadoEm, hoje) {
  return Math.max(0, (emMs(hoje) - emMs(prazoDeDevolucao(emprestadoEm))) / DIA_MS);
}

export function diasRestantes(emprestadoEm, hoje) {
  return Math.max(0, (emMs(prazoDeDevolucao(emprestadoEm)) - emMs(hoje)) / DIA_MS);
}

export function podeEmprestar(emprestimosAbertos, hoje) {
  if (emprestimosAbertos.some((e) => diasDeAtraso(e.emprestadoEm, hoje) > 0)) {
    return { pode: false, motivo: "livro atrasado" };
  }
  if (emprestimosAbertos.length >= LIMITE_DE_LIVROS) {
    return { pode: false, motivo: "limite de livros" };
  }
  return { pode: true, motivo: null };
}

export function podeRenovar({ emprestadoEm, renovacoes }, hoje) {
  return renovacoes === 0 && diasDeAtraso(emprestadoEm, hoje) === 0;
}

// Devolve null se o livro já estiver atrasado na renovação (EMP-06 não permite renovar).
// O limite de uma renovação é conferido por podeRenovar.
export function prazoAposRenovacao(emprestadoEm, renovadoEm) {
  if (diasDeAtraso(emprestadoEm, renovadoEm) > 0) return null;
  return prazoDeDevolucao(renovadoEm);
}

export function multa(emprestadoEm, devolvidoEm) {
  return Math.min(diasDeAtraso(emprestadoEm, devolvidoEm) * MULTA_POR_DIA, TETO_DA_MULTA);
}

export function multaTotal(devolucoes) {
  return devolucoes.reduce((soma, d) => soma + multa(d.emprestadoEm, d.devolvidoEm), 0);
}

export function motivoParaNaoRenovar({ emprestadoEm, renovacoes }, hoje) {
  if (diasDeAtraso(emprestadoEm, hoje) > 0) return "livro atrasado";
  if (renovacoes > 0) return "já renovado";
  return null;
}

export function livrosQueAindaPode(emprestimosAbertos, hoje) {
  if (emprestimosAbertos.some((e) => diasDeAtraso(e.emprestadoEm, hoje) > 0)) return 0;
  return Math.max(0, LIMITE_DE_LIVROS - emprestimosAbertos.length);
}

export function situacaoDoLeitor(emprestimosAbertos, hoje) {
  return {
    abertos: emprestimosAbertos.length,
    atrasados: emprestimosAbertos.filter((e) => diasDeAtraso(e.emprestadoEm, hoje) > 0).length,
    multa: multaTotal(emprestimosAbertos.map((e) => ({ emprestadoEm: e.emprestadoEm, devolvidoEm: hoje }))),
    podePegar: podeEmprestar(emprestimosAbertos, hoje).pode,
  };
}
