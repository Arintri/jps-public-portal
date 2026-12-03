import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Loader2,
  LogIn,
  Shield,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { memberLogin } from '../utils/api';

export default function MemberLogin({
  initialJpsId = '',
  onBackHome,
  onGoToUpdate,
  onLoginSuccess,
}) {
  const { t } = useLanguage();
  const [jpsId, setJpsId] = useState(initialJpsId);
  const [mobile, setMobile] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [errorKey, setErrorKey] = useState('');
  const [serverError, setServerError] = useState('');

  useEffect(() => {
    if (initialJpsId) {
      setJpsId(initialJpsId);
    }
  }, [initialJpsId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorKey('');
    setServerError('');

    const trimmedId = jpsId.trim();
    const cleanMobile = mobile.trim();

    if (!trimmedId) {
      setErrorKey('errLoginJpsRequired');
      return;
    }

    if (!/^\d{10}$/.test(cleanMobile)) {
      setErrorKey('errLoginMobileRequired');
      return;
    }

    setIsLoggingIn(true);
    try {
      const member = await memberLogin(trimmedId, cleanMobile);
      if (!member) {
        throw new Error('Invalid JPS ID or Mobile Number.');
      }
      onLoginSuccess(member);
    } catch (err) {
      setServerError(
        err.message ||
          'Login failed. Please verify your JPS ID and registered Mobile Number.'
      );
    } finally {
      setIsLoggingIn(false);
    }
  };

  const displayedError = errorKey ? t(errorKey) : serverError;

  return (
    <div className="max-w-md mx-auto space-y-6 py-2">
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

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white p-6 text-center border-b-4 border-amber-500">
          <div className="w-12 h-12 mx-auto rounded-full bg-amber-500/20 border border-amber-400/35 text-amber-300 flex items-center justify-center mb-3">
            <Shield className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-extrabold tracking-tight">
            {t('loginTitle')}
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-300">
            {t('loginSubtitle')}
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-5">
          <div>
            <label
              htmlFor="login-jps-id"
              className="block text-sm font-semibold text-slate-800 mb-1.5"
            >
              {t('jpsIdLabel')} <span className="text-red-600">*</span>
            </label>
            <input
              id="login-jps-id"
              type="text"
              value={jpsId}
              onChange={(e) => {
                setJpsId(e.target.value);
                if (errorKey) setErrorKey('');
                if (serverError) setServerError('');
              }}
              placeholder={t('jpsIdPlaceholder')}
              className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
            />
          </div>

          <div>
            <label
              htmlFor="login-mobile"
              className="block text-sm font-semibold text-slate-800 mb-1.5"
            >
              {t('regMobileLabel')} <span className="text-red-600">*</span>
            </label>
            <input
              id="login-mobile"
              type="tel"
              inputMode="numeric"
              maxLength={10}
              value={mobile}
              onChange={(e) => {
                setMobile(e.target.value.replace(/\D/g, '').slice(0, 10));
                if (errorKey) setErrorKey('');
                if (serverError) setServerError('');
              }}
              placeholder={t('regMobilePlaceholder')}
              autoComplete="tel-national"
              className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
            />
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

          <button
            type="submit"
            disabled={isLoggingIn}
            className="w-full py-3.5 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 disabled:bg-indigo-400 text-white font-bold text-sm sm:text-base shadow-sm flex items-center justify-center gap-2 transition cursor-pointer disabled:cursor-not-allowed"
          >
            {isLoggingIn ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                {t('verifying')}
              </>
            ) : (
              <>
                <LogIn className="w-4 h-4" />
                {t('loginBtn')}
              </>
            )}
          </button>

          <div className="pt-3 border-t border-slate-100 text-center">
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {t('loginNoMobileNote')}{' '}
              <button
                type="button"
                onClick={onGoToUpdate}
                className="font-semibold text-indigo-700 hover:text-indigo-900 underline underline-offset-2 cursor-pointer"
              >
                {t('loginGoToUpdateLink')}
              </button>
            </p>
          </div>
        </form>
      </div>
    </div>
  );
}
