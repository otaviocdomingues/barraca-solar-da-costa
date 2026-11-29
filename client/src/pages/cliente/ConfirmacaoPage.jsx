import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { getPedido } from '../../api/api';

export default function ConfirmacaoPage() {
  const navigate = useNavigate();
  const { numeroPedido } = useParams();
  const { posto } = useApp();
  const [pedido, setPedido] = useState(null);

  useEffect(() => {
    if (numeroPedido) {
      getPedido(numeroPedido)
        .then(setPedido)
        .catch(() => {});
    }
  }, [numeroPedido]);

  const localizacao = pedido
    ? pedido.localizacao
    : posto
    ? `${posto.tipo === 'cadeira' ? 'Cadeira' : 'Guarda-sol'} ${String(posto.numero).padStart(2, '0')}`
    : '';

  return (
    <div className="max-w-lg mx-auto px-4 py-6">
      <div className="card text-center py-8">
        {/* Success icon */}
        <div className="w-24 h-24 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
          <svg className="w-14 h-14 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>

        <h1 className="text-2xl font-bold text-gray-900 mb-2">
          Pedido #{numeroPedido} confirmado!
        </h1>

        <p className="text-gray-600 text-base mb-1">
          {localizacao ? (
            <>na <span className="font-semibold text-primary">{localizacao}</span></>
          ) : null}
        </p>

        <p className="text-gray-500 text-sm mb-6">
          Seu pedido foi enviado para a cozinha! 🍳
        </p>

        {/* Estimated time */}
        <div className="bg-secondary-bg rounded-xl px-4 py-4 mb-6 inline-block">
          <div className="flex items-center justify-center gap-2">
            <svg className="w-5 h-5 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span className="text-primary font-bold text-lg">Tempo estimado: ~15 minutos</span>
          </div>
        </div>

        {/* Actions */}
        <div className="space-y-3">
          <button
            onClick={() => navigate('/acompanhamento')}
            className="btn-primary w-full min-h-[56px] text-base"
          >
            📋 Acompanhar Pedido
          </button>
          <button
            onClick={() => navigate('/cardapio')}
            className="btn-secondary w-full text-base"
          >
            ➕ Fazer Novo Pedido
          </button>
        </div>
      </div>
    </div>
  );
}
