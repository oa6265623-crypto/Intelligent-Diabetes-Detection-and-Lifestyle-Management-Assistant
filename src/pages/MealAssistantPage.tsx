import React, { useState } from 'react';
import { useLanguage } from '../i18n/LanguageContext';
import { MEAL_RECOMMENDATIONS } from '../data/mockHealthData';
import { DisclaimerBanner } from '../components/DisclaimerBanner';
import { 
  UtensilsCrossed, 
  Coffee, 
  Sun, 
  Moon, 
  CheckCircle2, 
  Sparkles, 
  Scale, 
  RefreshCw, 
  Globe2,
  HeartHandshake
} from 'lucide-react';

export const MealAssistantPage: React.FC = () => {
  const { t, isRtl } = useLanguage();
  const [activeTab, setActiveTab] = useState<'all' | 'breakfast' | 'lunch' | 'dinner'>('all');

  const filteredMeals = MEAL_RECOMMENDATIONS.filter(m => {
    if (activeTab === 'all') return true;
    return m.category === activeTab;
  });

  return (
    <div className="space-y-6 pb-12 max-w-5xl mx-auto">
      
      {/* Title Header */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            {t.meals.title}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {t.meals.subtitle}
          </p>
        </div>

        {/* Tab filters */}
        <div className="inline-flex rounded-xl border border-slate-200 p-1 bg-slate-50 text-xs font-bold shadow-xs">
          {[
            { id: 'all', label: isRtl ? 'كافة الوجبات' : 'All Meals', icon: UtensilsCrossed },
            { id: 'breakfast', label: t.meals.breakfast, icon: Coffee },
            { id: 'lunch', label: t.meals.lunch, icon: Sun },
            { id: 'dinner', label: t.meals.dinner, icon: Moon },
          ].map(tab => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${
                  activeTab === tab.id
                    ? 'bg-white text-teal-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <DisclaimerBanner />

      {/* Advisory Note */}
      <div className="p-4 bg-teal-50/70 border border-teal-200/80 rounded-xl text-teal-950 text-xs leading-relaxed flex items-start gap-2.5">
        <HeartHandshake className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
        <div>
          <span className="font-bold block mb-0.5">{isRtl ? 'إرشاد غذائي مبني على الأدلة السريرية:' : 'Evidence-Based Nutrition Guidelines:'}</span>
          <p>{t.meals.disclaimer}</p>
        </div>
      </div>

      {/* Meals Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredMeals.map((meal) => {
          const isBreakfast = meal.category === 'breakfast';
          const isLunch = meal.category === 'lunch';
          const CategoryIcon = isBreakfast ? Coffee : isLunch ? Sun : Moon;

          return (
            <div
              key={meal.id}
              className="bg-white rounded-2xl border border-slate-200 shadow-xs hover:shadow-md transition-all duration-200 flex flex-col justify-between overflow-hidden group"
            >
              <div>
                {/* Header tag */}
                <div className="p-5 pb-3 border-b border-slate-100 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 bg-teal-50 text-teal-700 rounded-lg">
                      <CategoryIcon className="w-4 h-4" />
                    </div>
                    <span className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                      {isBreakfast ? t.meals.breakfast : isLunch ? t.meals.lunch : t.meals.dinner}
                    </span>
                  </div>

                  <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                    Low GI
                  </span>
                </div>

                <div className="p-5 space-y-4">
                  {/* Title & Desc */}
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm leading-snug group-hover:text-teal-700 transition-colors">
                      {isRtl ? meal.titleAr : meal.titleEn}
                    </h3>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      {isRtl ? meal.descriptionAr : meal.descriptionEn}
                    </p>
                  </div>

                  {/* Ingredients */}
                  <div>
                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5">
                      {t.meals.ingredients}
                    </span>
                    <ul className="space-y-1">
                      {(isRtl ? meal.ingredientsAr : meal.ingredientsEn).map((ing, iIdx) => (
                        <li key={iIdx} className="text-xs text-slate-700 flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-teal-500 shrink-0" />
                          <span>{ing}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Portion Reminder */}
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 text-xs">
                    <div className="flex items-center gap-1.5 font-bold text-slate-800 mb-0.5">
                      <Scale className="w-3.5 h-3.5 text-amber-600" />
                      <span>{t.meals.portionReminder}</span>
                    </div>
                    <p className="text-slate-600 text-[11px] leading-relaxed">
                      {isRtl ? meal.portionReminderAr : meal.portionReminderEn}
                    </p>
                  </div>

                  {/* Cultural Note */}
                  {(meal.culturalNoteEn || meal.culturalNoteAr) && (
                    <div className="text-[11px] text-teal-800 flex items-start gap-1.5 bg-teal-50/50 p-2 rounded-lg">
                      <Globe2 className="w-3.5 h-3.5 text-teal-600 shrink-0 mt-0.5" />
                      <span>{isRtl ? meal.culturalNoteAr : meal.culturalNoteEn}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Bottom Alternative Swaps */}
              <div className="p-4 bg-slate-50 border-t border-slate-100 text-xs text-slate-600">
                <span className="font-semibold text-slate-700 block mb-0.5">
                  {t.meals.alternatives}:
                </span>
                <p className="text-[11px] text-slate-500">
                  {isRtl ? meal.alternativesAr : meal.alternativesEn}
                </p>
              </div>

            </div>
          );
        })}
      </div>

    </div>
  );
};
