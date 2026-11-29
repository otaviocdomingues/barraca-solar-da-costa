import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { getPedidos, atualizarStatus, resolverContestacao, connectSSE } from '../../api/api';

function formatPreco(valor) {
  return `R$ ${Number(valor || 0).toFixed(2).replace('.', ',')}`;
}

const ABAS = [
  { key: 'recebido', label: 'Novos', filterFn: (p) => p.status === 'recebido' },
  { key: 'em preparo', label: 'Em preparação', filterFn: (p) => p.status === 'em preparo' },
  { key: 'pronto', label: 'Prontos', filterFn: (p) => p.status === 'pronto' },
  { key: 'entregue', label: 'Finalizados', filterFn: (p) => p.status === 'entregue' && !p.pago },
  { key: 'pago', label: 'Pagos', filterFn: (p) => p.pago === true },
  { key: 'cancelado', label: 'Cancelados', filterFn: (p) => p.status === 'cancelado' },
];

function parseDataUniversal(dataStr) {
  if (!dataStr) return new Date();
  if (typeof dataStr === 'string') {
    const s = dataStr.trim().replace(' ', 'T');
    // Se não tiver indicador de timezone (Z ou +/-HH:MM), trata como UTC (padrão de servidores como Render/Linux)
    if (!s.endsWith('Z') && !/[+-]\d{2}:\d{2}$/.test(s)) {
      const utcDate = new Date(s + 'Z');
      if (!isNaN(utcDate.getTime())) return utcDate;
    }
    const d = new Date(s);
    if (!isNaN(d.getTime())) return d;
  }
  return new Date();
}

function CronometroChegada({ criadoEm, status }) {
  const [tempo, setTempo] = useState('00:00');

  useEffect(() => {
    if (!criadoEm) return;
    const start = parseDataUniversal(criadoEm);

    const updateTempo = () => {
      const now = new Date();
      let diff = Math.floor((now.getTime() - start.getTime()) / 1000);
      
      // Se a diferença for negativa (por desvio de relógio), ajusta para zero
      if (diff < 0) diff = 0;

      const min = Math.floor(diff / 60).toString().padStart(2, '0');
      const sec = (diff % 60).toString().padStart(2, '0');
      setTempo(`${min}:${sec}`);
    };

    updateTempo();
    if (status === 'recebido' || status === 'em preparo' || status === 'pronto') {
      const interval = setInterval(updateTempo, 1000);
      return () => clearInterval(interval);
    }
  }, [criadoEm, status]);

  return (
    <span className="inline-flex items-center gap-1 bg-amber-100 text-amber-900 border border-amber-300 px-2.5 py-1 rounded-full text-xs font-mono font-bold">
      ⏱️ {tempo}
    </span>
  );
}

export default function PainelKanbanPage() {
  const navigate = useNavigate();
  const [pedidos, setPedidos] = useState([]);
  const [abaAtiva, setAbaAtiva] = useState('recebido');
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(null);
  const [filtroPostoNum, setFiltroPostoNum] = useState('');
  const [filtroPedido, setFiltroPedido] = useState('');

  // Modal para tratar contestação permitindo alterar a quantidade de itens (Item 2)
  const [modalContestacao, setModalContestacao] = useState(null);
  const [quantidadesEditadas, setQuantidadesEditadas] = useState({});
  const [resolvendoContestacao, setResolvendoContestacao] = useState(false);

  const carregarPedidos = useCallback(async () => {
    try {
      const data = await getPedidos();
      setPedidos(data);
    } catch {
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    carregarPedidos();
  }, [carregarPedidos]);

  useEffect(() => {
    const es = connectSSE(() => carregarPedidos());
    return () => es.close();
  }, [carregarPedidos]);

  const handleAtualizarStatus = async (numeroPedido, novoStatus) => {
    setUpdating(numeroPedido);
    try {
      await atualizarStatus(numeroPedido, novoStatus);
      carregarPedidos();
    } catch (err) {
      alert(err.data?.mensagem || 'Erro ao atualizar status.');
    } finally {
      setUpdating(null);
    }
  };

  const abrirTratamentoContestacao = (pedido) => {
    const qtds = {};
    pedido.itens.forEach(it => {
      qtds[it.id] = it.quantidade;
    });
    setQuantidadesEditadas(qtds);
    setModalContestacao(pedido);
  };

  const alterarQtdItemContestado = (idItem, delta) => {
    setQuantidadesEditadas(prev => {
      const atual = prev[idItem] || 0;
      const novo = Math.max(0, atual + delta);
      return { ...prev, [idItem]: novo };
    });
  };

  const salvarAlteracoesContestacao = async () => {
    setResolvendoContestacao(true);
    try {
      const itensAlterados = modalContestacao.itens.map(it => ({
        id: it.id,
        quantidade: quantidadesEditadas[it.id] !== undefined ? quantidadesEditadas[it.id] : it.quantidade
      }));

      await resolverContestacao(modalContestacao.numero_pedido, { itens_alterados: itensAlterados });
      setModalContestacao(null);
      carregarPedidos();
    } catch (err) {
      alert('Erro ao salvar alterações da contestação.');
    } finally {
      setResolvendoContestacao(false);
    }
  };

  const handleDescartarContestacao = async () => {
    setResolvendoContestacao(true);
    try {
      await resolverContestacao(modalContestacao.numero_pedido, { descartar: true });
      setModalContestacao(null);
      carregarPedidos();
    } catch (err) {
      alert('Erro ao descartar contestação.');
    } finally {
      setResolvendoContestacao(false);
    }
  };

  let pedidosFiltrados = pedidos;
  if (filtroPostoNum.trim()) {
    pedidosFiltrados = pedidosFiltrados.filter(
      (p) => String(p.id_posto).includes(filtroPostoNum) || p.localizacao.toLowerCase().includes(filtroPostoNum.toLowerCase())
    );
  }
  if (filtroPedido.trim()) {
    pedidosFiltrados = pedidosFiltrados.filter(
      (p) => String(p.numero_pedido).includes(filtroPedido)
    );
  }

  const abaConfig = ABAS.find(a => a.key === abaAtiva);
  const pedidosNaAba = pedidosFiltrados.filter(abaConfig.filterFn);

  const renderBotaoAcao = (pedido) => {
    const isUpdating = updating === pedido.numero_pedido;
    switch (pedido.status) {
      case 'recebido':
        return (
          <button
            onClick={() => handleAtualizarStatus(pedido.numero_pedido, 'em preparo')}
            disabled={isUpdating}
            className="btn-primary text-sm flex-1 min-h-[44px]"
          >
            {isUpdating ? '...' : '👨‍🍳 Iniciar Preparo'}
          </button>
        );
      case 'em preparo':
        return (
          <button
            onClick={() => handleAtualizarStatus(pedido.numero_pedido, 'pronto')}
            disabled={isUpdating}
            className="bg-blue-600 text-white font-semibold rounded-xl px-4 py-2 min-h-[44px] text-sm hover:bg-blue-700 active:scale-[0.98] transition-all flex-1"
          >
            {isUpdating ? '...' : '📦 Enviar Pedido'}
          </button>
        );
      case 'pronto':
        return (
          <button
            onClick={() => handleAtualizarStatus(pedido.numero_pedido, 'entregue')}
            disabled={isUpdating}
            className="bg-teal-600 text-white font-semibold rounded-xl px-4 py-2 min-h-[44px] text-sm hover:bg-teal-700 active:scale-[0.98] transition-all flex-1"
          >
            {isUpdating ? '...' : '✅ Marcar Entregue'}
          </button>
        );
      case 'entregue':
        if (!pedido.pago) {
          return (
            <button
              onClick={() => navigate(`/barraca/fechamento/${pedido.id_posto}`)}
              className="btn-secondary text-sm flex-1 min-h-[44px]"
            >
              💰 Fazer a Conta
            </button>
          );
        }
        return <span className="badge bg-green-100 text-green-800">✓ Pago</span>;
      case 'cancelado':
        return <span className="badge bg-red-100 text-red-800">✗ Cancelado</span>;
      default:
        return null;
    }
  };

  const getLeftBorderColor = (status, pago) => {
    if (pago) return 'border-l-green-500';
    switch (status) {
      case 'recebido': return 'border-l-amber-500';
      case 'em preparo': return 'border-l-blue-500';
      case 'pronto': return 'border-l-green-500';
      case 'entregue': return 'border-l-gray-400';
      case 'cancelado': return 'border-l-red-400';
      default: return 'border-l-gray-300';
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 flex flex-col items-center">
        <div className="spinner mb-3"></div>
        <p className="text-sm text-gray-500">Carregando pedidos...</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-4 pb-24">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-bold text-gray-900">Painel de Pedidos</h2>
        <button
          onClick={() => navigate('/barraca/mapa')}
          className="text-sm font-semibold text-primary hover:underline"
        >
          🗺️ Mapa
        </button>
      </div>

      {/* Filtros */}
      <div className="flex gap-2 mb-4">
        <input
          type="text"
          placeholder="🔍 Nº Posto"
          value={filtroPostoNum}
          onChange={(e) => setFiltroPostoNum(e.target.value)}
          className="input-field text-sm !min-h-[40px] !py-2 flex-1"
        />
        <input
          type="text"
          placeholder="🔍 Nº Pedido"
          value={filtroPedido}
          onChange={(e) => setFiltroPedido(e.target.value)}
          className="input-field text-sm !min-h-[40px] !py-2 flex-1"
        />
      </div>

      {/* Abas */}
      <div className="flex overflow-x-auto scrollbar-hide mb-4 -mx-4 px-4 gap-1">
        {ABAS.map((aba) => {
          const count = pedidosFiltrados.filter(aba.filterFn).length;
          return (
            <button
              key={aba.key}
              onClick={() => setAbaAtiva(aba.key)}
              className={`whitespace-nowrap px-3 py-2 rounded-xl text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                abaAtiva === aba.key
                  ? 'bg-primary text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {aba.label}
              <span className={`inline-flex items-center justify-center min-w-[20px] h-5 px-1 rounded-full text-[10px] font-bold ${
                abaAtiva === aba.key ? 'bg-white/30 text-white' : 'bg-gray-300 text-gray-700'
              }`}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Lista de Pedidos */}
      {pedidosNaAba.length === 0 ? (
        <div className="card text-center py-12">
          <p className="text-4xl mb-3">📋</p>
          <p className="text-gray-500">Nenhum pedido nesta aba.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {pedidosNaAba.map((pedido) => {
            const isInactive = pedido.status === 'entregue' || pedido.status === 'cancelado';
            return (
              <div
                key={pedido.numero_pedido}
                className={`card border-l-4 ${getLeftBorderColor(pedido.status, pedido.pago)} ${
                  isInactive && !pedido.pago ? 'bg-gray-50 opacity-80' : ''
                } ${pedido.pago ? 'bg-green-50/50' : ''}`}
              >
                {/* Header do Card */}
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <h3 className={`font-bold text-base ${isInactive ? 'text-gray-500' : 'text-gray-900'}`}>
                      Pedido #{pedido.numero_pedido}
                    </h3>
                    <p className="text-xs text-gray-500">
                      {pedido.localizacao} • {pedido.cliente} • Entrada: {pedido.horario}
                    </p>
                  </div>
                  {(pedido.status === 'recebido' || pedido.status === 'em preparo') && (
                    <CronometroChegada criadoEm={pedido.criado_em} status={pedido.status} />
                  )}
                </div>

                {/* Alerta de Contestação Ativa */}
                {pedido.motivo_contestacao && (
                  <div className="bg-amber-100/90 border border-amber-300 rounded-xl p-2.5 mb-2.5 flex items-center justify-between text-xs text-amber-900">
                    <div>
                      <span className="font-bold">⚠️ Contestação do Cliente:</span> {pedido.motivo_contestacao}
                    </div>
                    <button
                      onClick={() => abrirTratamentoContestacao(pedido)}
                      className="bg-amber-600 hover:bg-amber-700 text-white font-bold px-2.5 py-1 rounded-lg transition-all ml-2 flex-shrink-0"
                    >
                      Editar Pedido
                    </button>
                  </div>
                )}

                {/* Itens */}
                <div className="space-y-0.5 mb-2">
                  {pedido.itens.map((item, idx) => (
                    <div key={idx} className="flex justify-between text-sm">
                      <span className="text-gray-700">{item.quantidade}x {item.nome}</span>
                      <span className="text-gray-500">{formatPreco(item.subtotal || item.quantidade * item.preco_unitario)}</span>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                  <span className="font-bold text-gray-900">{formatPreco(pedido.valor_total)}</span>
                  <div className="flex gap-2">
                    {pedido.status !== 'cancelado' && pedido.status !== 'entregue' && !pedido.pago && (
                      <button
                        onClick={() => handleAtualizarStatus(pedido.numero_pedido, 'cancelado')}
                        disabled={updating === pedido.numero_pedido}
                        className="text-xs text-red-500 hover:text-red-700 font-medium"
                      >
                        Cancelar
                      </button>
                    )}
                    {renderBotaoAcao(pedido)}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal para Tratar Contestação com Edição de Quantidades (Item 2) */}
      {modalContestacao && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b mb-3">
              <h3 className="text-lg font-bold text-gray-900">
                Ajustar Pedido #{modalContestacao.numero_pedido}
              </h3>
              <button onClick={() => setModalContestacao(null)} className="text-gray-400 hover:text-gray-700 text-xl font-bold">×</button>
            </div>

            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 mb-4 text-xs text-amber-900">
              <p className="font-bold mb-0.5">Motivo relatado por {modalContestacao.cliente}:</p>
              <p className="italic">"{modalContestacao.motivo_contestacao}"</p>
            </div>

            <p className="text-xs font-bold text-gray-700 mb-2">
              Altere a quantidade de cada item (ou deixe 0 para retirar):
            </p>

            <div className="space-y-2 mb-6">
              {modalContestacao.itens.map(it => {
                const qtdAtual = quantidadesEditadas[it.id] !== undefined ? quantidadesEditadas[it.id] : it.quantidade;
                const subtotalItem = Math.round(qtdAtual * it.preco_unitario * 100) / 100;

                return (
                  <div key={it.id} className="flex items-center justify-between p-2.5 rounded-xl border border-gray-200 bg-gray-50 text-sm">
                    <div>
                      <span className={`font-semibold ${qtdAtual === 0 ? 'line-through text-red-500' : 'text-gray-900'}`}>
                        {it.nome}
                      </span>
                      <span className="text-xs text-gray-500 block">
                        Unitário: {formatPreco(it.preco_unitario)} • Subtotal: {formatPreco(subtotalItem)}
                      </span>
                    </div>

                    {/* Controles de quantidade editável */}
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => alterarQtdItemContestado(it.id, -1)}
                        className="w-8 h-8 rounded-lg bg-gray-200 hover:bg-gray-300 font-bold text-sm flex items-center justify-center"
                      >
                        −
                      </button>
                      <input
                        type="number"
                        min="0"
                        value={qtdAtual}
                        onChange={(e) => {
                          const val = Math.max(0, parseInt(e.target.value, 10) || 0);
                          setQuantidadesEditadas(prev => ({ ...prev, [it.id]: val }));
                        }}
                        className="w-12 h-8 text-center border rounded-lg font-bold text-sm bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => alterarQtdItemContestado(it.id, 1)}
                        className="w-8 h-8 rounded-lg bg-primary text-white font-bold text-sm flex items-center justify-center hover:bg-primary-dark"
                      >
                        +
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="space-y-2">
              <button
                onClick={salvarAlteracoesContestacao}
                disabled={resolvendoContestacao}
                className="btn-primary w-full text-sm font-semibold"
              >
                {resolvendoContestacao ? 'Salvando...' : 'Confirmar Ajuste no Pedido'}
              </button>
              <div className="flex gap-2">
                <button
                  onClick={handleDescartarContestacao}
                  disabled={resolvendoContestacao}
                  className="btn-secondary flex-1 text-xs"
                >
                  Manter Como Está (Fechar)
                </button>
                <button
                  onClick={() => setModalContestacao(null)}
                  className="bg-gray-200 hover:bg-gray-300 text-gray-800 rounded-xl px-4 py-2 text-xs font-semibold"
                >
                  Voltar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
