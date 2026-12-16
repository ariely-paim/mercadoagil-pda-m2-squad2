import assert from 'node:assert/strict'
import { describe, it, mock, afterEach } from 'node:test'
import { pedidoSchema } from '../src/schemas/pedidoSchema.js'

// Não precisa de banco ligado: as consultas dos models são trocadas por respostas falsas.
process.env.DATABASE_URL ||= 'postgres://x:x@127.0.0.1:1/x'
const { Cliente, Pedido, Produto, Cupom, PedidoCupom } = await import('../src/models/index.js')

const {
  buscarPedido,
  criarPedido,
  listarPedidos,
  aplicarCupomAoPedido
} = await import('../src/services/pedidoService.js')

const cliente = { id: 1, papel: 'cliente' }
const pedidoDe = (clienteId) => ({
  cliente_id: clienteId,
  get: () => ({ id: 5, status: 'aberto', subtotal: '200.00', descontos: '0.00', frete: '0.00', tributos: '0.00', total: '0.00', cliente_id: clienteId }),
})

const comErro = (status, trecho) => (erro) =>
  erro.status === status && trecho.test(erro.message)

afterEach(() => mock.restoreAll())

describe('pedidoSchema', () => {
  it('aceita itens válidos e recusa lista vazia ou quantidade inválida', () => {
    assert.equal(pedidoSchema.safeParse({ itens: [{ produtoId: 1, quantidade: 2 }] }).success, true)
    assert.equal(pedidoSchema.safeParse({ itens: [] }).success, false)
    assert.equal(pedidoSchema.safeParse({ itens: [{ produtoId: 1, quantidade: 0 }] }).success, false)
    assert.equal(pedidoSchema.safeParse({}).success, false)
  })
})

describe('pedidoService: permissões', () => {
  it('cliente vê o próprio pedido, com valores em número', async () => {
    mock.method(Cliente, 'findOne', async () => ({ id: 10 }))
    mock.method(Pedido, 'findByPk', async () => pedidoDe(10))
    const pedido = await buscarPedido(5, cliente)
    assert.equal(pedido.subtotal, 200)
    assert.equal('cliente_id' in pedido, false)
  })

  it('403 para pedido de outro cliente e 404 quando não existe', async () => {
    mock.method(Cliente, 'findOne', async () => ({ id: 10 }))
    mock.method(Pedido, 'findByPk', async () => pedidoDe(99))
    await assert.rejects(buscarPedido(5, cliente), comErro(403, /outro cliente/))
    mock.method(Pedido, 'findByPk', async () => null)
    await assert.rejects(buscarPedido(5, cliente), comErro(404, /não encontrado/))
  })

  it('vendedor não vê pedidos e admin não cria', async () => {
    await assert.rejects(listarPedidos({ id: 2, papel: 'vendedor' }), comErro(403, /permissão/))
    await assert.rejects(criarPedido({ itens: [] }, { id: 3, papel: 'admin' }), comErro(403, /Apenas clientes/))
  })

  it('404 quando um produto do pedido não existe', async () => {
    mock.method(Cliente, 'findOne', async () => ({ id: 10 }))
    mock.method(Produto, 'findAll', async () => [])
    await assert.rejects(criarPedido({ itens: [{ produtoId: 7, quantidade: 1 }] }, cliente), comErro(404, /Produto 7/))
  })
})


describe('pedidoService: aplicação de cupons', () => {
  const criarTransacaoMock = () => {
    const transacao = {
      LOCK: { UPDATE: 'UPDATE' },
      commit: mock.fn(async () => {}),
      rollback: mock.fn(async () => {}),
      finished: undefined
    }

    mock.method(Pedido.sequelize, 'transaction', async () => transacao)

    return transacao
  }

  const criarCupom = (dados = {}) => ({
    id: 1,
    codigo: 'DESCONTO10',
    tipo: 'percentual',
    valor: 10,
    validade: '2099-12-31',
    valor_minimo: '0.00',
    cumulativo: true,
    ...dados,
    get() {
      return { ...this }
    }
  })

  const criarPedidoComCupons = ({
    clienteId = 10,
    status = 'aberto',
    cupons = []
  } = {}) => ({
    id: 5,
    cliente_id: clienteId,
    status,
    subtotal: '200.00',
    descontos: '0.00',
    frete: '0.00',
    tributos: '0.00',
    total: '200.00',
    cupons,
    itens: [],
    get() {
      return {
        id: this.id,
        cliente_id: this.cliente_id,
        status: this.status,
        subtotal: this.subtotal,
        descontos: this.descontos,
        frete: this.frete,
        tributos: this.tributos,
        total: this.total,
        cupons: this.cupons,
        itens: this.itens
      }
    }
  })

  const prepararAplicacao = ({
    pedido = criarPedidoComCupons(),
    cupom = criarCupom(),
    clienteEncontrado = { id: 10 }
  } = {}) => {
    const transacao = criarTransacaoMock()

    mock.method(Cliente, 'findOne', async () => clienteEncontrado)
    mock.method(Pedido, 'findByPk', async () => pedido)
    mock.method(Cupom, 'findOne', async () => cupom)
    const gravar = mock.method(PedidoCupom, 'create', async () => ({})).mock

    return { pedido, cupom, transacao, gravar }
  }

  it('aplica um cupom válido ao pedido', async () => {
    const { transacao, gravar } = prepararAplicacao()

    await aplicarCupomAoPedido(5, 'DESCONTO10', cliente)

    assert.equal(gravar.calls.length, 1)
    assert.deepEqual(gravar.calls[0].arguments[0], { pedido_id: 5, cupom_id: 1 })
    assert.equal(transacao.commit.mock.calls.length, 1)
    assert.equal(transacao.rollback.mock.calls.length, 0)
  })

  it('retorna 404 quando o cupom não existe', async () => {
    const { transacao } = prepararAplicacao({ cupom: null })

    await assert.rejects(
      aplicarCupomAoPedido(5, 'INEXISTENTE', cliente),
      comErro(404, /cupom/i)
    )

    assert.equal(transacao.rollback.mock.calls.length, 1)
    assert.equal(transacao.commit.mock.calls.length, 0)
  })

  it('retorna 403 quando o pedido pertence a outro cliente', async () => {
    const pedido = criarPedidoComCupons({ clienteId: 99 })
    const { transacao, gravar } = prepararAplicacao({ pedido })

    await assert.rejects(
      aplicarCupomAoPedido(5, 'DESCONTO10', cliente),
      comErro(403, /permissão para alterar este pedido/i)
    )

    assert.equal(transacao.rollback.mock.calls.length, 1)
    assert.equal(gravar.calls.length, 0)
  })

  it('retorna 404 quando o pedido não existe', async () => {
    const { transacao } = prepararAplicacao({ pedido: null })

    await assert.rejects(
      aplicarCupomAoPedido(999, 'DESCONTO10', cliente),
      comErro(404, /pedido/i)
    )

    assert.equal(transacao.rollback.mock.calls.length, 1)
  })

  it('não permite aplicar cupom a pedido já confirmado', async () => {
  const pedido = criarPedidoComCupons({ status: 'confirmado' })
  const { transacao, gravar } = prepararAplicacao({ pedido })

  await assert.rejects(
    aplicarCupomAoPedido(5, 'DESCONTO10', cliente),
    comErro(400, /só é possível aplicar cupons em pedidos abertos/i)
  )

  assert.equal(gravar.calls.length, 0)
  assert.equal(transacao.rollback.mock.calls.length, 1)
})

  it('não permite aplicar o mesmo cupom duas vezes', async () => {
    const cupomExistente = criarCupom()
    const pedido = criarPedidoComCupons({ cupons: [cupomExistente] })
    const { transacao, gravar } = prepararAplicacao({ pedido })

    await assert.rejects(
      aplicarCupomAoPedido(5, 'DESCONTO10', cliente),
      comErro(409, /já foi aplicado neste pedido/i)
    )

    assert.equal(gravar.calls.length, 0)
    assert.equal(transacao.rollback.mock.calls.length, 1)
  })

  it('não permite aplicar um terceiro cupom', async () => {
    const cupons = [
      criarCupom({ id: 1, codigo: 'CUPOM1' }),
      criarCupom({ id: 2, codigo: 'CUPOM2' })
    ]

    const pedido = criarPedidoComCupons({ cupons })
    const { transacao, gravar } = prepararAplicacao({ pedido })

    await assert.rejects(
      aplicarCupomAoPedido(5, 'DESCONTO10', cliente),
      comErro(409, /máximo|limite|dois|2/i)
    )

    assert.equal(gravar.calls.length, 0)
    assert.equal(transacao.rollback.mock.calls.length, 1)
  })

  it('não permite aplicar cupom incompatível com os já aplicados', async () => {
    const cupomExistente = criarCupom({
      id: 2,
      codigo: 'NAO CUMULATIVO',
      cumulativo: false
    })

    const pedido = criarPedidoComCupons({
      cupons: [cupomExistente]
    })

    const { transacao, gravar } = prepararAplicacao({ pedido })

    await assert.rejects(
      aplicarCupomAoPedido(5, 'DESCONTO10', cliente),
      comErro(409, /cumulativ|compatível|incompatível/i)
    )

    assert.equal(gravar.calls.length, 0)
    assert.equal(transacao.rollback.mock.calls.length, 1)
  })

  it('não permite aplicar cupom quando o subtotal é insuficiente', async () => {
    const pedido = criarPedidoComCupons()
    pedido.subtotal = '50.00'

    const cupom = criarCupom({
      valor_minimo: '100.00'
    })

    const { transacao, gravar } = prepararAplicacao({ pedido, cupom })

    await assert.rejects(
      aplicarCupomAoPedido(5, 'DESCONTO10', cliente),
      comErro(409, /mínimo|subtotal/i)
    )

    assert.equal(gravar.calls.length, 0)
    assert.equal(transacao.rollback.mock.calls.length, 1)
  })

  it('desfaz a transação quando ocorre uma falha na associação', async () => {
    const pedido = criarPedidoComCupons()

    const { transacao } = prepararAplicacao({ pedido })
    mock.method(PedidoCupom, 'create', async () => {
      throw new Error('Falha simulada na associação')
    })

    await assert.rejects(
      aplicarCupomAoPedido(5, 'DESCONTO10', cliente),
      /Falha simulada na associação/
    )

    assert.equal(transacao.commit.mock.calls.length, 0)
    assert.equal(transacao.rollback.mock.calls.length, 1)
  })
})
