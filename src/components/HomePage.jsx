import { useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  FileSearch,
  LogIn,
  Music2,
  ShieldCheck,
  Sparkles,
  Ticket,
  UserCog,
  UserPlus,
  Users,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { CONCERT_ARTWORK } from '../utils/concertHelpers';
import ClubGallery from './ClubGallery';
import ClubHeader from './ClubHeader';
import ExistingMemberUpdate from './ExistingMemberUpdate';
import HeroCarousel from './HeroCarousel';
import NoticeBoard from './NoticeBoard';
import RegistrationForm from './RegistrationForm';
import SuccessView from './SuccessView';
import TrackApplication from './TrackApplication';

export default function HomePage({
  onStartLogin,
  onGoToLoginWithId,
  onOpenConcert,
}) {
  const { lang } = useLanguage();
  const [activeService, setActiveService] = useState('update'); // 'update' | 'track' | 'register'
  const [submittedData, setSubmittedData] = useState(null);
  const [trackPrefillMobile, setTrackPrefillMobile] = useState('');
  const [promoImgIdx, setPromoImgIdx] = useState(0);
  const [promoImgFailed, setPromoImgFailed] = useState(false);
  const workspaceRef = useRef(null);

  const scrollToWorkspace = () => {
    setTimeout(() => {
      workspaceRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }, 60);
  };

  const handleSelectService = (serviceId, mobilePrefill = '') => {
    if (serviceId === 'track') {
      setTrackPrefillMobile(mobilePrefill);
    }
    if (serviceId === 'register' && mobilePrefill === '') {
      // Keep any in-progress form unless user explicitly resets
    }
    setActiveService(serviceId);
    scrollToWorkspace();
  };

  const serviceCards = [
    {
      id: 'update',
      icon: UserCog,
      badge:
        lang === 'bn'
          ? 'পুরাতন ২৮৩+ সদস্যের জন্য'
          : 'For Existing 283+ Members',
      badgeHighlight: true,
      title:
        lang === 'bn'
          ? 'পুরাতন সদস্য প্রোফাইল আপডেট'
          : 'Existing Member Profile Update',
      desc:
        lang === 'bn'
          ? 'JPS_ID দিয়ে ছবি, মোবাইল নম্বর ও তথ্য আপডেট করুন'
          : 'Update Photo, Mobile & Details via JPS_ID',
      cta: lang === 'bn' ? 'প্রোফাইল খুলুন' : 'Open Profile Update',
    },
    {
      id: 'track',
      icon: FileSearch,
      badge: lang === 'bn' ? 'তাৎক্ষণিক যাচাই' : 'Status & Print',
      badgeHighlight: false,
      title:
        lang === 'bn'
          ? 'আবেদনের অবস্থা ও ফর্ম ডাউনলোড'
          : 'Check Status & Download Form',
      desc:
        lang === 'bn'
          ? 'অনুমোদনের অবস্থা দেখুন ও অফিশিয়াল ফর্ম প্রিন্ট করুন'
          : 'Track Application Approval / Print Official Membership Form',
      cta: lang === 'bn' ? 'স্ট্যাটাস দেখুন' : 'Check Status Now',
    },
    {
      id: 'register',
      icon: UserPlus,
      badge: lang === 'bn' ? 'নতুন আবেদনকারী' : 'New Applicants',
      badgeHighlight: false,
      title:
        lang === 'bn'
          ? 'নতুন সদস্যপদ নিবন্ধন'
          : 'New Membership Registration',
      desc:
        lang === 'bn'
          ? 'নতুন ক্লাব সদস্যপদের জন্য অনলাইনে আবেদন করুন'
          : 'Apply Online for New Club Membership',
      cta: lang === 'bn' ? 'আবেদন শুরু করুন' : 'Apply Online',
    },
  ];

  const workspaceTabs = [
    {
      id: 'update',
      icon: UserCog,
      label: lang === 'bn' ? 'প্রোফাইল আপডেট' : 'Update Profile',
    },
    {
      id: 'track',
      icon: FileSearch,
      label: lang === 'bn' ? 'স্ট্যাটাস ও ফর্ম' : 'Check Status',
    },
    {
      id: 'register',
      icon: UserPlus,
      label: lang === 'bn' ? 'নতুন নিবন্ধন' : 'New Registration',
    },
  ];

  const clubHighlights = [
    {
      icon: Award,
      title: 'Estd. 1952',
      sub:
        lang === 'bn'
          ? '৭০+ বছরের ঐতিহ্যবাহী ক্লাব'
          : 'Over 7 Decades of Heritage',
    },
    {
      icon: Users,
      title: '283+ Registered Members',
      sub:
        lang === 'bn'
          ? 'সক্রিয় সদস্য ও পরিবার'
          : 'Growing Active Club Community',
    },
    {
      icon: Sparkles,
      title: 'Socio-Cultural & Sports Club',
      sub:
        lang === 'bn'
          ? 'ডি.এস.এ. ও এন.ওয়াই.কে. অনুমোদিত'
          : 'Affiliated to D.S.A. & N.Y.K. Jalpaiguri',
    },
    {
      icon: ShieldCheck,
      title: 'Official Digital Member Portal',
      sub:
        lang === 'bn'
          ? 'অনলাইন নিবন্ধন ও ডিজিটাল ফর্ম'
          : 'Verified Member Records & Forms',
    },
  ];

  return (
    <div className="flex flex-col">
      {/* 1. Cinematic Club Hero Banner with Ken Burns Carousel */}
      <HeroCarousel
        onSelectService={(svc) => handleSelectService(svc)}
        onStartLogin={onStartLogin}
      />

      {/* 2. Notice Board & Upcoming Events Strip */}
      <NoticeBoard />

      {/* 2b. Live Concert Online E-Token Booking Promo Banner */}
      <section className="max-w-6xl mx-auto w-full px-4 sm:px-6 pt-8 sm:pt-10">
        <div className="group relative overflow-hidden rounded-2xl bg-gradient-to-r from-slate-950 via-indigo-950 to-emerald-950 border-2 border-amber-400 p-5 sm:p-6 text-white shadow-xl transition-all duration-300 hover:shadow-[0_12px_36px_rgba(251,191,36,0.24)] animate-jps-spotlight">
          {/* Subtle Background Artwork Glaze */}
          {!promoImgFailed && (
            <img
              src={CONCERT_ARTWORK.vip[promoImgIdx]}
              alt=""
              aria-hidden="true"
              onError={() => {
                if (promoImgIdx + 1 < CONCERT_ARTWORK.vip.length) {
                  setPromoImgIdx((i) => i + 1);
                } else {
                  setPromoImgFailed(true);
                }
              }}
              className="pointer-events-none absolute inset-0 w-full h-full object-cover object-left opacity-20 group-hover:opacity-30 group-hover:scale-105 transition-all duration-700"
            />
          )}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/75 to-slate-950/80" />

          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="flex flex-col sm:flex-row sm:items-center gap-4 min-w-0">
              {!promoImgFailed && (
                <div className="w-full sm:w-56 aspect-[9/4] rounded-xl border border-amber-400/70 overflow-hidden shadow-lg shrink-0 bg-slate-950 p-1">
                  <img
                    src={CONCERT_ARTWORK.vip[promoImgIdx]}
                    alt="Live Concert Official Pass Artwork"
                    className="w-full h-full object-contain object-center group-hover:scale-103 transition-transform duration-500"
                  />
                </div>
              )}

              <div className="space-y-2 max-w-2xl min-w-0">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400 text-slate-950 text-[11px] font-black uppercase tracking-wider">
                  <Music2 className="w-3.5 h-3.5" />
                  Live Concert E-Token Booking Open
                </div>
                <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white">
                  Ankita Bhattacharya &amp; Trap Band — 05 Jan 2027 (8 PM Onwards)
                </h2>
                <p className="text-xs sm:text-sm text-amber-100/95 font-medium">
                  Reserve your General (₹500) or VIP (₹1,000) ticket online via
                  UPI, get your official QR E-Token Pass, and collect your
                  physical printed ticket at the Jateswar Club Counter.
                </p>
              </div>
            </div>

            <div className="shrink-0">
              <a
                href="/concert"
                onClick={(e) => {
                  if (onOpenConcert) {
                    e.preventDefault();
                    onOpenConcert();
                  }
                }}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-black shadow-md transition cursor-pointer w-full lg:w-auto"
              >
                <Ticket className="w-4 h-4" />
                Reserve Live Concert Ticket Online (E-Token)
                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Highlighted Member Services Hub (3 Interactive Cards) */}
      <section className="max-w-6xl mx-auto w-full px-4 sm:px-6 py-10 sm:py-14">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <span className="text-xs font-extrabold uppercase tracking-widest text-indigo-700">
              {lang === 'bn' ? 'সদস্য পরিষেবা কেন্দ্র' : 'Member Services Hub'}
            </span>
            <h2 className="mt-1 text-2xl sm:text-3xl font-extrabold text-slate-900">
              {lang === 'bn'
                ? 'আপনি কী করতে চান বেছে নিন'
                : 'Choose a Member Service Below'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onStartLogin}
            className="self-start md:self-auto inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 text-xs sm:text-sm font-bold shadow-xs transition cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            {lang === 'bn'
              ? 'ইতিমধ্যেই নিবন্ধিত? সদস্য লগইন →'
              : 'Already Registered? Member Login →'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {serviceCards.map((card) => {
            const Icon = card.icon;
            const isSelected = activeService === card.id;

            return (
              <button
                key={card.id}
                type="button"
                onClick={() => handleSelectService(card.id)}
                className={`text-left group rounded-2xl p-6 flex flex-col justify-between transition cursor-pointer border-2 ${
                  isSelected
                    ? 'bg-indigo-950 text-white border-amber-400 shadow-xl ring-4 ring-amber-400/15'
                    : 'bg-white text-slate-900 border-slate-200 hover:border-indigo-500 shadow-sm hover:shadow-md'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <div
                      className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
                        isSelected
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-indigo-50 text-indigo-700'
                      }`}
                    >
                      <Icon className="w-6 h-6" />
                    </div>

                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold ${
                        card.badgeHighlight
                          ? 'bg-amber-400 text-slate-950 shadow-2xs'
                          : isSelected
                          ? 'bg-white/15 text-amber-200'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {card.badge}
                    </span>
                  </div>

                  <h3 className="text-lg font-extrabold tracking-tight">
                    {card.title}
                  </h3>
                  <p
                    className={`mt-2 text-sm leading-relaxed ${
                      isSelected ? 'text-slate-200' : 'text-slate-600'
                    }`}
                  >
                    {card.desc}
                  </p>
                </div>

                <div
                  className={`mt-6 pt-4 border-t flex items-center justify-between text-sm font-bold ${
                    isSelected
                      ? 'border-white/15 text-amber-300'
                      : 'border-slate-100 text-indigo-700'
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    {isSelected && <CheckCircle2 className="w-4 h-4" />}
                    {card.cta}
                  </span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Sticky Compact Tab Bar + Active Member Service Workspace */}
      <section
        id="member-workspace"
        ref={workspaceRef}
        className="scroll-mt-16 pb-14"
      >
        {/* Compact Sticky Tab Bar */}
        <div className="sticky top-16 z-30 bg-slate-100/95 backdrop-blur-md border-y border-slate-200 py-2.5 px-3 sm:px-6 shadow-2xs">
          <div className="max-w-4xl mx-auto flex items-center justify-center">
            <div
              role="tablist"
              aria-label="Member services switcher"
              className="w-full sm:w-auto grid grid-cols-3 gap-1.5 rounded-xl bg-white border border-slate-200 p-1 shadow-2xs"
            >
              {workspaceTabs.map((tab) => {
                const Icon = tab.icon;
                const active = activeService === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveService(tab.id)}
                    className={`inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition cursor-pointer ${
                      active
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Active Service Container */}
        <div className="max-w-4xl mx-auto px-3 sm:px-6 pt-6 sm:pt-8">
          {activeService === 'update' && (
            <div className="max-w-2xl mx-auto">
              <ExistingMemberUpdate
                embedded
                onBackHome={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                onGoToLogin={onGoToLoginWithId}
              />
            </div>
          )}

          {activeService === 'track' && (
            <div className="max-w-2xl mx-auto">
              <TrackApplication
                embedded
                initialMobile={trackPrefillMobile}
                onBackHome={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                onGoToLogin={onGoToLoginWithId}
              />
            </div>
          )}

          {activeService === 'register' && (
            <div className="space-y-6">
              {submittedData ? (
                <SuccessView
                  submittedData={submittedData}
                  onReset={() => setSubmittedData(null)}
                  onCheckStatus={(mob) => handleSelectService('track', mob)}
                />
              ) : (
                <>
                  <div className="rounded-2xl overflow-hidden shadow-xs">
                    <ClubHeader />
                  </div>
                  <RegistrationForm
                    onSuccess={(payload) => {
                      setSubmittedData(payload);
                      scrollToWorkspace();
                    }}
                    onTrackApplication={(mob) =>
                      handleSelectService('track', mob)
                    }
                  />
                </>
              )}
            </div>
          )}
        </div>
      </section>

      {/* 4. Club Moments & Photo Gallery + Facebook Connect */}
      <ClubGallery />

      {/* 5. Compact Club Highlights Strip */}
      <section className="bg-white border-t border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {clubHighlights.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-3.5 p-4 rounded-xl bg-slate-50 border border-slate-200/80"
                >
                  <div className="w-10 h-10 rounded-lg bg-indigo-950 text-amber-400 flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900">
                      {item.title}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">
                      {item.sub}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
