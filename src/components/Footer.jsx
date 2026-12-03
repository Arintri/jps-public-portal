import { useLanguage } from '../context/LanguageContext';

export default function Footer() {
  const { t } = useLanguage();

  return (
    <footer className="bg-slate-950 text-slate-300 border-t border-slate-800">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 text-center space-y-2">
        <p className="text-sm font-bold text-white tracking-wide">
          {t('clubNameCaps')}
        </p>
        <p className="text-xs text-amber-300/90 font-medium">
          {t('clubSubtitle')} • {t('clubAffiliation')}
        </p>
        <p className="text-xs text-slate-400">{t('clubAddress')}</p>
        <div className="pt-3 border-t border-slate-800/80 text-xs text-slate-400">
          {t('footerRights')}
        </div>
      </div>
    </footer>
  );
}
