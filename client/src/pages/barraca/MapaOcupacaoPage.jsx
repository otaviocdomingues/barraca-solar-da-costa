import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { getPostos, reservarPosto, connectSSE } from '../../api/api';

export default function MapaOcupacaoPage() {
  const navigate = useNavigate();
  const [postos, setPostos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [reservando, setReservando] = useState(null);

  const carregarPostos = useCallback(async () => {
    try {
      const data = await getPostos();
      setPostos(data);
    } catch {
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    carregarPostos();
  }, [carregarPostos]);

  useEffect(() => {
    const es = connectSSE(() => carregarPostos());
    return () => es.close();
  }, [carregarPostos]);

  const handleReservar = async (idPosto) => {
    setReservando(idPosto);
    try {
      await reservarPosto(idPosto);
      carregarPostos();
    } catch (err) {
      alert(err.data?.mensagem || 'Erro ao reservar posto.');
    } finally {
      setReservando(null);
    }
  };

  const cadeiras = postos.filter((p) => p.tipo === 'cadeira');
  const guardaSois = postos.filter((p) => p.tipo === 'guarda-sol');

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 flex flex-col items-center">
        <div className="spinner mb-3"></div>
        <p className="text-sm text-gray-500">Carregando mapa...</p>
      </div>
    );
  }

  const renderPosto = (posto) => {
    const isOcupado = posto.status_ocupacao === 'ocupado';
    const icon = posto.tipo === 'cadeira' ? '🪑' : '⛱️';

    return (
      <div
        key={posto.id_posto}
        className={`rounded-xl p-3 text-center transition-all ${
          isOcupado
            ? 'bg-red-500 text-white shadow-lg shadow-red-200'
            : 'bg-green-500 text-white shadow-lg shadow-green-200'
        }`}
      >
        <span className="text-2xl block">{icon}</span>
        <p className="text-xs font-bold mt-1 uppercase tracking-wide">
          {posto.tipo === 'cadeira' ? 'Cadeira' : 'G-Sol'} {posto.numero}
        </p>

        {isOcupado ? (
          <>
            <span className="inline-flex items-center justify-center bg-white/20 rounded-full px-2 py-0.5 text-[10px] font-bold mt-1">
              👥 {posto.qtd_clientes} {posto.qtd_clientes === 0 ? '(Reservado)' : ''}
            </span>
            <button
              onClick={() => navigate(`/barraca/fechamento/${posto.id_posto}`)}
              className="mt-2 w-full bg-white text-red-600 text-[10px] font-bold rounded-lg py-1.5 hover:bg-red-50 transition-colors"
            >
              Fazer a Conta
            </button>
          </>
        ) : (
          <>
            <p className="text-[10px] mt-1 opacity-80 font-medium">Livre</p>
            <button
              onClick={() => handleReservar(posto.id_posto)}
              disabled={reservando === posto.id_posto}
              className="mt-2 w-full bg-white text-green-700 text-[10px] font-bold rounded-lg py-1.5 hover:bg-green-50 transition-colors disabled:opacity-50"
            >
              {reservando === posto.id_posto ? '...' : 'Reservar'}
            </button>
          </>
        )}
      </div>
    );
  };

  const countOcupadas = postos.filter(p => p.status_ocupacao === 'ocupado').length;
  const countLivres = postos.filter(p => p.status_ocupacao === 'livre').length;

  return (
    <div className="max-w-4xl mx-auto px-4 py-4 pb-24">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-bold text-gray-900">Mapa de Ocupação</h2>
        <button
          onClick={() => navigate('/barraca')}
          className="text-sm font-semibold text-primary hover:underline"
        >
          📋 Painel
        </button>
      </div>

      <div className="flex gap-4 mb-4 text-sm">
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-green-500 inline-block"></span>
          Livres ({countLivres})
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-red-500 inline-block"></span>
          Ocupados ({countOcupadas})
        </span>
      </div>

      {/* Cadeiras: 1 a 20 */}
      <div className="mb-6">
        <h3 className="text-base font-bold text-gray-900 mb-3 flex items-center gap-2">
          🪑 Cadeiras
          <span className="text-xs font-normal text-gray-500">(Nº 1 ao 20)</span>
        </h3>
        <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
          {cadeiras.map(renderPosto)}
        </div>
      </div>

      {/* Guarda-sóis: 21 a 30 */}
      <div>
        <h3 className="text-base font-bold text-gray-900 mb-3 flex items-center gap-2">
          ⛱️ Guarda-sóis
          <span className="text-xs font-normal text-gray-500">(Nº 21 ao 30)</span>
        </h3>
        <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
          {guardaSois.map(renderPosto)}
        </div>
      </div>
    </div>
  );
}
