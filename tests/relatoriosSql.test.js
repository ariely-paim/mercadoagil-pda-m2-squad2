import assert from 'node:assert/strict';
import { describe, it, mock, afterEach } from 'node:test';

// Permite importar o Sequelize sem precisar de um banco ligado.
process.env.DATABASE_URL ||= 'postgres://x:x@127.0.0.1:1/x';

const { faturamento, porCategoria } = await import(
  '../src/controllers/relatorioController.js'
);

const { obterFaturamentoPorCategoria } = await import(
  '../src/services/relatorioService.js'
);

const { sequelize } = await import('../src/config/db.js');

function criarResMock() {
  return {
    statusCode: null,
    body: null,
    status(codigo) {
      this.statusCode = codigo;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

afterEach(() => mock.restoreAll());

describe('relatorioController (#18) - acesso e formato', () => {
  it('retorna 401 sem usuário autenticado em faturamento e por-categoria', async () => {
    const res1 = criarResMock();
    await faturamento({}, res1);
    assert.equal(res1.statusCode, 401);
    assert.equal(res1.body.ok, false);

    const res2 = criarResMock();
    await porCategoria({}, res2);
    assert.equal(res2.statusCode, 401);
    assert.equal(res2.body.ok, false);
  });

  it('retorna 403 para papel diferente de admin', async () => {
    for (const papel of ['cliente', 'vendedor']) {
      const req = { usuario: { id: 2, papel } };

      const resFat = criarResMock();
      await faturamento(req, resFat);
      assert.equal(resFat.statusCode, 403);
      assert.equal(resFat.body.ok, false);

      const resCat = criarResMock();
      await porCategoria(req, resCat);
      assert.equal(resCat.statusCode, 403);
      assert.equal(resCat.body.ok, false);
    }
  });
});

describe('relatorioService - faturamento por categoria', () => {
  it('considera somente pedidos confirmados e retorna os valores corretamente', async () => {
    const resultadosBanco = [
      {
        categoria_id: 1,
        categoria: 'Eletrônicos',
        valor_itens: '120.00',
      },
      {
        categoria_id: 2,
        categoria: 'Livros',
        valor_itens: '80.00',
      },
    ];

    const consulta = mock.method(
      sequelize,
      'query',
      async () => resultadosBanco,
    );

    const resultado = await obterFaturamentoPorCategoria({
      papel: 'admin',
    });

    assert.deepEqual(resultado, [
      {
        categoria_id: 1,
        categoria: 'Eletrônicos',
        valor_itens: 120,
      },
      {
        categoria_id: 2,
        categoria: 'Livros',
        valor_itens: 80,
      },
    ]);

    assert.equal(consulta.mock.calls.length, 1);

    const sql = consulta.mock.calls[0].arguments[0]
      .replace(/\s+/g, ' ')
      .trim();

    assert.match(sql, /INNER JOIN pedidos p ON p\.id = ip\.pedido_id/i);
    assert.match(sql, /WHERE p\.status = 'confirmado'/i);
    assert.match(sql, /SUM\(ip\.quantidade \* ip\.preco_unitario\)/i);
    assert.match(sql, /AS categoria_id/i);
    assert.match(sql, /AS categoria/i);
    assert.match(sql, /AS valor_itens/i);
  });
});
