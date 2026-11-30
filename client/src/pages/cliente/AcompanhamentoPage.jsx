import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { getPedidos, cancelarPedidoCliente, contestarPedido, fecharConta, connectSSE } from '../../api/api';

function formatPreco(valor) {
  return `R$ ${Number(valor || 0).toFixed(2).replace('.', ',')}`;
}

const STATUS_CONFIG = {
  recebido: { label: 'Recebido', color: 'bg-amber-100 text-amber-800 border border-amber-300', icon: '📥', step: 1 },
  'em preparo': { label: 'Em Preparo', color: 'bg-blue-100 text-blue-800 border border-blue-300', icon: '👨‍🍳', step: 2 },
  pronto: { label: 'Pronto p/ Entrega', color: 'bg-emerald-100 text-emerald-800 border border-emerald-300', icon: '📦', step: 3 },
  entregue: { label: 'Entregue', color: 'bg-green-100 text-green-800 border border-green-300', icon: '🏖️', step: 4 },
  cancelado: { label: 'Cancelado', color: 'bg-red-100 text-red-800 border border-red-300', icon: '❌', step: 0 },
};

// Barra de progresso visual das 4 etapas
function StepperProgresso({ status }) {
  if (status === 'cancelado') {
    return (
      <div className="bg-red-50 border border-red-200 text-red-700 text-xs px-3 py-1.5 rounded-xl font-medium flex items-center gap-1.5 my-3">
        <span>❌</span>
        <span>Este pedido foi cancelado.</span>
      </div>
    );
  }

  const etapas = [
    { id: 'recebido', label: 'Recebido' },
    { id: 'em preparo', label: 'Cozinha' },
    { id: 'pronto', label: 'Pronto' },
    { id: 'entregue', label: 'Entregue' }
  ];

  const currentStep = STATUS_CONFIG[status]?.step || 1;

  return (
    <div className="my-3 py-1">
      <div className="grid grid-cols-4 gap-1.5">
        {etapas.map((etapa, idx) => {
          const stepNum = idx + 1;
          const isDone = currentStep >= stepNum;
          const isCurrent = currentStep === stepNum;

          return (
            <div key={etapa.id} className="text-center">
              <div
                className={`h-2 rounded-full transition-all duration-300 mb-1.5 ${
                  isDone ? 'bg-primary' : 'bg-gray-200'
                } ${isCurrent ? 'ring-2 ring-primary/40 ring-offset-1' : ''}`}
              />
              <span
                className={`text-[10px] block font-bold leading-tight ${
                  isCurrent ? 'text-primary' : isDone ? 'text-gray-700' : 'text-gray-400'
                }`}
              >
                {etapa.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function parseDataUniversal(dataStr) {
  if (!dataStr) return new Date();
  if (typeof dataStr === 'string') {
    const s = dataStr.trim().replace(' ', 'T');
    if (!s.endsWith('Z') && !/[+-]\d{2}:\d{2}$/.test(s)) {
      const utcDate = new Date(s + 'Z');
      if (!isNaN(utcDate.getTime())) return utcDate;
    }
    const d = new Date(s);
    if (!isNaN(d.getTime())) return d;
  }
  return new Date();
}

// Timer regressivo / tempo de espera
function TempoEspera({ criadoEm, tempoEstimado, status }) {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (status === 'entregue' || status === 'cancelado') return;
    const created = parseDataUniversal(criadoEm);
    const interval = setInterval(() => {
      const now = new Date();
      let diff = Math.floor((now.getTime() - created.getTime()) / 1000);
      if (diff < 0) diff = 0;
      setElapsed(diff);
    }, 1000);
    return () => clearInterval(interval);
  }, [criadoEm, status]);

  if (status === 'entregue' || status === 'cancelado') return null;

  const totalSec = tempoEstimado * 60;
  const percent = Math.min((elapsed / totalSec) * 100, 100);
  const minRestantes = Math.max(0, Math.ceil((totalSec - elapsed) / 60));

  return (
    <div className="mt-2.5 pt-2 border-t border-gray-100">
      <div className="flex justify-between text-xs text-gray-500 mb-1">
        <span>Previsão de entrega</span>
        <span className="font-semibold text-primary">
          {minRestantes > 0 ? `~${minRestantes} min restantes` : 'Chegando a qualquer momento!'}
        </span>
      </div>
      <div className="w-full bg-gray-200 rounded-full h-1.5">
        <div
          className={`h-1.5 rounded-full transition-all duration-1000 ${percent >= 100 ? 'bg-emerald-500' : 'bg-primary'}`}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

export default function AcompanhamentoPage() {
  const navigate = useNavigate();
  const { posto } = useApp();
  const [pedidos, setPedidos] = useState([]);
  const [loading, setLoading] = useState(true);

  // Modais
  const [showConta, setShowConta] = useState(false);
  const [itensSelecionadosParaPagar, setItensSelecionadosParaPagar] = useState({});
  const [metodoPagamento, setMetodoPagamento] = useState('credito');
  const [processandoConta, setProcessandoConta] = useState(false);
  const [contaSucesso, setContaSucesso] = useState(null);

  const [showContestar, setShowContestar] = useState(null);
  const [motivoContestacao, setMotivoContestacao] = useState('');
  const [contestando, setContestando] = useState(false);
  const [cancelando, setCancelando] = useState(null);
  const [msgSucesso, setMsgSucesso] = useState(null);

  // Carrega pedidos ativos da ocupação
  const carregarPedidos = useCallback(async () => {
    if (!posto) {
      setLoading(false);
      return;
    }
    try {
      const data = await getPedidos({ id_posto: posto.id_posto, ativos_posto: 'true' });
      setPedidos(data);
    } catch {}
    finally {
      setLoading(false);
    }
  }, [posto]);

  useEffect(() => {
    carregarPedidos();
  }, [carregarPedidos]);

  // Atualização em tempo real via SSE
  useEffect(() => {
    const es = connectSSE(() => {
      carregarPedidos();
    });
    return () => es.close();
  }, [carregarPedidos]);

  // Polling a cada 5 segundos como garantia
  useEffect(() => {
    const interval = setInterval(carregarPedidos, 5000);
    return () => clearInterval(interval);
  }, [carregarPedidos]);

  const abrirModalConta = () => {
    const todosItens = {};
    pedidos.forEach(p => {
      if (p.status === 'entregue' && !p.pago) {
        p.itens.forEach(it => {
          todosItens[it.id] = true;
        });
      }
    });
    setItensSelecionadosParaPagar(todosItens);
    setShowConta(true);
  };

  const toggleItemPagar = (id) => {
    setItensSelecionadosParaPagar(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  const itensElegiveis = [];
  pedidos.forEach(p => {
    if (p.status === 'entregue' && !p.pago) {
      p.itens.forEach(it => {
        itensElegiveis.push({ ...it, numero_pedido: p.numero_pedido });
      });
    }
  });

  const itensMarcados = itensElegiveis.filter(it => itensSelecionadosParaPagar[it.id]);
  const subtotalMarcados = itensMarcados.reduce((sum, it) => sum + (it.subtotal || it.quantidade * it.preco_unitario), 0);
  const taxaServico = Math.round(subtotalMarcados * 0.10 * 100) / 100;
  const totalComTaxa = Math.round((subtotalMarcados + taxaServico) * 100) / 100;

  const handlePagarContaCliente = async () => {
    if (itensMarcados.length === 0) {
      alert('Selecione ao menos um item para pagar.');
      return;
    }
    setProcessandoConta(true);
    try {
      // encontra o pedido que será pago para preservar seus itens
      const pedidoPago = pedidos.find(p => p.status === 'entregue' && !p.pago && p.itens.some(it => itensMarcados.some(sel => sel.id === it.id)));
      const res = await fecharConta({
        id_posto: posto.id_posto,
        taxa_servico: 10,
        metodo_pagamento: metodoPagamento,
        itens_ids: itensMarcados.map(it => it.id)
      });
      setContaSucesso(res);
      // mantém os itens originais e marca como pago
      setPedidos(prev => prev.map(p =>
        p.numero_pedido === res.numero_pedido
          ? { ...p, ...res, pago: true, itens: p.itens }
          : p
      ));
      carregarPedidos();
    } catch (err) {
      alert(err.data?.mensagem || 'Erro ao processar conta.');
    } finally {
      setProcessandoConta(false);
    }
  };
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
        itens_ids: itensMarcados.map(it => it.id)
      });
      setContaSucesso(res);
      // manter dados completos do pedido pago
      setPedidos(prev => prev.map(p =>
        p.numero_pedido === res.numero_pedido ? { ...p, ...res, pago: true } : p
      ));
      carregarPedidos();
    } catch (err) {
      alert(err.data?.mensagem || 'Erro ao processar conta.');
    } finally {
      setProcessandoConta(false);
    }
  };

  const handleCancelar = async (numeroPedido) => {
    if (!window.confirm('Tem certeza que deseja cancelar este pedido?')) return;
    setCancelando(numeroPedido);
    try {
      await cancelarPedidoCliente(numeroPedido);
      setMsgSucesso('Pedido cancelado com sucesso!');
      setTimeout(() => setMsgSucesso(null), 3000);
      carregarPedidos();
    } catch (err) {
      alert(err.data?.mensagem || 'Não foi possível cancelar o pedido.');
    } finally {
      setCancelando(null);
    }
  };

  const handleContestar = async () => {
    if (!motivoContestacao.trim()) return;
    setContestando(true);
    try {
      await contestarPedido(showContestar, motivoContestacao);
      setMsgSucesso('Contestação enviada para a gerência da barraca!');
      setTimeout(() => setMsgSucesso(null), 4000);
      setShowContestar(null);
      setMotivoContestacao('');
      carregarPedidos();
    } catch (err) {
      alert(err.data?.mensagem || 'Erro ao contestar.');
    } finally {
      setContestando(false);
    }
  };

  const podeCancelar = (pedido) => {
    if (pedido.status !== 'recebido') return false;
    const created = parseDataUniversal(pedido.criado_em);
    const now = new Date();
    return (now - created) < 5 * 60 * 1000;
  };

  if (!posto) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center">
        <div className="card py-10">
          <span className="text-4xl block mb-3">🏖️</span>
          <h2 className="text-lg font-bold text-gray-900 mb-1">Identifique sua Posição</h2>
          <p className="text-sm text-gray-500 mb-6 max-w-xs mx-auto">
            Para acompanhar seus pedidos em tempo real, identifique sua cadeira ou guarda-sol.
          </p>
          <button onClick={() => navigate('/')} className="btn-primary w-full max-w-xs mx-auto">
            Identificar-se agora
          </button>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 flex flex-col items-center">
        <div className="spinner mb-3"></div>
        <p className="text-sm text-gray-500">Atualizando pedidos em tempo real...</p>
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto px-4 py-6 pb-40">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Acompanhar Pedidos</h2>
          <p className="text-xs text-gray-500">
            {posto.tipo === 'cadeira' ? 'Cadeira' : 'Guarda-sol'} {posto.numero}
          </p>
        </div>
        <button
          onClick={carregarPedidos}
          className="text-xs text-primary font-bold hover:underline flex items-center gap-1 bg-secondary-bg px-2.5 py-1.5 rounded-lg border border-primary/20"
        >
          🔄 Atualizar
        </button>
      </div>

      {msgSucesso && (
        <div className="bg-green-100 border border-green-300 text-green-800 rounded-xl px-4 py-3 mb-4 text-sm font-medium">
          ✅ {msgSucesso}
        </div>
      )}

      {pedidos.length === 0 ? (
        <div className="card text-center py-12">
          <p className="text-4xl mb-3">📋</p>
          <p className="text-gray-500 font-medium">Nenhum pedido em aberto no momento.</p>
          <p className="text-xs text-gray-400 mt-1 mb-4">Seus novos pedidos aparecerão aqui com status em tempo real.</p>
          <button onClick={() => navigate('/cardapio')} className="btn-primary">
            Ir para o Cardápio
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {pedidos.map((pedido) => {
            const cfg = STATUS_CONFIG[pedido.status] || STATUS_CONFIG.recebido;
            const isInactive = pedido.status === 'entregue' || pedido.status === 'cancelado';
            return (
              <div
                key={pedido.numero_pedido}
                className={`card transition-all shadow-sm ${
                  isInactive && !pedido.pago ? 'opacity-95' : ''
                } ${pedido.pago ? 'border-green-400 bg-green-50/40' : ''}`}
              >
                {/* Header do Card com Status */}
                <div className="flex items-center justify-between mb-1.5">
                  <div>
                    <h3 className="font-bold text-gray-900 text-lg">
                      Pedido #{pedido.numero_pedido}
                    </h3>
                    <p className="text-xs text-gray-500">
                      {pedido.horario} • {pedido.cliente}
                    </p>
                  </div>
                  <span className={`badge ${cfg.color} text-xs font-bold py-1 px-2.5 flex items-center gap-1`}>
                    <span>{cfg.icon}</span>
                    <span>{cfg.label}</span>
                  </span>
                </div>

                {/* Linha do tempo visual do status */}
                <StepperProgresso status={pedido.status} />

                {/* Tempo estimado / progresso */}
                <TempoEspera
                  criadoEm={pedido.criado_em}
                  tempoEstimado={pedido.tempo_estimado_min || 15}
                  status={pedido.status}
                />

                {pedido.motivo_contestacao && (
                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-2 text-xs text-amber-800 my-2">
                    <span className="font-bold">Contestação em análise:</span> {pedido.motivo_contestacao}
                  </div>
                )}

                {/* Itens do Pedido */}
                <div className="space-y-1 my-3 pt-2 border-t border-gray-100">
                  {pedido.itens.map((item, idx) => (
                    <div key={idx} className="flex justify-between text-sm">
                      <span className="text-gray-700">{item.quantidade}x {item.nome}</span>
                      <span className="text-gray-500 font-medium">
                        {formatPreco(item.subtotal || item.quantidade * item.preco_unitario)}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Total do Pedido */}
                <div className="flex justify-between pt-2 border-t border-gray-100 items-center">
                  <span className="font-semibold text-gray-900 text-sm">Total do Pedido</span>
                  <span className="font-bold text-primary text-base">{formatPreco(pedido.valor_total)}</span>
                </div>

                {/* Resumo de pagamento (exibe apenas quando pago) */}
                {pedido.pago && (
                  <div className="mt-2 pt-2 border-t border-gray-100 text-xs text-gray-600">
                    <p className="flex justify-between"><span className="font-semibold">Método:</span><span>{pedido.metodo_pagamento?.toUpperCase() || '—'}</span></p>
                    <p className="flex justify-between"><span className="font-semibold">Total pago:</span><span className="text-primary font-bold">{formatPreco(pedido.valor_total)}</span></p>
                  </div>
                )}

                {/* Ações */}
                <div className="flex gap-2 mt-3">
                  {podeCancelar(pedido) && (
                    <button
                      onClick={() => handleCancelar(pedido.numero_pedido)}
                      disabled={cancelando === pedido.numero_pedido}
                      className="btn-danger text-xs flex-1 min-h-[44px]"
                    >
                      {cancelando === pedido.numero_pedido ? 'Cancelando...' : '✕ Cancelar Pedido'}
                    </button>
                  )}
                  {pedido.status === 'entregue' && !pedido.pago && !pedido.motivo_contestacao && (
                    <button
                      onClick={() => setShowContestar(pedido.numero_pedido)}
                      className="btn-warning text-xs flex-1 min-h-[44px]"
                    >
                      ⚠️ Contestar valor / item
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal de Contestação */}
      {showContestar && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-xl">
            <h3 className="text-lg font-bold text-gray-900 mb-2">Contestar Pedido #{showContestar}</h3>
            <p className="text-xs text-gray-500 mb-4">
              Informe o que veio errado ou se algum item não foi entregue. A equipe da barraca irá verificar no painel.
            </p>
            <textarea
              value={motivoContestacao}
              onChange={(e) => setMotivoContestacao(e.target.value)}
              placeholder="Ex: Não recebemos a porção de batata..."
              className="input-field min-h-[100px] mb-4 text-sm"
            />
            <div className="flex gap-3">
              <button
                onClick={() => { setShowContestar(null); setMotivoContestacao(''); }}
                className="btn-secondary flex-1 text-sm"
              >
                Voltar
              </button>
              <button
                onClick={handleContestar}
                disabled={contestando || !motivoContestacao.trim()}
                className="btn-primary flex-1 text-sm"
              >
                {contestando ? 'Enviando...' : 'Enviar Contestação'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Botão Pedir a Conta */}
      {pedidos.some(p => p.status === 'entregue' && !p.pago) && (
        <div className="fixed bottom-[64px] left-0 right-0 z-30 bg-white border-t border-gray-200 shadow-[0_-4px_12px_rgba(0,0,0,0.08)]">
          <div className="max-w-lg mx-auto px-4 py-3">
            <button
              onClick={abrirModalConta}
              className="btn-primary w-full min-h-[56px] text-base font-bold shadow-md"
            >
              💳 Pedir a Conta (Divisão / Pagamento)
            </button>
          </div>
        </div>
      )}

      {/* Modal da Conta */}
      {showConta && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl max-h-[90vh] overflow-y-auto">
            {contaSucesso ? (
              <div className="text-center py-4">
                <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-3">
                  <span className="text-3xl">✅</span>
                </div>
                <h3 className="text-xl font-bold text-gray-900 mb-1">Pagamento Registrado!</h3>
                <p className="text-sm text-gray-600 mb-4">
                  O garçom está a caminho com a maquininha ({contaSucesso.metodo_pagamento}).
                </p>
                <div className="bg-gray-50 rounded-2xl p-4 text-left space-y-1.5 text-sm mb-6 border">
                  <div className="flex justify-between">
                    <span className="text-gray-500">Subtotal pago:</span>
                    <span>{formatPreco(contaSucesso.subtotal)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Taxa de serviço (10%):</span>
                    <span>{formatPreco(contaSucesso.valor_taxa_servico)}</span>
                  </div>
                  <div className="flex justify-between border-t pt-1 font-bold text-primary text-base">
                    <span>Total:</span>
                    <span>{formatPreco(contaSucesso.total)}</span>
                  </div>
                </div>
                <button
                  onClick={() => { setShowConta(false); setContaSucesso(null); }}
                  className="btn-primary w-full"
                >
                  Fechar
                </button>
              </div>
            ) : (
              <div>
                <div className="flex items-center justify-between pb-3 border-b mb-3">
                  <h3 className="text-lg font-bold text-gray-900">Pedir a Conta / Divisão</h3>
                  <button onClick={() => setShowConta(false)} className="text-gray-400 hover:text-gray-700 text-xl font-bold">×</button>
                </div>
                <p className="text-xs text-gray-500 mb-3">
                  Selecione os itens que você deseja pagar agora. Os demais continuarão em aberto para seus amigos:
                </p>
                <div className="space-y-2 mb-4 max-h-48 overflow-y-auto pr-1">
                  {itensElegiveis.map(it => {
                    const marcado = !!itensSelecionadosParaPagar[it.id];
                    return (
                      <div
                        key={it.id}
                        onClick={() => toggleItemPagar(it.id)}
                        className={`flex items-center justify-between p-2.5 rounded-xl border cursor-pointer transition-all ${
                          marcado ? 'border-primary bg-secondary-bg/60' : 'border-gray-200 bg-gray-50 opacity-60'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={marcado}
                            onChange={() => {}}
                            className="w-4 h-4 text-primary rounded"
                          />
                          <div>
                            <p className="text-sm font-semibold text-gray-800 leading-tight">{it.quantidade}x {it.nome}</p>
                            <p className="text-[11px] text-gray-400">Pedido #{it.numero_pedido}</p>
                          </div>
                        </div>
                        <span className="text-sm font-bold text-gray-900">{formatPreco(it.subtotal || it.quantidade * it.preco_unitario)}</span>
                      </div>
                    );
                  })}
                </div>
                <div className="bg-gray-50 p-3 rounded-2xl border space-y-1 text-sm mb-4">
                  <div className="flex justify-between text-gray-600">
                    <span>Subtotal selecionado:</span>
                    <span>{formatPreco(subtotalMarcados)}</span>
                  </div>
                  <div className="flex justify-between text-gray-600">
                    <span>Taxa de serviço (10% fixa):</span>
                    <span>{formatPreco(taxaServico)}</span>
                  </div>
                  <div className="flex justify-between border-t pt-1 font-bold text-base text-gray-900">
                    <span>Total a Pagar:</span>
                    <span className="text-primary">{formatPreco(totalComTaxa)}</span>
                  </div>
                </div>
                <label className="block text-xs font-bold text-gray-700 mb-2">Forma de Pagamento (Maquininha):</label>
                <div className="grid grid-cols-3 gap-2 mb-5">
                  {[
                    { id: 'credito', label: 'Crédito', icon: '💳' },
                    { id: 'debito', label: 'Débito', icon: '💳' },
                    { id: 'pix', label: 'Pix', icon: '📱' },
                  ].map(m => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMetodoPagamento(m.id)}
                      className={`p-2 rounded-xl text-xs font-semibold border flex flex-col items-center gap-1 transition-all ${
                        metodoPagamento === m.id
                          ? 'border-primary bg-secondary-bg text-primary font-bold shadow-sm'
                          : 'border-gray-200 text-gray-600'
                      }`}
                    >
                      <span className="text-base">{m.icon}</span>
                      <span>{m.label}</span>
                    </button>
                  ))}
                </div>
                <button
                  onClick={handlePagarContaCliente}
                  disabled={processandoConta || itensMarcados.length === 0}
                  className="btn-primary w-full min-h-[50px] text-base"
                >
                  {processandoConta ? 'Chamando atendente...' : 'Chamar Garçom com Maquininha'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
