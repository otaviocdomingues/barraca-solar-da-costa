const BASE_URL = '/api';

async function request(url, options = {}) {
  const config = {
    headers: {
      'Content-Type': 'application/json',
    },
    ...options,
  };

  const response = await fetch(`${BASE_URL}${url}`, config);

  if (!response.ok) {
    const error = new Error(`HTTP ${response.status}`);
    error.status = response.status;
    try {
      error.data = await response.json();
    } catch {
      error.data = null;
    }
    throw error;
  }

  return response.json();
}

export async function getCardapio() {
  return request('/cardapio');
}

export async function getPostos() {
  return request('/postos');
}

export async function getClientesAtivos() {
  return request('/postos/clientes-ativos');
}

export async function registrarClientePosto(idPosto, nomeCliente) {
  return request(`/postos/${idPosto}/registrar-cliente`, {
    method: 'POST',
    body: JSON.stringify({ nome_cliente: nomeCliente }),
  });
}

export async function getPedido(numero) {
  return request(`/pedido/${numero}`);
}

export async function getPedidos(filters = {}) {
  const params = new URLSearchParams();
  if (filters.status) params.append('status', filters.status);
  if (filters.id_posto) params.append('id_posto', filters.id_posto);
  if (filters.numero_pedido) params.append('numero_pedido', filters.numero_pedido);
  if (filters.ativos_posto) params.append('ativos_posto', filters.ativos_posto);
  const query = params.toString();
  return request(`/pedidos${query ? `?${query}` : ''}`);
}

export async function criarPedido(data) {
  return request('/pedido', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function atualizarStatus(numero, status) {
  return request(`/pedido/${numero}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export async function cancelarPedidoCliente(numero) {
  return request(`/pedido/${numero}/cancelar-cliente`, {
    method: 'PATCH',
  });
}

export async function contestarPedido(numero, motivo) {
  return request(`/pedido/${numero}/contestar`, {
    method: 'POST',
    body: JSON.stringify({ motivo }),
  });
}

export async function resolverContestacao(numero, data) {
  return request(`/pedido/${numero}/resolver-contestacao`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export async function fecharConta(data) {
  return request('/pedidos/fechar-conta', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function resolverPendencias(data) {
  return request('/pedidos/resolver-pendencias', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function reservarPosto(id) {
  return request(`/postos/${id}/reservar`, {
    method: 'PATCH',
  });
}

export async function liberarPosto(id) {
  return request(`/postos/${id}/liberar`, {
    method: 'PATCH',
  });
}

export async function rawGetPedido(numero) {
  const start = performance.now();
  const response = await fetch(`${BASE_URL}/pedido/${numero}`);
  const elapsed = Math.round(performance.now() - start);
  const data = await response.json();
  return { status: response.status, data, elapsed };
}

export function connectSSE(onEvent) {
  const es = new EventSource(`${BASE_URL}/events`);
  es.onmessage = (e) => {
    try {
      onEvent(JSON.parse(e.data));
    } catch {
    }
  };
  es.onerror = () => {
    es.close();
    setTimeout(() => connectSSE(onEvent), 5000);
  };
  return es;
}
