const express = require('express');
const cors = require('cors');
const path = require('path');
const { inicializarBanco } = require('./database');
const { router: sseRouter } = require('./routes/sse');
const pedidosRouter = require('./routes/pedidos');
const cardapioRouter = require('./routes/cardapio');
const postosRouter = require('./routes/postos');

const app = express();
const PORT = 3001;

// =============================================
// Middlewares
// =============================================

// Habilitar CORS para todas as origens (ambiente de desenvolvimento)
app.use(cors());

// Parser de JSON no corpo das requisições
app.use(express.json());

// Servir arquivos estáticos do frontend (client/dist) e da pasta public (imagens)
const distPath = path.join(__dirname, '..', 'client', 'dist');
app.use(express.static(distPath));
app.use(express.static(path.join(__dirname, '..', 'public')));

// =============================================
// Rotas
// =============================================

// Server-Sent Events
app.use('/api', sseRouter);

// Cardápio
app.use('/api/cardapio', cardapioRouter);

// Postos (cadeiras e guarda-sóis)
app.use('/api/postos', postosRouter);

// Pedidos (usa prefixo /api diretamente pois as rotas já incluem /pedido e /pedidos)
app.use('/api', pedidosRouter);

// =============================================
// Rota de saúde da API
// =============================================

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    servico: 'Barraca Solar da Costa API',
    versao: '1.0.0',
    timestamp: new Date().toISOString()
  });
});

// =============================================
// Tratamento de rotas não encontradas
// =============================================

// Redirecionar todas as outras rotas para o SPA (index.html)
app.get('*', (req, res) => {
  res.sendFile(path.join(distPath, 'index.html'));
});

// =============================================
// Inicialização
// =============================================

// Inicializar banco de dados (criar tabelas e semear dados)
inicializarBanco();

app.listen(PORT, () => {
  console.log('============================================');
  console.log(' 🏖️  Barraca Solar da Costa - API');
  console.log('============================================');
  console.log(`Servidor Barraca Solar da Costa rodando na porta ${PORT}`);
  console.log(`Acesse: http://localhost:${PORT}`);
  console.log(`API:    http://localhost:${PORT}/api/health`);
  console.log('============================================');
});
