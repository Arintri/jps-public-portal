import { useLanguage } from '../context/LanguageContext';

export default function ClubHeader() {
  const { t } = useLanguage();

  return (
    <header className="bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white shadow-md border-b-4 border-amber-500">
      <div className="max-w-3xl mx-auto px-4 py-6 sm:py-8 text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/30 text-amber-300 text-xs font-semibold tracking-wider uppercase mb-3">
          {t('portalBadge')}
        </div>

        <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold tracking-wide text-white">
          {t('clubNameCaps')}
        </h1>

        <p className="mt-2 text-xs sm:text-sm font-medium text-amber-200 tracking-wide">
          {t('clubSubtitle')}
        </p>

        <p className="mt-1 text-xs sm:text-sm text-slate-200">
          {t('clubAffiliation')}
        </p>

        <p className="mt-1 text-xs sm:text-sm font-semibold text-slate-300 tracking-wide">
          {t('clubAddress')}
        </p>

        <div className="mt-5 inline-block bg-white text-slate-900 px-5 py-1.5 rounded-md font-bold text-xs sm:text-sm tracking-widest uppercase shadow-sm">
          {t('sectionNewMembers')}
        </div>
      </div>
    </header>
  );
}
