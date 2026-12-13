import { Op } from 'sequelize';
import { Produto, Vendedor, Categoria, ItemPedido, Pedido } from '../models/index.js';
import { STATUS } from '../config/regras.js';

function criarErro(mensagem, status) {
  const erro = new Error(mensagem);
  erro.status = status;
  return erro;
}

// O autenticar do Daniel preenche id, email e papel, mas não o vendedorId.
// Sem ele, a checagem de dono compara vendedor_id com undefined e devolve 403 indevido.
// Aqui o vendedorId é resolvido pelo usuario_id, sem alterar o req.usuario do middleware.
async function comVendedorId(usuario) {
  if (!usuario || usuario.papel !== 'vendedor' || usuario.vendedorId) return usuario;
  const vendedor = await Vendedor.findOne({ where: { usuario_id: usuario.id } });
  return { ...usuario, vendedorId: vendedor?.id ?? null };
}

// Aceita id, CNPJ (só dígitos) ou nome da loja.
async function resolverVendedor(valor) {
  const texto = String(valor).trim();
  const somenteDigitos = texto.replace(/\D/g, '');

  const vendedor = await Vendedor.findOne({
    where: {
      [Op.or]: [
        ...(Number.isInteger(Number(texto)) && Number(texto) > 0 ? [{ id: Number(texto) }] : []),
        ...(somenteDigitos.length === 14 ? [{ cnpj: somenteDigitos }] : []),
        { nome_loja: texto },
      ],
    },
  });

  if (!vendedor) throw criarErro(`Vendedor não encontrado: ${texto}.`, 404);
  return vendedor;
}

async function resolverCategoria(nome) {
  const categoria = await Categoria.findOne({ where: { nome } });
  if (!categoria) throw criarErro(`Categoria não encontrada: ${nome}.`, 400);
  return categoria;
}

// O vendedor só mexe no que é dele. Admin mexe em tudo.
function exigirDono(produto, usuario) {
  if (!usuario) throw criarErro('Autenticação necessária.', 401);
  if (usuario.papel === 'admin') return;
  if (usuario.papel !== 'vendedor' || produto.vendedor_id !== usuario.vendedorId) {
    throw criarErro('Você só pode alterar produtos da sua loja.', 403);
  }
}

export async function listarProdutos({ page = 1, limit = 10, categoria, busca } = {}) {
  const pagina = Math.max(1, Number(page) || 1);
  const tamanho = Math.min(50, Math.max(1, Number(limit) || 10));

  const where = {};
  if (busca) where.nome = { [Op.iLike]: `%${String(busca).trim()}%` };
  if (categoria) where.categoria_id = (await resolverCategoria(categoria)).id;

  const { rows, count } = await Produto.findAndCountAll({
    where,
    include: [
      { model: Vendedor, as: 'vendedor', attributes: ['id', 'nome_loja'] },
      { model: Categoria, as: 'categoria', attributes: ['id', 'nome'] },
    ],
    limit: tamanho,
    offset: (pagina - 1) * tamanho,
    order: [['id', 'ASC']],
  });

  return {
    dados: rows,
    paginacao: { pagina, limite: tamanho, total: count, paginas: Math.ceil(count / tamanho) },
  };
}

export async function buscarProdutoPorId(id) {
  const produto = await Produto.findByPk(id, {
    include: [
      { model: Vendedor, as: 'vendedor', attributes: ['id', 'nome_loja'] },
      { model: Categoria, as: 'categoria', attributes: ['id', 'nome', 'comissao'] },
    ],
  });
  if (!produto) throw criarErro(`Produto ${id} não encontrado.`, 404);
  return produto;
}

export async function criarProduto(dados, usuario) {
  usuario = await comVendedorId(usuario);
  if (!usuario) throw criarErro('Autenticação necessária.', 401);

  const categoria = await resolverCategoria(dados.categoria);
  const vendedor = await resolverVendedor(dados.vendedor);

  // Vendedor só cadastra em nome da própria loja.
  if (usuario.papel === 'vendedor' && vendedor.id !== usuario.vendedorId) {
    throw criarErro('Você só pode cadastrar produtos na sua loja.', 403);
  }

  return Produto.create({
    nome: dados.nome,
    preco: dados.preco,
    estoque: dados.estoque ?? 0,
    categoria_id: categoria.id,
    vendedor_id: vendedor.id,
  });
}

export async function atualizarProduto(id, dados, usuario) {
  usuario = await comVendedorId(usuario);

  const produto = await Produto.findByPk(id);
  if (!produto) throw criarErro(`Produto ${id} não encontrado.`, 404);
  exigirDono(produto, usuario);

  const alteracoes = {};
  if (dados.nome !== undefined) alteracoes.nome = dados.nome;
  if (dados.preco !== undefined) alteracoes.preco = dados.preco;
  if (dados.estoque !== undefined) alteracoes.estoque = dados.estoque;
  if (dados.categoria !== undefined) {
    alteracoes.categoria_id = (await resolverCategoria(dados.categoria)).id;
  }
  if (dados.vendedor !== undefined) {
    const vendedor = await resolverVendedor(dados.vendedor);
    if (usuario.papel === 'vendedor' && vendedor.id !== usuario.vendedorId) {
      throw criarErro('Você só pode transferir produtos para a sua loja.', 403);
    }
    alteracoes.vendedor_id = vendedor.id;
  }

  await produto.update(alteracoes);
  return produto;
}

export async function removerProduto(id, usuario) {
  usuario = await comVendedorId(usuario);

  const produto = await Produto.findByPk(id);
  if (!produto) throw criarErro(`Produto ${id} não encontrado.`, 404);
  exigirDono(produto, usuario);

  // Bloqueia se houver pedido aberto com este produto.
  const emPedidoAberto = await ItemPedido.findOne({
    where: { produto_id: id },
    include: [{ model: Pedido, as: 'pedido', where: { status: STATUS.ABERTO }, attributes: [] }],
  });
  if (emPedidoAberto) {
    throw criarErro(`Produto ${id} está em um pedido aberto e não pode ser excluído.`, 409);
  }

  await produto.destroy();
}
