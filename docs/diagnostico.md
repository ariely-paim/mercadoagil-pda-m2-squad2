# Diagnóstico do Código Herdado — MercadoÁgil (M1 → M2)

**Escopo:** Análise da estrutura, regras de negócio, testes e limitações técnicas do projeto herdado.

## 1. Visão geral

O MercadoÁgil é um microsserviço de marketplace desenvolvido em Node.js, utilizando JavaScript com ES Modules. Sua estrutura é organizada em camadas, com modelos, schemas de validação, serviços, utilitários, dados iniciais, interface CLI, aplicação web e testes automatizados.
A implementação original mantém os dados exclusivamente em memória, utilizando `seed.js` para carregar os registros durante a inicialização. A camada de serviços concentra as operações de cadastro, gerenciamento de pedidos, estoque, cupons e relatórios.

## 2. Pontos positivos — o que manter

A implementação apresenta uma base funcional consistente, especialmente nas regras centrais de negócio:

- **Precisão financeira:** utilização de centavos inteiros em `utils/dinheiro.js`, evitando imprecisões de ponto flutuante.
- **Regras de negócio centralizadas:** constantes e parâmetros comerciais organizados em `config/regras.js`.
- **Validação de dados:** utilização de Zod nos schemas, com mensagens de validação em português.
- **Integridade dos pedidos:** controle de estoque com confirmação atômica (tudo ou nada), evitando baixas parciais.
- **Encapsulamento:** modelo `Pedido` com campos privados e controle de status.
- **Privacidade:** remoção do CPF das respostas relacionadas aos pedidos.
- **Padronização:** retorno de operações no formato `{ ok, dados | erros }`.
- **Testes automatizados:** os 40 testes executados na versão analisada passaram, cobrindo as principais regras de negócio.

O cenário de referência também foi reproduzido corretamente: subtotal de R$ 200,00, desconto de R$ 35,00, frete de R$ 28,00 e total de R$ 193,00, com repasses de R$ 110,40 para TechBahia e R$ 68,00 para Livraria Sol.
Esses componentes devem ser preservados como referência funcional durante a evolução do sistema.

## 3. Problemas encontrados — o que corrigir

1. **Ausência de persistência:** os dados são mantidos em memória e perdidos ao reiniciar a aplicação. Os identificadores também são reiniciados, comprometendo a continuidade dos registros.
2. **Excesso de responsabilidades:** `Marketplace.js` concentra aproximadamente 360 linhas de operações de cadastro, pedidos e relatórios, dificultando manutenção, testes e evolução.
3. **Arquivos duplicados:** existem cópias de serviços dentro de `tests/`, como `marketplace.js` e `relatorios.js`, com caminhos de importação incompatíveis e potencial conflito de nomenclatura entre maiúsculas e minúsculas.
4. **Acoplamento no cálculo financeiro:** `Pedido.calcularValores` reúne diferentes responsabilidades, como descontos, frete, tributos e repasses, dificultando a manutenção isolada das regras.
5. **Relatórios em memória:** os cálculos não utilizam consultas relacionais, dificultando a evolução para relatórios consistentes sobre pedidos persistidos.
6. **Cobertura desigual de testes:** as regras centrais estão bem cobertas, mas CLI, interface web e integração com Gemini possuem cobertura limitada.
7. **Arredondamento financeiro não documentado:** comissões e tributos são arredondados por item, podendo gerar diferenças de centavos em relação ao cálculo sobre o total.
8. **Inconsistências pontuais:** foram identificados problemas como duplicação de elementos HTML e erro de digitação em mensagem de validação.

## 4. Direcionamento para o M2 — o que reescrever ou evoluir

| Ação | Componentes e direcionamento |
|---|---|
| **Manter** | Regras de negócio, `dinheiro.js`, schemas Zod, modelo `Pedido`, controle de estoque e testes existentes. |
| **Corrigir** | Arquivos duplicados, inconsistências, arredondamento financeiro e cobertura de testes. |
| **Refatorar** | `Marketplace.js`, separando responsabilidades por domínio, e `calcularValores`, extraindo funções menores. |
| **Reescrever/Evoluir** | Persistência em PostgreSQL com Sequelize, camada HTTP com Express, rotas REST, autenticação JWT, controle de permissões e relatórios com consultas SQL. |

A migração para o M2 também deverá contemplar migrations, seeders, documentação Swagger e integração com o ambiente de implantação. A implementação de autenticação e autorização deverá respeitar os papéis de cliente, vendedor e administrador, com respostas adequadas para acessos não autenticados ou não autorizados.

## 5. Conclusão

O código herdado apresenta uma base de regras de negócio funcional, com resultados financeiros reproduzíveis e testes aprovados. Entretanto, sua arquitetura atual não atende integralmente às necessidades de persistência, segurança, organização e escalabilidade estabelecidas para o M2.
O ideal é evoluir a implementação existente, preservando as regras já validadas e reestruturando os componentes que limitam a evolução do sistema, evitando uma reescrita integral sem necessidade. A migração para PostgreSQL e a reorganização da arquitetura devem ocorrer de forma incremental, utilizando os testes existentes como referência de regressão.
O objetivo não é descartar o trabalho anterior, mas aproveitar sua base funcional para construir uma implementação mais organizada, segura e adequada aos novos requisitos.