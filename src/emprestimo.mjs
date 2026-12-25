// Regras em docs/specs/emprestimo.md. Datas em texto AAAA-MM-DD; valores em centavos.
const DIA_MS = 24 * 60 * 60 * 1000;
const LIMITE_DE_LIVROS = 3;
const PRAZO_EM_DIAS = 14;
const MULTA_POR_DIA = 50;
const TETO_DA_MULTA = 2000;
const AVISO_DIAS_ANTES = 2;

const emMs = (data) => Date.parse(`${data}T00:00:00Z`);

export function prazoDeDevolucao(emprestadoEm) {
  return new Date(emMs(emprestadoEm) + PRAZO_EM_DIAS * DIA_MS).toISOString().slice(0, 10);
}

// Em livro renovado, o prazo conta da renovação (EMP-08).
const prazoVigente = (emprestadoEm, renovadoEm) => prazoDeDevolucao(renovadoEm ?? emprestadoEm);

export function diasDeAtraso(emprestadoEm, hoje, renovadoEm) {
  return Math.max(0, (emMs(hoje) - emMs(prazoVigente(emprestadoEm, renovadoEm))) / DIA_MS);
}

const estaAtrasado = (e, hoje) => diasDeAtraso(e.emprestadoEm, hoje, e.renovadoEm) > 0;

// Visão do balcão: negativo com o prazo vencido (EMP-10).
export function diasParaDevolver({ emprestadoEm, renovadoEm }, hoje) {
  return (emMs(prazoVigente(emprestadoEm, renovadoEm)) - emMs(hoje)) / DIA_MS;
}

// Visão do leitor: nunca negativo (EMP-05).
export function diasRestantes(emprestadoEm, hoje, renovadoEm) {
  return Math.max(0, diasParaDevolver({ emprestadoEm, renovadoEm }, hoje));
}

// Verdadeiro só no dia do aviso do prazo vigente (EMP-09). Com atraso, os dias restantes são zero.
export function deveAvisarHoje(emprestimo, hoje) {
  return diasRestantes(emprestimo.emprestadoEm, hoje, emprestimo.renovadoEm) === AVISO_DIAS_ANTES;
}

export function podeEmprestar(emprestimosAbertos, hoje) {
  if (emprestimosAbertos.some((e) => estaAtrasado(e, hoje))) {
    return { pode: false, motivo: "livro atrasado" };
  }
  if (emprestimosAbertos.length >= LIMITE_DE_LIVROS) {
    return { pode: false, motivo: "limite de livros" };
  }
  return { pode: true, motivo: null };
}

export function podeRenovar(emprestimo, hoje) {
  return emprestimo.renovacoes === 0 && !estaAtrasado(emprestimo, hoje);
}

// Último dia aceito por podeRenovar (EMP-06): o próprio prazo. Null se já foi renovado.
export function ultimoDiaParaRenovar(emprestimo) {
  return emprestimo.renovacoes === 0 ? prazoDeDevolucao(emprestimo.emprestadoEm) : null;
}

// Devolve null se o livro já estiver atrasado na renovação (EMP-06 não permite renovar).
// O limite de uma renovação é conferido por podeRenovar.
export function prazoAposRenovacao(emprestadoEm, renovadoEm) {
  if (diasDeAtraso(emprestadoEm, renovadoEm) > 0) return null;
  return prazoDeDevolucao(renovadoEm);
}

export function multa(emprestadoEm, devolvidoEm, renovadoEm) {
  return Math.min(diasDeAtraso(emprestadoEm, devolvidoEm, renovadoEm) * MULTA_POR_DIA, TETO_DA_MULTA);
}

// Conta em inteiros e monta o texto à mão: o Intl em pt-BR põe um espaço não separável depois de "R$".
export function multaEmReais(centavos) {
  if (!Number.isInteger(centavos) || centavos < 0) throw new Error("valor inválido");
  const total = BigInt(centavos);
  const reais = String(total / 100n).replace(/\B(?=(\d{3})+$)/g, ".");
  return `R$ ${reais},${String(total % 100n).padStart(2, "0")}`;
}

export function multaTotal(devolucoes) {
  return devolucoes.reduce((soma, d) => soma + multa(d.emprestadoEm, d.devolvidoEm, d.renovadoEm), 0);
}

// Só os livros com atraso, na ordem em que vieram.
export function extratoDaMulta(devolucoes) {
  const linhas = devolucoes
    .map((d) => ({
      titulo: d.titulo,
      dias: diasDeAtraso(d.emprestadoEm, d.devolvidoEm, d.renovadoEm),
      valor: multa(d.emprestadoEm, d.devolvidoEm, d.renovadoEm),
    }))
    .filter((linha) => linha.dias > 0);
  return { linhas, total: multaTotal(devolucoes) };
}

export function motivoParaNaoRenovar(emprestimo, hoje) {
  if (estaAtrasado(emprestimo, hoje)) return "livro atrasado";
  if (emprestimo.renovacoes > 0) return "já renovado";
  return null;
}

export function livrosQueAindaPode(emprestimosAbertos, hoje) {
  if (emprestimosAbertos.some((e) => estaAtrasado(e, hoje))) return 0;
  return Math.max(0, LIMITE_DE_LIVROS - emprestimosAbertos.length);
}

// Prazo vigente de hoje até hoje + dias, com os dois extremos; atrasado fica de fora.
export function vencemAte(emprestimos, hoje, dias) {
  const faltam = (e) => diasRestantes(e.emprestadoEm, hoje, e.renovadoEm);
  return emprestimos
    .filter((e) => !estaAtrasado(e, hoje) && faltam(e) <= dias)
    .sort((a, b) => faltam(a) - faltam(b));
}

// Multa de quem devolvesse tudo hoje; empate pelo nome, sem diferenciar acento nem maiúscula.
export function maioresMultas(leitores, hoje, quantos) {
  return leitores
    .map(({ nome, emprestimos }) => ({ nome, multa: situacaoDoLeitor(emprestimos, hoje).multa }))
    .filter((leitor) => leitor.multa > 0)
    .sort((a, b) => b.multa - a.multa || a.nome.localeCompare(b.nome, "pt-BR", { sensitivity: "base" }))
    .slice(0, quantos);
}

export function situacaoDoLeitor(emprestimosAbertos, hoje) {
  return {
    abertos: emprestimosAbertos.length,
    atrasados: emprestimosAbertos.filter((e) => estaAtrasado(e, hoje)).length,
    multa: multaTotal(emprestimosAbertos.map((e) => ({ ...e, devolvidoEm: hoje }))),
    podePegar: podeEmprestar(emprestimosAbertos, hoje).pode,
  };
}
