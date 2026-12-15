import { Router } from 'express';
import health from './health.routes.js';
import pedidoRoutes from './pedidoRoutes.js';
import produtoRoutes from './produtoRoutes.js';
import { montarRotasRelatorio } from './relatorioRoutes.js';
import authRoutes from './authRoutes.js';
import cupomRoutes from './cupomRoutes.js';


const router = Router();
router.use(health);
router.use('/pedidos', pedidoRoutes);
router.use('/produtos', produtoRoutes);
router.use('/relatorios', montarRotasRelatorio(Router()));
router.use('/auth', authRoutes);
router.use('/cupons', cupomRoutes);


export default router;
