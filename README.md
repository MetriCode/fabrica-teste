# fabrica-teste

Repositório de **teste**, com um sistema fictício de empréstimo de livros. Não há cliente, dado real nem segredo aqui.

Serve para provar uma coisa: código que não passa no `verify` não entra na `main`.

- Rodar a verificação: `npm run verify`
- Regras do sistema: `docs/specs/emprestimo.md` e `docs/specs/reserva.md`

| Resultado do `verify` | Código de saída | Significado |
|---|---|---|
| aprovado | 0 | O código passou em todas as checagens |
| reprovado | 1 | O problema está no código |
| erro da fábrica | 2 | O problema está na verificação, não no código |
