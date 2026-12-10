import React, { useState, useMemo } from 'react';
import { useLanguage } from '../i18n/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import { useHealthData } from '../contexts/HealthDataContext';
import { DisclaimerBanner } from '../components/DisclaimerBanner';
import { convertGlucose } from '../services/glucoseAnalysis';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js';
import { Line, Bar, Doughnut } from 'react-chartjs-2';
import {
  Droplet,
  BrainCircuit,
  TrendingUp,
  CalendarCheck,
  Plus,
  History,
  UtensilsCrossed,
  MessageSquareWarning,
  Sparkles,
  AlertCircle,
  Clock,
  ArrowUpRight,
  ArrowDownRight,
  Minus
} from 'lucide-react';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

interface DashboardPageProps {
  onNavigate: (page: string) => void;
  onOpenQuickAdd: () => void;
  onOpenEmergency: () => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  onNavigate,
  onOpenQuickAdd,
  onOpenEmergency
}) => {
  const { t, isRtl } = useLanguage();
  const { user } = useAuth();
  const { readings, latestReading, latestRisk, dailyTip, preferredUnit } = useHealthData();

  const [dateFilterDays, setDateFilterDays] = useState<number>(14);

  // Filtered readings by date
  const filteredReadings = useMemo(() => {
    if (dateFilterDays === 0) return readings;
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - dateFilterDays);
    return readings.filter(r => new Date(r.recordedAt) >= cutoff);
  }, [readings, dateFilterDays]);

  // Chronologically sorted (oldest first) for line charts
  const chronologicalReadings = useMemo(() => {
    return [...filteredReadings].sort(
      (a, b) => new Date(a.recordedAt).getTime() - new Date(b.recordedAt).getTime()
    );
  }, [filteredReadings]);

  // Statistics
  const stats = useMemo(() => {
    const total = readings.length;
    if (total === 0) {
      return {
        avg7Days: null,
        loggedToday: false,
        trendDirection: 'neutral' as const
      };
    }

    const todayStr = new Date().toISOString().slice(0, 10);
    const loggedToday = readings.some(r => r.recordedAt.startsWith(todayStr));

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const last7 = readings.filter(r => new Date(r.recordedAt) >= sevenDaysAgo);
    
    const avg = last7.length > 0
      ? Math.round(last7.reduce((s, r) => s + r.glucoseValue, 0) / last7.length)
      : Math.round(readings.reduce((s, r) => s + r.glucoseValue, 0) / total);

    let trendDirection: 'up' | 'down' | 'neutral' = 'neutral';
    if (readings.length >= 2) {
      if (readings[0].glucoseValue > readings[1].glucoseValue + 5) trendDirection = 'up';
      else if (readings[0].glucoseValue < readings[1].glucoseValue - 5) trendDirection = 'down';
    }

    return { avg7Days: avg, loggedToday, trendDirection };
  }, [readings]);

  // Format value according to preferred unit
  const formatVal = (mgDl: number | null | undefined) => {
    if (mgDl == null) return '--';
    if (preferredUnit === 'mmol/L') {
      return `${convertGlucose(mgDl, 'mg/dL', 'mmol/L')} mmol/L`;
    }
    return `${mgDl} mg/dL`;
  };

  // 1. Line Chart Data (Trend over time)
  const lineChartData = useMemo(() => {
    const labels = chronologicalReadings.map(r => 
      new Date(r.recordedAt).toLocaleDateString([], { month: 'numeric', day: 'numeric' })
    );

    const dataPoints = chronologicalReadings.map(r => 
      preferredUnit === 'mmol/L' 
        ? convertGlucose(r.glucoseValue, 'mg/dL', 'mmol/L') 
        : r.glucoseValue
    );

    const normalBaseline = preferredUnit === 'mmol/L' ? 5.5 : 100;

    return {
      labels,
      datasets: [
        {
          label: isRtl ? `قيمة السكر (${preferredUnit})` : `Glucose (${preferredUnit})`,
          data: dataPoints,
          borderColor: '#0d9488', // teal-600
          backgroundColor: 'rgba(13, 148, 136, 0.08)',
          tension: 0.35,
          fill: true,
          pointBackgroundColor: '#0f766e',
          pointRadius: 4,
          pointHoverRadius: 6,
        },
        {
          label: isRtl ? 'الحد الأعلى للصيام الطبيعي' : 'Target Fasting Limit',
          data: labels.map(() => normalBaseline),
          borderColor: '#94a3b8',
          borderDash: [5, 5],
          pointRadius: 0,
          fill: false,
        }
      ]
    };
  }, [chronologicalReadings, preferredUnit, isRtl]);

  // 2. Bar Chart Data (Comparison by Timing)
  const barChartData = useMemo(() => {
    const timings: ('fasting' | 'before_meal' | 'after_meal' | 'bedtime' | 'random')[] = [
      'fasting', 'before_meal', 'after_meal', 'bedtime'
    ];

    const labels = timings.map(tm => {
      switch (tm) {
        case 'fasting': return isRtl ? 'صيام' : 'Fasting';
        case 'before_meal': return isRtl ? 'قبل الوجبة' : 'Pre-Meal';
        case 'after_meal': return isRtl ? 'بعد الوجبة' : 'Post-Meal';
        case 'bedtime': return isRtl ? 'قبل النوم' : 'Bedtime';
        default: return tm;
      }
    });

    const averages = timings.map(tm => {
      const match = filteredReadings.filter(r => r.measurementTiming === tm);
      if (match.length === 0) return 0;
      const sum = match.reduce((s, r) => s + r.glucoseValue, 0);
      const avg = sum / match.length;
      return preferredUnit === 'mmol/L'
        ? Number(convertGlucose(avg, 'mg/dL', 'mmol/L'))
        : Math.round(avg);
    });

    return {
      labels,
      datasets: [
        {
          label: isRtl ? `متوسط القراءة (${preferredUnit})` : `Average Level (${preferredUnit})`,
          data: averages,
          backgroundColor: [
            'rgba(13, 148, 136, 0.8)',
            'rgba(14, 165, 233, 0.8)',
            'rgba(245, 158, 11, 0.8)',
            'rgba(139, 92, 246, 0.8)'
          ],
          borderRadius: 8,
        }
      ]
    };
  }, [filteredReadings, preferredUnit, isRtl]);

  // 3. Doughnut Chart (Categories Distribution)
  const doughnutChartData = useMemo(() => {
    const normal = filteredReadings.filter(r => r.interpretation.category === 'normal').length;
    const elevated = filteredReadings.filter(r => r.interpretation.category === 'elevated').length;
    const high = filteredReadings.filter(r => r.interpretation.category === 'high' || r.interpretation.category === 'critical_high').length;
    const hypo = filteredReadings.filter(r => r.interpretation.category === 'hypoglycemia').length;

    return {
      labels: [
        isRtl ? 'طبيعي' : 'Normal Target',
        isRtl ? 'مرتفع باعتدال' : 'Elevated',
        isRtl ? 'مرتفع جداً' : 'High / Spike',
        isRtl ? 'هبوط سكر' : 'Hypoglycemia'
      ],
      datasets: [
        {
          data: [normal, elevated, high, hypo],
          backgroundColor: ['#10b981', '#f59e0b', '#ef4444', '#6366f1'],
          borderWidth: 2,
          borderColor: '#ffffff'
        }
      ]
    };
  }, [filteredReadings, isRtl]);

  return (
    <div className="space-y-6 pb-12">
      
      {/* Top Welcome Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/90 shadow-xs">
        <div className="flex flex-col gap-1">
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 leading-snug">
            {t.dashboard.title}
          </h1>
          <p className="text-sm text-slate-500 leading-normal">
            {t.dashboard.welcomeBack}, <span className="font-semibold text-slate-800">{user?.name}</span>
          </p>
        </div>

        {/* Quick Add Reading Button */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={onOpenQuickAdd}
            className="px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs sm:text-sm shadow-xs hover:shadow-sm transition flex items-center gap-2"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>{t.dashboard.logReadingAction}</span>
          </button>
        </div>
      </div>

      <DisclaimerBanner />

      {/* Summary Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">

        {/* Metric 1: Latest Reading */}
        <div className="bg-white rounded-2xl p-5 sm:p-6 border border-slate-200/90 shadow-xs flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 text-slate-500">
              <span className="text-xs font-semibold leading-normal">{t.dashboard.summary.latestReading}</span>
              <Droplet className="w-4 h-4 text-teal-600 shrink-0" />
            </div>

            <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 leading-tight" dir="ltr">
              {latestReading ? formatVal(latestReading.glucoseValue) : '--'}
            </div>
          </div>

          <div className="pt-3.5 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
            {latestReading ? (
              <>
                <span className={`inline-flex items-center gap-1.5 font-semibold ${
                  latestReading.interpretation.category === 'normal'
                    ? 'text-emerald-700'
                    : latestReading.interpretation.category === 'elevated'
                    ? 'text-amber-700'
                    : 'text-rose-700'
                }`}>
                  <span className={`w-2 h-2 rounded-full ${
                    latestReading.interpretation.category === 'normal'
                      ? 'bg-emerald-500'
                      : latestReading.interpretation.category === 'elevated'
                      ? 'bg-amber-500'
                      : 'bg-rose-500'
                  }`} />
                  {latestReading.interpretation.category === 'normal'
                    ? (isRtl ? 'طبيعي' : 'Normal')
                    : latestReading.interpretation.category === 'elevated'
                    ? (isRtl ? 'مرتفع قليلاً' : 'Elevated')
                    : latestReading.interpretation.category === 'hypoglycemia'
                    ? (isRtl ? 'هبوط' : 'Low')
                    : (isRtl ? 'مرتفع' : 'High')}
                </span>
                <span className="text-slate-400 text-[11px] font-mono" dir="ltr">
                  {new Date(latestReading.recordedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </>
            ) : (
              <span className="text-slate-400 text-xs">{t.dashboard.never}</span>
            )}
          </div>
        </div>

        {/* Metric 2: ML Risk Score */}
        <div className="bg-white rounded-2xl p-5 sm:p-6 border border-slate-200/90 shadow-xs flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 text-slate-500">
              <span className="text-xs font-semibold leading-normal">{t.dashboard.summary.riskScore}</span>
              <BrainCircuit className="w-4 h-4 text-purple-600 shrink-0" />
            </div>

            <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 flex items-baseline gap-2 flex-wrap leading-tight">
              <span dir="ltr">{latestRisk ? `${Math.round(latestRisk.probability * 100)}%` : '--'}</span>
              <span className="text-xs font-medium text-slate-400">
                {isRtl ? 'احتمالية الخطر' : 'probability'}
              </span>
            </div>
          </div>

          <div className="pt-3.5 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
            {latestRisk ? (
              <span className={`inline-flex items-center gap-1.5 font-semibold ${
                latestRisk.riskCategory === 'low'
                  ? 'text-emerald-700'
                  : latestRisk.riskCategory === 'moderate'
                  ? 'text-amber-700'
                  : 'text-rose-700'
              }`}>
                <span className={`w-2 h-2 rounded-full ${
                  latestRisk.riskCategory === 'low'
                    ? 'bg-emerald-500'
                    : latestRisk.riskCategory === 'moderate'
                    ? 'bg-amber-500'
                    : 'bg-rose-500'
                }`} />
                {latestRisk.riskCategory === 'low' ? t.risk.levelLow : latestRisk.riskCategory === 'moderate' ? t.risk.levelModerate : t.risk.levelHigh}
              </span>
            ) : (
              <button
                onClick={() => onNavigate('risk')}
                className="text-teal-700 font-semibold hover:underline text-xs"
              >
                {t.risk.runBtn}
              </button>
            )}
            <span className="text-slate-400 text-[11px]">Random Forest</span>
          </div>
        </div>

        {/* Metric 3: 7-Day Average */}
        <div className="bg-white rounded-2xl p-5 sm:p-6 border border-slate-200/90 shadow-xs flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 text-slate-500">
              <span className="text-xs font-semibold leading-normal">{t.dashboard.summary.avgGlucose}</span>
              <TrendingUp className="w-4 h-4 text-blue-600 shrink-0" />
            </div>

            <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 flex items-center gap-2 leading-tight">
              <span dir="ltr">{formatVal(stats.avg7Days)}</span>
              {stats.trendDirection === 'up' && <ArrowUpRight className="w-5 h-5 text-amber-500 shrink-0" />}
              {stats.trendDirection === 'down' && <ArrowDownRight className="w-5 h-5 text-emerald-500 shrink-0" />}
              {stats.trendDirection === 'neutral' && <Minus className="w-5 h-5 text-slate-300 shrink-0" />}
            </div>
          </div>

          <div className="pt-3.5 border-t border-slate-100 text-xs text-slate-500 flex items-center justify-between gap-2">
            <span>{t.dashboard.summary.totalReadings}: {readings.length}</span>
            <span className="text-teal-700 font-semibold">{t.dashboard.charts.filter7Days}</span>
          </div>
        </div>

        {/* Metric 4: Today Tracking Status */}
        <div className="bg-white rounded-2xl p-5 sm:p-6 border border-slate-200/90 shadow-xs flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 text-slate-500">
              <span className="text-xs font-semibold leading-normal">{t.dashboard.summary.todayStatus}</span>
              <CalendarCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            </div>

            <div className="text-base sm:text-lg font-bold text-slate-800 leading-snug">
              {stats.loggedToday ? (
                <span className="text-emerald-700 flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
                  <span>{t.dashboard.summary.loggedToday}</span>
                </span>
              ) : (
                <span className="text-amber-700 flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0" />
                  <span>{t.dashboard.summary.pendingLog}</span>
                </span>
              )}
            </div>
          </div>

          <div className="pt-3.5 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
            <span className="text-slate-400 text-[11px]">
              {new Date().toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}
            </span>
            {!stats.loggedToday && (
              <button
                onClick={onOpenQuickAdd}
                className="text-teal-700 font-bold hover:underline text-xs"
              >
                {t.nav.quickAdd}
              </button>
            )}
          </div>
        </div>

      </div>

      {/* Date Filter & Chart Section */}
      <div className="space-y-5">

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-slate-900 leading-snug">
              {t.dashboard.charts.trendTitle}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 leading-normal">
              {t.dashboard.charts.trendSubtitle}
            </p>
          </div>

          {/* Timeframe Filter Buttons */}
          <div className="inline-flex rounded-xl border border-slate-200 p-0.5 bg-white text-xs font-semibold self-start sm:self-auto shadow-xs">
            {[
              { days: 7, label: t.dashboard.charts.filter7Days },
              { days: 14, label: t.dashboard.charts.filter14Days },
              { days: 30, label: t.dashboard.charts.filter30Days },
              { days: 0, label: t.dashboard.charts.filterAll }
            ].map(f => (
              <button
                key={f.days}
                onClick={() => setDateFilterDays(f.days)}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  dateFilterDays === f.days
                    ? 'bg-teal-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Empty state check */}
        {chronologicalReadings.length === 0 ? (
          <div className="bg-white rounded-2xl p-12 text-center border border-slate-200">
            <Droplet className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <h3 className="text-base font-bold text-slate-800">
              {t.dashboard.emptyStateReadings}
            </h3>
            <button
              onClick={onOpenQuickAdd}
              className="mt-4 px-4 py-2 bg-teal-600 text-white text-xs font-bold rounded-xl hover:bg-teal-700 transition"
            >
              {t.dashboard.logReadingAction}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            
            {/* Chart 1: Continuous Line Trend (2 Columns on large screens) */}
            <div className="lg:col-span-2 bg-white rounded-2xl p-6 border border-slate-200/90 shadow-xs flex flex-col justify-between gap-3">
              <div>
                <span className="text-sm font-bold text-slate-800 block leading-snug">
                  {isRtl ? 'تحليل الاتجاه الزمني المستمر' : 'Longitudinal Glycemic Trajectory'}
                </span>
              </div>
              <div className="h-64 sm:h-72 w-full">
                <Line
                  data={lineChartData}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                      legend: { position: 'top', labels: { boxWidth: 12, font: { size: 11 } } },
                      tooltip: { padding: 10, cornerRadius: 8 }
                    },
                    scales: {
                      y: {
                        beginAtZero: false,
                        grid: { color: '#f1f5f9' },
                        ticks: { font: { size: 11 } }
                      },
                      x: {
                        grid: { display: false },
                        ticks: { font: { size: 11 } }
                      }
                    }
                  }}
                />
              </div>
            </div>

            {/* Chart 3: Doughnut Distribution (1 Column) */}
            <div className="bg-white rounded-2xl p-6 border border-slate-200/90 shadow-xs flex flex-col justify-between gap-3">
              <div className="space-y-1">
                <span className="text-sm font-bold text-slate-800 block leading-snug">
                  {t.dashboard.charts.pieTitle}
                </span>
                <p className="text-xs text-slate-500 leading-normal">
                  {t.dashboard.charts.pieSubtitle}
                </p>
              </div>
              <div className="h-56 sm:h-64 w-full flex items-center justify-center">
                <Doughnut
                  data={doughnutChartData}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                      legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 10 } } }
                    },
                    cutout: '68%'
                  }}
                />
              </div>
            </div>

            {/* Chart 2: Timing Bar Chart (Full Width on bottom) */}
            <div className="lg:col-span-3 bg-white rounded-2xl p-6 border border-slate-200/90 shadow-xs space-y-4">
              <div className="space-y-1">
                <span className="text-sm font-bold text-slate-800 block leading-snug">
                  {t.dashboard.charts.barTitle}
                </span>
                <p className="text-xs text-slate-500 leading-normal">
                  {t.dashboard.charts.barSubtitle}
                </p>
              </div>
              <div className="h-56 sm:h-64 w-full">
                <Bar
                  data={barChartData}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                      legend: { display: false }
                    },
                    scales: {
                      y: {
                        beginAtZero: true,
                        grid: { color: '#f1f5f9' },
                        ticks: { font: { size: 11 } }
                      },
                      x: {
                        grid: { display: false },
                        ticks: { font: { size: 11 } }
                      }
                    }
                  }}
                />
              </div>
            </div>

          </div>
        )}
      </div>

      {/* Quick Action Buttons Grid */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200/90 shadow-xs">
        <h3 className="text-sm font-bold text-slate-800 mb-4 leading-snug">
          {t.dashboard.quickActionsTitle}
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          <button
            onClick={() => onNavigate('history')}
            className="p-4 rounded-xl bg-slate-50/80 hover:bg-teal-50 text-slate-700 hover:text-teal-800 text-xs sm:text-sm font-semibold transition flex items-center gap-3"
          >
            <History className="w-4 h-4 text-teal-600 shrink-0" />
            <span className="truncate leading-normal">{t.dashboard.viewHistoryAction}</span>
          </button>

          <button
            onClick={() => onNavigate('meals')}
            className="p-4 rounded-xl bg-slate-50/80 hover:bg-emerald-50 text-slate-700 hover:text-emerald-800 text-xs sm:text-sm font-semibold transition flex items-center gap-3"
          >
            <UtensilsCrossed className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="truncate leading-normal">{t.dashboard.openMealsAction}</span>
          </button>

          <button
            onClick={() => onNavigate('chat')}
            className="p-4 rounded-xl bg-slate-50/80 hover:bg-purple-50 text-slate-700 hover:text-purple-800 text-xs sm:text-sm font-semibold transition flex items-center gap-3"
          >
            <MessageSquareWarning className="w-4 h-4 text-purple-600 shrink-0" />
            <span className="truncate leading-normal">{t.dashboard.openChatbotAction}</span>
          </button>

          <button
            onClick={() => onNavigate('education')}
            className="p-4 rounded-xl bg-slate-50/80 hover:bg-amber-50 text-slate-700 hover:text-amber-800 text-xs sm:text-sm font-semibold transition flex items-center gap-3"
          >
            <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
            <span className="truncate leading-normal">{t.dashboard.viewTipsAction}</span>
          </button>
        </div>
      </div>

      {/* Daily Tip Widget */}
      {dailyTip && (
        <div className="bg-teal-50/70 rounded-2xl p-5 sm:p-6 border border-teal-200/70 flex items-start gap-4">
          <div className="p-2.5 bg-teal-600 text-white rounded-xl shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div className="space-y-1.5 min-w-0">
            <span className="text-xs font-bold text-teal-800 block leading-snug">
              {t.education.dailyTipTitle} • {dailyTip.category}
            </span>
            <p className="text-sm text-slate-800 font-medium leading-relaxed">
              {isRtl ? dailyTip.contentAr : dailyTip.contentEn}
            </p>
          </div>
        </div>
      )}

    </div>
  );
};
