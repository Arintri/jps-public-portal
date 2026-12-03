import { useEffect, useRef, useState } from 'react';
import { toBlob, toPng } from 'html-to-image';
import { Download, Info, Loader2, Share2, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { mapMemberToPaperFormData } from '../utils/api';
import OfficialPaperForm from './OfficialPaperForm';

export default function OfficialFormModal({
  isOpen,
  onClose,
  member,
  photoBase64,
  autoDownload = false,
}) {
  const { t } = useLanguage();
  const formRef = useRef(null);
  const previewWrapperRef = useRef(null);
  const hasAutoDownloadedRef = useRef(false);

  const [previewScale, setPreviewScale] = useState(1);
  const [paperHeight, setPaperHeight] = useState(1123);
  const [isDownloadingPng, setIsDownloadingPng] = useState(false);
  const [isSharingPng, setIsSharingPng] = useState(false);
  const [shareHelperNote, setShareHelperNote] = useState('');
  const [formError, setFormError] = useState('');

  const sanitizedName = (member?.Full_Name || 'MEMBER')
    .replace(/[^A-Z0-9]+/gi, '_')
    .replace(/^_+|_+$/g, '');
  const pngFileName = `JPS_Membership_Form_${sanitizedName}.png`;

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

  const waitForFormImages = async () => {
    if (!formRef.current) return;
    const imgs = Array.from(formRef.current.querySelectorAll('img'));
    await Promise.all(
      imgs.map(
        (img) =>
          new Promise((resolve) => {
            if (img.complete) {
              resolve();
            } else {
              img.onload = resolve;
              img.onerror = resolve;
            }
          })
      )
    );
  };

  const triggerPngDownload = (dataUrl) => {
    const link = document.createElement('a');
    link.download = pngFileName;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  useEffect(() => {
    if (!isOpen) {
      hasAutoDownloadedRef.current = false;
      setShareHelperNote('');
      setFormError('');
      return;
    }

    const wrapper = previewWrapperRef.current;
    const formEl = formRef.current;
    if (!wrapper) return;

    const updateDimensions = () => {
      const availableWidth = wrapper.clientWidth;
      const nextScale =
        availableWidth > 0 ? Math.min(1, availableWidth / 794) : 1;
      setPreviewScale(nextScale);
      if (formEl) {
        setPaperHeight(formEl.offsetHeight || 1123);
      }
    };

    updateDimensions();
    const observer = new ResizeObserver(updateDimensions);
    observer.observe(wrapper);
    if (formEl) observer.observe(formEl);

    return () => observer.disconnect();
  }, [isOpen, photoBase64, member]);

  useEffect(() => {
    if (!isOpen || !autoDownload || hasAutoDownloadedRef.current) return;
    hasAutoDownloadedRef.current = true;

    const timer = setTimeout(async () => {
      if (!formRef.current) return;
      setIsDownloadingPng(true);
      try {
        await waitForFormImages();
        const dataUrl = await toPng(formRef.current, getCaptureOptions());
        triggerPngDownload(dataUrl);
      } catch (err) {
        setFormError(
          err?.message ||
            'Failed to export PNG. You can try Download Form Image (PNG) below.'
        );
      } finally {
        setIsDownloadingPng(false);
      }
    }, 150);

    return () => clearTimeout(timer);
  }, [isOpen, autoDownload]);

  const handleDownloadPng = async () => {
    if (!formRef.current) return;
    setFormError('');
    setShareHelperNote('');
    setIsDownloadingPng(true);
    try {
      await waitForFormImages();
      const dataUrl = await toPng(formRef.current, getCaptureOptions());
      triggerPngDownload(dataUrl);
    } catch (err) {
      setFormError(err?.message || 'Failed to generate PNG.');
    } finally {
      setIsDownloadingPng(false);
    }
  };

  const handleShareWhatsApp = async () => {
    if (!formRef.current) return;
    setFormError('');
    setShareHelperNote('');
    setIsSharingPng(true);

    try {
      await waitForFormImages();
      const blob = await toBlob(formRef.current, getCaptureOptions());
      if (!blob) throw new Error('Could not generate form image.');

      const file = new File([blob], pngFileName, { type: 'image/png' });
      const canShareFiles =
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [file] });

      if (canShareFiles) {
        await navigator.share({
          files: [file],
          title: 'Jateswar Pragati Sangha - Membership Form',
          text: `Membership Form for ${member?.Full_Name || 'Applicant'}`,
        });
      } else {
        const blobUrl = URL.createObjectURL(blob);
        triggerPngDownload(blobUrl);
        setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
        setShareHelperNote(t('shareUnsupportedNote'));
      }
    } catch (err) {
      if (err?.name === 'AbortError') return;
      try {
        const dataUrl = await toPng(formRef.current, getCaptureOptions());
        triggerPngDownload(dataUrl);
        setShareHelperNote(t('shareFallbackNote'));
      } catch {
        setFormError('Failed to prepare form image for sharing.');
      }
    } finally {
      setIsSharingPng(false);
    }
  };

  if (!isOpen || !member) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="official-form-modal-title"
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
          <h2
            id="official-form-modal-title"
            className="text-base sm:text-lg font-bold text-slate-900"
          >
            {t('officialFormModalTitle')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition cursor-pointer"
            aria-label="Close form preview"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={handleDownloadPng}
              disabled={isDownloadingPng || isSharingPng}
              className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white font-semibold text-sm transition cursor-pointer disabled:cursor-not-allowed"
            >
              {isDownloadingPng ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              {t('downloadPngBtn')}
            </button>

            <button
              type="button"
              onClick={handleShareWhatsApp}
              disabled={isDownloadingPng || isSharingPng}
              className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white font-semibold text-sm transition cursor-pointer disabled:cursor-not-allowed"
            >
              {isSharingPng ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Share2 className="w-4 h-4" />
              )}
              {t('shareWhatsAppBtn')}
            </button>
          </div>

          {shareHelperNote && (
            <div className="rounded-xl border border-sky-200 bg-sky-50 p-3 flex items-start gap-2.5 text-xs sm:text-sm text-sky-900">
              <Info className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
              <p>{shareHelperNote}</p>
            </div>
          )}

          {formError && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs sm:text-sm text-red-700 font-medium">
              {formError}
            </div>
          )}

          <div
            ref={previewWrapperRef}
            className="w-full overflow-hidden rounded-xl border border-slate-300 bg-slate-200/70 flex justify-center"
            style={{
              height: `${Math.ceil(paperHeight * previewScale)}px`,
            }}
          >
            <div
              style={{
                width: '794px',
                transform: `scale(${previewScale})`,
                transformOrigin: 'top center',
              }}
            >
              <OfficialPaperForm
                ref={formRef}
                data={mapMemberToPaperFormData(member, photoBase64)}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
