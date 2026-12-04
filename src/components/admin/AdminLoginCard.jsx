import { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  KeyRound,
  Loader2,
  Lock,
} from 'lucide-react';
import ClubLogo from '../ClubLogo';
import { adminGetMembers } from '../../utils/api';

export default function AdminLoginCard({ onUnlocked, onBackToPublic }) {
  const [pinInput, setPinInput] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const trimmedPin = pinInput.trim();
    if (!trimmedPin) {
      setError('Please enter the Admin PIN.');
      return;
    }

    setIsVerifying(true);
    try {
      const members = await adminGetMembers(trimmedPin);
      onUnlocked(trimmedPin, members);
    } catch (err) {
      setError(err.message || 'Invalid Admin PIN. Access denied.');
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-md space-y-4">
        <div>
          <button
            type="button"
            onClick={onBackToPublic}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-amber-300 hover:text-amber-200 transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Public Portal
          </button>
        </div>

        <div className="bg-white rounded-2xl shadow-2xl border border-slate-800 overflow-hidden">
          <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white p-6 text-center border-b-4 border-amber-500">
            <div className="flex justify-center mb-3">
              <ClubLogo
                sizeClass="w-16 h-16"
                textClass="text-lg"
                className="ring-2 ring-amber-400/70"
              />
            </div>
            <h1 className="text-lg sm:text-xl font-extrabold tracking-tight">
              Jateswar Pragati Sangha — Admin Panel
            </h1>
            <p className="mt-1 text-xs text-slate-300">
              Authorized Club Administrators Only
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="p-6 space-y-5">
            <div>
              <label
                htmlFor="admin-pin-input"
                className="flex items-center gap-1.5 text-sm font-bold text-slate-800 mb-1.5"
              >
                <KeyRound className="w-4 h-4 text-indigo-600" />
                Admin PIN
              </label>
              <input
                id="admin-pin-input"
                type="password"
                autoComplete="current-password"
                value={pinInput}
                onChange={(e) => {
                  setPinInput(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Enter Admin PIN"
                autoFocus
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm tracking-widest text-slate-900 placeholder:text-slate-400 placeholder:tracking-normal focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 p-3 flex items-start gap-2 text-xs sm:text-sm text-red-700"
              >
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isVerifying}
              className="w-full py-3.5 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 disabled:bg-indigo-400 text-white font-bold text-sm sm:text-base shadow-sm flex items-center justify-center gap-2 transition cursor-pointer disabled:cursor-not-allowed"
            >
              {isVerifying ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Verifying PIN...
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" />
                  Unlock Admin Panel
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
