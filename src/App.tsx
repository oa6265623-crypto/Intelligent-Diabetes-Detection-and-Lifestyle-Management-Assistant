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

const MainAppContent: React.FC = () => {
  const { isAuthenticated, isAdmin, loading } = useAuth();
  const { isRtl } = useLanguage();

  const [currentPage, setCurrentPage] = useState<string>(() => {
    return isAuthenticated ? 'dashboard' : 'landing';
  });
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [emergencyModalOpen, setEmergencyModalOpen] = useState(false);
  const [emergencyDefaultFlow, setEmergencyDefaultFlow] = useState<'severe_low' | 'severe_high'>('severe_low');

  useEffect(() => {
    if (loading) return;
    if (!isAuthenticated && !PUBLIC_PAGES.has(currentPage)) {
      setCurrentPage('landing');
    } else if (isAuthenticated && !isAdmin && currentPage === 'admin') {
      setCurrentPage('dashboard');
    }
  }, [isAuthenticated, isAdmin, loading, currentPage]);

  // Dedicated standalone Admin Portal — when the sole Admin is signed in,
  // render ONLY the dedicated Admin Page with zero patient navigation clutter.
  if (isAuthenticated && isAdmin) {
    return (
      <div
        className={`min-h-screen bg-slate-50 text-slate-800 ${isRtl ? 'font-cairo' : ''}`}
        dir={isRtl ? 'rtl' : 'ltr'}
      >
        <AdminDashboardPage onExitToLanding={() => setCurrentPage('landing')} />
      </div>
    );
  }

  const handleOpenEmergency = (flow?: 'severe_low' | 'severe_high') => {
    if (flow) setEmergencyDefaultFlow(flow);
    setEmergencyModalOpen(true);
  };

  const isPublicPage = PUBLIC_PAGES.has(currentPage);

  return (
    <div className={`min-h-screen flex flex-col bg-slate-50 text-slate-800 ${isRtl ? 'font-cairo' : ''}`} dir={isRtl ? 'rtl' : 'ltr'}>

      {/* Top Navbar */}
      <Navbar
        onOpenQuickAdd={() => setIsQuickAddOpen(true)}
        onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
        isSidebarOpen={isSidebarOpen}
        onNavigate={(p) => setCurrentPage(p)}
        currentPage={currentPage}
      />

      {/* Main Workspace */}
      <div className="flex-1 flex max-w-7xl w-full mx-auto">

        {/* Sidebar for authenticated patient pages */}
        {!isPublicPage && isAuthenticated && (
          <Sidebar
            currentPage={currentPage}
            onNavigate={(p) => setCurrentPage(p)}
            isOpen={isSidebarOpen}
            onClose={() => setIsSidebarOpen(false)}
            onOpenEmergency={() => handleOpenEmergency('severe_low')}
          />
        )}

        {/* Content Body */}
        <main className={`flex-1 p-4 sm:p-6 lg:p-8 min-w-0 ${isPublicPage ? 'w-full' : ''}`}>
          {currentPage === 'landing' && (
            <LandingPage
              onNavigate={(p) => setCurrentPage(p)}
              onOpenEmergency={() => handleOpenEmergency('severe_low')}
            />
          )}

          {currentPage === 'login' && (
            <LoginPage onNavigate={(p) => setCurrentPage(p)} />
          )}

          {currentPage === 'register' && (
            <RegisterPage onNavigate={(p) => setCurrentPage(p)} />
          )}

          {currentPage === 'dashboard' && (
            <DashboardPage
              onNavigate={(p) => setCurrentPage(p)}
              onOpenQuickAdd={() => setIsQuickAddOpen(true)}
              onOpenEmergency={() => handleOpenEmergency('severe_low')}
            />
          )}

          {currentPage === 'risk' && (
            <RiskAssessmentPage onNavigate={(p) => setCurrentPage(p)} />
          )}

          {currentPage === 'tracking' && (
            <DailyTrackingPage
              onNavigate={(p) => setCurrentPage(p)}
              onOpenEmergency={() => handleOpenEmergency('severe_low')}
            />
          )}

          {currentPage === 'meals' && (
            <MealAssistantPage />
          )}

          {currentPage === 'chat' && (
            <ChatbotPage
              onNavigate={(p) => setCurrentPage(p)}
              onOpenEmergency={(flow) => handleOpenEmergency(flow)}
            />
          )}

          {currentPage === 'history' && (
            <HistoryPage />
          )}

          {currentPage === 'education' && (
            <EducationPage />
          )}

          {currentPage === 'profile' && (
            <ProfilePage onNavigate={(p) => setCurrentPage(p)} />
          )}
        </main>
      </div>

      {/* Global Modals */}
      <ReadingModal
        isOpen={isQuickAddOpen}
        onClose={() => setIsQuickAddOpen(false)}
      />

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
