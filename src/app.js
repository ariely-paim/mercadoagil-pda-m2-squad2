import express from 'express';
import cors from 'cors';
import swaggerUi from 'swagger-ui-express';
import { swaggerSpec } from './swagger/index.js';
import routes from './routes/index.js';
import { registrarRequisicao } from './middlewares/loggerMiddleware.js';
import { rotaNaoEncontrada, tratarErros } from './middlewares/errorMiddleware.js';

const app = express();
app.use(registrarRequisicao);
app.use(cors());
app.use(express.json());

app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
app.use('/', routes);

// 404 e tratamento único de erros do Daniel (devem ficar por último).
app.use(rotaNaoEncontrada);
app.use(tratarErros);

export default app;
