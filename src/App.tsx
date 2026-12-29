import { useEffect, useRef } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { LanguageProvider } from './context/LanguageContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import LoadingScreen from './components/LoadingScreen';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import AuthModal from './components/AuthModal';
import Home from './pages/Home';
import ProjectDetail from './pages/ProjectDetail';
import Profile from './pages/Profile';
import Admin from './pages/Admin';
import Breadcrumb from './components/Breadcrumb';
import MascotCompanion from './components/MascotCompanion';
import {
  recordWebsiteVisit,
  upgradeActiveVisitWithUser,
  flushPendingLocalVisits,
} from './services/visitorTracker';

function VisitorTracker() {
  const location = useLocation();
  const { user } = useAuth();
  const prevRouteRef = useRef<string | null>(null);
  const userRef = useRef(user);
  userRef.current = user;

  // Retry syncing any offline-queued visit logs on startup & reconnect
  useEffect(() => {
    flushPendingLocalVisits();
    const handleOnline = () => flushPendingLocalVisits();
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, []);

  // Track route visits (preserves query string for UTM / fbclid / zarsrc attribution)
  useEffect(() => {
    const routeKey = `${location.pathname}${location.search}`;
    if (prevRouteRef.current !== routeKey) {
      prevRouteRef.current = routeKey;
      recordWebsiteVisit(location.pathname, userRef.current, location.search);
    }
  }, [location.pathname, location.search]);

  // Upgrade the active visit in place when user logs in on the same page (no duplicate row!)
  useEffect(() => {
    if (user?.id) {
      upgradeActiveVisitWithUser(user);
    }
  }, [user?.id, user?.name, user?.email, user?.avatar, user?.role]);

  return null;
}

export default function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <AuthProvider>
          <BrowserRouter>
            <VisitorTracker />

            {/* Studio Initial Intro Loading Reveal */}
            <LoadingScreen />

            {/* Interactive 3D Cậu Út Mascot Companion + Minimal Ambient Dust */}
            <MascotCompanion />

            {/* Warm Cinema Stage Background (No grid lines, no neon orbs) */}
            <div className="ambient-bg fixed inset-0 pointer-events-none z-0 bg-[#0b0908] transition-colors duration-500">
              {/* Soft directional studio key-light */}
              <div
                className="ambient-spotlight absolute inset-0 opacity-100 transition-opacity duration-500"
                style={{
                  background:
                    'radial-gradient(ellipse 68% 52% at 68% 12%, rgba(217, 155, 38, 0.1) 0%, rgba(107, 20, 20, 0.08) 42%, transparent 74%)',
                }}
              />
              {/* Subtle tactile film grain */}
              <div className="studio-grain absolute inset-0 opacity-[0.032] mix-blend-overlay" />
            </div>

            <div className="relative min-h-screen flex flex-col font-sans selection:bg-studio-red selection:text-white bg-transparent">
              <Navbar />
              <Breadcrumb />

              <div className="flex-grow">
                <Routes>
                  <Route path="/" element={<Home />} />
                  <Route path="/project/:id" element={<ProjectDetail />} />
                  <Route path="/profile" element={<Profile />} />
                  <Route path="/admin" element={<Admin />} />
                  <Route path="/brand" element={<Navigate to="/" replace />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </div>

              <Footer />
              <AuthModal />
            </div>
          </BrowserRouter>
        </AuthProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}
