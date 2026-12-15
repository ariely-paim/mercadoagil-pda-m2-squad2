// Testes da issue #23: confirmação do pedido dentro de sequelize.transaction.
// Garantem a atomicidade real no PostgreSQL: rollback em caso de falha e proteção contra concorrência.
// Precisam do banco ligado, migrado e com seed (npm run db:start, db:migrate, db:seed:all).
// Sem banco, são pulados. Para rodar só este arquivo: node --test tests/pedidoTransacao.test.js
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ANA, Pedido, Produto, confirmarPedido, prepararAmbiente, semBanco } from './helpers/pedidoTeste.js';

describe('confirmação em transação (#23)', { skip: semBanco }, () => {
  const { criarPedido, estoque, statusDe } = prepararAmbiente();

  it('falha no meio da confirmação desfaz TUDO (rollback)', async () => {
    const pedido = await criarPedido();
    const original = Pedido.prototype.update;
    // Falha DEPOIS da baixa de estoque: ao atualizar o status do pedido.
    Pedido.prototype.update = async () => {
      throw new Error('falha simulada');
    };
    try {
      await assert.rejects(() => confirmarPedido(pedido.id, ANA), /falha simulada/);
    } finally {
      Pedido.prototype.update = original;
    }
    assert.deepEqual(await estoque(), [25, 30]); // a baixa de estoque foi desfeita
    assert.equal(await statusDe(pedido.id), 'aberto');
  });

  it('duas confirmações ao mesmo tempo: só uma passa e o estoque baixa uma vez', async () => {
    const pedido = await criarPedido();
    const resultados = await Promise.allSettled([confirmarPedido(pedido.id, ANA), confirmarPedido(pedido.id, ANA)]);

    assert.equal(resultados.filter((r) => r.status === 'fulfilled').length, 1);
    const rejeitado = resultados.find((r) => r.status === 'rejected');
    assert.equal(rejeitado.reason.status, 409);
    assert.deepEqual(await estoque(), [24, 29]);
  });

  it('dois pedidos disputando o último item: um confirma, o outro leva 409', async () => {
    await Produto.update({ estoque: 1 }, { where: { id: 1 } });
    const a = await criarPedido({ itens: [[1, 1, 120]], codigos: [] });
    const b = await criarPedido({ itens: [[1, 1, 120]], codigos: [] });
    const resultados = await Promise.allSettled([confirmarPedido(a.id, ANA), confirmarPedido(b.id, ANA)]);

    assert.equal(resultados.filter((r) => r.status === 'fulfilled').length, 1);
    assert.equal(resultados.find((r) => r.status === 'rejected').reason.status, 409);
    assert.equal((await estoque())[0], 0); // nunca fica negativo
  });

  it('o erro de estoque insuficiente também desfaz tudo e libera o banco para a próxima confirmação', async () => {
    await Produto.update({ estoque: 0 }, { where: { id: 2 } });
    const pedido = await criarPedido();
    await assert.rejects(() => confirmarPedido(pedido.id, ANA), (erro) => erro.status === 409);
    assert.deepEqual(await estoque(), [25, 0]); // Mouse não foi baixado

    // A transação foi encerrada (pool de 1 conexão não travou): repor o estoque e confirmar funciona.
    await Produto.update({ estoque: 30 }, { where: { id: 2 } });
    const r = await confirmarPedido(pedido.id, ANA);
    assert.equal(r.total, 193);
    assert.deepEqual(await estoque(), [24, 29]);
  });
});