# Empréstimo de livros (fictício)

Cada regra tem um código fixo. Os testes citam o código, e o `verify` confere que toda regra tem teste.

- **EMP-01:** cada leitor pode ter no máximo 3 livros emprestados ao mesmo tempo.
- **EMP-02:** o prazo de devolução é de 14 dias corridos, contados da data do empréstimo.
- **EMP-03:** leitor com livro atrasado não pega outro livro. O dia do prazo ainda não é atraso.
- **EMP-04:** a multa é de 50 centavos por dia de atraso, com teto de 20 reais por livro.
- **EMP-06:** o leitor renova um livro uma única vez, se ele não estiver atrasado.
- **EMP-05:** o leitor vê quantos dias faltam para o prazo; depois dele, vê zero.
- **EMP-07:** depois da renovação, o novo prazo é de 14 dias corridos, contados da data da renovação.
- **EMP-08:** a renovação mantém a data do empréstimo e guarda a data da renovação em um campo separado (`renovadoEm`). Em livro renovado, dias restantes, atraso, multa e bloqueio contam da data da renovação (EMP-07).
- **EMP-09:** o aviso de devolução sai 2 dias antes do prazo, uma única vez para cada prazo. Depois da renovação, sai um novo aviso 2 dias antes do novo prazo (EMP-08). Livro atrasado não recebe este aviso.
- **EMP-10:** o balcão vê quantos dias faltam para o prazo: no dia do prazo vê zero e, com o prazo vencido, um número negativo (um dia de atraso é -1). A EMP-05 vale só para o que o leitor vê.
