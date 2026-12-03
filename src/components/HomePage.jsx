import {
  ArrowRight,
  Award,
  Calendar,
  FileSearch,
  MapPin,
  Receipt,
  ShieldCheck,
  UserCog,
  UserPlus,
  Users,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export default function HomePage({
  onStartRegistration,
  onStartTrack,
  onStartUpdate,
  onStartLogin,
}) {
  const { t } = useLanguage();

  const cards = [
    {
      id: 'reg',
      icon: UserPlus,
      title: t('cardRegTitle'),
      desc: t('cardRegDesc'),
      btnLabel: t('cardRegBtn'),
      onClick: onStartRegistration,
      highlightBorder: 'border-indigo-600/20 hover:border-indigo-600',
    },
    {
      id: 'update',
      icon: UserCog,
      title: t('cardUpdateTitle'),
      desc: t('cardUpdateDesc'),
      btnLabel: t('cardUpdateBtn'),
      onClick: onStartUpdate,
      highlightBorder: 'border-slate-200 hover:border-indigo-600',
    },
    {
      id: 'login',
      icon: Receipt,
      title: t('cardLoginTitle'),
      desc: t('cardLoginDesc'),
      btnLabel: t('cardLoginBtn'),
      onClick: onStartLogin,
      highlightBorder: 'border-slate-200 hover:border-indigo-600',
    },
    {
      id: 'track',
      icon: FileSearch,
      title: t('cardTrackTitle'),
      desc: t('cardTrackDesc'),
      btnLabel: t('cardTrackBtn'),
      onClick: onStartTrack,
      highlightBorder: 'border-slate-200 hover:border-indigo-600',
    },
  ];

  return (
    <div className="flex flex-col">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 text-white border-b-4 border-amber-500">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[36rem] h-[20rem] rounded-full bg-amber-500/10 blur-3xl"
        />

        <div className="relative max-w-5xl mx-auto px-4 sm:px-6 py-14 sm:py-20 text-center">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-500/15 border border-amber-400/35 text-amber-200 text-xs sm:text-sm font-semibold tracking-wide mb-6">
            <Award className="w-4 h-4 text-amber-400 shrink-0" />
            {t('heroBadge')}
          </div>

          <h1 className="text-3xl sm:text-5xl md:text-6xl font-extrabold tracking-tight text-white">
            {t('heroTitle')}
          </h1>

          <p className="mt-4 max-w-2xl mx-auto text-sm sm:text-lg text-slate-200 leading-relaxed">
            {t('heroSubtitle')}
          </p>

          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={onStartRegistration}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-slate-950 font-bold text-sm sm:text-base shadow-lg shadow-amber-500/20 transition cursor-pointer"
            >
              <UserPlus className="w-5 h-5" />
              {t('heroCta')}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* Member Services Grid */}
      <section className="max-w-6xl mx-auto w-full px-4 sm:px-6 py-12 sm:py-16">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <span className="text-xs font-bold uppercase tracking-widest text-indigo-700">
            {t('servicesEyebrow')}
          </span>
          <h2 className="mt-1.5 text-2xl sm:text-3xl font-extrabold text-slate-900">
            {t('servicesTitle')}
          </h2>
          <p className="mt-2 text-sm text-slate-600">{t('servicesSubtitle')}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {cards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.id}
                className={`group bg-white rounded-2xl border-2 ${card.highlightBorder} shadow-sm hover:shadow-md p-6 flex flex-col justify-between transition`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center">
                      <Icon className="w-6 h-6" />
                    </div>
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      {t('activeBadge')}
                    </span>
                  </div>

                  <h3 className="text-lg font-bold text-slate-900">
                    {card.title}
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                    {card.desc}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={card.onClick}
                  className="mt-6 w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white font-semibold text-sm transition cursor-pointer"
                >
                  {card.btnLabel}
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* About / Club Info Strip */}
      <section className="bg-white border-y border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="flex items-start gap-4 p-4 rounded-xl bg-slate-50 border border-slate-100">
              <div className="w-11 h-11 rounded-lg bg-indigo-950 text-amber-400 flex items-center justify-center shrink-0">
                <Calendar className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
                  {t('aboutEstdTitle')}
                </h3>
                <p className="mt-1 text-xs sm:text-sm text-slate-600">
                  {t('aboutEstdDesc')}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4 p-4 rounded-xl bg-slate-50 border border-slate-100">
              <div className="w-11 h-11 rounded-lg bg-indigo-950 text-amber-400 flex items-center justify-center shrink-0">
                <MapPin className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
                  {t('aboutLocTitle')}
                </h3>
                <p className="mt-1 text-xs sm:text-sm text-slate-600">
                  {t('aboutLocDesc')}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4 p-4 rounded-xl bg-slate-50 border border-slate-100">
              <div className="w-11 h-11 rounded-lg bg-indigo-950 text-amber-400 flex items-center justify-center shrink-0">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
                  {t('aboutClubTitle')}
                </h3>
                <p className="mt-1 text-xs sm:text-sm text-slate-600">
                  {t('aboutClubDesc')}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
