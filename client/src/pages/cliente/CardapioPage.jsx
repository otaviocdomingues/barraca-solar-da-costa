import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { getCardapio } from '../../api/api';

const CATEGORIAS = [
  { key: 'Petiscos', label: 'Petiscos', emoji: '🍤' },
  { key: 'Bebidas', label: 'Bebidas', emoji: '🍹' },
  { key: 'Refeições', label: 'Refeições', emoji: '🍽️' },
];

function formatPreco(valor) {
  return `R$ ${Number(valor).toFixed(2).replace('.', ',')}`;
}

export default function CardapioPage() {
  const navigate = useNavigate();
  const { adicionarItem, removerItem, definirQuantidade, getQuantidade, totalItens, totalPreco, posto } = useApp();

  const [cardapio, setCardapio] = useState({});
  const [categoriaAtiva, setCategoriaAtiva] = useState('Petiscos');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [imgErrors, setImgErrors] = useState({});

  useEffect(() => {
    if (!posto) {
      navigate('/');
      return;
    }
    let cancelled = false;
    setLoading(true);
    getCardapio()
      .then((data) => {
        if (!cancelled) {
          setCardapio(data);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError('Erro ao carregar o cardápio. Tente novamente.');
          setLoading(false);
        }
      });
    return () => { cancelled = true; };
  }, [posto, navigate]);

  const itensFiltrados = cardapio[categoriaAtiva] || [];
  const catEmoji = CATEGORIAS.find(c => c.key === categoriaAtiva)?.emoji || '🍽️';

  return (
    <div className="max-w-lg mx-auto flex flex-col h-[calc(100vh-60px)]">
      {/* Category Tabs */}
      <div className="sticky top-[60px] z-30 bg-white border-b border-gray-100">
        <div className="flex overflow-x-auto scrollbar-hide">
          {CATEGORIAS.map((cat) => (
            <button
              key={cat.key}
              onClick={() => setCategoriaAtiva(cat.key)}
              className={`flex-1 min-w-[100px] px-4 py-3 text-sm font-semibold whitespace-nowrap transition-colors duration-150 border-b-[3px] ${
                categoriaAtiva === cat.key
                  ? 'text-primary border-primary bg-secondary-bg'
                  : 'text-gray-500 border-transparent hover:text-gray-700'
              }`}
            >
              <span className="mr-1">{cat.emoji}</span>
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Items List */}
      <div className="flex-1 overflow-y-auto px-4 py-4 pb-40">
        {loading && (
          <div className="flex flex-col items-center justify-center py-16">
            <div className="spinner mb-3"></div>
            <p className="text-sm text-gray-500">Carregando cardápio...</p>
          </div>
        )}

        {error && (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <p className="text-4xl mb-3">😕</p>
            <p className="text-sm text-error font-medium">{error}</p>
            <button
              onClick={() => window.location.reload()}
              className="btn-secondary mt-4 text-sm"
            >
              Tentar novamente
            </button>
          </div>
        )}

        {!loading && !error && itensFiltrados.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <p className="text-4xl mb-3">{catEmoji}</p>
            <p className="text-sm text-gray-500">Nenhum item nesta categoria ainda.</p>
          </div>
        )}

        <div className="space-y-3">
          {itensFiltrados.map((item) => {
            const qty = getQuantidade(item.id_item);
            const itemForCart = {
              id: item.id_item,
              id_item: item.id_item,
              nome: item.nome,
              descricao: item.descricao_curta,
              preco: item.preco_unitario,
              foto_url: item.foto_url,
              categoria: categoriaAtiva,
            };

            const svgUrl = item.foto_url;

            return (
              <div
                key={item.id_item}
                className={`card flex gap-3 transition-all duration-200 ${
                  qty > 0 ? 'border-primary border-2 bg-secondary-bg' : ''
                }`}
              >
                {/* Image */}
                <div className="w-24 h-24 rounded-xl overflow-hidden flex-shrink-0 bg-gray-100 border border-gray-200">
                  {svgUrl && !imgErrors[item.id_item] ? (
                    <img
                      src={svgUrl}
                      alt={item.nome}
                      className="w-full h-full object-cover"
                      onError={() => setImgErrors(prev => ({ ...prev, [item.id_item]: true }))}
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-green-100 to-emerald-50 flex items-center justify-center text-3xl">
                      {catEmoji}
                    </div>
                  )}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <h3 className="font-bold text-gray-900 text-base leading-tight truncate">
                    {item.nome}
                  </h3>
                  <p className="text-gray-500 text-xs mt-0.5 line-clamp-2">
                    {item.descricao_curta || 'Delícia da casa'}
                  </p>
                  <p className="text-primary font-bold text-base mt-1">
                    {formatPreco(item.preco_unitario)}
                  </p>

                  {/* Quantity selector com input numérico editável (Item 2) */}
                  <div className="flex items-center gap-1.5 mt-2">
                    <button
                      onClick={() => removerItem(item.id_item)}
                      disabled={qty === 0}
                      className="w-10 h-10 rounded-xl bg-gray-100 text-gray-700 font-bold text-lg flex items-center justify-center
                                 hover:bg-gray-200 active:scale-95 transition-all
                                 disabled:opacity-30 disabled:cursor-not-allowed"
                      aria-label={`Remover ${item.nome}`}
                    >
                      −
                    </button>
                    <input
                      type="number"
                      inputMode="numeric"
                      min="0"
                      max="99"
                      value={qty === 0 ? '' : qty}
                      placeholder="0"
                      onChange={(e) => {
                        const val = e.target.value === '' ? 0 : parseInt(e.target.value, 10);
                        if (!isNaN(val)) {
                          definirQuantidade(itemForCart, val);
                        }
                      }}
                      className="w-12 h-10 text-center font-bold text-base border-2 rounded-xl focus:outline-none focus:border-primary transition-colors bg-white text-gray-900"
                    />
                    <button
                      onClick={() => adicionarItem(itemForCart)}
                      className="w-10 h-10 rounded-xl bg-primary text-white font-bold text-lg flex items-center justify-center
                                 hover:bg-primary-dark active:scale-95 transition-all"
                      aria-label={`Adicionar ${item.nome}`}
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Sticky Bar */}
      <div className="fixed bottom-[64px] left-0 right-0 z-30 bg-white border-t border-gray-200 shadow-[0_-4px_12px_rgba(0,0,0,0.08)]">
        <div className="max-w-lg mx-auto px-4 py-3">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-gray-500">
              {totalItens} {totalItens === 1 ? 'item' : 'itens'} no pedido
            </span>
            <span className="text-lg font-bold text-gray-900">{formatPreco(totalPreco)}</span>
          </div>
          <button
            onClick={() => navigate('/resumo')}
            disabled={totalItens < 1}
            className="btn-primary w-full min-h-[56px] text-base"
          >
            Resumo do pedido
          </button>
        </div>
      </div>
    </div>
  );
}
