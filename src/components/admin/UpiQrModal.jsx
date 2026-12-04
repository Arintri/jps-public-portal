import { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { toPng } from 'html-to-image';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Edit2,
  Loader2,
  MessageCircle,
  QrCode,
  Save,
  X,
} from 'lucide-react';
import ClubLogo from '../ClubLogo';
import { formatInr } from './adminHelpers';

const STORAGE_UPI_ID_KEY = 'jps_club_upi_id';
const STORAGE_PAYEE_NAME_KEY = 'jps_club_upi_payee_name';
const DEFAULT_PAYEE_NAME = 'Jateswar Pragati Sangha';

function readStoredUpiSettings() {
  try {
    return {
      upiId: localStorage.getItem(STORAGE_UPI_ID_KEY) || '',
      payeeName:
        localStorage.getItem(STORAGE_PAYEE_NAME_KEY) || DEFAULT_PAYEE_NAME,
    };
  } catch {
    return { upiId: '', payeeName: DEFAULT_PAYEE_NAME };
  }
}

export default function UpiQrModal({
  isOpen,
  onClose,
  member,
  initialAmount = '',
  paymentType = 'Membership Renewal Fees',
  onConfirmUpi,
}) {
  const cardRef = useRef(null);

  const [upiId, setUpiId] = useState(() => readStoredUpiSettings().upiId);
  const [payeeName, setPayeeName] = useState(
    () => readStoredUpiSettings().payeeName
  );
  const [isEditingUpi, setIsEditingUpi] = useState(false);
  const [draftUpiId, setDraftUpiId] = useState('');
  const [draftPayeeName, setDraftPayeeName] = useState('');
  const [upiSettingsError, setUpiSettingsError] = useState('');

  const [amount, setAmount] = useState('');
  const [lockAmount, setLockAmount] = useState(true);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [qrError, setQrError] = useState('');
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const stored = readStoredUpiSettings();
    setUpiId(stored.upiId);
    setPayeeName(stored.payeeName);
    setDraftUpiId(stored.upiId);
    setDraftPayeeName(stored.payeeName);
    setIsEditingUpi(!stored.upiId.trim());
    setUpiSettingsError('');

    const initStr = String(initialAmount ?? '').trim();
    const initNum = Number(initStr);
    setAmount(initStr);
    setLockAmount(Boolean(initStr && !Number.isNaN(initNum) && initNum > 0));
    setCopiedUpi(false);
    setDownloadError('');
    setQrError('');
  }, [isOpen, initialAmount, member]);

  const numericAmount = Number(amount);
  const hasValidAmount =
    Boolean(String(amount).trim()) &&
    !Number.isNaN(numericAmount) &&
    numericAmount > 0;

  const transactionNote = useMemo(() => {
    const shortType = String(paymentType || '')
      .toLowerCase()
      .includes('new')
      ? 'New Membership'
      : 'Renewal';
    const raw = `${member?.JPS_ID || member?.Full_Name || 'JPS'} ${shortType}`;
    return raw
      .replace(/[^a-zA-Z0-9 -]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 40);
  }, [member, paymentType]);

  const upiUri = useMemo(() => {
    const cleanUpi = upiId.trim();
    if (!cleanUpi) return '';

    const cleanPayee = payeeName.trim() || DEFAULT_PAYEE_NAME;
    let uri = `upi://pay?pa=${encodeURIComponent(cleanUpi)}&pn=${encodeURIComponent(
      cleanPayee
    )}&cu=INR&tn=${encodeURIComponent(transactionNote)}`;

    if (lockAmount && hasValidAmount) {
      uri += `&am=${encodeURIComponent(String(numericAmount))}`;
    }

    return uri;
  }, [upiId, payeeName, transactionNote, lockAmount, hasValidAmount, numericAmount]);

  useEffect(() => {
    if (!isOpen || !upiUri) {
      setQrDataUrl('');
      return;
    }

    let cancelled = false;
    QRCode.toDataURL(upiUri, {
      width: 280,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (!cancelled) {
          setQrDataUrl(url);
          setQrError('');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setQrDataUrl('');
          setQrError(err?.message || 'Could not generate UPI QR code.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, upiUri]);

  if (!isOpen || !member) return null;

  const handleSaveUpiSettings = (e) => {
    e.preventDefault();
    setUpiSettingsError('');

    const cleanId = draftUpiId.trim();
    const cleanPayee = draftPayeeName.trim() || DEFAULT_PAYEE_NAME;

    if (!cleanId || !cleanId.includes('@')) {
      setUpiSettingsError(
        'Please enter a valid UPI ID (e.g., clubname@sbi or 9832670807@ybl).'
      );
      return;
    }

    setUpiId(cleanId);
    setPayeeName(cleanPayee);
    setIsEditingUpi(false);
    try {
      localStorage.setItem(STORAGE_UPI_ID_KEY, cleanId);
      localStorage.setItem(STORAGE_PAYEE_NAME_KEY, cleanPayee);
    } catch {
      // Ignore storage restrictions
    }
  };

  const handleCopyUpi = async () => {
    const clean = upiId.trim();
    if (!clean) return;
    try {
      await navigator.clipboard.writeText(clean);
    } catch {
      const el = document.createElement('textarea');
      el.value = clean;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
    }
    setCopiedUpi(true);
    setTimeout(() => setCopiedUpi(false), 2000);
  };

  const handleDownloadQrPng = async () => {
    if (!cardRef.current || !qrDataUrl) return;
    setDownloadError('');
    setIsDownloading(true);
    try {
      const dataUrl = await toPng(cardRef.current, {
        pixelRatio: 2,
        backgroundColor: '#ffffff',
        cacheBust: true,
      });

      const safeName = (member.Full_Name || 'MEMBER')
        .replace(/[^A-Z0-9]+/gi, '_')
        .replace(/^_+|_+$/g, '');
      const amtPart = lockAmount && hasValidAmount ? `_${numericAmount}` : '_OPEN';

      const link = document.createElement('a');
      link.download = `JPS_UPI_QR_${safeName}${amtPart}.png`;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      setDownloadError(err?.message || 'Failed to download QR card PNG.');
    } finally {
      setIsDownloading(false);
    }
  };

  const buildWhatsAppRequestUrl = () => {
    const cleanMobile = String(member.Mobile ?? '').replace(/\D/g, '');
    const amountLine = hasValidAmount
      ? `Payable Amount: *₹${formatInr(numericAmount)}*`
      : 'Payable Amount: *As applicable*';

    const message = [
      `*JATESWAR PRAGATI SANGHA — UPI PAYMENT REQUEST*`,
      ``,
      `Member Name: ${member.Full_Name || '—'}`,
      `JPS ID: ${member.JPS_ID || '—'}`,
      amountLine,
      `Club UPI ID: \`${upiId.trim()}\``,
      ``,
      `Please scan the attached QR code (or pay to the UPI ID above) via GPay / PhonePe / Paytm and share the payment screenshot.`,
    ].join('\n');

    const encoded = encodeURIComponent(message);
    if (cleanMobile.length === 10) {
      return `https://wa.me/91${cleanMobile}?text=${encoded}`;
    }
    return `https://wa.me/?text=${encoded}`;
  };

  const handleConfirmReceived = () => {
    onConfirmUpi(hasValidAmount ? String(numericAmount) : '');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upi-qr-modal-title"
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Top Modal Header */}
        <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between gap-3 border-b-2 border-amber-500">
          <div className="flex items-center gap-2.5 min-w-0">
            <QrCode className="w-5 h-5 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <h2
                id="upi-qr-modal-title"
                className="text-base sm:text-lg font-bold truncate"
              >
                Dynamic UPI Payment QR
              </h2>
              <p className="text-xs text-slate-300 truncate">
                {member.Full_Name} • {member.JPS_ID || 'Pending ID'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition cursor-pointer"
            aria-label="Close UPI QR modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
          {/* Club UPI Settings Row / Inline Editor */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Club UPI Settings
              </div>
              <button
                type="button"
                onClick={() => {
                  setDraftUpiId(upiId);
                  setDraftPayeeName(payeeName);
                  setUpiSettingsError('');
                  setIsEditingUpi((prev) => !prev);
                }}
                className="inline-flex items-center gap-1 text-xs font-bold text-indigo-700 hover:text-indigo-900 cursor-pointer"
              >
                <Edit2 className="w-3.5 h-3.5" />
                {isEditingUpi ? 'Close Editor' : 'Edit UPI ID'}
              </button>
            </div>

            {isEditingUpi ? (
              <form onSubmit={handleSaveUpiSettings} className="space-y-2.5">
                {!upiId.trim() && (
                  <p className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                    Enter and save your Club UPI ID once to generate scannable
                    payment QR codes.
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Club UPI ID *
                    </label>
                    <input
                      type="text"
                      value={draftUpiId}
                      onChange={(e) => {
                        setDraftUpiId(e.target.value);
                        if (upiSettingsError) setUpiSettingsError('');
                      }}
                      placeholder="e.g. 9832670807@ybl"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm font-semibold text-slate-900 focus:border-indigo-600 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Payee Name
                    </label>
                    <input
                      type="text"
                      value={draftPayeeName}
                      onChange={(e) => setDraftPayeeName(e.target.value)}
                      placeholder={DEFAULT_PAYEE_NAME}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
                    />
                  </div>
                </div>

                {upiSettingsError && (
                  <p className="text-xs text-red-600 font-medium">
                    {upiSettingsError}
                  </p>
                )}

                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  Save UPI Details
                </button>
              </form>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                <div>
                  <span className="text-slate-500">UPI ID: </span>
                  <strong className="font-mono text-slate-900">{upiId}</strong>
                  <span className="text-slate-400 mx-1.5">•</span>
                  <span className="text-slate-600">{payeeName}</span>
                </div>

                <button
                  type="button"
                  onClick={handleCopyUpi}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700 transition cursor-pointer"
                >
                  {copiedUpi ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy UPI ID
                    </>
                  )}
                </button>
              </div>
            )}
          </div>

          {/* Custom Amount & Lock/Open Amount Controls */}
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
              <div>
                <label
                  htmlFor="upi-modal-amount"
                  className="block text-xs font-bold text-slate-700 mb-1"
                >
                  Payable Amount (₹)
                </label>
                <input
                  id="upi-modal-amount"
                  type="number"
                  min="1"
                  step="1"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="e.g. 3000, 5000"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-extrabold text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
                />
              </div>

              <div className="grid grid-cols-2 rounded-xl border border-slate-300 bg-slate-100 p-0.5 gap-0.5">
                <button
                  type="button"
                  onClick={() => setLockAmount(true)}
                  className={`py-2 px-2 rounded-lg text-[11px] sm:text-xs font-bold transition cursor-pointer ${
                    lockAmount
                      ? 'bg-indigo-600 text-white shadow-2xs'
                      : 'text-slate-700 hover:text-slate-950'
                  }`}
                >
                  Lock Amount in QR
                </button>
                <button
                  type="button"
                  onClick={() => setLockAmount(false)}
                  className={`py-2 px-2 rounded-lg text-[11px] sm:text-xs font-bold transition cursor-pointer ${
                    !lockAmount
                      ? 'bg-amber-500 text-slate-950 shadow-2xs'
                      : 'text-slate-700 hover:text-slate-950'
                  }`}
                >
                  Open Amount
                </button>
              </div>
            </div>

            {!lockAmount && (
              <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 font-medium">
                Open Amount mode: &amp;am= is omitted from QR so the member can
                freely enter any amount in their UPI app.
              </p>
            )}
          </div>

          {/* Club-Branded Payment Card Preview (Exported as PNG) */}
          {upiId.trim() ? (
            <div className="flex justify-center bg-slate-100 rounded-2xl border border-slate-200 p-3 sm:p-4">
              <div
                ref={cardRef}
                style={{
                  width: '100%',
                  maxWidth: '380px',
                  backgroundColor: '#ffffff',
                  border: '2px solid #0f172a',
                  borderRadius: '14px',
                  overflow: 'hidden',
                  boxShadow: '0 8px 24px rgba(15, 23, 42, 0.08)',
                  fontFamily: "'Segoe UI', Arial, sans-serif",
                }}
              >
                {/* Card Header */}
                <div
                  style={{
                    backgroundColor: '#0f172a',
                    color: '#ffffff',
                    padding: '14px 16px',
                    borderBottom: '3px solid #f59e0b',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                  }}
                >
                  <ClubLogo
                    sizeClass="w-11 h-11"
                    textClass="text-xs"
                    className="ring-2 ring-amber-400"
                  />
                  <div>
                    <div
                      style={{
                        fontSize: '15px',
                        fontWeight: 800,
                        letterSpacing: '0.4px',
                        color: '#ffffff',
                        lineHeight: 1.2,
                      }}
                    >
                      JATESWAR PRAGATI SANGHA
                    </div>
                    <div
                      style={{
                        fontSize: '10.5px',
                        color: '#fde68a',
                        fontWeight: 600,
                        marginTop: '2px',
                      }}
                    >
                      Official Club UPI Payment
                    </div>
                  </div>
                </div>

                {/* Card Body */}
                <div style={{ padding: '16px', textAlign: 'center' }}>
                  <div
                    style={{
                      fontSize: '13px',
                      fontWeight: 800,
                      color: '#0f172a',
                    }}
                  >
                    {member.Full_Name || 'Member'}
                  </div>
                  <div
                    style={{
                      fontSize: '11px',
                      fontWeight: 700,
                      color: '#4338ca',
                      marginTop: '2px',
                    }}
                  >
                    {member.JPS_ID || 'Pending ID'}
                    {member.Sl_No ? ` • Sl. #${member.Sl_No}` : ''}
                  </div>

                  {/* Amount Display */}
                  <div
                    style={{
                      marginTop: '12px',
                      padding: '8px 12px',
                      borderRadius: '10px',
                      backgroundColor: '#f8fafc',
                      border: '1px solid #e2e8f0',
                    }}
                  >
                    {lockAmount && hasValidAmount ? (
                      <>
                        <div
                          style={{
                            fontSize: '10px',
                            fontWeight: 700,
                            color: '#64748b',
                            textTransform: 'uppercase',
                          }}
                        >
                          Payable Amount
                        </div>
                        <div
                          style={{
                            fontSize: '26px',
                            fontWeight: 800,
                            color: '#047857',
                            lineHeight: 1.15,
                          }}
                        >
                          ₹{formatInr(numericAmount)}
                        </div>
                      </>
                    ) : (
                      <div
                        style={{
                          fontSize: '14px',
                          fontWeight: 800,
                          color: '#b45309',
                          padding: '4px 0',
                        }}
                      >
                        Enter Amount in UPI App
                        {hasValidAmount
                          ? ` (Requested: ₹${formatInr(numericAmount)})`
                          : ''}
                      </div>
                    )}
                  </div>

                  {/* QR Code Image */}
                  <div
                    style={{
                      marginTop: '12px',
                      display: 'flex',
                      justifyContent: 'center',
                    }}
                  >
                    {qrDataUrl ? (
                      <img
                        src={qrDataUrl}
                        alt="Club UPI Payment QR"
                        style={{
                          width: '210px',
                          height: '210px',
                          border: '1px solid #cbd5e1',
                          borderRadius: '10px',
                          padding: '4px',
                          backgroundColor: '#ffffff',
                        }}
                      />
                    ) : (
                      <div
                        style={{
                          width: '210px',
                          height: '210px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          border: '1px dashed #cbd5e1',
                          borderRadius: '10px',
                          fontSize: '12px',
                          color: '#64748b',
                        }}
                      >
                        Generating QR...
                      </div>
                    )}
                  </div>

                  <div
                    style={{
                      marginTop: '10px',
                      fontSize: '11.5px',
                      fontWeight: 700,
                      color: '#0f172a',
                      fontFamily: 'ui-monospace, Menlo, monospace',
                    }}
                  >
                    {upiId.trim()}
                  </div>

                  <div
                    style={{
                      marginTop: '6px',
                      fontSize: '10.5px',
                      fontWeight: 600,
                      color: '#475569',
                    }}
                  >
                    Scan with GPay / PhonePe / Paytm / Any UPI App
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-center text-xs sm:text-sm text-amber-900 font-semibold">
              Save your Club UPI ID above to preview and download the payment
              QR card.
            </div>
          )}

          {(qrError || downloadError) && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 flex items-start gap-2 text-xs text-red-700 font-medium">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{qrError || downloadError}</span>
            </div>
          )}

          {/* Bottom Action Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleDownloadQrPng}
              disabled={!qrDataUrl || isDownloading}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 text-white text-xs sm:text-sm font-bold shadow-xs transition cursor-pointer disabled:cursor-not-allowed"
            >
              {isDownloading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              Download QR Card (PNG)
            </button>

            <a
              href={upiId.trim() ? buildWhatsAppRequestUrl() : '#'}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => {
                if (!upiId.trim()) e.preventDefault();
              }}
              className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold shadow-xs transition ${
                upiId.trim()
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : 'bg-slate-200 text-slate-400 cursor-not-allowed'
              }`}
            >
              <MessageCircle className="w-4 h-4" />
              Send Request on WhatsApp
            </a>

            <button
              type="button"
              onClick={handleConfirmReceived}
              className="sm:col-span-2 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-extrabold shadow-xs transition cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              Payment Received (Use UPI
              {hasValidAmount ? ` • ₹${formatInr(numericAmount)}` : ''})
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
