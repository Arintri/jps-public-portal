import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Loader2,
  Share2,
  X,
} from 'lucide-react';
import {
  downloadBrandedPngCard,
  shareBrandedPngCard,
} from '../../utils/whatsappCardShare';
import { BrandedShareCard, ScaledCardPreview } from './BrandedShareCard';

export default function ShareCardPreviewModal({
  isOpen,
  onClose,
  modalTitle = 'Preview & Share on WhatsApp',
  filename = 'JPS_Report_Card',
  shareTitle = 'Jateswar Pragati Sangha',
  shareCaption = '',
  badgeLabel = 'OFFICIAL REPORT',
  cardTitle = 'Club Report',
  cardSubtitle = '',
  headerControls = null,
  onToast,
  children,
}) {
  const cardRef = useRef(null);
  const [isSharing, setIsSharing] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [feedback, setFeedback] = useState(null); // { type: 'info' | 'error', text }

  useEffect(() => {
    if (!isOpen) {
      setFeedback(null);
      setIsSharing(false);
      setIsDownloading(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleShare = async () => {
    if (!cardRef.current || isSharing || isDownloading) return;
    setFeedback(null);
    setIsSharing(true);
    try {
      const res = await shareBrandedPngCard({
        elementOrCanvas: cardRef.current,
        filename,
        title: shareTitle,
        caption: shareCaption,
        onToast: (msg) => {
          setFeedback({ type: 'info', text: msg });
          onToast?.(msg);
        },
      });
      if (res?.shared) {
        setFeedback({ type: 'info', text: res.message });
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Failed to generate PNG card for WhatsApp.',
      });
    } finally {
      setIsSharing(false);
    }
  };

  const handleDownload = async () => {
    if (!cardRef.current || isSharing || isDownloading) return;
    setFeedback(null);
    setIsDownloading(true);
    try {
      await downloadBrandedPngCard({
        element: cardRef.current,
        filename,
      });
      const msg = 'High-resolution PNG downloaded.';
      setFeedback({ type: 'info', text: msg });
      onToast?.(msg);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Failed to download PNG image.',
      });
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-card-modal-title"
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between gap-3 shrink-0">
          <h3
            id="share-card-modal-title"
            className="text-sm sm:text-base font-extrabold tracking-tight"
          >
            {modalTitle}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition cursor-pointer"
            aria-label="Close card preview"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Controls & Preview Body */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
          {headerControls && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
              {headerControls}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={handleShare}
              disabled={isSharing || isDownloading}
              className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white font-bold text-sm shadow-xs transition cursor-pointer disabled:cursor-not-allowed"
            >
              {isSharing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Share2 className="w-4 h-4" />
              )}
              Share Image on WhatsApp
            </button>

            <button
              type="button"
              onClick={handleDownload}
              disabled={isSharing || isDownloading}
              className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white font-bold text-sm shadow-xs transition cursor-pointer disabled:cursor-not-allowed"
            >
              {isDownloading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              Download PNG
            </button>
          </div>

          {feedback && (
            <div
              className={`rounded-xl border p-3 flex items-start gap-2.5 text-xs sm:text-sm font-semibold ${
                feedback.type === 'error'
                  ? 'border-red-200 bg-red-50 text-red-900'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-950'
              }`}
            >
              {feedback.type === 'error' ? (
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {/* Branded Card Scaled Preview */}
          <div className="rounded-xl border border-slate-200 bg-slate-100 p-3 sm:p-4">
            <ScaledCardPreview cardWidth={800} cardRef={cardRef}>
              <BrandedShareCard
                ref={cardRef}
                badgeLabel={badgeLabel}
                title={cardTitle}
                subtitle={cardSubtitle}
              >
                {children}
              </BrandedShareCard>
            </ScaledCardPreview>
          </div>
        </div>
      </div>
    </div>
  );
}
