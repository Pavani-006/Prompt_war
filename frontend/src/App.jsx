import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import Navbar from './components/Navbar';
import AuthModal from './components/AuthModal';
import LandingPage from './pages/LandingPage';
import DashboardPage from './pages/DashboardPage';
import ReportLostPage from './pages/ReportLostPage';
import ReportFoundPage from './pages/ReportFoundPage';
import BrowseItemsPage from './pages/BrowseItemsPage';
import MatchesPage from './pages/MatchesPage';
import ItemDetailsPage from './pages/ItemDetailsPage';
import VerificationPage from './pages/VerificationPage';
import MyReportsPage from './pages/MyReportsPage';
import AdminDashboardPage from './pages/AdminDashboardPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="min-h-screen flex flex-col">
          <Navbar />
          <AuthModal />
          <main className="flex-1">
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/report-lost" element={<ReportLostPage />} />
              <Route path="/report-found" element={<ReportFoundPage />} />
              <Route path="/browse" element={<BrowseItemsPage />} />
              <Route path="/matches" element={<MatchesPage />} />
              <Route path="/items/:id" element={<ItemDetailsPage />} />
              <Route path="/verify/:matchId" element={<VerificationPage />} />
              <Route path="/my-reports" element={<MyReportsPage />} />
              <Route path="/admin" element={<AdminDashboardPage />} />
            </Routes>
          </main>
          <footer className="border-t border-slate-800/70 py-6 text-center text-xs text-slate-500">
            Findora AI — The Lost &amp; Found Detective • Built for PromptWars × NIAT_KKH
          </footer>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
