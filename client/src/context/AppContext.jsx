import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [posto, setPosto] = useState(() => {
    try {
      const saved = localStorage.getItem('barraca_posto');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [nomeCliente, setNomeCliente] = useState(() => {
    try {
      return localStorage.getItem('barraca_nomeCliente') || '';
    } catch {
      return '';
    }
  });

  const [carrinho, setCarrinho] = useState(() => {
    try {
      const saved = localStorage.getItem('barraca_carrinho');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [pedidos, setPedidos] = useState([]);

  // Persistir posto no localStorage
  useEffect(() => {
    try {
      if (posto) {
        localStorage.setItem('barraca_posto', JSON.stringify(posto));
      } else {
        localStorage.removeItem('barraca_posto');
      }
    } catch {}
  }, [posto]);

  // Persistir nomeCliente no localStorage
  useEffect(() => {
    try {
      if (nomeCliente) {
        localStorage.setItem('barraca_nomeCliente', nomeCliente);
      } else {
        localStorage.removeItem('barraca_nomeCliente');
      }
    } catch {}
  }, [nomeCliente]);

  // Persistir carrinho no localStorage
  useEffect(() => {
    try {
      localStorage.setItem('barraca_carrinho', JSON.stringify(carrinho));
    } catch {}
  }, [carrinho]);

  const adicionarItem = useCallback((item) => {
    setCarrinho((prev) => {
      const idx = prev.findIndex((i) => (i.id_item || i.id) === (item.id_item || item.id));
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = { ...updated[idx], quantidade: updated[idx].quantidade + 1 };
        return updated;
      }
      return [...prev, { ...item, quantidade: 1 }];
    });
  }, []);

  const removerItem = useCallback((itemId) => {
    setCarrinho((prev) => {
      const idx = prev.findIndex((i) => (i.id_item || i.id) === itemId);
      if (idx < 0) return prev;
      if (prev[idx].quantidade <= 1) {
        return prev.filter((i) => (i.id_item || i.id) !== itemId);
      }
      const updated = [...prev];
      updated[idx] = { ...updated[idx], quantidade: updated[idx].quantidade - 1 };
      return updated;
    });
  }, []);

  const definirQuantidade = useCallback((item, quantidade) => {
    const qtdNum = Math.max(0, parseInt(quantidade) || 0);
    setCarrinho((prev) => {
      const idBuscado = item.id_item || item.id;
      const idx = prev.findIndex((i) => (i.id_item || i.id) === idBuscado);
      if (qtdNum === 0) {
        return prev.filter((i) => (i.id_item || i.id) !== idBuscado);
      }
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = { ...updated[idx], quantidade: qtdNum };
        return updated;
      }
      return [...prev, { ...item, quantidade: qtdNum }];
    });
  }, []);

  const limparCarrinho = useCallback(() => {
    setCarrinho([]);
  }, []);

  const getQuantidade = useCallback(
    (itemId) => {
      const item = carrinho.find((i) => (i.id_item || i.id) === itemId);
      return item ? item.quantidade : 0;
    },
    [carrinho]
  );

  const totalItens = carrinho.reduce((sum, i) => sum + i.quantidade, 0);
  const totalPreco = carrinho.reduce((sum, i) => sum + i.quantidade * i.preco, 0);

  const value = {
    posto,
    setPosto,
    nomeCliente,
    setNomeCliente,
    carrinho,
    setCarrinho,
    adicionarItem,
    removerItem,
    definirQuantidade,
    limparCarrinho,
    getQuantidade,
    totalItens,
    totalPreco,
    pedidos,
    setPedidos,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
}
