import { useEffect, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Share2,
  X,
  ZoomIn,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export const CLUB_FACEBOOK_URL =
  'https://www.facebook.com/people/%E0%A6%9C%E0%A6%9F%E0%A7%87%E0%A6%B6%E0%A7%8D%E0%A6%AC%E0%A6%B0-%E0%A6%AA%E0%A7%8D%E0%A6%B0%E0%A6%97%E0%A6%A4%E0%A6%BF-%E0%A6%B8%E0%A6%82%E0%A6%98/100069496549087/';

export const GALLERY_PHOTOS = [
  {
    src: '/club-photos/slide1.jpg.png',
    captionEn: 'Jateswar Pragati Sangha',
    captionBn: 'জটেশ্বর প্রগতি সংঘ',
  },
  {
    src: '/club-photos/slide2.jpg.png',
    captionEn: 'Community Service',
    captionBn: 'সমাজসেবা ও জনকল্যাণ',
  },
  {
    src: '/club-photos/slide3.jpg.png',
    captionEn: 'Cultural Program',
    captionBn: 'সাংস্কৃতিক অনুষ্ঠান',
  },
  {
    src: '/club-photos/slide4.jpg.png',
    captionEn: 'Sports & Youth',
    captionBn: 'ক্রীড়া ও যুব উন্নয়ন',
  },
];

export default function ClubGallery() {
  const { lang } = useLanguage();
  const [lightboxIdx, setLightboxIdx] = useState(null);
  const [failedImages, setFailedImages] = useState({});

  const isLightboxOpen = lightboxIdx !== null;

  useEffect(() => {
    if (!isLightboxOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setLightboxIdx(null);
      } else if (e.key === 'ArrowRight') {
        setLightboxIdx((prev) =>
          prev === null ? null : (prev + 1) % GALLERY_PHOTOS.length
        );
      } else if (e.key === 'ArrowLeft') {
        setLightboxIdx((prev) =>
          prev === null
            ? null
            : (prev - 1 + GALLERY_PHOTOS.length) % GALLERY_PHOTOS.length
        );
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isLightboxOpen]);

  const activePhoto =
    lightboxIdx !== null ? GALLERY_PHOTOS[lightboxIdx] : null;

  return (
    <section className="max-w-6xl mx-auto w-full px-4 sm:px-6 pb-14 space-y-8">
      {/* Gallery Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-widest text-indigo-700">
            <Camera className="w-3.5 h-3.5" />
            {lang === 'bn' ? 'ছবির গ্যালারি' : 'Photo Gallery'}
          </span>
          <h2 className="mt-1 text-2xl sm:text-3xl font-extrabold text-slate-900">
            {lang === 'bn'
              ? 'সংঘের মুহূর্ত ও গ্যালারি'
              : 'Club Moments & Gallery'}
          </h2>
        </div>

        <p className="text-xs sm:text-sm text-slate-600">
          {lang === 'bn'
            ? 'বড় করে দেখতে যেকোনো ছবিতে ক্লিক করুন'
            : 'Click any photo to view full-size'}
        </p>
      </div>

      {/* Responsive 2-col Mobile / 4-col Desktop Photo Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5">
        {GALLERY_PHOTOS.map((photo, idx) => {
          const caption = lang === 'bn' ? photo.captionBn : photo.captionEn;
          const isFailed = Boolean(failedImages[idx]);

          return (
            <button
              key={photo.src}
              type="button"
              onClick={() => setLightboxIdx(idx)}
              className="group relative aspect-[4/3] rounded-2xl overflow-hidden bg-slate-900 border border-slate-200 shadow-sm hover:shadow-lg transition text-left cursor-pointer"
            >
              {isFailed ? (
                <div className="w-full h-full bg-gradient-to-br from-slate-900 via-indigo-950 to-amber-900/70 flex items-center justify-center p-4 text-center text-amber-200 text-xs font-bold">
                  {caption}
                </div>
              ) : (
                <img
                  src={photo.src}
                  alt={photo.captionEn}
                  onError={() =>
                    setFailedImages((prev) => ({ ...prev, [idx]: true }))
                  }
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
              )}

              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-transparent opacity-90 group-hover:opacity-100 transition-opacity" />

              <div className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-slate-950/60 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                <ZoomIn className="w-4 h-4" />
              </div>

              <div className="absolute inset-x-0 bottom-0 p-3">
                <p className="text-xs sm:text-sm font-bold text-white drop-shadow-xs">
                  {caption}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Official Social Connect Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-slate-900 via-indigo-950 to-blue-950 text-white p-6 sm:p-8 shadow-md border border-indigo-900 flex flex-col md:flex-row items-center justify-between gap-5">
        <div className="text-center md:text-left space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-amber-300">
            <Share2 className="w-3.5 h-3.5" />
            Official Social Connect
          </div>
          <h3 className="text-xl sm:text-2xl font-extrabold tracking-tight">
            {lang === 'bn'
              ? 'জটেশ্বর প্রগতি সংঘের ফেসবুক পেজে যুক্ত থাকুন'
              : 'Stay Connected with Jateswar Pragati Sangha'}
          </h3>
          <p className="text-xs sm:text-sm text-slate-300 max-w-2xl">
            {lang === 'bn'
              ? 'ক্লাবের সমস্ত অনুষ্ঠান, খেলাধুলা ও সমাজসেবামূলক কার্যক্রমের নিয়মিত ছবি ও আপডেট পেতে আমাদের অফিশিয়াল ফেসবুক পেজ ফলো করুন।'
              : 'Follow our official Facebook page for event photos, tournament updates, and community announcements.'}
          </p>
        </div>

        <a
          href={CLUB_FACEBOOK_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl bg-[#1877F2] hover:bg-[#166FE5] active:bg-[#145DBB] text-white font-bold text-sm sm:text-base shadow-lg shadow-blue-950/50 transition shrink-0"
        >
          <svg
            className="w-5 h-5 fill-current shrink-0"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path d="M22.675 0H1.325C.593 0 0 .593 0 1.325v21.351C0 23.407.593 24 1.325 24H12.82v-9.294H9.692v-3.622h3.128V8.413c0-3.1 1.893-4.788 4.659-4.788 1.325 0 2.463.099 2.795.143v3.24l-1.918.001c-1.504 0-1.795.715-1.795 1.763v2.313h3.587l-.467 3.622h-3.12V24h6.116c.73 0 1.323-.593 1.323-1.325V1.325C24 .593 23.407 0 22.675 0z" />
          </svg>
          Follow Us on Facebook
          <ExternalLink className="w-4 h-4 opacity-90" />
        </a>
      </div>

      {/* Lightbox Modal */}
      {activePhoto && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Photo gallery lightbox"
          onClick={() => setLightboxIdx(null)}
        >
          <div
            className="relative max-w-4xl w-full flex flex-col items-center gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top Bar */}
            <div className="w-full flex items-center justify-between text-white px-1">
              <span className="text-xs sm:text-sm font-bold text-amber-300">
                {lightboxIdx + 1} / {GALLERY_PHOTOS.length} —{' '}
                {lang === 'bn' ? activePhoto.captionBn : activePhoto.captionEn}
              </span>

              <button
                type="button"
                onClick={() => setLightboxIdx(null)}
                className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
                aria-label="Close lightbox"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Image Frame + Arrows */}
            <div className="relative w-full flex items-center justify-center">
              <button
                type="button"
                onClick={() =>
                  setLightboxIdx(
                    (lightboxIdx - 1 + GALLERY_PHOTOS.length) %
                      GALLERY_PHOTOS.length
                  )
                }
                aria-label="Previous photo"
                className="absolute left-2 sm:left-3 z-10 w-10 h-10 rounded-full bg-slate-900/75 hover:bg-slate-900 border border-white/20 text-white flex items-center justify-center transition cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              <img
                src={activePhoto.src}
                alt={activePhoto.captionEn}
                className="max-h-[78vh] w-auto max-w-full rounded-xl shadow-2xl border border-white/15 object-contain bg-slate-900"
              />

              <button
                type="button"
                onClick={() =>
                  setLightboxIdx((lightboxIdx + 1) % GALLERY_PHOTOS.length)
                }
                aria-label="Next photo"
                className="absolute right-2 sm:right-3 z-10 w-10 h-10 rounded-full bg-slate-900/75 hover:bg-slate-900 border border-white/20 text-white flex items-center justify-center transition cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
