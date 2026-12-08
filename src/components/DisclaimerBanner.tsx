import React from 'react';
import { useLanguage } from '../i18n/LanguageContext';
import { AlertCircle } from 'lucide-react';

interface DisclaimerBannerProps {
  full?: boolean;
}

export const DisclaimerBanner: React.FC<DisclaimerBannerProps> = ({ full = false }) => {
  const { t } = useLanguage();

  return (
    <div className="bg-amber-50/90 border border-amber-200/80 rounded-xl p-3 text-amber-900 text-xs sm:text-sm flex items-start gap-2.5 shadow-xs">
      <AlertCircle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
      <div className="leading-relaxed">
        <span className="font-semibold text-amber-950">
          {full ? t.disclaimerFull : t.disclaimerShort}
        </span>
      </div>
    </div>
  );
};
