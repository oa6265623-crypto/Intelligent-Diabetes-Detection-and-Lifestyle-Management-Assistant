import React, { useState, useEffect } from 'react';
import { LanguageProvider, useLanguage } from './i18n/LanguageContext';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { HealthDataProvider } from './contexts/HealthDataContext';

import { Navbar } from './components/Navbar';
import { Sidebar } from './components/Sidebar';
import { ReadingModal } from './components/ReadingModal';
import { EmergencyModal } from './components/EmergencyModal';

import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { DashboardPage } from './pages/DashboardPage';
import { RiskAssessmentPage } from './pages/RiskAssessmentPage';
import { DailyTrackingPage } from './pages/DailyTrackingPage';
import { MealAssistantPage } from './pages/MealAssistantPage';
import { ChatbotPage } from './pages/ChatbotPage';
import { HistoryPage } from './pages/HistoryPage';
import { EducationPage } from './pages/EducationPage';
import { ProfilePage } from './pages/ProfilePage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';

const PUBLIC_PAGES = new Set(['landing', 'login', 'register']);
const AUTH_PAGES = new Set(['dashboard', 'risk', 'tracking', 'meals', 'chat', 'history', 'education', 'profile']);
const CURRENT_PAGE_STORAGE_KEY = 'diabetes_app_current_page';

function getSavedAuthPage(): string {
  try {
    const saved = localStorage.getItem(CURRENT_PAGE_STORAGE_KEY);
    if (saved && AUTH_PAGES.has(saved)) return saved;
  } catch {
    // Ignore storage read errors
  }
  return 'dashboard';
}

const MainAppContent: React.FC = () => {
  const { isAuthenticated, isAdmin, loading } = useAuth();
  const { isRtl } = useLanguage();

  const [currentPage, setCurrentPage] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const searchParams = new URLSearchParams(window.location.search);
      const hash = window.location.hash || '';
      if (searchParams.get('activated') === '1' || hash.includes('access_token=')) {
        return 'login';
      }
    }
    return isAuthenticated ? getSavedAuthPage() : 'landing';
  });
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [emergencyModalOpen, setEmergencyModalOpen] = useState(false);
  const [emergencyDefaultFlow, setEmergencyDefaultFlow] = useState<'severe_low' | 'severe_high'>('severe_low');
  const [adminInUserView, setAdminInUserView] = useState(false);

  const navigateTo = (page: string) => {
    if (!isAuthenticated && AUTH_PAGES.has(page)) {
      setCurrentPage('login');
      return;
    }
    setCurrentPage(page);
    if (isAuthenticated && AUTH_PAGES.has(page)) {
      try {
        localStorage.setItem(CURRENT_PAGE_STORAGE_KEY, page);
      } catch {
        // Ignore storage write errors
      }
    }
  };

  useEffect(() => {
    if (loading) return;
    if (!isAuthenticated) {
      setIsQuickAddOpen(false);
      setAdminInUserView(false);
      if (!PUBLIC_PAGES.has(currentPage)) {
        setCurrentPage('landing');
      }
      return;
    }
    if (!isAdmin && adminInUserView) {
      setAdminInUserView(false);
    }
    if (isAuthenticated && (!isAdmin || adminInUserView)) {
      if (PUBLIC_PAGES.has(currentPage) || currentPage === 'admin') {
        setCurrentPage(getSavedAuthPage());
      } else if (AUTH_PAGES.has(currentPage)) {
        try {
          localStorage.setItem(CURRENT_PAGE_STORAGE_KEY, currentPage);
        } catch {
          // Ignore storage write errors
        }
      }
    }
  }, [isAuthenticated, isAdmin, adminInUserView, loading, currentPage]);

  // Dedicated standalone Admin Portal — shown by default for admins, with optional switch to personal health view.
  if (isAuthenticated && isAdmin && !adminInUserView) {
    return (
      <div
        className={`min-h-screen bg-slate-50 text-slate-800 ${isRtl ? 'font-cairo' : ''}`}
        dir={isRtl ? 'rtl' : 'ltr'}
      >
        <AdminDashboardPage
          onExitToLanding={() => setCurrentPage('landing')}
          onSwitchToUserView={() => {
            setAdminInUserView(true);
            setCurrentPage(getSavedAuthPage());
          }}
        />
      </div>
    );
  }

  const handleOpenEmergency = (flow?: 'severe_low' | 'severe_high') => {
    if (flow) setEmergencyDefaultFlow(flow);
    setEmergencyModalOpen(true);
  };

  const isPublicPage = PUBLIC_PAGES.has(currentPage);
  const canLogReadings = isAuthenticated && (!isAdmin || adminInUserView) && !isPublicPage;

  const handleOpenQuickAdd = () => {
    if (!canLogReadings) return;
    setIsQuickAddOpen(true);
  };

  return (
    <div className={`min-h-screen flex flex-col bg-slate-50 text-slate-800 ${isRtl ? 'font-cairo' : ''}`} dir={isRtl ? 'rtl' : 'ltr'}>

      {/* Top Navbar */}
      <Navbar
        onOpenQuickAdd={handleOpenQuickAdd}
        onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
        isSidebarOpen={isSidebarOpen}
        onNavigate={navigateTo}
        currentPage={currentPage}
        onReturnToAdmin={isAdmin ? () => setAdminInUserView(false) : undefined}
      />

      {/* Main Workspace */}
      <div className="flex-1 flex max-w-7xl w-full mx-auto">

        {/* Sidebar for authenticated patient pages */}
        {canLogReadings && (
          <Sidebar
            currentPage={currentPage}
            onNavigate={navigateTo}
            isOpen={isSidebarOpen}
            onClose={() => setIsSidebarOpen(false)}
            onOpenEmergency={() => handleOpenEmergency('severe_low')}
          />
        )}

        {/* Content Body */}
        <main className={`flex-1 p-4 sm:p-6 lg:p-8 min-w-0 ${isPublicPage ? 'w-full' : ''}`}>
          {currentPage === 'landing' && (
            <LandingPage
              onNavigate={navigateTo}
              onOpenEmergency={() => handleOpenEmergency('severe_low')}
            />
          )}

          {currentPage === 'login' && (
            <LoginPage onNavigate={navigateTo} />
          )}

          {currentPage === 'register' && (
            <RegisterPage onNavigate={navigateTo} />
          )}

          {canLogReadings && currentPage === 'dashboard' && (
            <DashboardPage
              onNavigate={navigateTo}
              onOpenQuickAdd={handleOpenQuickAdd}
              onOpenEmergency={() => handleOpenEmergency('severe_low')}
            />
          )}

          {canLogReadings && currentPage === 'risk' && (
            <RiskAssessmentPage onNavigate={navigateTo} />
          )}

          {canLogReadings && currentPage === 'tracking' && (
            <DailyTrackingPage
              onNavigate={navigateTo}
              onOpenEmergency={() => handleOpenEmergency('severe_low')}
            />
          )}

          {canLogReadings && currentPage === 'meals' && (
            <MealAssistantPage />
          )}

          {canLogReadings && currentPage === 'chat' && (
            <ChatbotPage
              onNavigate={navigateTo}
              onOpenEmergency={(flow) => handleOpenEmergency(flow)}
            />
          )}

          {canLogReadings && currentPage === 'history' && (
            <HistoryPage />
          )}

          {canLogReadings && currentPage === 'education' && (
            <EducationPage />
          )}

          {canLogReadings && currentPage === 'profile' && (
            <ProfilePage onNavigate={navigateTo} />
          )}
        </main>
      </div>

      {/* Global Modals — ReadingModal is strictly restricted to signed-in users inside the app */}
      {canLogReadings && (
        <ReadingModal
          isOpen={isQuickAddOpen}
          onClose={() => setIsQuickAddOpen(false)}
        />
      )}

      <EmergencyModal
        isOpen={emergencyModalOpen}
        onClose={() => setEmergencyModalOpen(false)}
        defaultFlow={emergencyDefaultFlow}
      />
    </div>
  );
};

export function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <HealthDataProvider>
          <MainAppContent />
        </HealthDataProvider>
      </AuthProvider>
    </LanguageProvider>
  );
}

export default App;
