import { Router } from 'express';
import { criar, excluir, listar } from '../controllers/cupomController.js';
import { autenticar, exigirPapel } from '../middlewares/authMiddleware.js';
import { idParamSchema, validarSchema } from '../middlewares/validarMiddleware.js';
import { cupomSchema } from '../schemas/cupomSchema.js';

const router = Router();

// Todas as rotas de gestão de cupons exigem login e papel admin.
router.use(autenticar, exigirPapel('admin'));

/**
 * @openapi
 * /cupons:
 *   get:
 *     tags: [Cupons]
 *     summary: Lista os cupons (admin)
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: Lista de cupons }
 *       401: { description: Sem login }
 *       403: { description: Apenas admin }
 */
router.get('/', listar);

/**
 * @openapi
 * /cupons:
 *   post:
 *     tags: [Cupons]
 *     summary: Cria um cupom (admin)
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [codigo, tipo, valor, validade]
 *             properties:
 *               codigo: { type: string, example: BEMVINDO10, description: Mínimo de 3 letras }
 *               tipo: { type: string, enum: [percentual, fixo, frete] }
 *               valor: { type: number, example: 10, description: Entre 1 e 100 se for percentual; maior que zero se for fixo; 0 no frete }
 *               validade: { type: string, format: date, example: "2027-01-31", description: Precisa ser uma data futura }
 *               valorMinimo: { type: number, default: 0, example: 100 }
 *               cumulativo: { type: boolean, default: true }
 *     responses:
 *       201: { description: Cupom criado }
 *       400: { description: Dados inválidos }
 *       401: { description: Sem login }
 *       403: { description: Apenas admin }
 *       409: { description: Código já existente }
 */
router.post('/', validarSchema(cupomSchema), criar);

/**
 * @openapi
 * /cupons/{id}:
 *   delete:
 *     tags: [Cupons]
 *     summary: Exclui um cupom (admin)
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     responses:
 *       204: { description: Cupom excluído }
 *       400: { description: Id inválido }
 *       401: { description: Sem login }
 *       403: { description: Apenas admin }
 *       404: { description: Cupom não encontrado }
 *       409: { description: Cupom vinculado a pedido }
 */
router.delete('/:id', validarSchema(idParamSchema, 'params'), excluir);

export default router;
