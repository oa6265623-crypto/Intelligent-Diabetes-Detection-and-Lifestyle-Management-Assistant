import React from 'react';
import { useLanguage } from '../i18n/LanguageContext';
import {
  LayoutDashboard,
  BrainCircuit,
  Droplet,
  UtensilsCrossed,
  MessageSquareWarning,
  History,
  BookOpenCheck,
  UserCircle2,
  AlertTriangle
} from 'lucide-react';

interface SidebarProps {
  currentPage: string;
  onNavigate: (page: string) => void;
  isOpen: boolean;
  onClose: () => void;
  onOpenEmergency: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentPage,
  onNavigate,
  isOpen,
  onClose,
  onOpenEmergency
}) => {
  const { t, isRtl } = useLanguage();

  const navItems = [
    { id: 'dashboard', label: t.nav.dashboard, icon: LayoutDashboard },
    { id: 'risk', label: t.nav.riskAssessment, icon: BrainCircuit, badge: 'AI' },
    { id: 'tracking', label: t.nav.dailyTracking, icon: Droplet },
    { id: 'meals', label: t.nav.mealAssistant, icon: UtensilsCrossed },
    { id: 'chat', label: t.nav.chatbot, icon: MessageSquareWarning },
    { id: 'history', label: t.nav.history, icon: History },
    { id: 'education', label: t.nav.education, icon: BookOpenCheck },
    { id: 'profile', label: t.nav.profile, icon: UserCircle2 },
  ];

  const handleItemClick = (id: string) => {
    onNavigate(id);
    onClose();
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-40 md:hidden transition-opacity"
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed md:sticky top-16 ${
          isRtl ? 'right-0' : 'left-0'
        } z-40 h-[calc(100vh-4rem)] w-64 bg-white border-e border-slate-200 flex flex-col justify-between py-4 px-3 transform transition-transform duration-200 ease-in-out md:translate-x-0 ${
          isOpen ? 'translate-x-0' : isRtl ? 'translate-x-full' : '-translate-x-full'
        }`}
      >
        {/* Navigation Links */}
        <div className="space-y-1 overflow-y-auto pr-1">
          <div className="px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            {isRtl ? 'بوابة المتابعة الصحية' : 'Health Portal'}
          </div>

          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentPage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleItemClick(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                  isActive
                    ? 'bg-teal-50 text-teal-800 shadow-xs border border-teal-100'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-teal-600' : 'text-slate-500'}`} />
                  <span className="truncate">{item.label}</span>
                </div>
                {item.badge && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-md font-bold uppercase bg-emerald-100 text-emerald-800">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Bottom Egypt Emergency Button */}
        <div className="pt-3 border-t border-slate-100">
          <button
            onClick={() => {
              onOpenEmergency();
              onClose();
            }}
            className="w-full flex items-center justify-center gap-2 px-3 py-2.5 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 rounded-xl text-xs font-bold transition shadow-xs"
          >
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{isRtl ? 'طوارئ السكر • الإسعاف 123' : 'Egypt Ambulance (123)'}</span>
          </button>
        </div>
      </aside>
    </>
  );
};
