import { Bell, Calendar, Megaphone } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export const CLUB_NOTICES = [
  {
    id: 'notice-1',
    badge: 'Important',
    badgeBn: 'জরুরি',
    date: 'Active',
    tone: 'amber',
    textEn:
      'Existing Members (283+) are requested to update their Passport Photo & Mobile Number using their JPS ID.',
    textBn:
      'সকল পুরাতন সদস্যকে (২৮৩+) অনুরোধ করা হচ্ছে আপনার JPS ID দিয়ে পাসপোর্ট ছবি ও মোবাইল নম্বর আপডেট করুন।',
  },
  {
    id: 'notice-2',
    badge: 'Renewal',
    badgeBn: 'নবায়ন',
    date: '2026–27',
    tone: 'emerald',
    textEn:
      'Annual Membership Renewal & Fee Collection is currently open. Contact Club Admin / Cashier for digital Money Receipt.',
    textBn:
      'বার্ষিক সদস্যপদ নবায়ন ও ফি সংগ্রহ চলছে। ডিজিটাল মানি রসিদের জন্য ক্লাব অ্যাডমিন বা ক্যাশিয়ারের সাথে যোগাযোগ করুন।',
  },
  {
    id: 'notice-3',
    badge: 'Upcoming',
    badgeBn: 'আসন্ন',
    date: 'Events',
    tone: 'indigo',
    textEn:
      'Stay tuned for upcoming Cultural Programs & Community Events of Jateswar Pragati Sangha.',
    textBn:
      'জটেশ্বর প্রগতি সংঘের আসন্ন সাংস্কৃতিক অনুষ্ঠান ও সামাজিক কর্মসূচির আপডেটের জন্য সাথে থাকুন।',
  },
];

export default function NoticeBoard() {
  const { lang } = useLanguage();

  const badgeStyles = {
    amber: 'bg-amber-400 text-slate-950',
    emerald: 'bg-emerald-400 text-slate-950',
    indigo: 'bg-sky-300 text-slate-950',
  };

  return (
    <section
      aria-label="Club Notice Board"
      className="bg-gradient-to-r from-slate-950 via-indigo-950 to-slate-950 border-b border-slate-800 text-white"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-4">
        {/* Strip Header */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 text-amber-300 font-extrabold text-xs sm:text-sm uppercase tracking-wider">
            <span className="p-1.5 rounded-lg bg-amber-500/20 border border-amber-400/30">
              <Megaphone className="w-4 h-4 text-amber-400" />
            </span>
            {lang === 'bn'
              ? 'ক্লাব নোটিশ বোর্ড ও আসন্ন অনুষ্ঠান'
              : 'Club Notice Board & Upcoming Events'}
          </div>

          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-300">
            <Bell className="w-3.5 h-3.5 text-amber-400" />
            {lang === 'bn' ? 'সর্বশেষ ক্লাব আপডেট' : 'Official Club Updates'}
          </span>
        </div>

        {/* Responsive Notice Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {CLUB_NOTICES.map((notice) => (
            <article
              key={notice.id}
              className="rounded-xl bg-white/8 hover:bg-white/12 border border-white/15 p-4 flex flex-col justify-between gap-3 transition"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wide ${
                    badgeStyles[notice.tone] || badgeStyles.amber
                  }`}
                >
                  {lang === 'bn' ? notice.badgeBn : notice.badge}
                </span>

                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-200/90">
                  <Calendar className="w-3 h-3" />
                  {notice.date}
                </span>
              </div>

              <p className="text-xs sm:text-sm text-slate-100 leading-relaxed font-medium">
                {lang === 'bn' ? notice.textBn : notice.textEn}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
