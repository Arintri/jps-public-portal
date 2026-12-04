import { useEffect, useRef, useState } from 'react';
import { toBlob, toPng } from 'html-to-image';
import {
  CheckCircle2,
  Download,
  FileSearch,
  Share2,
  UserPlus,
  Loader2,
  Info,
  MessageCircle,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import OfficialPaperForm from './OfficialPaperForm';

export const ADMIN_WHATSAPP_NUMBER = '919832670807';

export default function SuccessView({
  submittedData,
  onReset,
  onCheckStatus,
}) {
  const { t } = useLanguage();
  const formRef = useRef(null);
  const previewWrapperRef = useRef(null);

  const [scale, setScale] = useState(1);
  const [paperHeight, setPaperHeight] = useState(1123);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [helperNote, setHelperNote] = useState('');
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    const wrapper = previewWrapperRef.current;
    const formEl = formRef.current;
    if (!wrapper) return;

    const updateDimensions = () => {
      const availableWidth = wrapper.clientWidth;
      const nextScale = availableWidth > 0 ? Math.min(1, availableWidth / 794) : 1;
      setScale(nextScale);
      if (formEl) {
        setPaperHeight(formEl.offsetHeight || 1123);
      }
    };

    updateDimensions();

    const observer = new ResizeObserver(updateDimensions);
    observer.observe(wrapper);
    if (formEl) {
      observer.observe(formEl);
    }

    return () => observer.disconnect();
  }, [submittedData]);

  const sanitizedName = (submittedData.fullName || 'MEMBER')
    .replace(/[^A-Z0-9]+/gi, '_')
    .replace(/^_+|_+$/g, '');
  const fileName = `JPS_Membership_Form_${sanitizedName}.png`;

  const getCaptureOptions = () => ({
    pixelRatio: 2,
    backgroundColor: '#ffffff',
    width: 794,
    height: formRef.current ? formRef.current.offsetHeight : 1123,
    cacheBust: true,
    style: {
      transform: 'none',
      transformOrigin: 'top left',
      margin: '0',
    },
  });

  const triggerPngDownload = (dataUrl) => {
    const link = document.createElement('a');
    link.download = fileName;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownloadPng = async () => {
    if (!formRef.current) return;
    setActionError('');
    setHelperNote('');
    setIsDownloading(true);

    try {
      const dataUrl = await toPng(formRef.current, getCaptureOptions());
      triggerPngDownload(dataUrl);
    } catch (err) {
      setActionError(
        err?.message || 'Failed to generate form PNG. Please try again.'
      );
    } finally {
      setIsDownloading(false);
    }
  };

  const handleShareWhatsApp = async () => {
    if (!formRef.current) return;
    setActionError('');
    setHelperNote('');
    setIsSharing(true);

    try {
      const blob = await toBlob(formRef.current, getCaptureOptions());
      if (!blob) {
        throw new Error('Could not generate form image.');
      }

      const file = new File([blob], fileName, { type: 'image/png' });
      const canNativeShareFiles =
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [file] });

      if (canNativeShareFiles) {
        await navigator.share({
          files: [file],
          title: 'Jateswar Pragati Sangha - Membership Form',
          text: `Membership Application Form for ${submittedData.fullName}`,
        });
      } else {
        const blobUrl = URL.createObjectURL(blob);
        triggerPngDownload(blobUrl);
        setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
        setHelperNote(t('shareUnsupportedNote'));
      }
    } catch (err) {
      if (err?.name === 'AbortError') {
        return;
      }
      // Fallback to download + helper note if share fails unexpectedly
      try {
        const dataUrl = await toPng(formRef.current, getCaptureOptions());
        triggerPngDownload(dataUrl);
        setHelperNote(t('shareFallbackNote'));
      } catch {
        setActionError('Failed to prepare form image for sharing.');
      }
    } finally {
      setIsSharing(false);
    }
  };

  const fullAddressText = [
    submittedData.address,
    submittedData.po ? `P.O. ${submittedData.po}` : '',
    submittedData.district ? `Dist. ${submittedData.district}` : '',
  ]
    .filter(Boolean)
    .join(', ');

  const adminWhatsAppMessage = [
    'Namaskar, ami Jateswar Pragati Sangha-r notun membership-er jonno online apply korechi.',
    '',
    `Full Name: ${submittedData.fullName || ''}`,
    `Father's/Guardian's Name: ${submittedData.guardianName || ''}`,
    `Mobile Number: ${submittedData.mobile || ''}`,
    `Address: ${fullAddressText}`,
    '',
    'Doya kore amar registration details check kore approval-er bishoye janaben.',
  ].join('\n');

  const adminWhatsAppHref = `https://wa.me/${ADMIN_WHATSAPP_NUMBER}?text=${encodeURIComponent(
    adminWhatsAppMessage
  )}`;

  return (
    <div className="space-y-6">
      {/* Registration Submitted Card + Direct WhatsApp Notify */}
      <div className="rounded-2xl border-2 border-emerald-300 bg-emerald-50 p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex items-start gap-3.5">
          <CheckCircle2 className="w-7 h-7 text-emerald-600 shrink-0 mt-0.5" />
          <div>
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-emerald-200/80 text-emerald-900 text-[11px] font-extrabold uppercase tracking-wider mb-1">
              Registration Submitted
            </span>
            <h2 className="text-base sm:text-lg font-extrabold text-emerald-950">
              {t('successTitle')}
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-emerald-800">
              {t('successSubtitle')}
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <a
            href={adminWhatsAppHref}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 inline-flex items-center justify-center gap-2.5 px-5 py-3.5 rounded-xl bg-green-600 hover:bg-green-700 active:bg-green-800 text-white font-extrabold text-sm sm:text-base shadow-sm transition"
          >
            <MessageCircle className="w-5 h-5 shrink-0" />
            Notify Club Admin on WhatsApp
          </a>

          {onCheckStatus && (
            <button
              type="button"
              onClick={() => onCheckStatus(submittedData.mobile)}
              className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-white hover:bg-emerald-100/70 border border-emerald-300 text-emerald-900 font-bold text-sm transition cursor-pointer"
            >
              <FileSearch className="w-4 h-4" />
              Check Application Status
            </button>
          )}
        </div>
      </div>

      {/* Action Buttons */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={handleDownloadPng}
            disabled={isDownloading || isSharing}
            className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 disabled:bg-indigo-400 text-white font-semibold text-sm shadow-xs transition cursor-pointer disabled:cursor-not-allowed"
          >
            {isDownloading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            {t('downloadPngBtn')}
          </button>

          <button
            type="button"
            onClick={handleShareWhatsApp}
            disabled={isDownloading || isSharing}
            className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 disabled:bg-emerald-400 text-white font-semibold text-sm shadow-xs transition cursor-pointer disabled:cursor-not-allowed"
          >
            {isSharing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Share2 className="w-4 h-4" />
            )}
            {t('shareWhatsAppBtn')}
          </button>

          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 active:bg-slate-100 text-slate-800 font-semibold text-sm transition cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            {t('registerAnotherBtn')}
          </button>
        </div>

        {helperNote && (
          <div className="rounded-xl border border-sky-200 bg-sky-50 p-3 flex items-start gap-2.5 text-xs sm:text-sm text-sky-900">
            <Info className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
            <p>{helperNote}</p>
          </div>
        )}

        {actionError && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs sm:text-sm text-red-700 font-medium">
            {actionError}
          </div>
        )}
      </div>

      {/* Responsive A4 Official Paper Form Preview */}
      <div className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider">
            {t('previewTitle')}
          </h3>
          <span className="text-xs text-slate-500">
            {t('previewScaledHint')}
          </span>
        </div>

        <div
          ref={previewWrapperRef}
          className="w-full overflow-hidden rounded-xl border border-slate-300 bg-slate-200/70 shadow-md flex justify-center"
          style={{
            height: `${Math.ceil(paperHeight * scale)}px`,
          }}
        >
          <div
            style={{
              width: '794px',
              transform: `scale(${scale})`,
              transformOrigin: 'top center',
            }}
          >
            <OfficialPaperForm ref={formRef} data={submittedData} />
          </div>
        </div>
      </div>
    </div>
  );
}
