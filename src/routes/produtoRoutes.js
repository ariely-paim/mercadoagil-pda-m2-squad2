import { Router } from 'express';
import { listar, buscar, criar, atualizar, remover } from '../controllers/produtoController.js';
import { autenticar, exigirPapel } from '../middlewares/authMiddleware.js';
import { idParamSchema, validarSchema } from '../middlewares/validarMiddleware.js';
import { produtoSchema, produtoUpdateSchema } from '../schemas/produtoSchema.js';

const router = Router();

/**
 * @openapi
 * /produtos:
 *   get:
 *     summary: Lista os produtos (público), com paginação e filtros
 *     tags: [Produtos]
 *     parameters:
 *       - in: query
 *         name: page
 *         schema: { type: integer, default: 1 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, default: 10, maximum: 50 }
 *       - in: query
 *         name: categoria
 *         schema: { type: string, enum: [eletronicos, livros, alimentos, vestuario, casa] }
 *       - in: query
 *         name: busca
 *         schema: { type: string }
 *     responses:
 *       200: { description: Lista paginada de produtos }
 *   post:
 *     summary: Cadastra um produto (vendedor dono ou admin)
 *     tags: [Produtos]
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       201: { description: Produto criado }
 *       400: { description: Dados inválidos }
 *       401: { description: Sem login }
 *       403: { description: Sem permissão }
 *       404: { description: Vendedor não encontrado }
 */
router.get('/', listar);
router.post('/', autenticar, exigirPapel('vendedor', 'admin'), validarSchema(produtoSchema), criar);

/**
 * @openapi
 * /produtos/{id}:
 *   get:
 *     summary: Busca um produto pelo id
 *     tags: [Produtos]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200: { description: Produto encontrado }
 *       400: { description: Id inválido }
 *       404: { description: Produto não encontrado }
 *   put:
 *     summary: Atualiza um produto (só o vendedor dono)
 *     tags: [Produtos]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200: { description: Produto atualizado }
 *       400: { description: Dados inválidos }
 *       401: { description: Sem login }
 *       403: { description: Não é o dono }
 *       404: { description: Produto não encontrado }
 *   delete:
 *     summary: Exclui um produto (só o vendedor dono; recusa com pedido aberto)
 *     tags: [Produtos]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       204: { description: Produto excluído }
 *       401: { description: Sem login }
 *       403: { description: Não é o dono }
 *       404: { description: Produto não encontrado }
 *       409: { description: Produto em pedido aberto }
 */
router.get('/:id', validarSchema(idParamSchema, 'params'), buscar);
router.put(
  '/:id',
  autenticar,
  exigirPapel('vendedor', 'admin'),
  validarSchema(idParamSchema, 'params'),
  validarSchema(produtoUpdateSchema),
  atualizar,
);
router.delete(
  '/:id',
  autenticar,
  exigirPapel('vendedor', 'admin'),
  validarSchema(idParamSchema, 'params'),
  remover,
);

export default router;
