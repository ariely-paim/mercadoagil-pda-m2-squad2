# MercadoÁgil 2.0 — API REST de Marketplace e Pedidos

Projeto Final do **Módulo 2 · Banco de Dados e APIs REST com Node.js**, desenvolvido como evolução do projeto herdado do Módulo 1.

O **MercadoÁgil 2.0** transforma um serviço de pedidos que rodava apenas no terminal e em memória em uma **API REST** completa com persistência em banco relacional (**PostgreSQL** / **PGlite** via **Sequelize**), regras de negócio na camada de serviço, autenticação com **JWT**, autorização por papéis (`cliente`, `vendedor` e `admin`), relatórios financeiros em **SQL**, documentação interativa com **Swagger** (`/docs`) e publicação em produção no **Render** com banco PostgreSQL persistente.

---

## Sumário

- [Links da aplicação (Deploy e Docs)](#links-da-aplicação-deploy-e-docs)
- [Créditos ao SQUAD original e projeto herdado](#créditos-ao-squad-original-e-projeto-herdado)
- [Problemas resolvidos e regras de negócio](#problemas-resolvidos-e-regras-de-negócio)
- [Modelagem de dados (DER) e Normalização (3FN)](#modelagem-de-dados-der-e-normalização-3fn)
- [Decisões técnicas e arquiteturais do SQUAD](#decisões-técnicas-e-arquiteturais-do-squad)
- [Variáveis de ambiente (.env.example)](#variáveis-de-ambiente-envexample)
- [Como rodar localmente do zero](#como-rodar-localmente-do-zero)
- [Como publicar em produção (Deploy no Render)](#como-publicar-em-produção-deploy-no-render)
- [Autenticação e controle de acesso](#autenticação-e-controle-de-acesso)
- [Rotas principais e relatórios SQL](#rotas-principais-e-relatórios-sql)
- [Estrutura de pastas](#estrutura-de-pastas)
- [Extras e base herdada](#extras-e-base-herdada)
- [Quem fez o quê](#quem-fez-o-quê)

---

## Links da aplicação (Deploy e Docs)

- **API em produção (Render):** `https://mercadoagilm2-api.onrender.com`
- **Documentação interativa (Swagger):** `https://mercadoagilm2-api.onrender.com/docs` (localmente: `http://localhost:3000/docs`)
- **Healthcheck:** `GET https://mercadoagilm2-api.onrender.com/health`

> **Validação ponta a ponta (Render + Swagger):** As migrations foram executadas no ambiente publicado com banco PostgreSQL persistente e todos os fluxos completos — incluindo registro, login JWT, criação do pedido de exemplo de R$ 193,00, aplicação de cupons, confirmação com baixa de estoque, consulta de repasse e recusa de acesso (`403 Forbidden`) — foram testados e validados diretamente pelo Swagger em produção (`https://mercadoagilm2-api.onrender.com/docs`), além da validação local limpa do zero.

---

## Créditos ao SQUAD original e projeto herdado

Este repositório é um **fork** do projeto desenvolvido no Módulo 1 por outro SQUAD, mantendo todo o histórico original de commits e registrando a evolução incremental do código:

- **SQUAD original (Módulo 1):** `https://github.com/CleisonMendes/mercado-agil-pda-t3.git`
- **Diagnóstico técnico (`docs/diagnostico.md`):** antes de alterar o código herdado, executamos o projeto recebido e rodamos o pedido de exemplo de R$ 193,00, documentando o que já funcionava, os problemas encontrados e o que foi mantido, corrigido ou reescrito (com issues associadas no GitHub).

---

## Problemas resolvidos e regras de negócio

| Cenário / Problema | Solução implementada | Impacto no Marketplace |
|---|---|---|
| Dados perdidos ao reiniciar | Persistência em **PostgreSQL** via **Sequelize** com migrations versionadas (`db:migrate`) | Pedidos, produtos e usuários permanecem salvos entre reinicializações e deploys |
| Acesso irrestrito e senhas expostas | Autenticação **JWT**, senhas cifradas com **bcryptjs**, controle por papéis e filtro de campos sensíveis | Proteção contra acesso indevido e não exposição de CPF ou senha nas respostas |
| Estoque inconsistente | Conferência **tudo ou nada** dentro de `sequelize.transaction` ao confirmar e devolução ao cancelar | Evita venda de itens indisponíveis e garante integridade atômica no banco |
| Cupons fora da regra | Validação de validade, valor mínimo, limite de 2 cupons, cumulatividade, ordem de aplicação e teto de 30% | Impede descontos indevidos ou totais negativos |
| Relatórios calculados em memória | 4 consultas SQL agregadas (`JOIN`, `SUM`, `COUNT`, `GROUP BY`) executadas direto no banco (`docs/queries.sql`) | Escalabilidade e precisão no cálculo de faturamento, categorias, repasse e top produtos |
| Falta de documentação externa | Documentação interativa **Swagger** em `/docs` com exemplos, códigos de erro e botão `Authorize` | Facilita o consumo da API pelo front-end, app mobile e testes ponta a ponta |

### Resumo das regras financeiras e de pedido
- **Frete:** taxa fixa por região (`Norte`: R$ 35,00; `Nordeste`: R$ 25,00; `Centro-Oeste`: R$ 30,00; `Sudeste`: R$ 20,00; `Sul`: R$ 22,00) + R$ 1,50 por unidade; grátis quando o valor após descontos atinge R$ 300,00 ou com cupom de frete.
- **Ordem e teto de cupons:** primeiro percentuais, depois fixos e por último frete, limitados a no máximo 2 cupons por pedido (sem repetir) e teto total de 30% de desconto sobre o subtotal.
- **Tributos e comissão:** tributos aproximados são informativos; comissão por categoria incide sobre os itens antes dos descontos, garantindo que cupons e frete não reduzam o repasse do vendedor (`repasse = soma dos itens - comissão`).

---

## Modelagem de dados (DER) e Normalização (3FN)

![Diagrama Entidade-Relacionamento](docs/der.png)

### Normalização até a Terceira Forma Normal (3FN)

O banco relacional foi modelado com **9 tabelas** (`usuarios`, `clientes`, `vendedores`, `categorias`, `produtos`, `pedidos`, `cupons`, `itens_pedido` e `pedidos_cupons`) seguindo até a **Terceira Forma Normal (3FN)** e contemplando relacionamentos **1:1** (`usuarios` com `clientes` e `vendedores`), **1:N** (`clientes` -> `pedidos`, `vendedores` -> `produtos`, `categorias` -> `produtos`) e **N:N** (`pedidos` <-> `produtos` via `itens_pedido` e `pedidos` <-> `cupons` via `pedidos_cupons`). Na **1FN**, os campos são atômicos e múltiplos itens ou cupons por pedido ficam isolados em tabelas intermediárias; na **2FN**, todos os atributos não-chave dependem integralmente da chave primária de cada tabela; e na **3FN**, eliminamos dependências transitivas ao manter `categorias` como uma tabela própria (com `nome`, `aliquota` e `comissao`), em vez de repetir texto e regras da categoria em cada linha de `produtos` — o que evita redundância e anomalias de atualização caso uma alíquota ou comissão seja alterada. Além disso, `itens_pedido` armazena `preco_unitario` no momento da compra para preservar o histórico financeiro exato daquele pedido mesmo que o preço do produto seja atualizado posteriormente no catálogo, enquanto os consolidados financeiros são calculados sob demanda via SQL apenas sobre pedidos confirmados.

### Valores permitidos nos tipos ENUM (`E`)
- `papel_usuario`: `cliente`, `vendedor`, `admin`
- `regiao_cliente`: `Norte`, `Nordeste`, `Centro-Oeste`, `Sudeste`, `Sul`
- `status_pedido`: `aberto`, `confirmado`, `cancelado`
- `tipo_cupom`: `percentual`, `fixo`, `frete`

---

## Decisões técnicas e arquiteturais do SQUAD

- **Banco de dados (`docs/decisoes-banco.md`):** análise comparativa entre **banco relacional** (escolhido para o núcleo transacional pela consistência ACID, chaves estrangeiras e agregações SQL), **NoSQL orientado a documentos** (adequado para avaliações e comentários de produtos com estrutura flexível) e **busca semântica** (adequada para busca textual por descrição e similaridade de catálogo).
- **Migrations reversíveis em vez de `sync()`:** todas as tabelas e restrições (`UNIQUE`, `NOT NULL`, `FOREIGN KEY`) são criadas por migrations com `up` e `down`, garantindo reprodutibilidade entre desenvolvimento e produção.
- **PGlite local + PostgreSQL no Render:** uso do PGlite no ambiente de desenvolvimento para evitar dependências externas na máquina dos integrantes e PostgreSQL gerenciado no Render para persistência real em produção.
- **Validação centralizada com Zod:** schemas reutilizáveis validam corpo e parâmetros das rotas antes de chegarem aos controladores, retornando status `400` no formato padronizado `{ "erros": [...] }`.

---

## Variáveis de ambiente (`.env.example`)

Copie o arquivo `.env.example` para `.env` na raiz do projeto e preencha os valores:

```env
PORT=3000
DATABASE_URL=postgres://postgres:postgres@127.0.0.1:5544/postgres
DB_LOCAL=pglite
JWT_SECRET=sua-chave-secreta-fixa-para-assinar-jwt
GEMINI_API_KEY=sua_chave_opcional_do_gemini
```

| Variável | Obrigatória | Finalidade |
|---|---|---|
| `PORT` | Não | Porta HTTP do servidor Express (padrão `3000`) |
| `DATABASE_URL` | Sim | String de conexão do PostgreSQL (local PGlite ou Render) |
| `DB_LOCAL` | Não | Define `pglite` no ambiente local para usar pool de 1 conexão sem SSL |
| `JWT_SECRET` | Sim | Chave secreta usada para assinar e validar tokens JWT |
| `GEMINI_API_KEY` | Não | Chave opcional para recursos auxiliares de IA com Google Gemini |

---

## Como rodar localmente do zero

**Pré-requisito:** Node.js **20 ou superior**.

```bash
# 1. Instale as dependências
npm install

# 2. Crie o .env a partir do .env.example e defina o JWT_SECRET
cp .env.example .env

# 3. Suba o banco local PGlite (porta 5544) e mantenha esse terminal aberto
npm run db:start

# 4. Em outro terminal, execute as migrations e os seeders
npx sequelize-cli db:migrate
npx sequelize-cli db:seed:all

# 5. Inicie a API M2
npm start

# Alternativa equivalente:
# npm run api
```

Após iniciar:
- **API M2 local:** `http://localhost:3000`
- **Swagger local:** `http://localhost:3000/docs/`
- **Healthcheck:** `http://localhost:3000/health`

Para testar o reset limpo do banco local do zero:
```bash
# Pare o db:start, apague a pasta ./pgdata e rode novamente:
npm run db:start
npx sequelize-cli db:migrate
npx sequelize-cli db:seed:all
```

---

## Como publicar em produção (Deploy no Render)

1. Crie uma instância de **PostgreSQL** no painel do Render e copie a **Database URL**.
2. Crie um **Web Service** conectado ao repositório fork no GitHub.
3. Configure as variáveis de ambiente no painel do Render:
   - `DATABASE_URL` = URL do banco PostgreSQL criado no Render (não defina `DB_LOCAL=pglite` em produção).
   - `JWT_SECRET` = chave secreta forte e fixa.
   - `GEMINI_API_KEY` = opcional.
4. Configure os comandos de build e inicialização para que as migrations sejam aplicadas antes de subir o servidor:
   - **Build Command:** `npm install`
   - **Start Command:** `npx sequelize-cli db:migrate && node src/server.js`
5. Após o deploy concluir, valide `GET /health` e execute os testes ponta a ponta via `/docs`.

---

## Autenticação e controle de acesso

- **Registro e Login:** `POST /auth/registro` cria usuários `cliente` ou `vendedor` (nunca `admin`) com senha cifrada via `bcryptjs`. `POST /auth/login` valida as credenciais e devolve um token JWT com prazo de expiração.
- **Uso do token:** envie o cabeçalho `Authorization: Bearer <token>` (ou utilize o botão **Authorize** no `/docs`).
- **Status HTTP padronizados:** `200` (sucesso), `201` (criado), `400` (validação Zod), `401` (sem token ou token inválido/expirado), `403` (sem permissão para o papel ou recurso de outro usuário), `404` (recurso não encontrado) e `409` (conflito de regra de negócio).
- **Proteção de dados:** CPF e senha nunca são retornados nas respostas da API.

---

## Rotas principais e relatórios SQL

| Recurso / Rota | Acesso | Descrição |
|---|---|---|
| `GET /health` | Público | Verifica se a API está no ar |
| `POST /auth/registro` e `POST /auth/login` | Público | Cadastro (`cliente`/`vendedor`) e autenticação JWT |
| `GET /produtos` e `GET /produtos/:id` | Público | Listagem (com paginação e filtros) e consulta de produto |
| `POST`, `PUT`, `DELETE /produtos` | `vendedor` (dono) | Criação, edição e remoção de produtos próprios |
| `POST`, `GET`, `DELETE /cupons` | `admin` | Gestão de cupons do marketplace |
| `POST /pedidos` | `cliente` | Criação de pedido aberto com itens |
| `GET /pedidos` e `GET /pedidos/:id` | `cliente` (próprios) / `admin` (todos) | Consulta de pedidos |
| `POST /pedidos/:id/cupons` | `cliente` (dono) | Aplicação de cupons no pedido aberto |
| `POST /pedidos/:id/confirmar` e `/cancelar` | `cliente` (dono) | Confirmação atômica (estoque tudo ou nada) e cancelamento |
| `GET /relatorios/faturamento` | `admin` | Faturamento total, quantidade de pedidos confirmados e ticket médio |
| `GET /relatorios/por-categoria` | `admin` | Valor total dos itens por categoria antes dos descontos |
| `GET /relatorios/repasse` | `vendedor` (próprio) / `admin` (todos) | Valor bruto, comissão e repasse líquido por vendedor |
| `GET /relatorios/top-produtos` | Autenticado | Top 3 produtos mais vendidos em pedidos confirmados |

As 4 consultas SQL dos relatórios estão documentadas e comentadas em **`docs/queries.sql`**.

---

## Estrutura de pastas

```text
mercadoagil/
├── config/                  # Configuração de conexão para o sequelize-cli
├── docs/
│   ├── der.png              # Diagrama Entidade-Relacionamento
│   ├── decisoes-banco.md    # Comparativo Relacional vs. NoSQL vs. Busca Semântica
│   ├── diagnostico.md       # Diagnóstico inicial do código herdado do M1
│   └── queries.sql          # Consultas SQL comentadas dos 4 relatórios
├── migrations/              # Migrations reversíveis (up/down)
├── seeders/                 # Dados iniciais (admin, clientes, vendedores, produtos e cupons)
├── src/
│   ├── config/              # Instância do Sequelize (db.js) e regras financeiras
│   ├── controllers/         # Camada HTTP (recebe requisição e devolve resposta)
│   ├── middlewares/         # Log, autenticação JWT, autorização por papel, Zod e erros
│   ├── models/              # Models e associações do Sequelize
│   ├── routes/              # Definição das rotas por recurso
│   ├── schemas/             # Schemas de validação com Zod
│   ├── services/            # Regras de negócio (pedidos, cupons, produtos, relatórios, IA)
│   ├── swagger/             # Especificação OpenAPI / Swagger UI
│   └── server.js             # Ponto de entrada da API REST do Módulo 2
├── tests/                   # Testes automatizados
├── .env.example             # Modelo de variáveis de ambiente
├── .sequelizerc             # Caminhos do sequelize-cli
├── index.js                 # Ponto de entrada do CLI herdado do Módulo 1
└── package.json
```

---

## Extras e base herdada

- **Confirmação atômica com transação (`sequelize.transaction`):** a confirmação de pedidos (`POST /pedidos/:id/confirmar`) é executada dentro de uma transação do Sequelize com `commit` e `rollback` para garantir atomicidade na verificação e na baixa de estoque no PostgreSQL.
- **Paginação e filtros em produtos (`GET /produtos`):** listagem implementada com `findAndCountAll`, `limit` e `offset` (`page` e `limit`), além de filtros por `categoria` e `busca` (com `Op.iLike`).
- **Rate limiting nas rotas de autenticação:** middleware em memória em `src/middlewares/rateLimitMiddleware.js` aplicado a `/auth/registro` e `/auth/login` para limitar requisições por IP e retornar `429` quando o limite é excedido.
- **Swagger interativo (`/docs`):** documentação completa da API utilizada também como ambiente de validação ponta a ponta em produção no Render.
- **Recursos herdados do Módulo 1:** integração com Google Gemini (`ia-teste.js` / serviços de IA), CLI (`npm run cli`) e interface web legada (`npm run web`) preservados da base do projeto herdado. Esses recursos são independentes da API REST do Módulo 2.
- **Inicialização da API M2:** `npm start` ou `npm run api`, ambos executando `src/server.js`.

---

## Quem fez o quê

| Integrante | GitHub | Responsabilidades no Módulo 2 |
|---|---|---|
| **Ariely Paim** | [@ariely-paim](https://github.com/ariely-paim) | Diagnóstico do projeto herdado e validação do pedido de R$ 193,00 (#1); modelagem do DER e validação com o professor (#2); criação dos seeders com `bcrypt` e validação de reset limpo (#12); implementação dos relatórios SQL `/relatorios/faturamento` e `/relatorios/por-categoria` (#18). |
| **Maria Julia** | [@MariajuliaBat](https://github.com/MariajuliaBat) | Diagnóstico do projeto herdado e teste de R$ 193,00 (#1); criação dos models Sequelize e configuração dos relacionamentos 1:1, 1:N e N:N (#10); implementação dos relatórios SQL `/relatorios/repasse` e `/relatorios/top-produtos` com controle de acesso por vendedor/admin (#19). |
| **Jayane Cardoso** | [@jayane-c](https://github.com/jayane-c) | Diagnóstico do projeto herdado e teste de R$ 193,00 (#1); configuração do ambiente local com PGlite e `.env.example` (#3); criação das migrations reversíveis (`up` e `down`) sem `sequelize.sync()` (#11); documentação das 4 consultas SQL em `docs/queries.sql`, teste limpo do zero e fechamento do `README.md` (#20). |
| **Azevaldo** | [@azevaldo](https://github.com/azevaldo) | Diagnóstico do projeto herdado e teste de R$ 193,00 (#1); correção de bugs e duplicações no código herdado (`clienteSchema.js`, arquivos de teste e `index.html`) (#7); implementação da confirmação e cancelamento de pedidos com controle de estoque "tudo ou nada" (#15); transação atômica com `sequelize.transaction` na confirmação (#23). |
| **Matheus** | [@matheusgreg](https://github.com/matheusgreg) | Diagnóstico do projeto herdado e teste de R$ 193,00 (#1); implementação de `POST /pedidos/:id/cupons` e regras de desconto (validade, mínimos/máximos, cumulatividade, ordem e teto de 30%) (#14); QA e bateria final de testes locais e no Render com status codes `401/403/404/409` (#24). |
| **Pedro** | [@Pedroaruana](https://github.com/Pedroaruana) | Diagnóstico do projeto herdado e teste de R$ 193,00 (#1); implementação das rotas e controllers de `POST /pedidos` e `GET /pedidos` (consulta por ID e restrições por dono/admin) (#13); QA e bateria final de testes no ambiente local e no Render (#24). |
| **Daniel** | [@DanielSANFerreira](https://github.com/DanielSANFerreira) | Diagnóstico do projeto herdado e teste de R$ 193,00 (#1); criação dos middlewares de log, tratamento único de erros (`{"erros": [...]}`) e validação com Zod (#9); implementação das rotas e controllers de `POST/GET/DELETE /cupons` restritas a `admin` (#17); implementação de `/auth/registro`, `/auth/login` (`bcrypt` + JWT) e rate limiting (#21). |
| **Alef** | [@alefbarrosdev-ctrl](https://github.com/alefbarrosdev-ctrl) | Estruturação das pastas em `src/` e configuração do servidor Express com Swagger `/docs` (#8); implementação das rotas e controllers CRUD de `/produtos` (`GET`, `POST`, `PUT`, `DELETE`) com validação Zod e regra de dono (#16); middlewares `401/403`, paginação/filtros, documentação completa no Swagger e publicação no Render com PostgreSQL persistente (#22). |
