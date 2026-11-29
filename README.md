# 🏖️ Barraca Solar da Costa

**Sistema Web de Autoatendimento e Gestão de Barraca de Praia**

## Visão Geral

Aplicação web responsiva e mobile-first para autoatendimento e gestão operacional de barraca de praia. Permite que clientes façam pedidos via QR Code/navegador, acompanhem em tempo real, e que a equipe gerencie pedidos, preparo e fechamento de conta.

## Stack Tecnológica

| Camada | Tecnologia |
|--------|-----------|
| Backend | Node.js + Express |
| Banco de Dados | SQLite (better-sqlite3) |
| Frontend | React + Vite + Tailwind CSS |
| Real-time | Server-Sent Events (SSE) |

## Pré-requisitos

- Node.js 18+ instalado
- npm 9+

## Instalação e Execução

### 1. Backend (servidor)

```bash
cd server
npm install
npm start
```

O servidor roda na porta **3001**.

### 2. Frontend (cliente)

```bash
cd client
npm install
npm run dev
```

O frontend roda na porta **5173** com proxy para o backend.

### Acesso

| Tela | URL |
|------|-----|
| Cliente (Identificação) | http://localhost:5173/ |
| Cardápio | http://localhost:5173/cardapio |
| Acompanhamento | http://localhost:5173/acompanhamento |
| Painel da Barraca (Kanban) | http://localhost:5173/barraca |
| Mapa de Ocupação | http://localhost:5173/barraca/mapa |
| Teste da API | http://localhost:5173/teste-api |

### Simulando QR Code

Acesse com parâmetros de URL para simular a leitura do QR Code:
```
http://localhost:5173/?tipo=cadeira&numero=14
```

### API REST

```bash
# Consultar pedido existente (HTTP 200)
curl http://localhost:3001/api/pedido/1001

# Consultar pedido inexistente (HTTP 404)
curl http://localhost:3001/api/pedido/9999
```

## Estrutura do Projeto

```
├── server/                 # Backend Node.js + Express
│   ├── index.js           # Servidor principal
│   ├── database.js        # SQLite + Seed
│   ├── routes/
│   │   ├── pedidos.js     # Rotas de pedidos
│   │   ├── cardapio.js    # Rotas do cardápio
│   │   ├── postos.js      # Rotas dos postos
│   │   └── sse.js         # Server-Sent Events
│   └── data/              # Banco SQLite (auto-gerado)
├── client/                 # Frontend React + Vite
│   ├── src/
│   │   ├── pages/
│   │   │   ├── cliente/   # Telas do cliente
│   │   │   ├── barraca/   # Painel operacional
│   │   │   └── teste/     # Tela de teste API
│   │   ├── components/    # Componentes reutilizáveis
│   │   ├── context/       # Estado global
│   │   └── api/           # Cliente API
│   └── index.html
├── public/                 # Arquivos estáticos
│   └── images/            # Imagens do cardápio
└── docs/                   # Documentação do projeto
```

## Funcionalidades

### Para o Cliente 🏊
- Identificação por QR Code ou entrada manual
- Cardápio digital com 3 categorias (Petiscos, Bebidas, Refeições)
- Pedido com proteção antiduplicidade (< 2 min)
- Acompanhamento em tempo real
- Cancelamento dentro do prazo
- Solicitação de conta

### Para a Barraca 🏖️
- Painel Kanban com 6 abas de status
- Cronômetro de preparo ativo
- Filtros por status, posto e número do pedido
- Mapa visual de ocupação dos postos
- Fechamento de conta com taxa de serviço
- Pagamento via maquininha (Crédito/Débito/Pix)

### API REST 🔧
- `GET /api/pedido/:numero` — HTTP 200/404
- `POST /api/pedido` — Criar pedido
- `PATCH /api/pedido/:numero/status` — Atualizar status
- Tela de teste integrada

## Design System

- **Cor Primária:** Verde Esmeralda (#065F46)
- **Fundo:** Branco (#FFFFFF)
- **Tipografia:** Inter
- **Otimizado para:** Luz solar direta, mãos molhadas, redes 3G/4G

---

**MBA Vibe Coding — Trabalho Final**
