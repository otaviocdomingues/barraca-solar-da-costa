import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { criarPedido } from '../../api/api';

function formatPreco(valor) {
  return `R$ ${Number(valor).toFixed(2).replace('.', ',')}`;
}

export default function ResumoPage() {
  const navigate = useNavigate();
  const { carrinho, totalItens, totalPreco, posto, nomeCliente, limparCarrinho } = useApp();
  const [loading, setLoading] = useState(false);
  const [modalDuplicado, setModalDuplicado] = useState(null);

  if (!posto || !nomeCliente) {
    navigate('/');
    return null;
  }

  if (carrinho.length === 0) {
    navigate('/cardapio');
    return null;
  }

  const tipoFormatado = posto.tipo === 'cadeira' ? 'Cadeira' : 'Guarda-sol';

  const enviarPedido = async (forcar = false) => {
    setLoading(true);
    try {
      const payload = {
        id_posto: posto.id_posto,
        nome_cliente: nomeCliente,
        itens: carrinho.map((item) => ({
          id_item: item.id_item || item.id,
          quantidade: item.quantidade,
        })),
        forcar: !!forcar
      };

      const result = await criarPedido(payload);
      limparCarrinho();
      setModalDuplicado(null);
      navigate(`/confirmacao/${result.numero_pedido}`);
    } catch (err) {
      if (err.status === 429 && err.data?.pode_prosseguir) {
        setModalDuplicado(err.data.mensagem);
      } else {
        alert(err.data?.mensagem || 'Erro ao enviar pedido. Tente novamente.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-6 pb-40">
      <div className="card mb-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-secondary-bg rounded-xl flex items-center justify-center text-2xl">
            {posto.tipo === 'cadeira' ? '🪑' : '⛱️'}
          </div>
          <div>
            <p className="font-bold text-gray-900">{tipoFormatado} {String(posto.numero).padStart(2, '0')}</p>
            <p className="text-sm text-gray-500">Cliente: {nomeCliente}</p>
          </div>
        </div>
      </div>

      <div className="card mb-4">
        <h2 className="text-lg font-bold text-gray-900 mb-4">Resumo do Pedido</h2>
        <div className="space-y-3">
          {carrinho.map((item) => (
            <div key={item.id || item.id_item} className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0">
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-gray-900 truncate">{item.nome}</p>
                <p className="text-sm text-gray-500">
                  {item.quantidade}x {formatPreco(item.preco)}
                </p>
              </div>
              <p className="font-bold text-gray-900 ml-3">
                {formatPreco(item.quantidade * item.preco)}
              </p>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between pt-4 mt-4 border-t-2 border-primary/20">
          <span className="text-lg font-bold text-gray-900">Total</span>
          <span className="text-xl font-bold text-primary">{formatPreco(totalPreco)}</span>
        </div>
        <p className="text-xs text-gray-400 mt-1 text-right">{totalItens} {totalItens === 1 ? 'item' : 'itens'}</p>
      </div>

      {/* Pop-up de Aviso de Pedido Duplicado com Opção de Prosseguir (Item 1) */}
      {modalDuplicado && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl text-center">
            <div className="w-16 h-16 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <span className="text-3xl">⏱️</span>
            </div>
            <h3 className="text-lg font-bold text-gray-900 mb-2">Pedido Recente Detectado</h3>
            <p className="text-sm text-gray-600 mb-6">{modalDuplicado}</p>
            <div className="space-y-2">
              <button
                onClick={() => enviarPedido(true)}
                disabled={loading}
                className="btn-primary w-full text-sm font-semibold"
              >
                {loading ? 'Enviando...' : 'Sim, quero pedir novamente'}
              </button>
              <button
                onClick={() => setModalDuplicado(null)}
                className="btn-secondary w-full text-sm"
              >
                Voltar e conferir
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom buttons */}
      <div className="fixed bottom-[64px] left-0 right-0 z-30 bg-white border-t border-gray-200 shadow-[0_-4px_12px_rgba(0,0,0,0.08)]">
        <div className="max-w-lg mx-auto px-4 py-3 flex gap-3">
          <button
            onClick={() => navigate('/cardapio')}
            className="btn-secondary flex-1 text-sm"
          >
            Voltar
          </button>
          <button
            onClick={() => enviarPedido(false)}
            disabled={loading}
            className="btn-primary flex-1 min-h-[56px] text-base"
          >
            {loading ? 'Enviando...' : 'Confirmar Pedido'}
          </button>
        </div>
      </div>
    </div>
  );
}
