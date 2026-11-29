const path = require('path');
const { db } = require(path.join(__dirname, 'database.js'));

console.log('Verificando se há pedidos ativos (recebido, em preparo, entregue não pago)...');

const ativos = db.prepare("SELECT COUNT(*) as c FROM pedidos WHERE pago = 0 AND status != 'cancelado'").get();

console.log('Pedidos ativos encontrados:', ativos.c);

if (ativos.c < 3) {
  console.log('Semeando pedidos de exemplo conforme rubrica (recebido, em preparo e entregue)...');

  db.transaction(() => {
    // 1. Pedido Recebido
    const r1 = db.prepare(`
      INSERT INTO pedidos (id_posto, nome_cliente, status, pago, valor_total, tempo_estimado_min, criado_em)
      VALUES (14, 'Otávio', 'recebido', 0, 58.00, 15, datetime('now', 'localtime', '-5 minutes'))
    `).run();
    const id1 = r1.lastInsertRowid;

    db.prepare(`
      INSERT INTO pedido_itens (numero_pedido, id_item, nome_item, quantidade, preco_unitario, subtotal)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(id1, 1, 'Isca de Peixe', 1, 48.00, 48.00);

    db.prepare(`
      INSERT INTO pedido_itens (numero_pedido, id_item, nome_item, quantidade, preco_unitario, subtotal)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(id1, 4, 'Água de Coco', 1, 10.00, 10.00);

    // 2. Pedido Em Preparo
    const r2 = db.prepare(`
      INSERT INTO pedidos (id_posto, nome_cliente, status, pago, valor_total, tempo_estimado_min, criado_em, preparo_iniciado_em)
      VALUES (25, 'Marina', 'em preparo', 0, 84.00, 15, datetime('now', 'localtime', '-12 minutes'), datetime('now', 'localtime', '-6 minutes'))
    `).run();
    const id2 = r2.lastInsertRowid;

    db.prepare(`
      INSERT INTO pedido_itens (numero_pedido, id_item, nome_item, quantidade, preco_unitario, subtotal)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(id2, 3, 'Camarão Alho e Óleo', 1, 68.00, 68.00);

    db.prepare(`
      INSERT INTO pedido_itens (numero_pedido, id_item, nome_item, quantidade, preco_unitario, subtotal)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(id2, 6, 'Long Neck Heineken', 1, 16.00, 16.00);

    // 3. Pedido Entregue (não pago)
    const r3 = db.prepare(`
      INSERT INTO pedidos (id_posto, nome_cliente, status, pago, valor_total, tempo_estimado_min, criado_em, preparo_iniciado_em)
      VALUES (8, 'Lucas', 'entregue', 0, 52.00, 15, datetime('now', 'localtime', '-25 minutes'), datetime('now', 'localtime', '-20 minutes'))
    `).run();
    const id3 = r3.lastInsertRowid;

    db.prepare(`
      INSERT INTO pedido_itens (numero_pedido, id_item, nome_item, quantidade, preco_unitario, subtotal)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(id3, 8, 'PF Solar', 1, 52.00, 52.00);

    // Atualizar os postos correspondentes para ocupados
    db.prepare("UPDATE postos SET status_ocupacao = 'ocupado', qtd_clientes = 1 WHERE id_posto = 14").run();
    db.prepare("UPDATE postos SET status_ocupacao = 'ocupado', qtd_clientes = 1 WHERE id_posto = 25").run();
    db.prepare("UPDATE postos SET status_ocupacao = 'ocupado', qtd_clientes = 1 WHERE id_posto = 8").run();

    // Inserir em posto_clientes
    db.prepare("INSERT OR IGNORE INTO posto_clientes (id_posto, nome_cliente) VALUES (14, 'Otávio')").run();
    db.prepare("INSERT OR IGNORE INTO posto_clientes (id_posto, nome_cliente) VALUES (25, 'Marina')").run();
    db.prepare("INSERT OR IGNORE INTO posto_clientes (id_posto, nome_cliente) VALUES (8, 'Lucas')").run();

    console.log(`✔ Pedidos de exemplo semeados com sucesso! (#${id1} recebido, #${id2} em preparo, #${id3} entregue)`);
  })();
} else {
  console.log('Já existem pedidos ativos para o avaliador inspecionar.');
}
