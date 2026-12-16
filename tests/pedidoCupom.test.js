// Aplicar cupom no pedido (#14) com o banco de verdade. Sem banco, os testes são pulados.
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { ANA, CARLOS, confirmarPedido, prepararAmbiente, semBanco } from './helpers/pedidoTeste.js'

const { aplicarCupomAoPedido } = await import('../src/services/pedidoService.js')

describe('aplicar cupom no pedido', { skip: semBanco }, () => {
  const { criarPedido, falhaCom } = prepararAmbiente()

  it('BEMVINDO10 + PDA15 no pedido de exemplo fecham em R$ 193,00', async () => {
    const pedido = await criarPedido({ codigos: [] })
    await pedido.update({ subtotal: 200 })

    await aplicarCupomAoPedido(pedido.id, 'bemvindo10', ANA)
    const comCupons = await aplicarCupomAoPedido(pedido.id, 'PDA15', ANA)
    assert.deepEqual(comCupons.cupons.map((c) => c.codigo).sort(), ['BEMVINDO10', 'PDA15'])

    const confirmado = await confirmarPedido(pedido.id, ANA)
    assert.equal(confirmado.total, 193)
  })

  it('cupom repetido dá 409 e pedido de outro cliente dá 403', async () => {
    const pedido = await criarPedido({ codigos: [] })
    await pedido.update({ subtotal: 200 })
    await aplicarCupomAoPedido(pedido.id, 'BEMVINDO10', ANA)

    assert.equal((await falhaCom(() => aplicarCupomAoPedido(pedido.id, 'BEMVINDO10', ANA))).status, 409)
    assert.equal((await falhaCom(() => aplicarCupomAoPedido(pedido.id, 'PDA15', CARLOS))).status, 403)
  })
})
