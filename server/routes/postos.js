const express = require('express');
const router = express.Router();
const { db } = require('../database');
const { broadcast } = require('./sse');

/**
 * GET /api/postos
 * Retorna todos os postos ordenados por tipo e número.
 */
router.get('/', (req, res) => {
  try {
    const postos = db.prepare(
      'SELECT id_posto, tipo, numero, status_ocupacao, qtd_clientes FROM postos ORDER BY tipo, numero'
    ).all();

    return res.json(postos);
  } catch (err) {
    console.error('[Postos] Erro ao listar postos:', err.message);
    return res.status(500).json({
      erro: 'Erro interno',
      mensagem: 'Não foi possível listar os postos.'
    });
  }
});

/**
 * GET /api/postos/clientes-ativos
 * Retorna todos os clientes ativos em atendimento (postos ocupados com pedidos em aberto ou cadastrados).
 * Permite simular múltiplos atendimentos simultâneos e trocar de visão no frontend.
 */
router.get('/clientes-ativos', (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT 
        po.id_posto,
        po.tipo,
        po.numero,
        po.status_ocupacao,
        po.qtd_clientes,
        pc.nome_cliente,
        (
          SELECT COUNT(*) 
          FROM pedidos p 
          WHERE p.id_posto = po.id_posto 
            AND p.pago = 0 
            AND p.status != 'cancelado'
        ) as pedidos_abertos
      FROM postos po
      JOIN posto_clientes pc ON po.id_posto = pc.id_posto
      WHERE po.status_ocupacao = 'ocupado'
      ORDER BY po.tipo, po.numero, pc.cadastrado_em
    `).all();

    return res.json(rows);
  } catch (err) {
    console.error('[Postos] Erro ao listar clientes ativos:', err.message);
    return res.status(500).json({ erro: 'Erro interno' });
  }
});

/**
 * POST /api/postos/:id/registrar-cliente
 * Registra o cliente na cadeira/guarda-sol quando ele se identifica na tela inicial.
 */
router.post('/:id/registrar-cliente', (req, res) => {
  try {
    const { id } = req.params;
    const { nome_cliente } = req.body;

    if (!nome_cliente || !String(nome_cliente).trim()) {
      return res.status(400).json({ erro: 'Nome do cliente é obrigatório' });
    }

    const posto = db.prepare('SELECT * FROM postos WHERE id_posto = ?').get(id);
    if (!posto) {
      return res.status(404).json({ erro: 'Posto não encontrado' });
    }

    const nomeFormatado = String(nome_cliente).trim();

    const registrar = db.transaction(() => {
      try {
        db.prepare(`
          INSERT INTO posto_clientes (id_posto, nome_cliente)
          VALUES (?, ?)
        `).run(id, nomeFormatado);
      } catch (e) {
      }

      const countClientes = db.prepare(`
        SELECT COUNT(DISTINCT LOWER(TRIM(nome_cliente))) as total
        FROM posto_clientes
        WHERE id_posto = ?
      `).get(id);

      const totalPessoas = countClientes ? countClientes.total : 1;

      db.prepare(`
        UPDATE postos
        SET status_ocupacao = 'ocupado', qtd_clientes = ?
        WHERE id_posto = ?
      `).run(totalPessoas, id);
    });

    registrar();

    const postoAtualizado = db.prepare('SELECT * FROM postos WHERE id_posto = ?').get(id);
    broadcast('posto-atualizado', postoAtualizado);

    return res.json({
      mensagem: 'Cliente registrado com sucesso',
      posto: postoAtualizado
    });
  } catch (err) {
    console.error('[Postos] Erro ao registrar cliente:', err.message);
    return res.status(500).json({ erro: 'Erro interno' });
  }
});

/**
 * PATCH /api/postos/:id/reservar
 */
router.patch('/:id/reservar', (req, res) => {
  try {
    const { id } = req.params;

    const posto = db.prepare('SELECT * FROM postos WHERE id_posto = ?').get(id);
    if (!posto) {
      return res.status(404).json({ erro: 'Posto não encontrado' });
    }

    if (posto.status_ocupacao === 'ocupado') {
      return res.status(409).json({ erro: 'Posto já ocupado' });
    }

    db.prepare("UPDATE postos SET status_ocupacao = 'ocupado', qtd_clientes = 0 WHERE id_posto = ?").run(id);

    const postoAtualizado = db.prepare('SELECT * FROM postos WHERE id_posto = ?').get(id);
    broadcast('posto-atualizado', postoAtualizado);

    return res.json({
      mensagem: `Posto reservado com sucesso.`,
      posto: postoAtualizado
    });
  } catch (err) {
    return res.status(500).json({ erro: 'Erro interno' });
  }
});

/**
 * PATCH /api/postos/:id/liberar
 */
router.patch('/:id/liberar', (req, res) => {
  try {
    const { id } = req.params;

    const posto = db.prepare('SELECT * FROM postos WHERE id_posto = ?').get(id);
    if (!posto) return res.status(404).json({ erro: 'Posto não encontrado' });

    db.transaction(() => {
      db.prepare("UPDATE postos SET status_ocupacao = 'livre', qtd_clientes = 0 WHERE id_posto = ?").run(id);
      db.prepare("DELETE FROM posto_clientes WHERE id_posto = ?").run(id);
    })();

    const postoAtualizado = db.prepare('SELECT * FROM postos WHERE id_posto = ?').get(id);
    broadcast('posto-atualizado', postoAtualizado);

    return res.json({
      mensagem: `Posto liberado com sucesso.`,
      posto: postoAtualizado
    });
  } catch (err) {
    return res.status(500).json({ erro: 'Erro interno' });
  }
});

module.exports = router;
