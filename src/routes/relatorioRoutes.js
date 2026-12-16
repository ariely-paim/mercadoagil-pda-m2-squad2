// Rotas de relatórios. Recebe qualquer router com .get (ex.: express.Router()), então não depende de framework.
// Uso: app.use('/relatorios', montarRotasRelatorio(express.Router()));

import {
  faturamento,
  porCategoria,
  repasse,
  topProdutos,
} from '../controllers/relatorioController.js';

import {
  autenticar,
  exigirPapel,
} from '../middlewares/authMiddleware.js';

// Rotas de relatórios. Recebe qualquer router com .get (ex.: express.Router()).
// Uso: app.use('/relatorios', montarRotasRelatorio(express.Router()));

export function montarRotasRelatorio(router) {
  // Todos os relatórios exigem autenticação.
  router.use(autenticar);

  /**
   * @openapi
   * /relatorios/repasse:
   *   get:
   *     tags: [Relatórios]
   *     summary: Repasse por vendedor (bruto, comissão e a repassar)
   *     description: O vendedor vê apenas o próprio repasse; o admin vê todos ou filtra por vendedorId.
   *     security: [{ bearerAuth: [] }]
   *     parameters:
   *       - { in: query, name: vendedorId, schema: { type: integer }, description: Só vale para admin }
   *     responses:
   *       200: { description: Lista de repasses }
   *       400: { description: vendedorId inválido }
   *       401: { description: Sem login }
   *       403: { description: Papel sem permissão }
   */
  router.get(
    '/repasse',
    exigirPapel('vendedor', 'admin'),
    repasse,
  );

  /**
   * @openapi
   * /relatorios/top-produtos:
   *   get:
   *     tags: [Relatórios]
   *     summary: Top 3 produtos por quantidade vendida
   *     security: [{ bearerAuth: [] }]
   *     responses:
   *       200: { description: Produtos mais vendidos }
   *       401: { description: Sem login }
   *       403: { description: Papel sem permissão }
   */
  router.get(
    '/top-produtos',
    exigirPapel('vendedor', 'admin'),
    topProdutos,
  );

  /**
   * @openapi
   * /relatorios/faturamento:
   *   get:
   *     tags: [Relatórios]
   *     summary: Faturamento total, quantidade de pedidos e ticket médio
   *     security: [{ bearerAuth: [] }]
   *     responses:
   *       200: { description: Totais dos pedidos confirmados }
   *       401: { description: Sem login }
   *       403: { description: Apenas admin }
   */
  router.get(
    '/faturamento',
    exigirPapel('admin'),
    faturamento,
  );

  /**
   * @openapi
   * /relatorios/por-categoria:
   *   get:
   *     tags: [Relatórios]
   *     summary: Faturamento por categoria (antes dos descontos)
   *     security: [{ bearerAuth: [] }]
   *     responses:
   *       200: { description: Faturamento agrupado por categoria }
   *       401: { description: Sem login }
   *       403: { description: Apenas admin }
   */
  router.get(
    '/por-categoria',
    exigirPapel('admin'),
    porCategoria,
  );

  return router;
}
