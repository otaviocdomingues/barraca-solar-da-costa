import React from 'react';
import { Routes, Route } from 'react-router-dom';
import Header from './components/Header';
import BottomNav from './components/BottomNav';
import IdentificacaoPage from './pages/cliente/IdentificacaoPage';
import CardapioPage from './pages/cliente/CardapioPage';
import ResumoPage from './pages/cliente/ResumoPage';
import ConfirmacaoPage from './pages/cliente/ConfirmacaoPage';
import AcompanhamentoPage from './pages/cliente/AcompanhamentoPage';
import PainelKanbanPage from './pages/barraca/PainelKanbanPage';
import MapaOcupacaoPage from './pages/barraca/MapaOcupacaoPage';
import FechamentoContaPage from './pages/barraca/FechamentoContaPage';
import TesteApiPage from './pages/teste/TesteApiPage';

export default function App() {
  return (
    <div className="min-h-screen bg-white flex flex-col">
      <Header />
      <main className="flex-1 safe-bottom">
        <Routes>
          <Route path="/" element={<IdentificacaoPage />} />
          <Route path="/cardapio" element={<CardapioPage />} />
          <Route path="/resumo" element={<ResumoPage />} />
          <Route path="/confirmacao/:numeroPedido" element={<ConfirmacaoPage />} />
          <Route path="/acompanhamento" element={<AcompanhamentoPage />} />
          <Route path="/barraca" element={<PainelKanbanPage />} />
          <Route path="/barraca/mapa" element={<MapaOcupacaoPage />} />
          <Route path="/barraca/fechamento/:idPosto" element={<FechamentoContaPage />} />
          <Route path="/teste-api" element={<TesteApiPage />} />
        </Routes>
      </main>
      <BottomNav />
    </div>
  );
}
