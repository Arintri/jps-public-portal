import { useState } from 'react';
import {
  AlertTriangle,
  BadgeCheck,
  Camera,
  CheckCircle2,
  CreditCard,
  Download,
  Edit3,
  FileText,
  Loader2,
  Lock,
  LogOut,
  Receipt,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import {
  getPhotoBase64,
  getProfileCompletion,
  normalizeDobForInput,
} from '../utils/api';
import { formatDateDDMMYYYY } from '../utils/imageUtils';
import ClubLogo from './ClubLogo';
import DrivePhoto from './DrivePhoto';
import MemberProfileEditorForm from './MemberProfileEditorForm';
import OfficialFormModal from './OfficialFormModal';

function DetailItem({ label, value, notProvidedText }) {
  return (
    <div className="bg-slate-50 rounded-xl px-3.5 py-2.5 border border-slate-100">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
        {label}
      </div>
      <div className="mt-0.5 text-sm font-semibold text-slate-900 break-words">
        {value || (
          <span className="text-slate-400 font-normal">{notProvidedText}</span>
        )}
      </div>
    </div>
  );
}

export default function MemberDashboard({
  member,
  onMemberUpdated,
  onLogout,
}) {
  const { t } = useLanguage();
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profileUpdateBanner, setProfileUpdateBanner] = useState(false);

  // Official Form PNG modal state
  const [isPreparingForm, setIsPreparingForm] = useState(false);
  const [formPreviewOpen, setFormPreviewOpen] = useState(false);
  const [resolvedPhotoBase64, setResolvedPhotoBase64] = useState('');
  const [cachedPhotoSourceUrl, setCachedPhotoSourceUrl] = useState('');
  const [formError, setFormError] = useState('');

  const hasPhoto = Boolean(String(member?.Photo_URL ?? '').trim());
  const isPaid = String(member?.Payment_Status ?? '').trim() === 'Paid';
  const completion = getProfileCompletion(member);

  const compLabelMap = {
    fullName: t('compFullName'),
    guardianName: t('compGuardianName'),
    address: t('compAddress'),
    dobOrAge: t('compDobOrAge'),
    sex: t('compSex'),
    mobile: t('compMobile'),
    photo: t('compPhoto'),
  };

  const translatedMissingFields = completion.items
    .filter((item) => !item.done)
    .map((item) => compLabelMap[item.key] || item.label);

  const handleOpenAndDownloadOfficialForm = async () => {
    if (!completion.isComplete) return;
    setFormError('');
    setIsPreparingForm(true);

    try {
      const photoUrl = String(member?.Photo_URL ?? '').trim();
      if (photoUrl) {
        if (cachedPhotoSourceUrl !== photoUrl || !resolvedPhotoBase64) {
          const base64ToUse = await getPhotoBase64(photoUrl);
          setResolvedPhotoBase64(base64ToUse || '');
          setCachedPhotoSourceUrl(photoUrl);
        }
      } else {
        setResolvedPhotoBase64('');
        setCachedPhotoSourceUrl('');
      }
      setFormPreviewOpen(true);
    } catch (err) {
      setFormError(
        err?.message ||
          'Could not fetch member photograph for PNG export. Please try again.'
      );
    } finally {
      setIsPreparingForm(false);
    }
  };

  const handleProfileSaved = (updatedMember) => {
    onMemberUpdated(updatedMember);
    setCachedPhotoSourceUrl('');
    setResolvedPhotoBase64('');
    setIsEditingProfile(false);
    setProfileUpdateBanner(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const normalizedDob = normalizeDobForInput(member?.DOB);
  const formattedDob = normalizedDob ? formatDateDDMMYYYY(normalizedDob) : '';
  const fullAddress = [
    member?.Address,
    member?.PO ? `P.O.- ${member.PO}` : '',
    member?.District ? `Dist.- ${member.District}` : '',
  ]
    .filter(Boolean)
    .join(', ');

  const statusText = String(member?.Status ?? 'Pending').trim();
  const isApprovedStatus =
    statusText.toLowerCase().includes('approve') ||
    statusText.toLowerCase().includes('active');

  const notProvidedText = t('notProvided');

  return (
    <div className="space-y-6">
      {/* Club Member Identity Banner */}
      <section className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 text-white rounded-2xl p-5 sm:p-7 shadow-md border-b-4 border-amber-500">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-16 w-72 h-72 rounded-full bg-amber-500/10 blur-3xl"
        />

        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          {/* Left: Animated Club Logo + Member Portrait + Identity Details */}
          <div className="flex flex-col sm:flex-row items-center sm:items-center gap-5 text-center sm:text-left">
            <div className="flex items-center gap-4 shrink-0">
              <div className="flex flex-col items-center gap-1.5">
                <ClubLogo
                  animated
                  sizeClass="w-24 h-24 sm:w-28 sm:h-28"
                  textClass="text-2xl"
                  className="ring-2 ring-amber-400/70"
                />
                <span className="text-[10px] font-bold uppercase tracking-widest text-amber-300/90">
                  {t('jpsEmblem')}
                </span>
              </div>

              <div className="h-20 w-px bg-white/15 hidden sm:block" />

              {hasPhoto ? (
                <div className="flex flex-col items-center gap-1.5">
                  <div className="w-22 h-28 sm:w-24 sm:h-30 rounded-xl border-2 border-amber-400/70 bg-slate-900 overflow-hidden shadow-lg flex items-center justify-center">
                    <DrivePhoto
                      photoUrl={member.Photo_URL}
                      alt={member.Full_Name}
                      emptyLabel={t('regNoPhoto')}
                    />
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-300">
                    {t('memberPhotoLabel')}
                  </span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsEditingProfile(true)}
                  className="w-24 h-28 sm:w-28 sm:h-32 rounded-xl border-2 border-dashed border-amber-400/70 bg-amber-500/10 hover:bg-amber-500/20 flex flex-col items-center justify-center gap-1.5 px-2 text-center transition cursor-pointer group"
                >
                  <Camera className="w-6 h-6 text-amber-300 group-hover:scale-110 transition-transform" />
                  <span className="text-[11px] font-bold text-amber-200 leading-tight">
                    {t('uploadYourPhoto')}
                  </span>
                </button>
              )}
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-widest text-amber-300">
                {t('officialMemberIdentity')}
              </div>

              <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight text-white">
                {t('welcomePrefix')} {member.Full_Name}
              </h1>

              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-0.5">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500 text-slate-950 text-xs font-extrabold tracking-wide shadow-xs">
                  <BadgeCheck className="w-3.5 h-3.5" />
                  {member.JPS_ID}
                </span>

                <span
                  className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold border ${
                    isApprovedStatus
                      ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                      : 'bg-amber-500/20 border-amber-400/40 text-amber-200'
                  }`}
                >
                  {t('statusPrefix')} {statusText}
                </span>

                {member.Member_Type && (
                  <span className="px-3 py-1 rounded-full bg-white/10 text-slate-200 text-xs font-semibold">
                    {member.Member_Type}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex justify-center lg:justify-end shrink-0">
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-sm font-semibold transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              {t('logout')}
            </button>
          </div>
        </div>
      </section>

      {/* Profile Updated Success Toast */}
      {profileUpdateBanner && (
        <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4 flex items-center justify-between gap-3 text-emerald-900">
          <div className="flex items-center gap-2.5 text-sm font-semibold">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            {t('profileUpdatedToast')}
          </div>
          <button
            type="button"
            onClick={() => setProfileUpdateBanner(false)}
            className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
            aria-label="Dismiss notification"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Profile Completion Status Strip */}
      <section
        className={`rounded-2xl border p-4 sm:p-5 shadow-xs space-y-4 ${
          completion.isComplete
            ? 'bg-emerald-50/80 border-emerald-200'
            : 'bg-white border-amber-300'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              {completion.isComplete ? (
                <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
              )}
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                {t('profileCompletionTitle')} {completion.percentage}% (
                {completion.completedCount}/{completion.totalCount})
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-slate-600">
              {completion.isComplete
                ? t('profileCompleteMsg')
                : `${t('profileMissingPrefix')} ${translatedMissingFields.join(', ')}`}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setIsEditingProfile(true)}
            className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold shadow-xs transition cursor-pointer shrink-0 ${
              completion.isComplete
                ? 'bg-white border border-emerald-300 text-emerald-800 hover:bg-emerald-100/60'
                : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
            }`}
          >
            <Edit3 className="w-4 h-4" />
            {t('updateCompleteBtn')}
          </button>
        </div>

        <div className="w-full h-2.5 rounded-full bg-slate-200 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              completion.isComplete ? 'bg-emerald-600' : 'bg-amber-500'
            }`}
            style={{ width: `${completion.percentage}%` }}
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {completion.items.map((item) => (
            <span
              key={item.key}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border ${
                item.done
                  ? 'bg-emerald-100/80 border-emerald-200 text-emerald-800'
                  : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}
            >
              {item.done ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
              )}
              {compLabelMap[item.key] || item.label}
            </span>
          ))}
        </div>
      </section>

      {/* Missing Photo Amber Alert */}
      {!hasPhoto && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-6 h-6 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm sm:text-base font-bold text-amber-950">
                {t('missingPhotoTitle')}
              </p>
              <p className="text-xs sm:text-sm text-amber-800 mt-0.5">
                {t('missingPhotoDesc')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsEditingProfile(true)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm shadow-xs transition cursor-pointer shrink-0"
          >
            <Camera className="w-4 h-4" />
            {t('uploadPhotoEditBtn')}
          </button>
        </div>
      )}

      {/* Profile Card */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-5 sm:px-6 py-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-slate-900 font-bold text-base">
            <User className="w-5 h-5 text-indigo-600" />
            {t('memberProfileTitle')}
          </div>

          <button
            type="button"
            onClick={() => setIsEditingProfile(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold transition cursor-pointer"
          >
            <Edit3 className="w-4 h-4" />
            {t('editProfilePhotoBtn')}
          </button>
        </div>

        <div className="p-5 sm:p-6 flex flex-col md:flex-row gap-6">
          <div className="flex flex-col items-center shrink-0">
            <div className="w-32 h-40 rounded-xl border-2 border-slate-200 bg-slate-50 overflow-hidden flex items-center justify-center shadow-xs">
              <DrivePhoto
                photoUrl={member.Photo_URL}
                alt={member.Full_Name}
                emptyLabel={t('regNoPhoto')}
              />
            </div>
            <span className="mt-2 text-xs font-semibold text-slate-500">
              {t('memberPhotographCaption')}
            </span>
          </div>

          <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <DetailItem
              label={t('labelFullName')}
              value={member.Full_Name}
              notProvidedText={notProvidedText}
            />
            <DetailItem
              label={t('labelGuardianName')}
              value={member.Guardian_Name}
              notProvidedText={notProvidedText}
            />
            <DetailItem
              label={t('labelMobileNo')}
              value={member.Mobile}
              notProvidedText={notProvidedText}
            />
            <DetailItem
              label={t('labelDob')}
              value={formattedDob}
              notProvidedText={notProvidedText}
            />
            <DetailItem
              label={t('labelAge')}
              value={member.Age ? `${member.Age} ${t('yearsSuffix')}` : ''}
              notProvidedText={notProvidedText}
            />
            <DetailItem
              label={t('labelSex')}
              value={member.Sex}
              notProvidedText={notProvidedText}
            />
            <DetailItem
              label={t('labelBloodGroup')}
              value={member.Blood_Group}
              notProvidedText={notProvidedText}
            />
            <DetailItem
              label={t('labelOccupation')}
              value={member.Occupation}
              notProvidedText={notProvidedText}
            />
            <DetailItem
              label={t('labelEducation')}
              value={member.Education}
              notProvidedText={notProvidedText}
            />
            <div className="sm:col-span-2 lg:col-span-3">
              <DetailItem
                label={t('labelAddressFull')}
                value={fullAddress}
                notProvidedText={notProvidedText}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Bottom 2-Column Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden flex flex-col">
          <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-bold text-slate-900">
              <CreditCard className="w-5 h-5 text-indigo-600" />
              {t('paymentReceiptTitle')}
            </div>

            {isPaid ? (
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {t('statusPaid')}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold">
                <AlertTriangle className="w-3.5 h-3.5" />
                {t('statusUnpaid')}
              </span>
            )}
          </div>

          <div className="p-5 flex-1 flex flex-col justify-between">
            {isPaid ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-3">
                <div className="flex items-center gap-2 text-emerald-900 font-bold text-sm">
                  <Receipt className="w-4 h-4 text-emerald-600" />
                  {t('paymentConfirmTitle')}
                </div>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <div className="text-xs text-emerald-700">
                      {t('amountPaidLabel')}
                    </div>
                    <div className="font-extrabold text-emerald-950 text-base">
                      {member.Amount_Paid
                        ? `₹ ${member.Amount_Paid}`
                        : t('confirmedText')}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-emerald-700">
                      {t('receiptNoLabel')}
                    </div>
                    <div className="font-bold text-emerald-950">
                      {member.Receipt_No || '—'}
                    </div>
                  </div>
                </div>
                {member.Submitted_At && (
                  <p className="text-xs text-emerald-800 pt-1 border-t border-emerald-200/70">
                    {t('recordedOn')} {String(member.Submitted_At)}
                  </p>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-900 leading-relaxed">
                {t('paymentPendingNote')}
              </div>
            )}
          </div>
        </section>

        <section className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden flex flex-col">
          <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-bold text-slate-900">
              <FileText className="w-5 h-5 text-indigo-600" />
              {t('officialFormCardTitle')}
            </div>

            {completion.isComplete ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {t('unlockedBadge')}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-200 text-slate-700 text-xs font-bold">
                <Lock className="w-3.5 h-3.5" />
                {t('lockedBadge')}
              </span>
            )}
          </div>

          <div className="p-5 flex-1 flex flex-col justify-between gap-4">
            {completion.isComplete ? (
              <p className="text-sm text-slate-600 leading-relaxed">
                {t('formUnlockedDesc')}
              </p>
            ) : (
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 space-y-1.5">
                <p className="text-xs sm:text-sm font-semibold text-amber-950">
                  {t('formLockedTitle')}
                </p>
                <p className="text-xs text-amber-800">
                  {t('missingLabel')} {translatedMissingFields.join(', ')}
                </p>
              </div>
            )}

            {formError && !formPreviewOpen && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 font-medium">
                {formError}
              </div>
            )}

            <button
              type="button"
              onClick={handleOpenAndDownloadOfficialForm}
              disabled={!completion.isComplete || isPreparingForm}
              className={`w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-bold text-sm shadow-xs transition ${
                !completion.isComplete
                  ? 'bg-slate-200 text-slate-500 border border-slate-300 cursor-not-allowed'
                  : 'bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 disabled:bg-emerald-400 text-white cursor-pointer disabled:cursor-not-allowed'
              }`}
            >
              {!completion.isComplete ? (
                <>
                  <Lock className="w-4 h-4" />
                  {t('downloadPngBtn')}
                </>
              ) : isPreparingForm ? (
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
        </section>
      </div>

      {/* Edit Profile / Upload Photo Modal */}
      {isEditingProfile && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-profile-modal-title"
        >
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
              <h2
                id="edit-profile-modal-title"
                className="text-base sm:text-lg font-bold text-slate-900"
              >
                {t('editProfileModalTitle')} ({member.JPS_ID})
              </h2>
              <button
                type="button"
                onClick={() => setIsEditingProfile(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 sm:p-6 overflow-y-auto">
              <MemberProfileEditorForm
                member={member}
                submitLabel={t('saveProfileChangesBtn')}
                onUpdated={handleProfileSaved}
                onCancel={() => setIsEditingProfile(false)}
              />
            </div>
          </div>
        </div>
      )}

      {/* Official Paper Form Preview / Download / WhatsApp Modal */}
      <OfficialFormModal
        isOpen={formPreviewOpen}
        onClose={() => setFormPreviewOpen(false)}
        member={member}
        photoBase64={resolvedPhotoBase64}
        autoDownload
      />
    </div>
  );
}
