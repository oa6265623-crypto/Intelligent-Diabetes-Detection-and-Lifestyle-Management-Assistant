import React from 'react';
import { useLanguage } from '../i18n/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import { useHealthData } from '../contexts/HealthDataContext';
import { 
  Globe, Plus, Menu, X, ShieldAlert,
  Server, LogOut, User as UserIcon
} from 'lucide-react';

interface NavbarProps {
  onOpenQuickAdd: () => void;
  onToggleSidebar: () => void;
  isSidebarOpen: boolean;
  onNavigate: (page: string) => void;
  currentPage: string;
}

export const Navbar: React.FC<NavbarProps> = ({
  onOpenQuickAdd,
  onToggleSidebar,
  isSidebarOpen,
  onNavigate,
  currentPage
}) => {
  const { language, toggleLanguage, t, isRtl } = useLanguage();
  const { user, isAuthenticated, logout } = useAuth();
  const { preferredUnit, setPreferredUnit, backendInfo } = useHealthData();

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        
        {/* Left: Brand Logo & Title */}
        <div className="flex items-center gap-3">
          {isAuthenticated && (
            <button
              onClick={onToggleSidebar}
              className="md:hidden p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition"
              aria-label="Toggle menu"
            >
              {isSidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          )}

          <button 
            onClick={() => onNavigate(isAuthenticated ? 'dashboard' : 'landing')}
            className="flex items-center gap-2.5 text-left focus:outline-none group"
          >
            <div className="relative w-10 h-10 rounded-xl bg-gradient-to-br from-teal-700 via-teal-600 to-emerald-500 flex items-center justify-center shadow-md shadow-teal-600/25 ring-1 ring-inset ring-white/25 group-hover:scale-105 group-hover:shadow-teal-500/35 transition-all duration-200 overflow-hidden shrink-0">
              <svg
                viewBox="0 0 40 40"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="w-9 h-9"
                aria-label="GlucoSense AI Logo"
              >
                <defs>
                  <linearGradient id="gsDropFill" x1="20" y1="6" x2="20" y2="34" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#ffffff" stopOpacity="0.98" />
                    <stop offset="100%" stopColor="#ccfbf1" stopOpacity="0.9" />
                  </linearGradient>
                  <linearGradient id="gsPulseStroke" x1="11" y1="22" x2="29" y2="22" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#0f766e" />
                    <stop offset="55%" stopColor="#0d9488" />
                    <stop offset="100%" stopColor="#059669" />
                  </linearGradient>
                </defs>

                {/* Subtle concentric AI sensor orbit */}
                <circle cx="20" cy="21" r="15.5" stroke="white" strokeOpacity="0.16" strokeWidth="1" strokeDasharray="3 3" />

                {/* Sculpted glucose droplet silhouette */}
                <path
                  d="M20 6.5C20 6.5 10.5 17.2 10.5 23.8C10.5 29.1 14.75 33.5 20 33.5C25.25 33.5 29.5 29.1 29.5 23.8C29.5 17.2 20 6.5 20 6.5Z"
                  fill="url(#gsDropFill)"
                />

                {/* Precision glycemic AI pulse waveform inside droplet */}
                <path
                  d="M12.2 23.8H15.4L17.3 19.6L19.8 27.2L22.3 21.4L24.1 23.8H27.8"
                  stroke="url(#gsPulseStroke)"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* AI neural spark & sensor node */}
                <circle cx="29.8" cy="11.2" r="3.4" fill="#fef08a" fillOpacity="0.28" />
                <circle cx="29.8" cy="11.2" r="1.9" fill="#fde047" />
                <path
                  d="M25.2 15.8L28.2 12.8"
                  stroke="#fde047"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                  strokeOpacity="0.85"
                />
              </svg>
            </div>
            <div>
              <span className="font-bold text-slate-900 tracking-tight text-sm sm:text-base block leading-tight">
                {isRtl ? 'المساعد الذكي للسكري' : 'GlucoSense AI'}
              </span>
              <span className="text-[10px] text-teal-700 font-medium tracking-wide block leading-none">
                {isRtl ? 'متابعة السكري • مصر' : 'Smart Diabetes Care • Egypt'}
              </span>
            </div>
          </button>
        </div>

        {/* Center/Right utilities */}
        <div className="flex items-center gap-2 sm:gap-3">

          {/* Unit Toggle (mg/dL <-> mmol/L) */}
          <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50 text-xs font-semibold">
            <button
              onClick={() => setPreferredUnit('mg/dL')}
              className={`px-2 py-1 rounded-md transition-all ${
                preferredUnit === 'mg/dL'
                  ? 'bg-white text-teal-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              mg/dL
            </button>
            <button
              onClick={() => setPreferredUnit('mmol/L')}
              className={`px-2 py-1 rounded-md transition-all ${
                preferredUnit === 'mmol/L'
                  ? 'bg-white text-teal-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              mmol/L
            </button>
          </div>

          {/* Language Toggle */}
          <button
            onClick={toggleLanguage}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-medium transition"
            title="Switch Language"
          >
            <Globe className="w-3.5 h-3.5 text-slate-500" />
            <span>{language === 'en' ? 'العربية' : 'English'}</span>
          </button>

          {/* Quick Add Reading Button (when logged in) */}
          {isAuthenticated ? (
            <>
              <button
                onClick={onOpenQuickAdd}
                className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shadow-xs hover:shadow-sm transition"
              >
                <Plus className="w-4 h-4" />
                <span>{t.nav.quickAdd}</span>
              </button>

              <div className="h-5 w-px bg-slate-200 mx-1 hidden sm:block" />

              {/* User Avatar & Logout */}
              <button
                onClick={() => onNavigate('profile')}
                className={`p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 transition ${
                  currentPage === 'profile' ? 'bg-teal-50 text-teal-700' : ''
                }`}
                title={user?.name}
              >
                <UserIcon className="w-5 h-5" />
              </button>

              <button
                onClick={logout}
                className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition"
                title={t.nav.logout}
              >
                <LogOut className="w-4 h-4" />
              </button>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <button
                onClick={() => onNavigate('login')}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-100 transition"
              >
                {t.nav.login}
              </button>
              <button
                onClick={() => onNavigate('register')}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white shadow-xs transition"
              >
                {t.nav.getStarted}
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
