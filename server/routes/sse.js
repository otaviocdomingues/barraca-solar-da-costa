const express = require('express');
const router = express.Router();

// Lista de clientes SSE conectados
const clientes = [];

/**
 * GET /api/events
 * Endpoint de Server-Sent Events para atualizações em tempo real.
 */
router.get('/events', (req, res) => {
  // Configurar headers para SSE
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');

  // Enviar comentário inicial para manter a conexão
  res.write(':ok\n\n');

  // Adicionar cliente à lista
  clientes.push(res);
  console.log(`[SSE] Cliente conectado. Total: ${clientes.length}`);

  // Heartbeat a cada 30 segundos para manter a conexão viva
  const heartbeat = setInterval(() => {
    res.write(':heartbeat\n\n');
  }, 30000);

  // Remover cliente quando desconectar
  req.on('close', () => {
    clearInterval(heartbeat);
    const index = clientes.indexOf(res);
    if (index !== -1) {
      clientes.splice(index, 1);
    }
    console.log(`[SSE] Cliente desconectado. Total: ${clientes.length}`);
  });
});

/**
 * Envia um evento SSE para todos os clientes conectados.
 * @param {string} evento - Nome do evento (ex: 'novo-pedido', 'status-atualizado')
 * @param {object} dados - Dados a serem enviados como JSON
 */
function broadcast(evento, dados) {
  const payload = `event: ${evento}\ndata: ${JSON.stringify(dados)}\n\n`;

  clientes.forEach((cliente, index) => {
    try {
      cliente.write(payload);
    } catch (err) {
      // Remover clientes com erro de escrita
      clientes.splice(index, 1);
    }
  });

  console.log(`[SSE] Evento '${evento}' enviado para ${clientes.length} cliente(s)`);
}

module.exports = { router, broadcast };
