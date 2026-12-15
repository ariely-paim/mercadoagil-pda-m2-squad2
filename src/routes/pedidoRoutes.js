import { Router } from 'express';
import { z } from 'zod';
import { aplicarCupomAoPedido } from '../services/pedidoService.js';
import { buscar, cancelar, confirmar, criar, listar } from '../controllers/pedidoController.js';
import { autenticar, exigirPapel } from '../middlewares/authMiddleware.js';
import { idParamSchema, validarSchema } from '../middlewares/validarMiddleware.js';
import { pedidoSchema } from '../schemas/pedidoSchema.js';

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

// Schema de validação Zod para o cupom
const cupomSchema = z.object({
  codigo: z.string({ required_error: "O código do cupom é obrigatório" }).min(1, "O código do cupom não pode estar vazio")
});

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
router.post('/:id/cupons', async (req, res) => {
  try {
    // 1. Retorna 401 caso não haja usuário autenticado (req.usuario)
    const usuario = req.usuario;
    if (!usuario) {
      return res.status(401).json({ erros: ["Usuário não autenticado"] });
    }

    // 2. Validação do parâmetro ID (inteiro positivo)
    const { id } = req.params;
    const pedidoId = Number(id);
    if (!Number.isInteger(pedidoId) || pedidoId <= 0) {
      return res.status(400).json({ erros: ["ID do pedido deve ser um número inteiro positivo"] });
    }

    // 3. Validação Zod do corpo da requisição (usando validacao.error.issues)
    const validacao = cupomSchema.safeParse(req.body);
    if (!validacao.success) {
      return res.status(400).json({
        erros: validacao.error.issues.map((issue) => issue.message)
      });
    }

    // 4. Sanitização do código do cupom (.trim().toUpperCase())
    const { codigo } = validacao.data;
    const codigoTratado = codigo.trim().toUpperCase();

    // 5. Chama o serviço passando o pedidoId, codigoTratado e o objeto usuario
    const resultado = await aplicarCupomAoPedido(pedidoId, codigoTratado, usuario);

    return res.status(200).json(resultado);
  } catch (error) {
    // Retorna o status HTTP lançado pelo serviço (403, 404, 409 ou 500)
    const status = error.status || 500;
    return res.status(status).json({ erros: [error.message] });
  }
});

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
