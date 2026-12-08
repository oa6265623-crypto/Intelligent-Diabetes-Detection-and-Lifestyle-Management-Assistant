import React, { useState } from 'react';
import { useLanguage } from '../i18n/LanguageContext';
import { HEALTH_ARTICLES, DAILY_TIPS } from '../data/mockHealthData';
import { HealthArticle } from '../types';
import { DisclaimerBanner } from '../components/DisclaimerBanner';
import {
  BookOpenCheck,
  Search,
  Clock,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  Bookmark,
  Share2,
  ExternalLink,
  ShieldCheck,
  CheckCircle2
} from 'lucide-react';

export const EducationPage: React.FC = () => {
  const { t, isRtl } = useLanguage();
  const [selectedArticle, setSelectedArticle] = useState<HealthArticle | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  const filteredArticles = HEALTH_ARTICLES.filter(art => {
    const title = isRtl ? art.titleAr : art.titleEn;
    const summary = isRtl ? art.summaryAr : art.summaryEn;
    const matchesSearch = !searchQuery.trim() || 
      title.toLowerCase().includes(searchQuery.toLowerCase()) || 
      summary.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCat = categoryFilter === 'all' || art.category === categoryFilter;
    return matchesSearch && matchesCat;
  });

  return (
    <div className="space-y-6 pb-12 max-w-5xl mx-auto">
      
      {/* Title Header */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            {t.education.title}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {t.education.subtitle}
          </p>
        </div>

        {selectedArticle && (
          <button
            onClick={() => setSelectedArticle(null)}
            className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-xl text-xs font-bold text-slate-700 transition flex items-center gap-1.5 self-start sm:self-auto"
          >
            <ArrowLeft className={`w-3.5 h-3.5 ${isRtl ? 'rotate-180' : ''}`} />
            <span>{t.education.backToList}</span>
          </button>
        )}
      </div>

      <DisclaimerBanner />

      {/* Daily Tip Spotlight (when not viewing a specific article) */}
      {!selectedArticle && (
        <div className="bg-gradient-to-r from-teal-50 via-emerald-50 to-teal-50/50 rounded-2xl p-5 border border-teal-200/90 shadow-xs flex items-start gap-3.5">
          <div className="p-2.5 bg-teal-600 text-white rounded-xl shrink-0 mt-0.5">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-extrabold text-teal-800 uppercase tracking-wider block mb-1">
              {t.education.dailyTipTitle}
            </span>
            <p className="text-xs sm:text-sm text-slate-800 font-medium leading-relaxed">
              {isRtl ? DAILY_TIPS[0].contentAr : DAILY_TIPS[0].contentEn}
            </p>
          </div>
        </div>
      )}

      {/* Article Detail View */}
      {selectedArticle ? (
        <article className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 sm:p-8 space-y-6">
          <div className="border-b border-slate-100 pb-5">
            <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-md bg-teal-50 text-teal-700 inline-block mb-3">
              {isRtl ? selectedArticle.categoryLabelAr : selectedArticle.categoryLabelEn}
            </span>
            <h2 className="text-xl sm:text-3xl font-extrabold text-slate-900 leading-tight">
              {isRtl ? selectedArticle.titleAr : selectedArticle.titleEn}
            </h2>
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 mt-3">
              <span className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                <span>{selectedArticle.readTimeMinutes} {t.education.readTime}</span>
              </span>
              <span>•</span>
              <span className="flex items-center gap-1.5 font-medium text-slate-700">
                <ShieldCheck className="w-3.5 h-3.5 text-teal-600" />
                <span>{t.education.author}: {selectedArticle.author}</span>
              </span>
            </div>
          </div>

          {/* Markdown-style content renderer */}
          <div className="prose prose-slate max-w-none text-xs sm:text-sm leading-relaxed text-slate-800 space-y-4">
            {(isRtl ? selectedArticle.contentAr : selectedArticle.contentEn)
              .split('\n\n')
              .map((block, bIdx) => {
                if (block.startsWith('### ')) {
                  return <h3 key={bIdx} className="text-lg font-bold text-slate-900 pt-2">{block.replace('### ', '')}</h3>;
                }
                if (block.startsWith('#### ')) {
                  return <h4 key={bIdx} className="text-sm font-bold text-teal-900 pt-1">{block.replace('#### ', '')}</h4>;
                }
                return <p key={bIdx} className="leading-relaxed whitespace-pre-line">{block}</p>;
              })}
          </div>

          {/* Source Attribution Box */}
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-600 flex items-start gap-2.5">
            <ExternalLink className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-slate-800 block mb-0.5">
                {t.education.source}:
              </span>
              <p className="font-mono text-[11px] text-slate-700">
                {selectedArticle.sourceAttribution}
              </p>
            </div>
          </div>

          <button
            onClick={() => setSelectedArticle(null)}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition flex items-center gap-2"
          >
            <ArrowLeft className={`w-3.5 h-3.5 ${isRtl ? 'rotate-180' : ''}`} />
            <span>{t.education.backToList}</span>
          </button>
        </article>
      ) : (
        /* Articles Grid View with Search */
        <div className="space-y-6">
          
          {/* Search & Category Filter Bar */}
          <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className={`w-4 h-4 text-slate-400 absolute top-3 ${isRtl ? 'right-3' : 'left-3'}`} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.education.searchPlaceholder}
                className={`w-full py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500 ${isRtl ? 'pr-9 pl-3' : 'pl-9 pr-3'}`}
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-700"
            >
              <option value="all">{t.education.allCategories}</option>
              <option value="glucose">{isRtl ? 'مراقبة سكر الدم' : 'Glucose Monitoring'}</option>
              <option value="nutrition">{isRtl ? 'التغذية المتوازنة' : 'Balanced Nutrition'}</option>
              <option value="activity">{isRtl ? 'النشاط البدني' : 'Physical Activity'}</option>
              <option value="stress_sleep">{isRtl ? 'النوم والتوتر' : 'Sleep & Stress'}</option>
            </select>
          </div>

          {/* Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredArticles.map((art) => (
              <div
                key={art.id}
                className="bg-white rounded-2xl border border-slate-200 shadow-xs hover:shadow-md transition-all duration-200 p-6 flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-teal-50 text-teal-700">
                      {isRtl ? art.categoryLabelAr : art.categoryLabelEn}
                    </span>
                    <span className="text-xs text-slate-400 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      <span>{art.readTimeMinutes} {t.education.readTime}</span>
                    </span>
                  </div>

                  <h3 className="font-bold text-base text-slate-900 leading-snug group-hover:text-teal-700 transition-colors mb-2">
                    {isRtl ? art.titleAr : art.titleEn}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed mb-4">
                    {isRtl ? art.summaryAr : art.summaryEn}
                  </p>
                </div>

                <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[11px] text-slate-400 truncate max-w-[60%]">
                    {art.author}
                  </span>
                  <button
                    onClick={() => setSelectedArticle(art)}
                    className="text-xs font-bold text-teal-700 hover:text-teal-800 flex items-center gap-1 group-hover:translate-x-0.5 transition-transform"
                  >
                    <span>{t.education.readMore}</span>
                    <ArrowRight className={`w-3.5 h-3.5 ${isRtl ? 'rotate-180' : ''}`} />
                  </button>
                </div>
              </div>
            ))}
          </div>

        </div>
      )}

    </div>
  );
};
