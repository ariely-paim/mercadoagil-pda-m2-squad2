import { Router } from 'express';
import {
  buscar,
  cancelar,
  confirmar,
  criar,
  listar,
  aplicarCupom,
} from '../controllers/pedidoController.js';
import { autenticar, exigirPapel } from '../middlewares/authMiddleware.js';
import { idParamSchema, validarSchema } from '../middlewares/validarMiddleware.js';
import {
  pedidoSchema,
  aplicarCupomSchema
} from '../schemas/pedidoSchema.js'

const router = Router();

// Todas as rotas de pedido exigem login.
router.use(autenticar);

/**
 * @openapi
 * /pedidos:
 *   post:
 *     tags: [Pedidos]
 *     summary: Cria um pedido aberto com itens (cliente)
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [itens]
 *             properties:
 *               itens:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required: [produtoId, quantidade]
 *                   properties:
 *                     produtoId: { type: integer, example: 1 }
 *                     quantidade: { type: integer, example: 1 }
 *           example:
 *             itens:
 *               - { produtoId: 1, quantidade: 1 }
 *               - { produtoId: 2, quantidade: 1 }
 *     responses:
 *       201: { description: Pedido criado com status aberto }
 *       400: { description: Dados inválidos }
 *       401: { description: Sem login }
 *       403: { description: Apenas cliente pode criar pedido }
 *       404: { description: Produto não encontrado }
 */
router.post('/', exigirPapel('cliente'), validarSchema(pedidoSchema), criar);

/**
 * @openapi
 * /pedidos:
 *   get:
 *     tags: [Pedidos]
 *     summary: Lista pedidos (cliente vê só os seus; admin vê todos)
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: query, name: page, schema: { type: integer, default: 1 } }
 *       - { in: query, name: limit, schema: { type: integer, default: 10 } }
 *     responses:
 *       200: { description: Lista de pedidos }
 *       401: { description: Sem login }
 */
router.get('/', listar);

/**
 * @openapi
 * /pedidos/{id}:
 *   get:
 *     tags: [Pedidos]
 *     summary: Busca um pedido pelo id
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     responses:
 *       200: { description: Pedido encontrado }
 *       400: { description: Id inválido }
 *       401: { description: Sem login }
 *       403: { description: Pedido de outro cliente }
 *       404: { description: Pedido não encontrado }
 */
router.get('/:id', validarSchema(idParamSchema, 'params'), buscar);

/**
 * @openapi
 * /pedidos/{id}/cupons:
 *   post:
 *     tags: [Pedidos]
 *     summary: Aplica um cupom ao pedido (cliente dono)
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [codigo]
 *             properties:
 *               codigo: { type: string, example: BEMVINDO10 }
 *     responses:
 *       200: { description: Cupom aplicado e pedido recalculado }
 *       400: { description: Código ausente ou id inválido }
 *       401: { description: Sem login }
 *       403: { description: Pedido de outro cliente }
 *       404: { description: Pedido ou cupom não encontrado }
 *       409: { description: Cupom vencido, valor mínimo não atingido ou limite de cupons }
 */
// POST /pedidos/:id/cupons
router.post(
  '/:id/cupons',
  validarSchema(idParamSchema, 'params'),
  validarSchema(aplicarCupomSchema),
  aplicarCupom,
);

/**
 * @openapi
 * /pedidos/{id}/confirmar:
 *   post:
 *     tags: [Pedidos]
 *     summary: Confirma o pedido (estoque tudo ou nada)
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     responses:
 *       200: { description: Pedido confirmado, estoque baixado }
 *       401: { description: Sem login }
 *       403: { description: Pedido de outro cliente }
 *       404: { description: Pedido não encontrado }
 *       409: { description: Pedido vazio, já confirmado/cancelado, cupom vencido ou estoque insuficiente }
 */
router.post('/:id/confirmar', exigirPapel('cliente'), validarSchema(idParamSchema, 'params'), confirmar);

/**
 * @openapi
 * /pedidos/{id}/cancelar:
 *   post:
 *     tags: [Pedidos]
 *     summary: Cancela o pedido (devolve o estoque se estava confirmado)
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     responses:
 *       200: { description: Pedido cancelado }
 *       401: { description: Sem login }
 *       403: { description: Pedido de outro cliente }
 *       404: { description: Pedido não encontrado }
 *       409: { description: Pedido já cancelado }
 */
router.post('/:id/cancelar', exigirPapel('cliente'), validarSchema(idParamSchema, 'params'), cancelar);

export default router;
