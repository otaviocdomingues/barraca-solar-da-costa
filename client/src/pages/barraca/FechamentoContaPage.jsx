import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getPedidos, getPostos, fecharConta, resolverPendencias, liberarPosto } from '../../api/api';

function formatPreco(valor) {
  return `R$ ${Number(valor || 0).toFixed(2).replace('.', ',')}`;
}

export default function FechamentoContaPage() {
  const { idPosto } = useParams();
  const navigate = useNavigate();

  const [pedidos, setPedidos] = useState([]);
  const [posto, setPosto] = useState(null);
  const [loading, setLoading] = useState(true);

  // Seleção individual de itens para pagamento parcial
  const [itensSelecionados, setItensSelecionados] = useState({});
  const [metodoPagamento, setMetodoPagamento] = useState('credito');
  const [processando, setProcessando] = useState(false);
  const [resolvendo, setResolvendo] = useState(false);
  const [liberando, setLiberando] = useState(false);
  const [sucesso, setSucesso] = useState(null);

  const carregarDados = useCallback(async () => {
    try {
      setLoading(true);
      const [listaPedidos, listaPostos] = await Promise.all([
        getPedidos({ id_posto: idPosto }),
        getPostos()
      ]);
      setPedidos(listaPedidos);
      const postoAtual = listaPostos.find(p => String(p.id_posto) === String(idPosto));
      setPosto(postoAtual);

      const itensIniciais = {};
      listaPedidos.forEach(p => {
        if (p.status === 'entregue' && !p.pago) {
          p.itens.forEach(it => {
            if (!it.pago) {
              itensIniciais[it.id] = true;
            }
          });
        }
      });
      setItensSelecionados(itensIniciais);
    } catch (err) {
      alert('Erro ao carregar dados: ' + (err.data?.mensagem || err.message));
    } finally {
      setLoading(false);
    }
  }, [idPosto]);

  useEffect(() => {
    carregarDados();
  }, [carregarDados]);

  const pedidosPendentes = pedidos.filter(p => ['recebido', 'em preparo', 'pronto'].includes(p.status));
  const pedidosEntreguesNaoPagos = pedidos.filter(p => p.status === 'entregue' && !p.pago);

  const handleResolverPendencias = async (acao) => {
    if (!pedidosPendentes.length) return;
    setResolvendo(true);
    try {
      await resolverPendencias({
        id_posto: Number(idPosto),
        acao,
        pedidos_ids: pedidosPendentes.map(p => p.numero_pedido)
      });
      await carregarDados();
    } catch (err) {
      alert(err.data?.mensagem || 'Erro ao resolver pendências.');
    } finally {
      setResolvendo(false);
    }
  };

  const handleLiberarPostoSemConsumo = async () => {
    setLiberando(true);
    try {
      await liberarPosto(idPosto);
      alert(`${posto?.tipo === 'cadeira' ? 'Cadeira' : 'Guarda-sol'} ${posto?.numero} liberado(a) com sucesso!`);
      navigate('/barraca/mapa');
    } catch (err) {
      alert('Erro ao liberar posto: ' + (err.data?.mensagem || err.message));
    } finally {
      setLiberando(false);
    }
  };

  // Coleta todos os itens elegíveis
  const itensElegiveis = [];
  pedidosEntreguesNaoPagos.forEach(p => {
    p.itens.forEach(it => {
      if (!it.pago) {
        itensElegiveis.push({ ...it, numero_pedido: p.numero_pedido, cliente: p.cliente });
      }
    });
  });

  const toggleItem = (id) => {
    setItensSelecionados(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  const selecionarTodos = () => {
    const todos = {};
    itensElegiveis.forEach(it => { todos[it.id] = true; });
    setItensSelecionados(todos);
  };

  const desmarcarTodos = () => {
    setItensSelecionados({});
  };

  const itensMarcados = itensElegiveis.filter(it => itensSelecionados[it.id]);
  const subtotal = itensMarcados.reduce((acc, it) => acc + (it.subtotal || it.quantidade * it.preco_unitario), 0);
  const valorTaxa = Math.round(subtotal * 0.10 * 100) / 100;
  const totalFinal = Math.round((subtotal + valorTaxa) * 100) / 100;

  const handleFinalizarPagamento = async () => {
    if (itensMarcados.length === 0) {
      alert('Selecione ao menos um item para processar o pagamento.');
      return;
    }

    setProcessando(true);
    try {
      const res = await fecharConta({
        id_posto: Number(idPosto),
        taxa_servico: 10,
        metodo_pagamento: metodoPagamento,
        itens_ids: itensMarcados.map(it => it.id)
      });
      setSucesso(res);
    } catch (err) {
      alert(err.data?.mensagem || 'Erro ao processar pagamento.');
    } finally {
      setProcessando(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 flex flex-col items-center">
        <div className="spinner mb-3"></div>
        <p className="text-sm text-gray-500">Carregando dados da conta...</p>
      </div>
    );
  }

  const localNome = posto
    ? `${posto.tipo === 'cadeira' ? 'Cadeira' : 'Guarda-sol'} ${posto.numero}`
    : `Posto ${idPosto}`;

  if (sucesso) {
    return (
      <div className="max-w-lg mx-auto px-4 py-6">
        <div className="card text-center py-8">
          <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <span className="text-4xl">🧾</span>
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-1">Pagamento Concluído!</h2>
          <p className="text-sm text-gray-600 mb-4">{localNome}</p>

          <div className="bg-gray-50 rounded-2xl p-4 text-left space-y-2 mb-6 text-sm border">
            <div className="flex justify-between">
              <span className="text-gray-500">Subtotal pago:</span>
              <span className="font-semibold">{formatPreco(sucesso.subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Taxa de serviço (10% fixa):</span>
              <span className="font-semibold">{formatPreco(sucesso.valor_taxa_servico)}</span>
            </div>
            <div className="flex justify-between border-t border-gray-200 pt-2 text-base font-bold text-primary">
              <span>Total Quitado:</span>
              <span>{formatPreco(sucesso.total)}</span>
            </div>
            <div className="flex justify-between text-xs text-gray-500 pt-1">
              <span>Método:</span>
              <span className="capitalize">{sucesso.metodo_pagamento}</span>
            </div>
          </div>

          <div className="flex gap-2">
            <button onClick={() => navigate('/barraca/mapa')} className="btn-primary flex-1">
              Mapa de Ocupação
            </button>
            <button onClick={() => { setSucesso(null); carregarDados(); }} className="btn-secondary flex-1">
              Ver Posto
            </button>
          </div>
        </div>
      </div>
    );
  }

  const semItensParaPagar = itensElegiveis.length === 0;

  return (
    <div className="max-w-lg mx-auto px-4 py-6 pb-32">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Fechamento de Conta</h2>
          <p className="text-sm text-gray-500">{localNome}</p>
        </div>
        <button
          onClick={() => navigate('/barraca/mapa')}
          className="text-sm text-gray-500 hover:text-gray-800"
        >
          Voltar
        </button>
      </div>

      {/* Alerta de Pedidos Pendentes */}
      {pedidosPendentes.length > 0 && (
        <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-4 mb-6 shadow-sm">
          <div className="flex items-center gap-2 text-amber-900 font-bold mb-2">
            <span className="text-xl">⚠️</span>
            <span>Existem pedidos em aberto neste posto!</span>
          </div>
          <p className="text-xs text-amber-800 mb-3">
            Para finalizar a conta, trate os pedidos pendentes abaixo:
          </p>

          <div className="space-y-1 mb-4 bg-white/70 p-2.5 rounded-lg border border-amber-200">
            {pedidosPendentes.map(p => (
              <div key={p.numero_pedido} className="flex justify-between text-xs">
                <span>Pedido #{p.numero_pedido} ({p.cliente})</span>
                <span className="font-bold uppercase text-amber-700">{p.status}</span>
              </div>
            ))}
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => handleResolverPendencias('cancelar')}
              disabled={resolvendo}
              className="btn-danger flex-1 text-xs !py-2 !min-h-[40px]"
            >
              Cancelar pendência(s)
            </button>
            <button
              onClick={() => handleResolverPendencias('finalizar')}
              disabled={resolvendo}
              className="bg-primary text-white font-semibold rounded-xl px-3 py-2 text-xs flex-1 hover:bg-primary-dark transition-all disabled:opacity-50"
            >
              Mover para Finalizados
            </button>
          </div>
        </div>
      )}

      {/* Card quando não há nenhum item pendente de pagamento */}
      {semItensParaPagar && pedidosPendentes.length === 0 ? (
        <div className="card text-center py-8 mb-6 border-2 border-dashed border-gray-200">
          <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-3">
            <span className="text-3xl">🏖️</span>
          </div>
          <h3 className="text-lg font-bold text-gray-900 mb-1">Nenhum consumo pendente</h3>
          <p className="text-sm text-gray-500 mb-6 max-w-xs mx-auto">
            Todos os pedidos deste posto já foram pagos ou cancelados. Você pode liberar esta posição para novos clientes.
          </p>
          <button
            onClick={handleLiberarPostoSemConsumo}
            disabled={liberando}
            className="btn-primary w-full min-h-[50px] text-base font-semibold"
          >
            {liberando ? 'Liberando...' : 'Liberar Posição (Deixar Livre)'}
          </button>
        </div>
      ) : (
        <>
          {/* Itens a Pagar */}
          <div className="card mb-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-gray-900 text-sm">
                Selecione os itens a pagar ({itensMarcados.length} de {itensElegiveis.length})
              </h3>
              <div className="flex gap-2 text-xs">
                <button onClick={selecionarTodos} className="text-primary font-bold hover:underline">Todos</button>
                <span>•</span>
                <button onClick={desmarcarTodos} className="text-gray-500 hover:underline">Nenhum</button>
              </div>
            </div>

            <div className="space-y-2">
              {itensElegiveis.map(it => {
                const marcado = !!itensSelecionados[it.id];
                return (
                  <div
                    key={it.id}
                    onClick={() => toggleItem(it.id)}
                    className={`flex items-center justify-between p-2.5 rounded-xl border cursor-pointer transition-all ${
                      marcado ? 'border-primary bg-secondary-bg/60' : 'border-gray-200 bg-gray-50 opacity-60'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={marcado}
                        onChange={() => {}}
                        className="w-4 h-4 text-primary rounded"
                      />
                      <div>
                        <p className="text-sm font-semibold text-gray-800 leading-tight">
                          {it.quantidade}x {it.nome}
                        </p>
                        <p className="text-[11px] text-gray-400">
                          Pedido #{it.numero_pedido} • {it.cliente}
                        </p>
                      </div>
                    </div>
                    <span className="text-sm font-bold text-gray-900">
                      {formatPreco(it.subtotal || it.quantidade * it.preco_unitario)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Taxa de Serviço Fixa em 10% */}
          <div className="card mb-4">
            <div className="flex items-center justify-between text-sm">
              <span className="font-bold text-gray-900">Taxa de Serviço:</span>
              <span className="bg-primary/10 text-primary font-bold px-2.5 py-1 rounded-lg text-xs">
                10% Fixa
              </span>
            </div>
          </div>

          {/* Forma de Pagamento */}
          <div className="card mb-6">
            <label className="block text-xs font-bold text-gray-700 mb-2">Método de Pagamento na Maquininha:</label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'credito', label: 'Crédito', icon: '💳' },
                { id: 'debito', label: 'Débito', icon: '💳' },
                { id: 'pix', label: 'Pix', icon: '📱' },
              ].map(m => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMetodoPagamento(m.id)}
                  className={`py-2.5 rounded-xl text-xs font-semibold border flex flex-col items-center gap-1 transition-all ${
                    metodoPagamento === m.id
                      ? 'border-primary bg-secondary-bg text-primary font-bold shadow-sm'
                      : 'border-gray-200 text-gray-600'
                  }`}
                >
                  <span className="text-lg">{m.icon}</span>
                  <span>{m.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Resumo Financeiro */}
          <div className="card bg-gray-50 mb-6">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-gray-600">
                <span>Subtotal selecionado:</span>
                <span>{formatPreco(subtotal)}</span>
              </div>
              <div className="flex justify-between text-gray-600">
                <span>Taxa de serviço (10%):</span>
                <span>{formatPreco(valorTaxa)}</span>
              </div>
              <div className="flex justify-between border-t border-gray-200 pt-2 text-lg font-bold text-gray-900">
                <span>Total a Cobrar:</span>
                <span className="text-primary">{formatPreco(totalFinal)}</span>
              </div>
            </div>
          </div>

          <button
            onClick={handleFinalizarPagamento}
            disabled={processando || itensMarcados.length === 0 || pedidosPendentes.length > 0}
            className="btn-primary w-full min-h-[56px] text-base"
          >
            {processando ? 'Processando pagamento...' : 'Confirmar Pagamento na Maquininha'}
          </button>
        </>
      )}
    </div>
  );
}
