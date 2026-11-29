import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { getPostos, registrarClientePosto } from '../../api/api';

export default function IdentificacaoPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { setPosto, setNomeCliente, limparCarrinho } = useApp();

  const tipoParam = searchParams.get('tipo');
  const numeroParam = searchParams.get('numero');
  const isQrCode = tipoParam && numeroParam;

  const [tipo, setTipo] = useState(tipoParam || '');
  const [numero, setNumero] = useState(numeroParam || '');
  const [nome, setNome] = useState('');
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  // Posições padrão de fallback (Cadeiras 1 a 20, Guarda-sóis 21 a 30)
  const postosPadrao = Array.from({ length: 30 }, (_, i) => {
    const id = i + 1;
    return {
      id_posto: id,
      tipo: id <= 20 ? 'cadeira' : 'guarda-sol',
      numero: id,
      status_ocupacao: 'livre',
      qtd_clientes: 0
    };
  });

  const [postos, setPostos] = useState(postosPadrao);

  // Modais de validação
  const [modalInvalido, setModalInvalido] = useState(null); // Item 2: número não existe / inválido
  const [postoOcupadoAviso, setPostoOcupadoAviso] = useState(null); // Local existe mas já tem clientes

  useEffect(() => {
    if (tipoParam) setTipo(tipoParam);
    if (numeroParam) setNumero(numeroParam);
  }, [tipoParam, numeroParam]);

  useEffect(() => {
    getPostos()
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setPostos(data);
        }
      })
      .catch(() => {});
  }, []);

  // Item 2: Regras estritas de numeração
  // Cadeiras: 1 a 20 | Guarda-sóis: 21 a 30
  const minNumero = tipo === 'cadeira' ? 1 : tipo === 'guarda-sol' ? 21 : 1;
  const maxNumero = tipo === 'cadeira' ? 20 : tipo === 'guarda-sol' ? 30 : 30;

  const validate = () => {
    const newErrors = {};
    if (!tipo) newErrors.tipo = 'Selecione o tipo do posto';
    if (!numero) {
      newErrors.numero = 'Informe o número da posição';
    } else {
      const num = parseInt(numero, 10);
      if (tipo === 'cadeira' && (num < 1 || num > 20)) {
        newErrors.numero = 'Cadeiras são numeradas de 1 a 20';
      } else if (tipo === 'guarda-sol' && (num < 21 || num > 30)) {
        newErrors.numero = 'Guarda-sóis são numerados de 21 a 30';
      }
    }
    if (!nome || nome.trim().length < 2) {
      newErrors.nome = 'Nome deve ter ao menos 2 caracteres';
    }
    return newErrors;
  };

  const numVal = parseInt(numero, 10);
  const isValid = tipo && numero && !isNaN(numVal) &&
    ((tipo === 'cadeira' && numVal >= 1 && numVal <= 20) ||
     (tipo === 'guarda-sol' && numVal >= 21 && numVal <= 30)) &&
    nome.trim().length >= 2;

  const concluirIdentificacao = async (postoFinal) => {
    try {
      await registrarClientePosto(postoFinal.id_posto, nome.trim());
    } catch (e) {}

    setPosto({
      id_posto: postoFinal.id_posto,
      tipo: postoFinal.tipo,
      numero: postoFinal.numero,
    });
    setNomeCliente(nome.trim());
    limparCarrinho();
    navigate('/cardapio');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setTouched({ tipo: true, numero: true, nome: true });
      return;
    }

    const numInt = parseInt(numero, 10);

    // Validação estrita se o posto existe no sistema (Item 2)
    const postoEncontrado = postos.find(
      (p) => p.tipo === tipo && p.numero === numInt
    );

    if (!postoEncontrado) {
      // Posição inválida / inexistente: NÃO permite seguir em hipótese alguma!
      setModalInvalido({
        mensagem: tipo === 'cadeira'
          ? `A Cadeira ${numero} não existe na Barraca Solar da Costa. As cadeiras disponíveis vão do número 1 ao 20.`
          : `O Guarda-sol ${numero} não existe na Barraca Solar da Costa. Os guarda-sóis disponíveis vão do número 21 ao 30.`
      });
      return;
    }

    // Se o posto existe, verifica se já tem clientes cadastrados (tratamento de ocupação)
    if (postoEncontrado.status_ocupacao === 'ocupado' && postoEncontrado.qtd_clientes > 0) {
      setPostoOcupadoAviso(postoEncontrado);
      return;
    }

    concluirIdentificacao(postoEncontrado);
  };

  const handleBlur = (field) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    setErrors(validate());
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-6">
      {/* Pop-up de Posição Inválida / Inexistente (Item 2 - NÃO permite seguir) */}
      {modalInvalido && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl text-center border-2 border-red-500 animate-in fade-in zoom-in duration-150">
            <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-3">
              <span className="text-3xl">🚫</span>
            </div>
            <h3 className="text-lg font-bold text-gray-900 mb-2">Posição Indisponível / Inválida</h3>
            <p className="text-sm text-gray-600 mb-6 leading-relaxed">
              {modalInvalido.mensagem}
            </p>
            <button
              type="button"
              onClick={() => setModalInvalido(null)}
              className="btn-danger w-full text-sm font-bold !bg-red-600 !text-white hover:!bg-red-700"
            >
              Voltar e Digitar Número Válido
            </button>
          </div>
        </div>
      )}

      {/* Pop-up de Posição Válida porém já Ocupada (Permite entrar no mesmo grupo) */}
      {postoOcupadoAviso && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl text-center">
            <div className="w-16 h-16 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-3">
              <span className="text-3xl">👥</span>
            </div>
            <h3 className="text-lg font-bold text-gray-900 mb-1">
              {postoOcupadoAviso.tipo === 'cadeira' ? 'Cadeira' : 'Guarda-sol'} {postoOcupadoAviso.numero} já em uso!
            </h3>
            <p className="text-sm text-gray-600 mb-6 leading-relaxed">
              Já há clientes cadastrados nesta posição ({postoOcupadoAviso.qtd_clientes} pessoa{postoOcupadoAviso.qtd_clientes > 1 ? 's' : ''}). Vocês estão juntos no mesmo grupo?
            </p>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  const p = postoOcupadoAviso;
                  setPostoOcupadoAviso(null);
                  concluirIdentificacao(p);
                }}
                className="btn-primary w-full text-sm font-semibold"
              >
                Sim, juntar-se ao grupo
              </button>
              <button
                type="button"
                onClick={() => setPostoOcupadoAviso(null)}
                className="btn-secondary w-full text-sm"
              >
                Não, escolher outra posição
              </button>
            </div>
          </div>
        </div>
      )}

      {/* QR Code Section */}
      <div className="card mb-6">
        <div className="flex flex-col items-center text-center py-4">
          <div className="w-20 h-20 bg-secondary-bg rounded-2xl flex items-center justify-center mb-4">
            <svg className="w-10 h-10 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 4.875c0-.621.504-1.125 1.125-1.125h4.5c.621 0 1.125.504 1.125 1.125v4.5c0 .621-.504 1.125-1.125 1.125h-4.5A1.125 1.125 0 013.75 9.375v-4.5zM3.75 14.625c0-.621.504-1.125 1.125-1.125h4.5c.621 0 1.125.504 1.125 1.125v4.5c0 .621-.504 1.125-1.125 1.125h-4.5a1.125 1.125 0 01-1.125-1.125v-4.5zM13.5 4.875c0-.621.504-1.125 1.125-1.125h4.5c.621 0 1.125.504 1.125 1.125v4.5c0 .621-.504 1.125-1.125 1.125h-4.5A1.125 1.125 0 0113.5 9.375v-4.5z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 6.75h.75v.75h-.75v-.75zM6.75 16.5h.75v.75h-.75v-.75zM16.5 6.75h.75v.75H16.5v-.75zM13.5 13.5h.75v.75h-.75v-.75zM13.5 19.5h.75v.75h-.75v-.75zM19.5 13.5h.75v.75h-.75v-.75zM19.5 19.5h.75v.75h-.75v-.75zM16.5 16.5h.75v.75H16.5v-.75z" />
            </svg>
          </div>
          <h2 className="text-lg font-bold text-gray-900 mb-2">Escaneie o QR Code</h2>
          <p className="text-sm text-gray-500 leading-relaxed">
            Aponte a câmera do celular para o QR Code fixado na sua cadeira ou guarda-sol para preencher automaticamente.
          </p>
          {isQrCode && (
            <div className="mt-4 bg-secondary-bg border border-green-200 rounded-xl px-4 py-3 w-full">
              <p className="text-sm font-semibold text-primary flex items-center justify-center gap-2">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                QR Code detectado! {tipo === 'cadeira' ? 'Cadeira' : 'Guarda-sol'} {numero}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Manual Entry Section */}
      <div className="card">
        <h2 className="text-lg font-bold text-gray-900 mb-1">Identificação</h2>
        <p className="text-sm text-gray-500 mb-5">Preencha seus dados para fazer o pedido</p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="tipo" className="block text-sm font-semibold text-gray-700 mb-1.5">
              Tipo de posição
            </label>
            <select
              id="tipo"
              value={tipo}
              onChange={(e) => {
                setTipo(e.target.value);
                setNumero('');
              }}
              onBlur={() => handleBlur('tipo')}
              disabled={isQrCode}
              className={`input-field ${touched.tipo && errors.tipo ? 'border-error' : ''} ${isQrCode ? 'bg-gray-100 text-gray-500' : ''}`}
            >
              <option value="">Selecione...</option>
              <option value="cadeira">🪑 Cadeira (nº 1 a 20)</option>
              <option value="guarda-sol">⛱️ Guarda-sol (nº 21 a 30)</option>
            </select>
            {touched.tipo && errors.tipo && (
              <p className="mt-1 text-xs text-error font-medium">{errors.tipo}</p>
            )}
          </div>

          <div>
            <label htmlFor="numero" className="block text-sm font-semibold text-gray-700 mb-1.5">
              Número da posição {tipo === 'cadeira' ? '(1 a 20)' : tipo === 'guarda-sol' ? '(21 a 30)' : ''}
            </label>
            <input
              id="numero"
              type="number"
              inputMode="numeric"
              min={minNumero}
              max={maxNumero}
              value={numero}
              onChange={(e) => setNumero(e.target.value)}
              onBlur={() => handleBlur('numero')}
              disabled={isQrCode}
              placeholder={tipo === 'cadeira' ? 'Ex: 14' : tipo === 'guarda-sol' ? 'Ex: 25' : 'Selecione o tipo primeiro'}
              className={`input-field ${touched.numero && errors.numero ? 'border-error' : ''} ${isQrCode ? 'bg-gray-100 text-gray-500' : ''}`}
            />
            {touched.numero && errors.numero && (
              <p className="mt-1 text-xs text-error font-medium">{errors.numero}</p>
            )}
          </div>

          <div>
            <label htmlFor="nome" className="block text-sm font-semibold text-gray-700 mb-1.5">
              Seu nome
            </label>
            <input
              id="nome"
              type="text"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              onBlur={() => handleBlur('nome')}
              placeholder="Como vamos te chamar?"
              className={`input-field ${touched.nome && errors.nome ? 'border-error' : ''}`}
            />
            {touched.nome && errors.nome && (
              <p className="mt-1 text-xs text-error font-medium">{errors.nome}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={!isValid}
            className="btn-primary w-full text-base min-h-[56px] mt-2"
          >
            Ir para o Cardápio
          </button>
        </form>
      </div>

      <p className="text-center text-xs text-gray-400 mt-6">
        Barraca Solar da Costa © {new Date().getFullYear()}
      </p>
    </div>
  );
}
