import { Router } from 'express';
import { login, registrar } from '../controllers/authController.js';
import { rateLimitAuth } from '../middlewares/rateLimitMiddleware.js';
import { validarSchema } from '../middlewares/validarMiddleware.js';
import { loginSchema, registroSchema } from '../schemas/authSchema.js';


export function criarAuthRoutes(rateLimitMiddleware = rateLimitAuth) {
  const router = Router();

  /**
   * @openapi
   * /auth/registro:
   *   post:
   *     tags: [Auth]
   *     summary: Cria um usuário cliente ou vendedor (nunca admin)
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required: [email, senha, nome, papel]
   *             properties:
   *               email: { type: string, format: email, example: novo@teste.com }
   *               senha: { type: string, minLength: 8, example: Senha123! }
   *               nome: { type: string, example: Maria Souza }
   *               cpf: { type: string, example: "12345678901" }
   *               regiao: { type: string, enum: [Norte, Nordeste, Centro-Oeste, Sudeste, Sul] }
   *               papel: { type: string, enum: [cliente, vendedor], example: cliente }
   *     responses:
   *       201: { description: Usuário criado }
   *       400: { description: Dados inválidos }
   *       409: { description: E-mail ou CPF já cadastrado }
   *       429: { description: Muitas tentativas (rate limit) }
   */
  router.post('/registro', rateLimitMiddleware, validarSchema(registroSchema), registrar);

  /**
   * @openapi
   * /auth/login:
   *   post:
   *     tags: [Auth]
   *     summary: Confere e-mail e senha e devolve o token JWT
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required: [email, senha]
   *             properties:
   *               email: { type: string, format: email, example: vendedor@teste.com }
   *               senha: { type: string, example: Senha123! }
   *     responses:
   *       200:
   *         description: Login aceito
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 token: { type: string, description: JWT para o botão Authorize }
   *       400: { description: Dados inválidos }
   *       401: { description: E-mail ou senha incorretos }
   *       429: { description: Muitas tentativas (rate limit) }
   */
  router.post('/login', rateLimitMiddleware, validarSchema(loginSchema), login);

  return router;
}
export default criarAuthRoutes();
