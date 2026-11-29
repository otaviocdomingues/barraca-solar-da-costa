import React, { useState } from 'react';
import { rawGetPedido } from '../../api/api';

export default function TesteApiPage() {
  const [numero, setNumero] = useState('1001');
  const [resultado, setResultado] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleConsultar = async (e) => {
    e?.preventDefault();
    if (!numero.trim()) return;

    setLoading(true);
    try {
      const res = await rawGetPedido(numero.trim());
      setResultado(res);
    } catch (err) {
      setResultado({
        status: 500,
        data: { erro: 'Erro de conexão', mensagem: err.message },
        elapsed: 0,
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-6 pb-28">
      <div className="card mb-6">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-2xl">🔧</span>
          <h2 className="text-xl font-bold text-gray-900">Teste da API REST</h2>
        </div>
        <p className="text-xs text-gray-500 mb-4">
          Dispara requisições diretas para a rota canônica <code className="bg-gray-100 px-1 py-0.5 rounded text-primary font-mono">GET /api/pedido/:numero</code> conforme RF-12 e RF-13.
        </p>

        <form onSubmit={handleConsultar} className="space-y-3">
          <div>
            <label htmlFor="inputNumero" className="block text-xs font-bold text-gray-700 mb-1">
              Número do Pedido
            </label>
            <div className="flex gap-2">
              <input
                id="inputNumero"
                type="number"
                inputMode="numeric"
                value={numero}
                onChange={(e) => setNumero(e.target.value)}
                placeholder="Ex: 1001 ou 9999"
                className="input-field !py-2 !min-h-[44px] flex-1"
              />
              <button
                type="submit"
                disabled={loading || !numero.trim()}
                className="btn-primary !min-h-[44px] !px-4 text-sm"
              >
                {loading ? 'Consultando...' : 'GET'}
              </button>
            </div>
          </div>

          <div className="flex gap-2 text-xs text-gray-500 pt-1">
            <span>Atalhos de teste:</span>
            <button
              type="button"
              onClick={() => { setNumero('1001'); }}
              className="text-primary underline font-medium hover:text-primary-dark"
            >
              #1001 (Existente)
            </button>
            <span>•</span>
            <button
              type="button"
              onClick={() => { setNumero('9999'); }}
              className="text-primary underline font-medium hover:text-primary-dark"
            >
              #9999 (Inexistente / 404)
            </button>
          </div>
        </form>
      </div>

      {resultado && (
        <div className="card bg-gray-900 text-gray-100 border-gray-800">
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-gray-800 text-xs">
            <div className="flex items-center gap-2">
              <span className="text-gray-400 font-mono">HTTP STATUS:</span>
              <span
                className={`px-2 py-0.5 rounded font-bold font-mono text-xs ${
                  resultado.status === 200
                    ? 'bg-green-500/20 text-green-400 border border-green-500/30'
                    : 'bg-red-500/20 text-red-400 border border-red-500/30'
                }`}
              >
                {resultado.status} {resultado.status === 200 ? 'OK' : 'NOT FOUND'}
              </span>
            </div>
            <span className="text-gray-400 font-mono text-[11px]">
              ⏱️ {resultado.elapsed} ms
            </span>
          </div>

          <p className="text-[11px] font-mono text-gray-400 mb-1.5">
            Endpoint: GET /api/pedido/{numero}
          </p>

          <pre className="text-xs font-mono bg-black/50 p-3 rounded-xl overflow-x-auto text-emerald-300 max-h-96">
            {JSON.stringify(resultado.data, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}
