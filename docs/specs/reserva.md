# Reserva de livros (fictício)

Cada regra tem um código fixo. Os testes citam o código, e o `verify` confere que toda regra tem teste.

- **RES-01:** o leitor só reserva um livro que não tem exemplar disponível. O exemplar separado para outro leitor não conta como disponível.
- **RES-02:** cada leitor tem no máximo 2 reservas ativas ao mesmo tempo, e só uma por livro.
- **RES-03:** o leitor que já está com o livro emprestado não reserva o mesmo livro.
- **RES-04:** a fila segue a ordem de chegada. Quando um exemplar é devolvido, ele fica separado para o primeiro da fila que ainda está esperando.
- **RES-05:** o exemplar fica separado por 3 dias corridos, contados da data em que foi separado; no terceiro dia o leitor ainda pode retirar. Depois disso, a reserva vence e o exemplar passa para o próximo que está esperando, contando 3 dias a partir da data da conferência.
- **RES-06:** o leitor com livro atrasado (EMP-03) pode ficar na fila, mas não retira o exemplar enquanto estiver atrasado. O prazo da RES-05 continua correndo.
- **RES-07:** o leitor pode cancelar a reserva a qualquer momento. Se havia um exemplar separado para ele, o exemplar passa para o próximo que está esperando.
