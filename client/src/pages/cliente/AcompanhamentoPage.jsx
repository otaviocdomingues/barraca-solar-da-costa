import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import {
  getPedidos,
  cancelarPedidoCliente,
  contestarPedido,
  fecharConta,
  connectSSE,
} from '../../api/api';
// … (mantém as funções já existentes: formatPreco, STATUS_CONFIG, StepperProgresso, parseDataUniversal, TempoEspera)
export default function AcompanhamentoPage() {
  const navigate = useNavigate();
  const { posto } = useApp();
  const [pedidos, setPedidos] = useState([]);
  const [loading, setLoading] = useState(true);
  /* … demais estados … */
  // ----- carregamento e SSE (mantém como está) -----
  // Atualiza o array de pedidos mantendo todos os campos após pagamento
  const handlePagarContaCliente = async () => {
    if (itensMarcados.length === 0) {
      alert('Selecione ao menos um item para pagar.');
      return;
    }
    setProcessandoConta(true);
    try {
      const res = await fecharConta({
        id_posto: posto.id_posto,
        taxa_servico: 10,
        metodo_pagamento: metodoPagamento,
        itens_ids: itensMarcados.map((it) => it.id),
      });
      setContaSucesso(res);
      // <-- aqui garantimos que o pedido pago preserva todos os dados
      setPedidos((prev) =>
        prev.map((p) =>
          p.numero_pedido === res.numero_pedido
            ? { ...p, ...res, pago: true }   // mantém itens, valor_total, método, etc.
            : p
        )
      );
      carregarPedidos();
    } catch (err) {
      alert(err.data?.mensagem || 'Erro ao processar conta.');
    } finally {
      setProcessandoConta(false);
    }
  };
  // Renderização
  return (
    <div className="max-w-lg mx-auto px-4 py-6 pb-40">
      {/* cabeçalho … */}
      {pedidos.length === 0 ? (
        <div className="card text-center py-12">
          {/* mensagem “nenhum pedido” */}
        </div>
      ) : (
        <div className="space-y-4">
          {pedidos.map((pedido) => {
            const cfg = STATUS_CONFIG[pedido.status] || STATUS_CONFIG.recebido;
            const isInactive = pedido.status === 'entregue' || pedido.status === 'cancelado';
            return (
              <div
                key={pedido.numero_pedido}
                className={`card transition-all shadow-sm ${isInactive && !pedido.pago ? 'opacity-95' : ''} ${
                  pedido.pago ? 'border-green-400 bg-green-50/40' : ''
                }`}
              >
                {/* header */}
                <div className="flex items-center justify-between mb-1.5">
                  <h3 className="font-bold text-gray-900 text-lg">
                    Pedido #{pedido.numero_pedido}
                  </h3>
                  <span className={`badge ${cfg.color} text-xs font-bold py-1 px-2.5 flex items-center gap-1`}>
                    <span>{cfg.icon}</span>
                    <span>{cfg.label}</span>
                  </span>
                </div>
                {/* stepper e timer */}
                <StepperProgresso status={pedido.status} />
                <TempoEspera
                  criadoEm={pedido.criado_em}
                  tempoEstimado={pedido.tempo_estimado_min || 15}
                  status={pedido.status}
                />
                {/* lista de itens */}
                <div className="space-y-1 my-3 pt-2 border-t border-gray-100">
                  {pedido.itens.map((item, idx) => (
                    <div key={idx} className="flex justify-between text-sm">
                      <span className="text-gray-700">
                        {item.quantidade}x {item.nome}
                      </span>
                      <span className="text-gray-500 font-medium">
                        {formatPreco(item.subtotal || item.quantidade * item.preco_unitario)}
                      </span>
                    </div>
                  ))}
                </div>
                {/* resumo do pagamento (aparece só quando pago) */}
                {pedido.pago && (
                  <div className="mt-2 pt-2 border-t border-gray-100 text-xs text-gray-600">
                    <p>
                      <strong>Pago via:</strong> {pedido.metodo_pagamento?.toUpperCase() || '—'}
                    </p>
                    <p>
                      <strong>Total pago:</strong> {formatPreco(pedido.valor_total)}
                    </p>
                  </div>
                )}
                {/* ações (cancelar, contestar) – mantidas como estavam */}
                {/* … resto do JSX … */}
              </div>
            );
          })}
        </div>
      )}
      {/* modais e botões – mantidos como estavam */}
    </div>
  );
}
