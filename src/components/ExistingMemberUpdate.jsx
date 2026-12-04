import { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Check,
  CheckCircle2,
  Edit2,
  Loader2,
  Save,
  Search,
  UserCog,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { searchMember, updateExistingMember } from '../utils/api';

export default function ExistingMemberUpdate({
  onBackHome,
  onGoToLogin,
  embedded = false,
}) {
  const { t } = useLanguage();
  const [jpsIdInput, setJpsIdInput] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [searchErrorKey, setSearchErrorKey] = useState('');
  const [searchServerError, setSearchServerError] = useState('');
  const [foundMember, setFoundMember] = useState(null);

  const [editedName, setEditedName] = useState('');
  const [editedMobile, setEditedMobile] = useState('');
  const [isEditingName, setIsEditingName] = useState(false);
  const [isEditingMobile, setIsEditingMobile] = useState(false);

  const [isSaving, setIsSaving] = useState(false);
  const [saveErrorKey, setSaveErrorKey] = useState('');
  const [saveServerError, setSaveServerError] = useState('');
  const [justSaved, setJustSaved] = useState(false);

  const loadMemberIntoState = (member) => {
    setFoundMember(member);
    setEditedName(String(member?.Full_Name ?? '').toUpperCase());
    setEditedMobile(
      String(member?.Mobile ?? '')
        .replace(/\D/g, '')
        .slice(0, 10)
    );
    setIsEditingName(false);
    setIsEditingMobile(false);
    setSaveErrorKey('');
    setSaveServerError('');
    setJustSaved(false);
  };

  const handleSearch = async (e) => {
    e.preventDefault();
    setSearchErrorKey('');
    setSearchServerError('');
    setSaveErrorKey('');
    setSaveServerError('');
    setJustSaved(false);

    const trimmed = jpsIdInput.trim();
    if (!trimmed) {
      setSearchErrorKey('errEnterJpsId');
      return;
    }

    setIsSearching(true);
    try {
      const member = await searchMember(trimmed);
      if (!member) {
        throw new Error('No member found with that JPS ID.');
      }
      loadMemberIntoState(member);
    } catch (err) {
      setFoundMember(null);
      setSearchServerError(
        err.message ||
          'Member not found. Please check the JPS ID and try again.'
      );
    } finally {
      setIsSearching(false);
    }
  };

  const originalName = String(foundMember?.Full_Name ?? '')
    .trim()
    .toUpperCase();
  const originalMobile = String(foundMember?.Mobile ?? '')
    .replace(/\D/g, '')
    .slice(0, 10);

  const cleanEditedName = editedName.trim().toUpperCase();
  const cleanEditedMobile = editedMobile.trim();

  const hasChanges =
    Boolean(foundMember) &&
    (cleanEditedName !== originalName || cleanEditedMobile !== originalMobile);

  const isBasicDetailsReady =
    Boolean(foundMember) &&
    Boolean(originalName) &&
    /^\d{10}$/.test(originalMobile) &&
    !hasChanges &&
    !isEditingName &&
    !isEditingMobile;

  const handleSaveChanges = async () => {
    if (!foundMember) return;
    setSaveErrorKey('');
    setSaveServerError('');
    setJustSaved(false);

    if (!cleanEditedName) {
      setIsEditingName(true);
      setSaveErrorKey('errNameEmpty');
      return;
    }

    if (!/^\d{10}$/.test(cleanEditedMobile)) {
      setIsEditingMobile(true);
      setSaveErrorKey('errValid10Mobile');
      return;
    }

    setIsSaving(true);
    try {
      const updated = await updateExistingMember({
        jpsId: foundMember.JPS_ID,
        fullName: cleanEditedName,
        mobile: cleanEditedMobile,
      });

      const mergedMember = updated || {
        ...foundMember,
        Full_Name: cleanEditedName,
        Mobile: cleanEditedMobile,
      };
      loadMemberIntoState(mergedMember);
      setJustSaved(true);
    } catch (err) {
      setSaveServerError(
        err.message || 'Could not save changes. Please try again.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const displayedSearchError = searchErrorKey
    ? t(searchErrorKey)
    : searchServerError;
  const displayedSaveError = saveErrorKey ? t(saveErrorKey) : saveServerError;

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
                <UserCog className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                  {t('updateHeaderTitle')}
                </h1>
                <p className="text-xs sm:text-sm text-slate-300 mt-0.5">
                  {t('updateHeaderSubtitle')}
                </p>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Search Box */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-6">
        <form onSubmit={handleSearch} className="space-y-3">
          <label
            htmlFor="search-jps-id"
            className="block text-sm font-bold text-slate-800"
          >
            {t('searchByJpsId')}
          </label>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              id="search-jps-id"
              type="text"
              value={jpsIdInput}
              onChange={(e) => {
                setJpsIdInput(e.target.value);
                if (searchErrorKey) setSearchErrorKey('');
                if (searchServerError) setSearchServerError('');
              }}
              placeholder={t('searchJpsPlaceholder')}
              className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
            />
            <button
              type="submit"
              disabled={isSearching}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white font-semibold text-sm shadow-xs transition cursor-pointer disabled:cursor-not-allowed shrink-0"
            >
              {isSearching ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {t('searching')}
                </>
              ) : (
                <>
                  <Search className="w-4 h-4" />
                  {t('searchProfileBtn')}
                </>
              )}
            </button>
          </div>

          {displayedSearchError && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 p-3 flex items-start gap-2 text-xs sm:text-sm text-red-700"
            >
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{displayedSearchError}</span>
            </div>
          )}
        </form>
      </div>

      {/* Compact Member Verification & Quick Edit Card */}
      {foundMember && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="bg-slate-50 border-b border-slate-200 px-5 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <BadgeCheck className="w-5 h-5 text-indigo-600 shrink-0" />
              <span className="text-sm font-extrabold text-slate-900">
                {foundMember.JPS_ID}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {justSaved && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {t('savedBadge')}
                </span>
              )}
              {foundMember.Status && (
                <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold">
                  {t('statusPrefix')} {foundMember.Status}
                </span>
              )}
            </div>
          </div>

          <div className="p-5 sm:p-6 space-y-5">
            {/* Member Name Row */}
            <div className="rounded-xl border border-slate-200 p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {t('memberNameLabel')}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setIsEditingName((prev) => !prev);
                    setSaveErrorKey('');
                    setSaveServerError('');
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-indigo-700 transition cursor-pointer"
                >
                  {isEditingName ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      {t('doneBtn')}
                    </>
                  ) : (
                    <>
                      <Edit2 className="w-3.5 h-3.5" />
                      {t('editBtn')}
                    </>
                  )}
                </button>
              </div>

              {isEditingName ? (
                <input
                  type="text"
                  value={editedName}
                  onChange={(e) => {
                    setEditedName(e.target.value.toUpperCase());
                    if (saveErrorKey) setSaveErrorKey('');
                    if (saveServerError) setSaveServerError('');
                    if (justSaved) setJustSaved(false);
                  }}
                  placeholder={t('regFullNamePlaceholder')}
                  autoFocus
                  className="w-full rounded-lg border border-indigo-400 bg-white px-3.5 py-2.5 text-sm font-semibold uppercase tracking-wide text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
                />
              ) : (
                <div className="text-base font-bold text-slate-900 tracking-wide">
                  {cleanEditedName || (
                    <span className="text-slate-400 font-normal">
                      {t('notProvided')}
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Mobile Number Row */}
            <div
              className={`rounded-xl border p-4 space-y-2 ${
                !cleanEditedMobile && !isEditingMobile
                  ? 'border-amber-300 bg-amber-50/70'
                  : 'border-slate-200'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {t('mobileNumberLabel')}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setIsEditingMobile((prev) => !prev);
                    setSaveErrorKey('');
                    setSaveServerError('');
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-indigo-700 transition cursor-pointer"
                >
                  {isEditingMobile ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      {t('doneBtn')}
                    </>
                  ) : (
                    <>
                      <Edit2 className="w-3.5 h-3.5" />
                      {t('editBtn')}
                    </>
                  )}
                </button>
              </div>

              {isEditingMobile ? (
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  value={editedMobile}
                  onChange={(e) => {
                    setEditedMobile(
                      e.target.value.replace(/\D/g, '').slice(0, 10)
                    );
                    if (saveErrorKey) setSaveErrorKey('');
                    if (saveServerError) setSaveServerError('');
                    if (justSaved) setJustSaved(false);
                  }}
                  placeholder={t('regMobilePlaceholder')}
                  autoFocus
                  className="w-full rounded-lg border border-indigo-400 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
                />
              ) : cleanEditedMobile ? (
                <div className="text-base font-bold text-slate-900 tracking-wide">
                  {cleanEditedMobile}
                </div>
              ) : (
                <div className="flex items-center gap-2 text-sm font-bold text-amber-800">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  {t('mobileNotAdded')}
                </div>
              )}
            </div>

            {displayedSaveError && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 p-3 flex items-start gap-2 text-xs sm:text-sm text-red-700"
              >
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{displayedSaveError}</span>
              </div>
            )}

            {(hasChanges ||
              isEditingName ||
              isEditingMobile ||
              !isBasicDetailsReady) && (
              <button
                type="button"
                onClick={handleSaveChanges}
                disabled={isSaving}
                className="w-full py-3 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 disabled:bg-indigo-400 text-white font-bold text-sm shadow-xs flex items-center justify-center gap-2 transition cursor-pointer disabled:cursor-not-allowed"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {t('savingChanges')}
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    {t('saveChangesBtn')}
                  </>
                )}
              </button>
            )}

            {isBasicDetailsReady && (
              <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4 sm:p-5 space-y-4">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
                  <p className="text-sm font-semibold text-emerald-950 leading-relaxed">
                    {t('basicReadyMsg')}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onGoToLogin(foundMember.JPS_ID)}
                  className="w-full py-3 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-bold text-sm sm:text-base shadow-sm flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  {t('proceedLoginBtn')}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
