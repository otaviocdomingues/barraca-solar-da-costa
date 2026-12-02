const express = require('express');
const router = express.Router();
const { db } = require('../database');
const { broadcast } = require('./sse');

// =============================================
// Funções auxiliares
// =============================================

function formatarLocalizacao(tipo, numero) {
  const tipoFormatado = tipo === 'cadeira' ? 'Cadeira' : 'Guarda-sol';
  return `${tipoFormatado} ${numero}`;
}

function extrairHorario(datetimeStr) {
  if (!datetimeStr) return null;
  const partes = datetimeStr.split(' ');
  if (partes.length >= 2) {
    return partes[1].substring(0, 5);
  }
  return datetimeStr;
}

function buscarPedidoCompleto(numeroPedido) {
  const pedido = db.prepare(`
    SELECT p.*, po.tipo, po.numero
    FROM pedidos p
    JOIN postos po ON p.id_posto = po.id_posto
    WHERE p.numero_pedido = ?
  `).get(numeroPedido);

  if (!pedido) return null;

  const itens = db.prepare(`
    SELECT id, id_item, nome_item, quantidade, preco_unitario, subtotal, COALESCE(pago, 0) AS pago
    FROM pedido_itens
    WHERE numero_pedido = ?
  `).all(numeroPedido);

  return { pedido, itens };
}

// =============================================
// GET /api/pedido/:numero
// =============================================

router.get('/pedido/:numero', (req, res) => {
  try {
    const { numero } = req.params;
    const resultado = buscarPedidoCompleto(numero);

    if (!resultado) {
      return res.status(404).json({
        erro: 'Pedido não encontrado',
        mensagem: 'Nenhum pedido localizado com o número informado.',
        numero_consultado: String(numero)
      });
    }

    const { pedido, itens } = resultado;

    return res.json({
      numero: pedido.numero_pedido,
      localizacao: formatarLocalizacao(pedido.tipo, pedido.numero),
      cliente: pedido.nome_cliente,
      itens: itens.map((item) => ({
        id: item.id,
        id_item: item.id_item,
        nome: item.nome_item,
        quantidade: item.quantidade,
        preco_unitario: item.preco_unitario,
        subtotal: item.subtotal
      })),
      status: pedido.status,
      horario: extrairHorario(pedido.criado_em),
      criado_em: pedido.criado_em,
      motivo_contestacao: pedido.motivo_contestacao || null
    });
  } catch (err) {
    console.error('[Pedidos] Erro ao consultar pedido:', err.message);
    return res.status(500).json({
      erro: 'Erro interno',
      mensagem: 'Não foi possível consultar o pedido.'
    });
  }
});

// =============================================
// POST /api/pedido
// =============================================

router.post('/pedido', (req, res) => {
  try {
    const { id_posto, nome_cliente, itens, forcar } = req.body;

    if (!nome_cliente || String(nome_cliente).trim() === '') {
      return res.status(400).json({
        erro: 'Dados inválidos',
        mensagem: 'O nome do cliente é obrigatório.'
      });
    }

    if (!itens || !Array.isArray(itens) || itens.length === 0) {
      return res.status(400).json({
        erro: 'Dados inválidos',
        mensagem: 'O pedido deve conter pelo menos 1 item.'
      });
    }

    const posto = db.prepare('SELECT * FROM postos WHERE id_posto = ?').get(id_posto);
    if (!posto) {
      return res.status(404).json({
        erro: 'Posto não encontrado',
        mensagem: `Nenhum posto encontrado com o ID ${id_posto}.`
      });
    }

    const itensCardapio = [];
    for (const item of itens) {
      const cardapioItem = db.prepare(
        'SELECT * FROM cardapio_itens WHERE id_item = ? AND ativo = 1'
      ).get(item.id_item);

      if (!cardapioItem) {
        return res.status(404).json({
          erro: 'Item não encontrado',
          mensagem: `O item de cardápio com ID ${item.id_item} não existe ou está inativo.`
        });
      }

      itensCardapio.push({ ...cardapioItem, quantidade: item.quantidade });
    }

    // Regra: Checagem de pedido duplicado APENAS se for a mesma pessoa enviando o mesmo pedido em < 2 min
    if (!forcar) {
      const pedidoRecente = db.prepare(`
        SELECT numero_pedido, criado_em, nome_cliente FROM pedidos
        WHERE id_posto = ?
          AND LOWER(TRIM(nome_cliente)) = LOWER(TRIM(?))
          AND status != 'cancelado'
          AND datetime(criado_em) > datetime('now', 'localtime', '-2 minutes')
        ORDER BY criado_em DESC
        LIMIT 1
      `).get(id_posto, nome_cliente);

      if (pedidoRecente) {
        const itensAnteriores = db.prepare(`
          SELECT id_item, quantidade FROM pedido_itens WHERE numero_pedido = ? ORDER BY id_item ASC
        `).all(pedidoRecente.numero_pedido);

        const itensNovosOrdenados = [...itens].sort((a, b) => a.id_item - b.id_item);
        const mesmoConteudo = itensAnteriores.length === itensNovosOrdenados.length &&
          itensAnteriores.every((it, idx) =>
            it.id_item === itensNovosOrdenados[idx].id_item &&
            it.quantidade === itensNovosOrdenados[idx].quantidade
          );

        if (mesmoConteudo) {
          return res.status(429).json({
            erro: 'Pedido duplicado',
            pode_prosseguir: true,
            mensagem: `Você (${nome_cliente}) acabou de enviar este mesmo pedido há menos de 2 minutos. Deseja pedir novamente?`
          });
        }
      }
    }

    let valorTotal = 0;
    itensCardapio.forEach((item) => {
      valorTotal += item.quantidade * item.preco_unitario;
    });
    valorTotal = Math.round(valorTotal * 100) / 100;

    const criarPedido = db.transaction(() => {
      const resultPedido = db.prepare(`
        INSERT INTO pedidos (id_posto, nome_cliente, status, pago, valor_total, tempo_estimado_min)
        VALUES (?, ?, 'recebido', 0, ?, 15)
      `).run(id_posto, nome_cliente.trim(), valorTotal);

      const numeroPedido = resultPedido.lastInsertRowid;

      const insertItem = db.prepare(`
        INSERT INTO pedido_itens (numero_pedido, id_item, nome_item, quantidade, preco_unitario, subtotal)
        VALUES (?, ?, ?, ?, ?, ?)
      `);

      itensCardapio.forEach((item) => {
        const subtotal = Math.round(item.quantidade * item.preco_unitario * 100) / 100;
        insertItem.run(
          numeroPedido,
          item.id_item,
          item.nome,
          item.quantidade,
          item.preco_unitario,
          subtotal
        );
      });

      try {
        db.prepare('INSERT OR IGNORE INTO posto_clientes (id_posto, nome_cliente) VALUES (?, ?)').run(id_posto, nome_cliente.trim());
      } catch (e) {}

      const countPessoas = db.prepare('SELECT COUNT(DISTINCT LOWER(TRIM(nome_cliente))) as total FROM posto_clientes WHERE id_posto = ?').get(id_posto);
      const qtdClientes = Math.max(1, countPessoas ? countPessoas.total : 1);

      db.prepare(
        "UPDATE postos SET status_ocupacao = 'ocupado', qtd_clientes = ? WHERE id_posto = ?"
      ).run(qtdClientes, id_posto);

      return numeroPedido;
    });

    const numeroPedido = criarPedido();
    const resultado = buscarPedidoCompleto(numeroPedido);

    const resposta = {
      mensagem: 'Pedido criado com sucesso!',
      numero_pedido: numeroPedido,
      localizacao: formatarLocalizacao(posto.tipo, posto.numero),
      cliente: nome_cliente.trim(),
      itens: resultado.itens.map((item) => ({
        id: item.id,
        nome: item.nome_item,
        quantidade: item.quantidade,
        preco_unitario: item.preco_unitario,
        subtotal: item.subtotal
      })),
      valor_total: valorTotal,
      status: 'recebido',
      tempo_estimado_min: 15,
      criado_em: resultado.pedido.criado_em,
      horario: extrairHorario(resultado.pedido.criado_em)
    };

    broadcast('novo-pedido', resposta);
    return res.status(201).json(resposta);
  } catch (err) {
    console.error('[Pedidos] Erro ao criar pedido:', err.message);
    return res.status(500).json({
      erro: 'Erro interno',
      mensagem: 'Não foi possível criar o pedido.'
    });
  }
});

// =============================================
// PATCH /api/pedido/:numero/status
// =============================================

router.patch('/pedido/:numero/status', (req, res) => {
  try {
    const { numero } = req.params;
    const { status } = req.body;

    const pedido = db.prepare('SELECT * FROM pedidos WHERE numero_pedido = ?').get(numero);
    if (!pedido) {
      return res.status(404).json({
        erro: 'Pedido não encontrado',
        mensagem: 'Nenhum pedido localizado com o número informado.',
        numero_consultado: String(numero)
      });
    }

    const atualizar = db.transaction(() => {
      if (status === 'em preparo' && !pedido.preparo_iniciado_em) {
        db.prepare(
          "UPDATE pedidos SET status = ?, preparo_iniciado_em = datetime('now','localtime') WHERE numero_pedido = ?"
        ).run(status, numero);
      } else {
        db.prepare('UPDATE pedidos SET status = ? WHERE numero_pedido = ?').run(status, numero);
      }

      if (status === 'cancelado') {
        const outrosPedidos = db.prepare(`
          SELECT COUNT(*) AS total FROM pedidos
          WHERE id_posto = ? AND numero_pedido != ? AND status NOT IN ('cancelado', 'entregue')
        `).get(pedido.id_posto, numero);

        if (outrosPedidos.total === 0) {
          const pedidosNaoPagos = db.prepare(`
            SELECT COUNT(*) AS total FROM pedidos
            WHERE id_posto = ? AND numero_pedido != ? AND status = 'entregue' AND pago = 0
          `).get(pedido.id_posto, numero);

          if (pedidosNaoPagos.total === 0) {
            db.prepare('UPDATE postos SET status_ocupacao = ?, qtd_clientes = 0 WHERE id_posto = ?').run('livre', pedido.id_posto);
            db.prepare('DELETE FROM posto_clientes WHERE id_posto = ?').run(pedido.id_posto);
          }
        }
      }
    });

    atualizar();

    const resultado = buscarPedidoCompleto(numero);
    broadcast('status-atualizado', resultado.pedido);

    return res.json({
      mensagem: `Status do pedido ${numero} atualizado para '${status}'.`,
      pedido: resultado.pedido
    });
  } catch (err) {
    console.error('[Pedidos] Erro ao atualizar status:', err.message);
    return res.status(500).json({ erro: 'Erro interno', mensagem: 'Não foi possível atualizar o status.' });
  }
});

// =============================================
// GET /api/pedidos
// Suporta filtro "ativos_posto": apenas pedidos NÃO pagos e NÃO cancelados daquela ocupação! (Item 1)
// =============================================

router.get('/pedidos', (req, res) => {
  try {
    const { status, id_posto, numero_pedido, ativos_posto } = req.query;

    let sql = `
      SELECT p.*, po.tipo, po.numero
      FROM pedidos p
      JOIN postos po ON p.id_posto = po.id_posto
      WHERE 1=1
    `;
    const params = [];

    if (status) {
      sql += ' AND p.status = ?';
      params.push(status);
    }
    if (id_posto) {
      sql += ' AND p.id_posto = ?';
      params.push(id_posto);
    }
    if (numero_pedido) {
      sql += ' AND p.numero_pedido = ?';
      params.push(numero_pedido);
    }
    // Item 1: Para a visão do cliente, não exibir pedidos que já foram 100% pagos!
    if (ativos_posto === 'true') {
      sql += " AND p.pago = 0 AND p.status != 'cancelado'";
    }

    sql += ' ORDER BY p.criado_em ASC';

    const pedidos = db.prepare(sql).all(...params);

    const resultado = pedidos.map((pedido) => {
      const itens = db.prepare(`
        SELECT id, id_item, nome_item, quantidade, preco_unitario, subtotal, COALESCE(pago, 0) AS pago
        FROM pedido_itens
        WHERE numero_pedido = ?
      `).all(pedido.numero_pedido);

      return {
        numero_pedido: pedido.numero_pedido,
        id_posto: pedido.id_posto,
        localizacao: formatarLocalizacao(pedido.tipo, pedido.numero),
        cliente: pedido.nome_cliente,
        status: pedido.status,
        pago: pedido.pago === 1,
        metodo_pagamento: pedido.metodo_pagamento || null,
        valor_total: pedido.valor_total,
        tempo_estimado_min: pedido.tempo_estimado_min,
        horario: extrairHorario(pedido.criado_em),
        criado_em: pedido.criado_em,
        preparo_iniciado_em: pedido.preparo_iniciado_em,
        motivo_contestacao: pedido.motivo_contestacao || null,
        itens: itens.map((item) => ({
          id: item.id,
          id_item: item.id_item,
          nome: item.nome_item,
          quantidade: item.quantidade,
          preco_unitario: item.preco_unitario,
          subtotal: item.subtotal,
          pago: item.pago === 1
        }))
      };
    });

    return res.json(resultado);
  } catch (err) {
    console.error('[Pedidos] Erro ao listar pedidos:', err.message);
    return res.status(500).json({ erro: 'Erro interno', mensagem: 'Não foi possível listar os pedidos.' });
  }
});

// =============================================
// POST /api/pedido/:numero/contestar
// =============================================

router.post('/pedido/:numero/contestar', (req, res) => {
  try {
    const { numero } = req.params;
    const { motivo } = req.body;

    if (!motivo || String(motivo).trim() === '') {
      return res.status(400).json({
        erro: 'Dados inválidos',
        mensagem: 'O motivo da contestação é obrigatório.'
      });
    }

    const pedido = db.prepare('SELECT * FROM pedidos WHERE numero_pedido = ?').get(numero);
    if (!pedido) {
      return res.status(404).json({ erro: 'Pedido não encontrado' });
    }

    db.prepare('UPDATE pedidos SET motivo_contestacao = ? WHERE numero_pedido = ?').run(motivo.trim(), numero);

    broadcast('status-atualizado', { numero_pedido: Number(numero), motivo_contestacao: motivo.trim() });

    return res.json({
      mensagem: `Contestação registrada com sucesso.`,
      numero_pedido: Number(numero),
      motivo: motivo.trim()
    });
  } catch (err) {
    console.error('[Pedidos] Erro contestar:', err.message);
    return res.status(500).json({ erro: 'Erro interno' });
  }
});

// =============================================
// PATCH /api/pedido/:numero/resolver-contestacao
// =============================================

router.patch('/pedido/:numero/resolver-contestacao', (req, res) => {
  try {
    const { numero } = req.params;
    const { itens_alterados, descartar } = req.body;

    const pedido = db.prepare('SELECT * FROM pedidos WHERE numero_pedido = ?').get(numero);
    if (!pedido) return res.status(404).json({ erro: 'Pedido não encontrado' });

    const resolver = db.transaction(() => {
      if (Array.isArray(itens_alterados)) {
        for (const it of itens_alterados) {
          const novaQtd = parseInt(it.quantidade, 10);
          if (isNaN(novaQtd) || novaQtd <= 0) {
            db.prepare('DELETE FROM pedido_itens WHERE id = ? AND numero_pedido = ?').run(it.id, numero);
          } else {
            const itemAtual = db.prepare('SELECT preco_unitario FROM pedido_itens WHERE id = ?').get(it.id);
            if (itemAtual) {
              const subtotal = Math.round(novaQtd * itemAtual.preco_unitario * 100) / 100;
              db.prepare('UPDATE pedido_itens SET quantidade = ?, subtotal = ? WHERE id = ?').run(novaQtd, subtotal, it.id);
            }
          }
        }

        const itensRestantes = db.prepare('SELECT subtotal FROM pedido_itens WHERE numero_pedido = ?').all(numero);
        if (itensRestantes.length === 0) {
          db.prepare("UPDATE pedidos SET status = 'cancelado', valor_total = 0, motivo_contestacao = NULL WHERE numero_pedido = ?").run(numero);
        } else {
          const novoTotal = Math.round(itensRestantes.reduce((sum, i) => sum + i.subtotal, 0) * 100) / 100;
          db.prepare('UPDATE pedidos SET valor_total = ?, motivo_contestacao = NULL WHERE numero_pedido = ?').run(novoTotal, numero);
        }
      } else if (descartar) {
        db.prepare('UPDATE pedidos SET motivo_contestacao = NULL WHERE numero_pedido = ?').run(numero);
      }
    });

    resolver();

    const atualizado = buscarPedidoCompleto(numero);
    broadcast('status-atualizado', atualizado ? atualizado.pedido : {});

    return res.json({ mensagem: 'Contestação tratada com sucesso!', pedido: atualizado ? atualizado.pedido : null });
  } catch (err) {
    console.error('[Pedidos] Erro ao resolver contestação:', err.message);
    return res.status(500).json({ erro: 'Erro interno' });
  }
});

// =============================================
// PATCH /api/pedido/:numero/cancelar-cliente
// =============================================

router.patch('/pedido/:numero/cancelar-cliente', (req, res) => {
  try {
    const { numero } = req.params;
    const pedido = db.prepare('SELECT * FROM pedidos WHERE numero_pedido = ?').get(numero);
    if (!pedido) return res.status(404).json({ erro: 'Pedido não encontrado' });

    if (pedido.status !== 'recebido') {
      return res.status(409).json({ erro: 'Somente pedidos recebidos podem ser cancelados.' });
    }

    db.prepare("UPDATE pedidos SET status = 'cancelado' WHERE numero_pedido = ?").run(numero);

    broadcast('status-atualizado', { numero_pedido: Number(numero), status: 'cancelado' });
    return res.json({ mensagem: 'Pedido cancelado', numero_pedido: Number(numero), status: 'cancelado' });
  } catch (err) {
    return res.status(500).json({ erro: 'Erro interno' });
  }
});

// =============================================
// POST /api/pedidos/fechar-conta
// =============================================

router.post('/pedidos/fechar-conta', (req, res) => {
  try {
    const { id_posto, taxa_servico = 10, metodo_pagamento, pedidos_ids, itens_ids } = req.body;

    if (!id_posto) return res.status(400).json({ erro: 'id_posto é obrigatório' });
    if (!metodo_pagamento) return res.status(400).json({ erro: 'metodo_pagamento é obrigatório' });

    const posto = db.prepare('SELECT * FROM postos WHERE id_posto = ?').get(id_posto);
    if (!posto) return res.status(404).json({ erro: 'Posto não encontrado' });

    let totalItens = 0;

    const fechar = db.transaction(() => {
      if (Array.isArray(itens_ids) && itens_ids.length > 0) {
        const placeholders = itens_ids.map(() => '?').join(',');
        const itens = db.prepare(
          `SELECT * FROM pedido_itens WHERE id IN (${placeholders}) AND COALESCE(pago, 0) = 0`
        ).all(...itens_ids);
        totalItens = Math.round(itens.reduce((sum, it) => sum + it.subtotal, 0) * 100) / 100;

        const pedidosAfetados = new Set();
        itens.forEach(it => {
          db.prepare('UPDATE pedido_itens SET pago = 1 WHERE id = ?').run(it.id);
          pedidosAfetados.add(it.numero_pedido);
        });

        pedidosAfetados.forEach(numeroPedido => {
          const restantes = db.prepare(
            'SELECT COUNT(*) AS total FROM pedido_itens WHERE numero_pedido = ? AND COALESCE(pago, 0) = 0'
          ).get(numeroPedido);
          if (!restantes || restantes.total === 0) {
            db.prepare('UPDATE pedidos SET pago = 1, metodo_pagamento = ? WHERE numero_pedido = ?')
              .run(metodo_pagamento, numeroPedido);
          }
        });
      } else if (Array.isArray(pedidos_ids) && pedidos_ids.length > 0) {
        const placeholders = pedidos_ids.map(() => '?').join(',');
        const pedidos = db.prepare(
          `SELECT * FROM pedidos WHERE numero_pedido IN (${placeholders}) AND id_posto = ? AND pago = 0`
        ).all(...pedidos_ids, id_posto);
        totalItens = Math.round(pedidos.reduce((sum, p) => sum + p.valor_total, 0) * 100) / 100;

        pedidos.forEach(p => {
          db.prepare('UPDATE pedido_itens SET pago = 1 WHERE numero_pedido = ?').run(p.numero_pedido);
          db.prepare('UPDATE pedidos SET pago = 1, metodo_pagamento = ? WHERE numero_pedido = ?')
            .run(metodo_pagamento, p.numero_pedido);
        });
      }

      // Se não restar nenhum pedido pendente de pagamento
      const pedidosRestantes = db.prepare(`
        SELECT COUNT(*) AS total FROM pedidos
        WHERE id_posto = ? AND status != 'cancelado' AND pago = 0
      `).get(id_posto);

      if (pedidosRestantes.total === 0) {
        db.prepare('UPDATE postos SET status_ocupacao = ?, qtd_clientes = 0 WHERE id_posto = ?').run('livre', id_posto);
        db.prepare('DELETE FROM posto_clientes WHERE id_posto = ?').run(id_posto);
      }
    });

    fechar();

    const taxaFixa = 10;
    const valorTaxa = Math.round(totalItens * (taxaFixa / 100) * 100) / 100;
    const totalGeral = Math.round((totalItens + valorTaxa) * 100) / 100;

    const resposta = {
      mensagem: 'Pagamento processado com sucesso!',
      id_posto,
      subtotal: totalItens,
      taxa_servico_percentual: taxaFixa,
      valor_taxa_servico: valorTaxa,
      total: totalGeral,
      metodo_pagamento
    };

    broadcast('conta-fechada', resposta);
    return res.json(resposta);
  } catch (err) {
    console.error('[Pedidos] Erro fechar conta:', err.message);
    return res.status(500).json({ erro: 'Erro interno ao fechar conta' });
  }
});

// =============================================
// POST /api/pedidos/resolver-pendencias
// =============================================

router.post('/pedidos/resolver-pendencias', (req, res) => {
  try {
    const { id_posto, acao, pedidos_ids } = req.body;
    const novoStatus = acao === 'cancelar' ? 'cancelado' : 'entregue';

    const placeholders = pedidos_ids.map(() => '?').join(',');
    db.prepare(`UPDATE pedidos SET status = ? WHERE numero_pedido IN (${placeholders}) AND id_posto = ?`).run(novoStatus, ...pedidos_ids, id_posto);

    broadcast('status-atualizado', { acao, pedidos_ids });
    return res.json({ mensagem: 'Pendências resolvidas', novoStatus });
  } catch (err) {
    return res.status(500).json({ erro: 'Erro ao resolver pendências' });
  }
});

module.exports = router;
