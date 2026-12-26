import { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { Menu, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { Language } from '../types';
import ConfirmModal from './ConfirmModal';

export default function Navbar() {
  const { theme, toggleTheme } = useTheme();
  const { t, language, setLanguage } = useLanguage();
  const { user, isAdmin, logout, setAuthModalOpen } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState('home');
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  const isHomePage = location.pathname === '/';

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 40);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    if (!isHomePage) return;
    const sections = ['home', 'about', 'services', 'projects', 'team', 'contact'];

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActiveSection(entry.target.id);
        });
      },
      { root: null, rootMargin: '-25% 0px -55% 0px', threshold: 0 }
    );

    sections.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [isHomePage]);

  const navItems = [
    { name: t.nav.home, id: 'home' },
    { name: t.nav.about, id: 'about' },
    { name: t.nav.services, id: 'services' },
    { name: t.nav.projects, id: 'projects' },
    { name: t.nav.team, id: 'team' },
    { name: t.nav.contact, id: 'contact' },
  ];

  const languages: { code: Language; label: string }[] = [
    { code: 'vi', label: 'VI' },
    { code: 'en', label: 'EN' },
    { code: 'ja', label: 'JA' },
  ];

  const handleNavClick = (id: string) => {
    setMobileMenuOpen(false);
    if (!isHomePage) {
      navigate('/#' + id);
      return;
    }
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <>
      <motion.nav
        id="main-navbar"
        initial={{ y: -80, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        className={`fixed top-0 left-0 w-full z-50 transition-all duration-500 px-5 sm:px-8 lg:px-12 flex justify-between items-center ${
          isScrolled || mobileMenuOpen
            ? 'is-scrolled bg-[#0b0908]/88 backdrop-blur-md py-3.5 border-b border-[#f4efe6]/10'
            : 'bg-transparent py-5 border-b border-transparent'
        }`}
      >
        {/* Clean Brand Mark (no spinning rings, no marquee) */}
        <Link
          to="/"
          onClick={() => {
            if (isHomePage) window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="flex items-center gap-3 group shrink-0"
        >
          <div className="w-9 h-9 rounded-full overflow-hidden border border-[#f4efe6]/15 bg-[#14110f] transition-transform duration-500 group-hover:scale-105">
            <img
              src="/images/logo_new.jpg"
              alt="3COVANGOC Studio"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="flex flex-col leading-none">
            <span className="text-[13px] sm:text-[14px] font-bold tracking-[0.2em] uppercase text-white group-hover:text-studio-gold transition-colors">
              3COVANGOC
            </span>
            <span className="text-[9px] tracking-[0.32em] uppercase text-white/45 mt-1 hidden sm:block">
              3D Studio
            </span>
          </div>
        </Link>

        {/* Desktop Links */}
        <div className="hidden lg:flex items-center gap-8 xl:gap-10">
          {isHomePage ? (
            navItems.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`relative py-1 text-[11px] font-medium uppercase tracking-[0.22em] transition-colors cursor-pointer ${
                    isActive ? 'text-studio-gold' : 'text-white/65 hover:text-white'
                  }`}
                >
                  {item.name}
                  {isActive && (
                    <motion.span
                      layoutId="activeNavDot"
                      className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-studio-gold"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    />
                  )}
                </button>
              );
            })
          ) : (
            <Link
              to="/"
              className="text-[11px] font-medium uppercase tracking-[0.22em] text-white/70 hover:text-studio-gold transition-colors"
            >
              ← {t.nav.home}
            </Link>
          )}
        </div>

        {/* Right Controls: Typographic Language + Theme + Account */}
        <div className="flex items-center gap-3 sm:gap-5">
          {/* Minimal Language Switcher */}
          <div className="hidden sm:flex items-center gap-1 text-[10px] font-semibold tracking-[0.18em]">
            {languages.map((l, idx) => (
              <div key={l.code} className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setLanguage(l.code)}
                  className={`px-1 py-0.5 transition-colors cursor-pointer ${
                    language === l.code
                      ? 'text-studio-gold'
                      : 'text-white/40 hover:text-white/80'
                  }`}
                >
                  {l.label}
                </button>
                {idx < languages.length - 1 && (
                  <span className="text-white/20 select-none">/</span>
                )}
              </div>
            ))}
          </div>

          {/* Typographic Theme Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            className="hidden sm:inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-white/60 hover:text-white transition-colors cursor-pointer py-1 px-2 border border-white/10 rounded-full"
            title={theme === 'dark' ? 'Chuyển sang chế độ Sáng' : 'Chuyển sang chế độ Tối'}
            aria-label="Chuyển chế độ sáng tối"
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                theme === 'dark' ? 'bg-studio-gold' : 'bg-[#181512]'
              }`}
            />
            <span>{theme === 'dark' ? 'Tối' : 'Sáng'}</span>
          </button>

          {/* Auth */}
          {user ? (
            <div className="hidden md:flex items-center gap-3 pl-3 border-l border-white/10">
              {isAdmin && (
                <Link
                  to="/admin"
                  className="text-[10px] font-bold uppercase tracking-[0.2em] px-2.5 py-1 rounded-full bg-studio-gold/15 border border-studio-gold/40 text-studio-gold hover:bg-studio-gold hover:text-black transition-colors"
                >
                  Admin
                </Link>
              )}
              <Link
                to="/profile"
                className="flex items-center gap-2 group"
                title={user.name}
              >
                <div className="w-7 h-7 rounded-full overflow-hidden border border-white/15 bg-[#1c1814] group-hover:border-studio-gold transition-colors flex items-center justify-center text-[11px] font-bold text-white/80">
                  {user.avatar ? (
                    <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
                  ) : (
                    user.name.charAt(0).toUpperCase()
                  )}
                </div>
                <span className="text-[11px] font-medium text-white/80 group-hover:text-studio-gold transition-colors hidden xl:inline">
                  {user.name.split(' ')[0]}
                </span>
              </Link>
              <button
                type="button"
                onClick={() => setShowLogoutConfirm(true)}
                className="text-[10px] uppercase tracking-[0.18em] text-white/40 hover:text-studio-red transition-colors cursor-pointer"
              >
                Thoát
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="hidden md:inline-flex text-[10px] font-semibold uppercase tracking-[0.22em] px-4 py-2 bg-studio-red text-[#f9f5ee] hover:bg-[#a61e1e] transition-colors cursor-pointer rounded-sm"
            >
              Đăng nhập
            </button>
          )}

          {/* Mobile Hamburger */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="lg:hidden text-white p-1.5 cursor-pointer z-[60]"
            aria-label="Mở menu điều hướng"
          >
            {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </motion.nav>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-0 z-[49] bg-[#0b0908]/98 backdrop-blur-xl flex flex-col justify-center px-8 py-24 lg:hidden overflow-y-auto"
          >
            <div className="flex flex-col gap-5 max-w-sm w-full mx-auto">
              {navItems.map((item, idx) => {
                const isActive = activeSection === item.id;
                return (
                  <motion.button
                    key={item.id}
                    type="button"
                    initial={{ opacity: 0, x: -16 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.04 * idx }}
                    onClick={() => handleNavClick(item.id)}
                    className={`flex items-baseline justify-between py-2.5 border-b border-white/10 text-left cursor-pointer ${
                      isActive ? 'text-studio-gold' : 'text-white/80'
                    }`}
                  >
                    <span className="text-xl font-bold uppercase tracking-[0.12em]">
                      {item.name}
                    </span>
                    <span className="text-[11px] font-mono text-white/35">
                      0{idx + 1}
                    </span>
                  </motion.button>
                );
              })}

              <div className="flex items-center justify-between pt-4">
                <div className="flex items-center gap-3 text-xs font-semibold tracking-[0.18em]">
                  {languages.map((l) => (
                    <button
                      key={l.code}
                      type="button"
                      onClick={() => setLanguage(l.code)}
                      className={`cursor-pointer ${
                        language === l.code ? 'text-studio-gold' : 'text-white/40'
                      }`}
                    >
                      {l.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="text-xs uppercase tracking-[0.2em] text-white/70 border border-white/15 px-3.5 py-1.5 rounded-full cursor-pointer"
                >
                  {theme === 'dark' ? 'Nền sáng' : 'Nền tối'}
                </button>
              </div>

              {user ? (
                <div className="pt-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Link
                      to="/profile"
                      onClick={() => setMobileMenuOpen(false)}
                      className="text-sm font-semibold text-white"
                    >
                      {user.name} →
                    </Link>
                    {isAdmin && (
                      <Link
                        to="/admin"
                        onClick={() => setMobileMenuOpen(false)}
                        className="text-[10px] font-bold uppercase tracking-[0.2em] px-2.5 py-1 rounded-full bg-studio-gold/15 border border-studio-gold/40 text-studio-gold"
                      >
                        Admin
                      </Link>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setShowLogoutConfirm(true);
                    }}
                    className="text-xs uppercase tracking-[0.2em] text-studio-red cursor-pointer"
                  >
                    Đăng xuất
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setAuthModalOpen(true);
                  }}
                  className="mt-4 w-full py-3.5 bg-studio-red text-[#f9f5ee] text-xs font-semibold uppercase tracking-[0.22em] rounded-sm cursor-pointer"
                >
                  Đăng nhập
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <ConfirmModal
        isOpen={showLogoutConfirm}
        title="Bạn có muốn đăng xuất không?"
        message="Bạn có chắc muốn đăng xuất khỏi tài khoản này không?"
        confirmText="Đăng xuất"
        cancelText="Ở lại"
        onConfirm={() => {
          setShowLogoutConfirm(false);
          logout();
        }}
        onCancel={() => setShowLogoutConfirm(false)}
      />
    </>
  );
}
