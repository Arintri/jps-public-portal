import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  FileSearch,
  Loader2,
  Phone,
  Search,
  User,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { getPhotoBase64, trackApplication } from '../utils/api';
import DrivePhoto from './DrivePhoto';
import OfficialFormModal from './OfficialFormModal';

export default function TrackApplication({
  initialMobile = '',
  onBackHome,
  onGoToLogin,
  embedded = false,
}) {
  const { t } = useLanguage();
  const [mobileInput, setMobileInput] = useState(initialMobile);
  const [isChecking, setIsChecking] = useState(false);
  const [errorKey, setErrorKey] = useState('');
  const [serverError, setServerError] = useState('');
  const [trackedMember, setTrackedMember] = useState(null);

  // Official Form PNG Modal state
  const [isPreparingForm, setIsPreparingForm] = useState(false);
  const [formPreviewOpen, setFormPreviewOpen] = useState(false);
  const [resolvedPhotoBase64, setResolvedPhotoBase64] = useState('');
  const [cachedPhotoUrl, setCachedPhotoUrl] = useState('');
  const [formPrepError, setFormPrepError] = useState('');

  const runLookup = async (mobileNumber) => {
    const clean = String(mobileNumber ?? '').replace(/\D/g, '').slice(0, 10);
    setErrorKey('');
    setServerError('');
    setFormPrepError('');

    if (!/^\d{10}$/.test(clean)) {
      setErrorKey('errValid10Mobile');
      return;
    }

    setIsChecking(true);
    try {
      const member = await trackApplication(clean);
      if (!member) {
        throw new Error('No application found for this Mobile Number.');
      }
      setTrackedMember(member);
      setResolvedPhotoBase64('');
      setCachedPhotoUrl('');
    } catch (err) {
      setTrackedMember(null);
      setServerError(
        err.message ||
          'No application found for this Mobile Number. Please verify and try again.'
      );
    } finally {
      setIsChecking(false);
    }
  };

  useEffect(() => {
    const cleanInit = String(initialMobile ?? '')
      .replace(/\D/g, '')
      .slice(0, 10);
    if (cleanInit) {
      setMobileInput(cleanInit);
      if (/^\d{10}$/.test(cleanInit)) {
        runLookup(cleanInit);
      }
    }
  }, [initialMobile]);

  const handleSubmit = (e) => {
    e.preventDefault();
    runLookup(mobileInput);
  };

  const handleDownloadForm = async () => {
    if (!trackedMember) return;
    setFormPrepError('');
    setIsPreparingForm(true);

    try {
      const photoUrl = String(trackedMember.Photo_URL ?? '').trim();
      if (photoUrl) {
        if (cachedPhotoUrl !== photoUrl || !resolvedPhotoBase64) {
          const base64 = await getPhotoBase64(photoUrl);
          setResolvedPhotoBase64(base64 || '');
          setCachedPhotoUrl(photoUrl);
        }
      } else {
        setResolvedPhotoBase64('');
        setCachedPhotoUrl('');
      }
      setFormPreviewOpen(true);
    } catch (err) {
      setFormPrepError(
        err?.message ||
          'Could not fetch photograph for PNG export. Please try again.'
      );
    } finally {
      setIsPreparingForm(false);
    }
  };

  const statusRaw = String(trackedMember?.Status ?? 'Pending').trim();
  const isApproved = statusRaw.toLowerCase() === 'approved';
  const displayedError = errorKey ? t(errorKey) : serverError;

  return (
    <div className={embedded ? 'space-y-5' : 'max-w-2xl mx-auto space-y-6'}>
      {!embedded && (
        <>
          {/* Top Bar */}
          <div>
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-700 hover:text-indigo-900 transition cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              {t('backToHome')}
            </button>
          </div>

          {/* Header Card */}
          <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white rounded-2xl p-6 shadow-sm border-b-4 border-amber-500">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-amber-500/20 border border-amber-400/30 text-amber-300 flex items-center justify-center shrink-0">
                <FileSearch className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                  {t('trackTitle')}
                </h1>
                <p className="text-xs sm:text-sm text-slate-300 mt-0.5">
                  {t('trackSubtitle')}
                </p>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Search Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-6">
        <form onSubmit={handleSubmit} noValidate className="space-y-3">
          <label
            htmlFor="track-mobile-input"
            className="block text-sm font-bold text-slate-800"
          >
            {t('trackMobileLabel')}
          </label>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              id="track-mobile-input"
              type="tel"
              inputMode="numeric"
              maxLength={10}
              value={mobileInput}
              onChange={(e) => {
                setMobileInput(e.target.value.replace(/\D/g, '').slice(0, 10));
                if (errorKey) setErrorKey('');
                if (serverError) setServerError('');
              }}
              placeholder={t('regMobilePlaceholder')}
              className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
            />
            <button
              type="submit"
              disabled={isChecking}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white font-semibold text-sm shadow-xs transition cursor-pointer disabled:cursor-not-allowed shrink-0"
            >
              {isChecking ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {t('checkingStatus')}
                </>
              ) : (
                <>
                  <Search className="w-4 h-4" />
                  {t('checkStatusBtn')}
                </>
              )}
            </button>
          </div>

          {displayedError && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 p-3 flex items-start gap-2 text-xs sm:text-sm text-red-700"
            >
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{displayedError}</span>
            </div>
          )}
        </form>
      </div>

      {/* Application Status Card */}
      {trackedMember && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div
            className={`px-5 sm:px-6 py-4 border-b flex flex-wrap items-center justify-between gap-3 ${
              isApproved
                ? 'bg-emerald-50 border-emerald-200'
                : 'bg-amber-50 border-amber-200'
            }`}
          >
            <div className="flex items-center gap-2">
              {isApproved ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-600 text-white text-xs font-bold shadow-xs">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {t('statusApprovedBadge')}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500 text-slate-950 text-xs font-bold shadow-xs">
                  <Clock className="w-3.5 h-3.5" />
                  {t('statusPendingBadge')}
                </span>
              )}
            </div>

            {isApproved && trackedMember.JPS_ID && (
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-slate-900 text-amber-300 text-xs sm:text-sm font-extrabold tracking-wide">
                <BadgeCheck className="w-4 h-4 text-amber-400" />
                {t('jpsIdLabel')}: {trackedMember.JPS_ID}
              </span>
            )}
          </div>

          <div className="p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5">
              <div className="w-28 h-36 rounded-xl border-2 border-slate-200 bg-slate-50 overflow-hidden flex items-center justify-center shrink-0">
                <DrivePhoto
                  photoUrl={trackedMember.Photo_URL}
                  alt={trackedMember.Full_Name}
                  emptyLabel={t('regNoPhoto')}
                />
              </div>

              <div className="flex-1 w-full grid grid-cols-1 sm:grid-cols-2 gap-3 text-center sm:text-left">
                <div className="bg-slate-50 rounded-xl px-3.5 py-2.5 border border-slate-100 sm:col-span-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    {t('labelFullName')}
                  </div>
                  <div className="mt-0.5 text-base font-bold text-slate-900">
                    {trackedMember.Full_Name || '—'}
                  </div>
                </div>

                <div className="bg-slate-50 rounded-xl px-3.5 py-2.5 border border-slate-100">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 flex items-center justify-center sm:justify-start gap-1">
                    <User className="w-3 h-3" />
                    {t('labelGuardianName')}
                  </div>
                  <div className="mt-0.5 text-sm font-semibold text-slate-900">
                    {trackedMember.Guardian_Name || '—'}
                  </div>
                </div>

                <div className="bg-slate-50 rounded-xl px-3.5 py-2.5 border border-slate-100">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 flex items-center justify-center sm:justify-start gap-1">
                    <Phone className="w-3 h-3" />
                    {t('labelMobileNo')}
                  </div>
                  <div className="mt-0.5 text-sm font-semibold text-slate-900">
                    {trackedMember.Mobile || '—'}
                  </div>
                </div>

                <div className="bg-slate-50 rounded-xl px-3.5 py-2.5 border border-slate-100 sm:col-span-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 flex items-center justify-center sm:justify-start gap-1">
                    <Calendar className="w-3 h-3" />
                    {t('submittedDateLabel')}
                  </div>
                  <div className="mt-0.5 text-sm font-semibold text-slate-900">
                    {trackedMember.Submitted_At
                      ? String(trackedMember.Submitted_At)
                      : '—'}
                  </div>
                </div>
              </div>
            </div>

            {isApproved ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                      {t('approvedAssignedTitle')}
                    </p>
                    <p className="text-lg sm:text-xl font-extrabold text-emerald-950 tracking-wide mt-0.5">
                      {trackedMember.JPS_ID}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onGoToLogin(trackedMember.JPS_ID)}
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-xs transition cursor-pointer shrink-0"
                  >
                    {t('goToMemberLoginBtn')}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-950 leading-relaxed">
                {t('pendingAppNote')}
              </div>
            )}

            {formPrepError && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs sm:text-sm text-red-700 font-medium">
                {formPrepError}
              </div>
            )}

            <button
              type="button"
              onClick={handleDownloadForm}
              disabled={isPreparingForm}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 disabled:bg-indigo-400 text-white font-bold text-sm shadow-xs transition cursor-pointer disabled:cursor-not-allowed"
            >
              {isPreparingForm ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {t('preparingForm')}
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  {t('downloadPngBtn')}
                </>
              )}
            </button>
          </div>
        </div>
      )}

      <OfficialFormModal
        isOpen={formPreviewOpen}
        onClose={() => setFormPreviewOpen(false)}
        member={trackedMember}
        photoBase64={resolvedPhotoBase64}
        autoDownload
      />
    </div>
  );
}
