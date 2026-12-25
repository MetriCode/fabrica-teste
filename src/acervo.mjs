// Busca no acervo. Cada livro é { titulo, autor }. Não altera a lista recebida.
const normalizar = (texto) => texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export function buscar(livros, texto) {
  const palavras = normalizar(texto).split(/\s+/).filter(Boolean);
  if (palavras.length === 0) return [];
  return livros
    .filter(({ titulo, autor }) => {
      // O espaço impede que uma palavra se forme entre o título e o autor.
      const campos = normalizar(`${titulo} ${autor}`);
      return palavras.every((palavra) => campos.includes(palavra));
    })
    .sort((a, b) => normalizar(a.titulo).localeCompare(normalizar(b.titulo), "pt-BR"));
}

// Cada livro traz também `exemplares` e `emprestados`; só fica quem tem exemplar na estante.
export function buscarDisponiveis(livros, texto) {
  return buscar(livros, texto).filter(({ exemplares, emprestados }) => exemplares > emprestados);
}
