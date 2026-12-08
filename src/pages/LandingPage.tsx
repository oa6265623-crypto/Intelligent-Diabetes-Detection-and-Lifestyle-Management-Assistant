import React from 'react';
import { useLanguage } from '../i18n/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import { DisclaimerBanner } from '../components/DisclaimerBanner';
import { 
  Activity, BrainCircuit, LineChart, UtensilsCrossed, 
  MessageSquareWarning, ShieldCheck, ArrowRight, CheckCircle2,
  FileText, HeartPulse, Sparkles, BookOpen
} from 'lucide-react';

interface LandingPageProps {
  onNavigate: (page: string) => void;
  onOpenEmergency: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onNavigate, onOpenEmergency }) => {
  const { t, isRtl } = useLanguage();
  const { isAuthenticated } = useAuth();

  const featureCards = [
    {
      icon: BrainCircuit,
      title: t.landing.features.f1Title,
      desc: t.landing.features.f1Desc,
      tag: 'Scikit-Learn Random Forest',
      color: 'teal'
    },
    {
      icon: LineChart,
      title: t.landing.features.f2Title,
      desc: t.landing.features.f2Desc,
      tag: 'Interactive Chart.js',
      color: 'emerald'
    },
    {
      icon: UtensilsCrossed,
      title: t.landing.features.f3Title,
      desc: t.landing.features.f3Desc,
      tag: 'Mediterranean & Arab Meals',
      color: 'amber'
    },
    {
      icon: MessageSquareWarning,
      title: t.landing.features.f4Title,
      desc: t.landing.features.f4Desc,
      tag: 'Bilingual RTL/LTR Triage',
      color: 'rose'
    },
    {
      icon: FileText,
      title: t.landing.features.f5Title,
      desc: t.landing.features.f5Desc,
      tag: 'Clinical Audit PDF',
      color: 'blue'
    },
    {
      icon: BookOpen,
      title: t.landing.features.f6Title,
      desc: t.landing.features.f6Desc,
      tag: 'Peer-Reviewed Guidelines',
      color: 'purple'
    }
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between">
      
      {/* Hero Section */}
      <section className="relative overflow-hidden pt-12 pb-16 lg:pt-20 lg:pb-24 border-b border-slate-200 bg-gradient-to-b from-white via-slate-50/60 to-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="text-center max-w-3xl mx-auto">
            {/* Academic Badge */}
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-teal-50 border border-teal-200/80 text-teal-800 text-xs font-semibold mb-6 shadow-xs">
              <Sparkles className="w-4 h-4 text-teal-600" />
              <span>{t.landing.heroBadge}</span>
            </div>

            {/* Main Headline */}
            <h1 className="text-3xl sm:text-5xl font-extrabold text-slate-900 tracking-tight leading-tight sm:leading-tight mb-6">
              {t.landing.heroTitle}
            </h1>

            {/* Subtitle */}
            <p className="text-base sm:text-lg text-slate-600 leading-relaxed mb-8">
              {t.landing.heroDesc}
            </p>

            {/* CTA Buttons */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4 mb-10">
              {isAuthenticated ? (
                <button
                  onClick={() => onNavigate('dashboard')}
                  className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm shadow-md shadow-teal-600/20 hover:shadow-lg transition flex items-center justify-center gap-2 group"
                >
                  <span>{t.landing.viewDashboardBtn}</span>
                  <ArrowRight className={`w-4 h-4 group-hover:translate-x-1 transition-transform ${isRtl ? 'rotate-180' : ''}`} />
                </button>
              ) : (
                <>
                  <button
                    onClick={() => onNavigate('register')}
                    className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm shadow-md shadow-teal-600/20 hover:shadow-lg transition flex items-center justify-center gap-2 group"
                  >
                    <span>{t.landing.startBtn}</span>
                    <ArrowRight className={`w-4 h-4 group-hover:translate-x-1 transition-transform ${isRtl ? 'rotate-180' : ''}`} />
                  </button>
                  <button
                    onClick={() => onNavigate('login')}
                    className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 font-bold text-sm border border-slate-300 shadow-xs hover:shadow-sm transition"
                  >
                    {t.nav.login}
                  </button>
                </>
              )}

              <button
                onClick={onOpenEmergency}
                className="w-full sm:w-auto px-5 py-3.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-sm border border-rose-200 transition flex items-center justify-center gap-2"
              >
                <span>{isRtl ? 'إرشادات الطوارئ السريعة' : 'Emergency Guidelines'}</span>
              </button>
            </div>

            {/* Educational Disclaimer Banner */}
            <div className="max-w-2xl mx-auto">
              <DisclaimerBanner full={true} />
            </div>
          </div>

        </div>
      </section>

      {/* Feature Grid Section */}
      <section className="py-16 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              {t.landing.keyPillars}
            </h2>
            <p className="text-sm sm:text-base text-slate-500 mt-2">
              {isRtl
                ? 'ست ركائز هندسية صممت وفق معايير المعلوماتية الطبية لضمان سلامة المريض ودقة التقدير.'
                : 'Six core architectural pillars built according to clinical informatics standards for patient safety and estimation transparency.'}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {featureCards.map((feat, idx) => {
              const Icon = feat.icon;
              return (
                <div
                  key={idx}
                  className="bg-slate-50/70 hover:bg-white border border-slate-200/80 hover:border-teal-300 rounded-2xl p-6 transition-all duration-200 hover:shadow-md flex flex-col justify-between group"
                >
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-teal-600 shadow-xs group-hover:scale-105 transition-transform">
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-md bg-teal-50 text-teal-700 border border-teal-100">
                        {feat.tag}
                      </span>
                    </div>

                    <h3 className="font-bold text-slate-900 text-base mb-2 group-hover:text-teal-700 transition-colors">
                      {feat.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      {feat.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

        </div>
      </section>

      {/* How It Works Section */}
      <section className="py-16 bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              {t.landing.howItWorksTitle}
            </h2>
            <p className="text-sm sm:text-base text-slate-500 mt-2">
              {t.landing.howItWorksSubtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { title: t.landing.step1, desc: t.landing.step1Desc },
              { title: t.landing.step2, desc: t.landing.step2Desc },
              { title: t.landing.step3, desc: t.landing.step3Desc },
              { title: t.landing.step4, desc: t.landing.step4Desc },
            ].map((step, sIdx) => (
              <div key={sIdx} className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs">
                <div className="w-8 h-8 rounded-lg bg-teal-600 text-white font-extrabold text-xs flex items-center justify-center mb-3">
                  0{sIdx + 1}
                </div>
                <h4 className="font-bold text-slate-900 text-sm mb-2">
                  {step.title}
                </h4>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>

        </div>
      </section>

      {/* Footer */}
      <footer className="bg-white py-8 border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2 font-medium">
            <HeartPulse className="w-4 h-4 text-teal-600" />
            <span>
              {isRtl 
                ? 'مشروع تخرج جامعي: الكشف الذكي عن السكري وإدارة نمط الحياة باستخدام تعلم الآلة'
                : 'University Final Year Project: Intelligent Diabetes Detection & Lifestyle Assistant Using Machine Learning'}
            </span>
          </div>

          <div className="text-slate-400 text-center sm:text-right">
            GlucoSense AI • Random Forest ML • Firebase • React • Chart.js
          </div>
        </div>
      </footer>

    </div>
  );
};
