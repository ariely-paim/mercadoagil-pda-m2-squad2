import {
  listarProdutos,
  buscarProdutoPorId,
  criarProduto,
  atualizarProduto,
  removerProduto,
} from '../services/produtoService.js';

// A validação do corpo e dos params é feita pelo validarMiddleware nas rotas.
// Os erros de negócio são lançados pelo service e tratados pelo tratarErros,
// então nenhuma função aqui precisa de try/catch.

export async function listar(req, res) {
  // O validarSchema não é aplicado na query, então ela chega como veio.
  const dados = await listarProdutos(req.query);
  return res.status(200).json(dados);
}

export async function buscar(req, res) {
  // req.params.id já chega como número, validado pelo idParamSchema.
  const produto = await buscarProdutoPorId(req.params.id);
  return res.status(200).json({ dados: produto });
}

export async function criar(req, res) {
  const produto = await criarProduto(req.body, req.usuario);
  return res.status(201).json({ dados: produto });
}

export async function atualizar(req, res) {
  const produto = await atualizarProduto(req.params.id, req.body, req.usuario);
  return res.status(200).json({ dados: produto });
}

export async function remover(req, res) {
  await removerProduto(req.params.id, req.usuario);
  return res.status(204).send();
}
