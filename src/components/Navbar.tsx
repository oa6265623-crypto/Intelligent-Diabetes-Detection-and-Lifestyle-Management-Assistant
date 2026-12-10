import React from 'react';
import { useLanguage } from '../i18n/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import { useHealthData } from '../contexts/HealthDataContext';
import {
  Globe, Plus, Menu, X,
  LogOut, User as UserIcon, Shield
} from 'lucide-react';

interface NavbarProps {
  onOpenQuickAdd: () => void;
  onToggleSidebar: () => void;
  isSidebarOpen: boolean;
  onNavigate: (page: string) => void;
  currentPage: string;
  onReturnToAdmin?: () => void;
}

const PUBLIC_PAGES = new Set(['landing', 'login', 'register']);

export const Navbar: React.FC<NavbarProps> = ({
  onOpenQuickAdd,
  onToggleSidebar,
  isSidebarOpen,
  onNavigate,
  currentPage,
  onReturnToAdmin
}) => {
  const { language, toggleLanguage, t, isRtl } = useLanguage();
  const { user, isAuthenticated, logout } = useAuth();
  const { preferredUnit, setPreferredUnit } = useHealthData();

  // Only show reading controls (unit switcher + quick add) inside the authenticated patient workspace
  const isInsideApp = isAuthenticated && !PUBLIC_PAGES.has(currentPage);

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/90">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-[72px] flex items-center justify-between gap-4">

        {/* Brand Logo & Title */}
        <div className="flex items-center gap-3 min-w-0">
          {isInsideApp && (
            <button
              onClick={onToggleSidebar}
              className="md:hidden p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition shrink-0"
              aria-label="Toggle menu"
            >
              {isSidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          )}

          <button
            onClick={() => onNavigate(isAuthenticated ? 'dashboard' : 'landing')}
            className="flex items-center gap-3 text-start focus:outline-none group min-w-0"
          >
            <div className="relative w-10 h-10 rounded-xl bg-white border border-slate-200/90 flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform duration-200 overflow-hidden shrink-0 p-1">
              <img
                src="/assets/aistudio/image_b064eabd.png"
                alt="GlucoSense AI Logo"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="flex flex-col justify-center gap-1 min-w-0">
              <span className="font-bold text-slate-900 text-sm sm:text-base leading-normal whitespace-nowrap truncate">
                {isRtl ? 'المساعد الذكي للسكري' : 'GlucoSense AI'}
              </span>
              <span className="text-[11px] text-teal-700 font-medium leading-normal whitespace-nowrap truncate">
                {isRtl ? 'متابعة السكري • مصر' : 'Smart Diabetes Care • Egypt'}
              </span>
            </div>
          </button>
        </div>

        {/* Navigation Utilities */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">

          {/* Unit Toggle (mg/dL <-> mmol/L) — strictly for signed-in users inside the app */}
          {isInsideApp && (
            <div className="hidden sm:inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50 text-xs font-semibold">
              <button
                onClick={() => setPreferredUnit('mg/dL')}
                className={`px-2.5 py-1 rounded-md transition-all ${
                  preferredUnit === 'mg/dL'
                    ? 'bg-white text-teal-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                mg/dL
              </button>
              <button
                onClick={() => setPreferredUnit('mmol/L')}
                className={`px-2.5 py-1 rounded-md transition-all ${
                  preferredUnit === 'mmol/L'
                    ? 'bg-white text-teal-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                mmol/L
              </button>
            </div>
          )}

          {/* Language Toggle */}
          <button
            onClick={toggleLanguage}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold transition"
            title="Switch Language"
          >
            <Globe className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <span>{language === 'en' ? 'العربية' : 'English'}</span>
          </button>

          {/* Authenticated Patient Controls vs Public Auth CTAs */}
          {isInsideApp ? (
            <>
              {onReturnToAdmin && (
                <button
                  onClick={onReturnToAdmin}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-amber-300 text-xs font-bold shadow-xs transition"
                >
                  <Shield className="w-3.5 h-3.5 shrink-0" />
                  <span>{isRtl ? 'لوحة الأدمن' : 'Admin Panel'}</span>
                </button>
              )}

              <button
                onClick={onOpenQuickAdd}
                className="hidden sm:flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shadow-xs hover:shadow-sm transition"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>{t.nav.quickAdd}</span>
              </button>

              <div className="h-5 w-px bg-slate-200 mx-0.5 hidden sm:block" />

              {/* User Profile & Logout */}
              <button
                onClick={() => onNavigate('profile')}
                className={`p-2 rounded-lg text-slate-600 hover:bg-slate-100 transition ${
                  currentPage === 'profile' ? 'bg-teal-50 text-teal-700' : ''
                }`}
                title={user?.name}
              >
                <UserIcon className="w-5 h-5" />
              </button>

              <button
                onClick={logout}
                className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition"
                title={t.nav.logout}
              >
                <LogOut className="w-4 h-4" />
              </button>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <button
                onClick={() => onNavigate('login')}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-100 transition"
              >
                {t.nav.login}
              </button>
              <button
                onClick={() => onNavigate('register')}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white shadow-xs transition"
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
