const express = require('express');
const router = express.Router();
const { db } = require('../database');

/**
 * GET /api/cardapio
 * Retorna todos os itens ativos do cardápio agrupados por categoria.
 */
router.get('/', (req, res) => {
  try {
    const itens = db.prepare(
      'SELECT id_item, categoria, nome, descricao_curta, preco_unitario, foto_url FROM cardapio_itens WHERE ativo = 1 ORDER BY categoria, nome'
    ).all();

    // Agrupar por categoria na ordem desejada
    const agrupado = {
      'Petiscos': [],
      'Bebidas': [],
      'Refeições': []
    };

    itens.forEach((item) => {
      if (agrupado[item.categoria]) {
        agrupado[item.categoria].push({
          id_item: item.id_item,
          nome: item.nome,
          descricao_curta: item.descricao_curta,
          preco_unitario: item.preco_unitario,
          foto_url: item.foto_url
        });
      }
    });

    return res.json(agrupado);
  } catch (err) {
    console.error('[Cardápio] Erro ao buscar cardápio:', err.message);
    return res.status(500).json({
      erro: 'Erro interno',
      mensagem: 'Não foi possível carregar o cardápio.'
    });
  }
});

module.exports = router;
