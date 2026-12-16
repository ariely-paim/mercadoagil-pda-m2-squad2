// Configuração do Sequelize (CommonJS, lida pelo sequelize-cli e por src/config/db.js).
const usandoPGlite = process.env.DB_LOCAL === 'pglite';
const ehProducao = process.env.NODE_ENV === 'production';

const baseConfig = {
  use_env_variable: 'DATABASE_URL',
  dialect: 'postgres',
  logging: false,
  pool: { max: usandoPGlite ? 1 : 5 },
};

const development = {
  ...baseConfig,
  dialectOptions: usandoPGlite ? { ssl: false } : {},
};

const production = {
  ...baseConfig,
  dialectOptions: usandoPGlite
    ? { ssl: false }
    : {
        ssl: {
          require: true,
          rejectUnauthorized: false,
        },
      },
};

module.exports = { development, production };
