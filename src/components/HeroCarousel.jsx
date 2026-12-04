import { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  FileSearch,
  LogIn,
  UserCog,
  UserPlus,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import ClubLogo from './ClubLogo';

export const HERO_SLIDES = [
  {
    src: '/club-photos/slide1.jpg.png',
    captionEn: 'Jateswar Pragati Sangha',
    captionBn: 'জটেশ্বর প্রগতি সংঘ',
  },
  {
    src: '/club-photos/slide2.jpg.png',
    captionEn: 'Social Welfare & Community',
    captionBn: 'সমাজসেবা ও জনকল্যাণ',
  },
  {
    src: '/club-photos/slide3.jpg.png',
    captionEn: 'Cultural Programs',
    captionBn: 'সাংস্কৃতিক অনুষ্ঠান',
  },
  {
    src: '/club-photos/slide4.jpg.png',
    captionEn: 'Sports & Youth',
    captionBn: 'ক্রীড়া ও যুব উন্নয়ন',
  },
  {
    src: '/club-photos/slide5.jpg.png',
    captionEn: 'Heritage Since 1952',
    captionBn: '১৯৫২ সাল থেকে ঐতিহ্য',
  },
];

export default function HeroCarousel({
  onSelectService,
  onStartLogin,
}) {
  const { lang } = useLanguage();
  const [activeIndex, setActiveIndex] = useState(0);
  const [failedSlides, setFailedSlides] = useState({});

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  const handlePrev = () => {
    setActiveIndex(
      (prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length
    );
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev + 1) % HERO_SLIDES.length);
  };

  const markSlideFailed = (idx) => {
    setFailedSlides((prev) => (prev[idx] ? prev : { ...prev, [idx]: true }));
  };

  const currentSlide = HERO_SLIDES[activeIndex];

  return (
    <section className="relative w-full overflow-hidden bg-slate-950 text-white border-b-4 border-amber-500 min-h-[430px] sm:min-h-[490px] flex items-center">
      {/* Background Slides Layer */}
      <div className="absolute inset-0">
        {HERO_SLIDES.map((slide, idx) => {
          const isCurrent = idx === activeIndex;
          const isMissing = Boolean(failedSlides[idx]);

          return (
            <div
              key={slide.src}
              aria-hidden={!isCurrent}
              className={`absolute inset-0 transition-opacity duration-1000 ${
                isCurrent ? 'opacity-100 z-0' : 'opacity-0 pointer-events-none'
              }`}
            >
              {isMissing ? (
                <div className="w-full h-full bg-gradient-to-br from-slate-950 via-indigo-950 to-amber-900/75" />
              ) : (
                <img
                  src={slide.src}
                  alt={slide.captionEn}
                  onError={() => markSlideFailed(idx)}
                  className="w-full h-full object-cover animate-jps-kenburns"
                />
              )}
            </div>
          );
        })}

        {/* Dark Gradient Overlay for Crisp Foreground Readability */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-slate-950/80 via-slate-950/70 to-slate-950/90 z-10"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 w-[38rem] h-[18rem] rounded-full bg-amber-500/15 blur-3xl z-10"
        />
      </div>

      {/* Left / Right Carousel Arrows */}
      <button
        type="button"
        onClick={handlePrev}
        aria-label="Previous slide"
        className="hidden sm:flex absolute left-3 md:left-5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-slate-900/60 hover:bg-slate-900/90 border border-white/20 items-center justify-center text-white transition cursor-pointer"
      >
        <ChevronLeft className="w-5 h-5" />
      </button>

      <button
        type="button"
        onClick={handleNext}
        aria-label="Next slide"
        className="hidden sm:flex absolute right-3 md:right-5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-slate-900/60 hover:bg-slate-900/90 border border-white/20 items-center justify-center text-white transition cursor-pointer"
      >
        <ChevronRight className="w-5 h-5" />
      </button>

      {/* Foreground Content */}
      <div className="relative z-20 w-full max-w-5xl mx-auto px-4 sm:px-8 py-12 sm:py-16 text-center flex flex-col items-center">
        <ClubLogo
          animated
          sizeClass="w-20 h-20 sm:w-24 sm:h-24"
          textClass="text-2xl"
          className="ring-2 ring-amber-400/80 mb-5"
        />

        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-200 text-xs font-bold tracking-wider uppercase mb-3">
          {lang === 'bn' ? currentSlide.captionBn : currentSlide.captionEn}
        </div>

        <h1 className="text-3xl sm:text-5xl md:text-6xl font-extrabold tracking-tight text-white drop-shadow-sm">
          JATESWAR PRAGATI SANGHA
        </h1>

        <p className="mt-3 max-w-3xl text-xs sm:text-base font-medium text-amber-200/95 leading-relaxed">
          Estd. 1952 • Regd. No. S/IL/6804 of 2001-2002 • P.O. Jateswar, Dist.
          Alipurduar, West Bengal
        </p>

        {/* Quick CTA Buttons */}
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => onSelectService('update')}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm shadow-lg shadow-amber-500/20 transition cursor-pointer"
          >
            <UserCog className="w-4 h-4" />
            {lang === 'bn' ? 'প্রোফাইল আপডেট (২৮৩+)' : 'Existing Member Update'}
          </button>

          <button
            type="button"
            onClick={() => onSelectService('register')}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm shadow-lg shadow-indigo-950/40 transition cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            {lang === 'bn' ? 'নতুন সদস্য নিবন্ধন' : 'New Registration'}
          </button>

          <button
            type="button"
            onClick={() => onSelectService('track')}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/25 text-white font-semibold text-sm backdrop-blur-xs transition cursor-pointer"
          >
            <FileSearch className="w-4 h-4" />
            {lang === 'bn' ? 'স্ট্যাটাস দেখুন' : 'Check Status'}
          </button>

          <button
            type="button"
            onClick={onStartLogin}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/25 text-amber-200 font-semibold text-sm backdrop-blur-xs transition cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            {lang === 'bn' ? 'সদস্য লগইন' : 'Member Login'}
          </button>
        </div>

        {/* Dot Indicators */}
        <div
          className="mt-8 flex items-center justify-center gap-2"
          role="tablist"
          aria-label="Hero slide indicators"
        >
          {HERO_SLIDES.map((slide, idx) => (
            <button
              key={slide.src}
              type="button"
              onClick={() => setActiveIndex(idx)}
              aria-label={`Go to slide ${idx + 1}: ${slide.captionEn}`}
              className={`h-2 rounded-full transition-all cursor-pointer ${
                idx === activeIndex
                  ? 'w-7 bg-amber-400'
                  : 'w-2 bg-white/40 hover:bg-white/70'
              }`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
