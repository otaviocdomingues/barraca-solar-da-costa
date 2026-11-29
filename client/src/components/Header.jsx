import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { getClientesAtivos, connectSSE } from '../api/api';

export default function Header() {
  const { posto, nomeCliente, setPosto, setNomeCliente, limparCarrinho } = useApp();
  const location = useLocation();
  const navigate = useNavigate();

  const isBarraca = location.pathname.startsWith('/barraca');
  const isTesteApi = location.pathname.startsWith('/teste-api');

  // Controle do seletor/simulador de clientes simultâneos
  const [clientesAtivos, setClientesAtivos] = useState([]);
  const [menuAberto, setMenuAberto] = useState(false);
  const dropdownRef = useRef(null);

  const carregarClientesAtivos = async () => {
    try {
      const lista = await getClientesAtivos();
      setClientesAtivos(lista);
    } catch {}
  };

  useEffect(() => {
    carregarClientesAtivos();
  }, []);

  useEffect(() => {
    const es = connectSSE(() => {
      carregarClientesAtivos();
    });
    return () => es.close();
  }, []);

  // Fechar dropdown se clicar fora
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setMenuAberto(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const trocarCliente = (item) => {
    setPosto({
      id_posto: item.id_posto,
      tipo: item.tipo,
      numero: item.numero,
    });
    setNomeCliente(item.nome_cliente);
    limparCarrinho();
    setMenuAberto(false);
    // Redireciona para acompanhamento daquele cliente
    navigate('/acompanhamento');
  };

  const novoAtendimento = () => {
    setPosto(null);
    setNomeCliente('');
    limparCarrinho();
    setMenuAberto(false);
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-gray-100 shadow-sm">
      <div className="max-w-lg mx-auto px-4 py-2.5 flex items-center justify-between">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-2xl flex-shrink-0" role="img" aria-label="praia">🏖️</span>
          <div className="min-w-0">
            <h1 className="text-base font-bold text-primary truncate leading-tight">
              {isBarraca ? 'Painel da Barraca' : isTesteApi ? 'Diagnóstico API' : 'Barraca Solar da Costa'}
            </h1>
            {posto && nomeCliente && !isBarraca && (
              <p className="text-xs text-gray-500 truncate flex items-center gap-1">
                <span className="font-semibold text-gray-700">
                  {posto.tipo === 'cadeira' ? 'Cadeira' : 'G-Sol'} {posto.numero}
                </span>
                <span>•</span>
                <span className="truncate">{nomeCliente}</span>
              </p>
            )}
            {isBarraca && (
              <p className="text-[11px] text-gray-400">Gestão operacional da praia</p>
            )}
          </div>
        </div>

        {/* Simulador de Múltiplos Atendimentos Simultâneos */}
        {!isBarraca && (
          <div className="relative" ref={dropdownRef}>
            <button
              onClick={() => {
                carregarClientesAtivos();
                setMenuAberto(!menuAberto);
              }}
              className="flex items-center gap-1.5 bg-secondary-bg hover:bg-emerald-100/70 border border-emerald-300 text-primary font-bold text-xs px-2.5 py-1.5 rounded-xl transition-all shadow-sm"
              title="Alternar entre clientes em atendimento simultâneo"
            >
              <span>👥</span>
              <span className="hidden sm:inline">Alternar</span>
              <span className="bg-primary text-white text-[10px] w-4 h-4 rounded-full flex items-center justify-center font-bold">
                {clientesAtivos.length}
              </span>
              <span className="text-[10px]">▼</span>
            </button>

            {menuAberto && (
              <div className="absolute right-0 mt-2 w-64 bg-white rounded-2xl shadow-2xl border border-gray-200 py-2 z-50 animate-in fade-in zoom-in duration-150">
                <div className="px-3 py-1.5 border-b border-gray-100 flex justify-between items-center">
                  <span className="text-xs font-bold text-gray-800">Clientes Ativos</span>
                  <span className="text-[10px] text-gray-400">Simulador</span>
                </div>

                <div className="max-h-60 overflow-y-auto py-1">
                  {clientesAtivos.length === 0 ? (
                    <p className="text-xs text-gray-400 py-3 text-center px-2">
                      Nenhum outro cliente ativo no momento.
                    </p>
                  ) : (
                    clientesAtivos.map((item, idx) => {
                      const isAtual = posto && posto.id_posto === item.id_posto && nomeCliente.toLowerCase() === item.nome_cliente.toLowerCase();

                      return (
                        <button
                          key={`${item.id_posto}_${item.nome_cliente}_${idx}`}
                          onClick={() => trocarCliente(item)}
                          className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between hover:bg-gray-50 transition-colors ${
                            isAtual ? 'bg-secondary-bg font-bold text-primary' : 'text-gray-700'
                          }`}
                        >
                          <div className="min-w-0 pr-2">
                            <p className="truncate font-semibold">
                              {item.tipo === 'cadeira' ? '🪑 Cadeira' : '⛱️ G-Sol'} {item.numero}
                            </p>
                            <p className="text-[11px] text-gray-500 truncate">{item.nome_cliente}</p>
                          </div>
                          <div className="text-right flex-shrink-0">
                            {isAtual ? (
                              <span className="text-[10px] bg-primary text-white px-1.5 py-0.5 rounded-full font-bold">
                                Ativo
                              </span>
                            ) : (
                              <span className="text-[10px] text-gray-400">
                                {item.pedidos_abertos} ped.
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>

                <div className="pt-1.5 border-t border-gray-100 px-2">
                  <button
                    onClick={novoAtendimento}
                    className="w-full text-center bg-gray-100 hover:bg-gray-200 text-gray-800 font-semibold text-xs py-1.5 rounded-xl transition-all flex items-center justify-center gap-1"
                  >
                    <span>➕</span>
                    <span>Novo Atendimento (Outra mesa)</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
