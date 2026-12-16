import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { produtoSchema, produtoUpdateSchema } from '../src/schemas/produtoSchema.js'

describe('produtoSchema', () => {
  it('atualizar só o preço não mexe no estoque', () => {
    assert.deepEqual(produtoUpdateSchema.parse({ preco: 11 }), { preco: 11 })
  })

  it('atualização vazia é recusada', () => {
    assert.equal(produtoUpdateSchema.safeParse({}).success, false)
  })

  it('no cadastro o estoque continua 0 por padrão', () => {
    const produto = produtoSchema.parse({ nome: 'Item', preco: 10, categoria: 'casa', vendedor: '1' })
    assert.equal(produto.estoque, 0)
  })
})
