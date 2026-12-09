import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  Image as ImageIcon,
  Loader2,
  Lock,
  Mail,
  MapPin,
  Music2,
  Phone,
  QrCode,
  RefreshCw,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
  Ticket,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import ClubLogo from '../components/ClubLogo';
import {
  concertCreateBooking,
  concertGetPublicConfig,
  concertLookupTickets,
} from '../utils/api';
import {
  CONCERT_ARTWORK,
  CONCERT_EVENT,
  DEFAULT_CONCERT_CONFIG,
  calculateConcertPrice,
  formatInrCount,
  getBookingStatusCategory,
  isTokenCollected,
  isValidOptionalEmail,
  maskUpiId,
  normalizeConcertBooking,
  normalizeConcertConfig,
  validateStrictUtr,
} from '../utils/concertHelpers';
import {
  downloadConcertTokenPng,
  generateConcertTokenPng,
  shareConcertTokenWhatsApp,
} from '../utils/concertTokenGenerator';
import { compressImageToBase64 } from '../utils/imageUtils';

function TokenCardTile({ booking, tokenNo, unitPrice }) {
  const [previewUrl, setPreviewUrl] = useState('');
  const [isDownloading, setIsDownloading] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [shareNote, setShareNote] = useState('');
  const [tokenError, setTokenError] = useState('');

  const collected = isTokenCollected(booking, tokenNo);

  useEffect(() => {
    let cancelled = false;
    setTokenError('');
    generateConcertTokenPng({
      tokenNo,
      category: booking.category,
      buyerName: booking.buyerName,
      mobile: booking.mobile,
      bookingId: booking.bookingId,
      unitPrice,
      collected,
    })
      .then(({ dataUrl }) => {
        if (!cancelled) setPreviewUrl(dataUrl);
      })
      .catch((err) => {
        console.error('Concert E-Token preview error:', err);
        if (!cancelled) {
          setTokenError(
            err?.message || 'Could not render E-Token PNG preview.'
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [
    tokenNo,
    booking.category,
    booking.buyerName,
    booking.mobile,
    booking.bookingId,
    unitPrice,
    collected,
  ]);

  const handleDownload = async () => {
    setIsDownloading(true);
    setTokenError('');
    try {
      await downloadConcertTokenPng({
        tokenNo,
        category: booking.category,
        buyerName: booking.buyerName,
        mobile: booking.mobile,
        bookingId: booking.bookingId,
        unitPrice,
        collected,
      });
    } catch (err) {
      console.error('Concert E-Token download error:', err);
      setTokenError(err?.message || 'Could not download E-Token PNG.');
    } finally {
      setIsDownloading(false);
    }
  };

  const handleShare = async () => {
    setIsSharing(true);
    setShareNote('');
    setTokenError('');
    try {
      await shareConcertTokenWhatsApp({
        tokenNo,
        category: booking.category,
        buyerName: booking.buyerName,
        mobile: booking.mobile,
        bookingId: booking.bookingId,
        unitPrice,
        collected,
        onToast: (msg) => setShareNote(msg),
      });
    } catch (err) {
      console.error('Concert E-Token share error:', err);
      setTokenError(err?.message || 'Could not share E-Token PNG.');
    } finally {
      setIsSharing(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-1 rounded-lg bg-slate-900 text-amber-300 font-mono text-xs sm:text-sm font-extrabold">
            {tokenNo}
          </span>
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
              collected
                ? 'bg-slate-200 text-slate-700'
                : 'bg-emerald-100 text-emerald-800'
            }`}
          >
            {collected ? 'Physical Ticket Collected' : 'Ready for Counter Pickup'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isDownloading}
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white text-xs font-bold shadow-2xs transition cursor-pointer"
          >
            {isDownloading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            Download E-Token (PNG)
          </button>

          <button
            type="button"
            disabled={isSharing}
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white text-xs font-bold shadow-2xs transition cursor-pointer"
          >
            {isSharing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Share2 className="w-3.5 h-3.5" />
            )}
            WhatsApp
          </button>
        </div>
      </div>

      {previewUrl && (
        <div className="rounded-lg overflow-hidden border border-slate-300 shadow-xs bg-slate-950">
          <img
            src={previewUrl}
            alt={`Concert E-Token ${tokenNo}`}
            className="w-full h-auto block"
          />
        </div>
      )}

      {shareNote && (
        <p className="text-[11px] font-semibold text-emerald-800">
          {shareNote}
        </p>
      )}
      {tokenError && (
        <p className="text-[11px] font-semibold text-red-700">
          {tokenError}
        </p>
      )}
    </div>
  );
}

export default function ConcertTicketsPage({ onBackHome }) {
  const [activeTab, setActiveTab] = useState('book'); // 'book' | 'lookup'

  // Live config & quota state
  const [config, setConfig] = useState(DEFAULT_CONCERT_CONFIG);
  const [isLoadingConfig, setIsLoadingConfig] = useState(true);
  const [configError, setConfigError] = useState('');

  const createMathChallenge = () => ({
    a: Math.floor(Math.random() * 8) + 2,
    b: Math.floor(Math.random() * 8) + 2,
  });

  // Booking wizard state (Step 1: Buyer + Math Check -> Step 2: Locked QR + Proof)
  const [bookingStep, setBookingStep] = useState(1);
  const [category, setCategory] = useState('General');
  const [bannerTheme, setBannerTheme] = useState('vip'); // 'vip' | 'general'
  const [bannerImgIdx, setBannerImgIdx] = useState({ vip: 0, general: 0 });
  const [bannerFailed, setBannerFailed] = useState({
    vip: false,
    general: false,
  });
  const [qty, setQty] = useState(1);
  const [buyerName, setBuyerName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [mathChallenge, setMathChallenge] = useState(createMathChallenge);
  const [mathAnswer, setMathAnswer] = useState('');
  const [step1Error, setStep1Error] = useState('');

  const bookingFormRef = useRef(null);
  const lookupSectionRef = useRef(null);

  const [utr, setUtr] = useState('');
  const [screenshotBase64, setScreenshotBase64] = useState('');
  const [isCompressingScreenshot, setIsCompressingScreenshot] = useState(false);
  const [screenshotError, setScreenshotError] = useState('');
  const screenshotInputRef = useRef(null);
  const [upiQrDataUrl, setUpiQrDataUrl] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [bookingSuccess, setBookingSuccess] = useState(null);

  // My E-Token Lookup state
  const [lookupMobile, setLookupMobile] = useState('');
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [lookupResults, setLookupResults] = useState(null);

  const fetchConfig = useCallback(async (silent = false) => {
    if (!silent) setIsLoadingConfig(true);
    setConfigError('');
    try {
      const res = await concertGetPublicConfig();
      const normalized = normalizeConcertConfig(res);
      setConfig(normalized);
    } catch (err) {
      setConfigError(
        err?.message || 'Unable to load live concert quota. Please refresh.'
      );
    } finally {
      if (!silent) setIsLoadingConfig(false);
    }
  }, []);

  useEffect(() => {
    fetchConfig(false);
  }, [fetchConfig]);

  // Immediately match banner artwork when user selects General vs VIP
  useEffect(() => {
    setBannerTheme(category === 'VIP' ? 'vip' : 'general');
  }, [category]);

  // Auto-crossfade concert banner artwork every 5 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      setBannerTheme((prev) => (prev === 'vip' ? 'general' : 'vip'));
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  const handleBannerImgError = (key) => {
    const candidates = CONCERT_ARTWORK[key];
    setBannerImgIdx((prev) => {
      const nextIdx = prev[key] + 1;
      if (nextIdx < candidates.length) {
        return { ...prev, [key]: nextIdx };
      }
      setBannerFailed((f) => ({ ...f, [key]: true }));
      return prev;
    });
  };

  // Keep selected category / quantity valid relative to remaining quota
  const remainingForSelected =
    category === 'VIP' ? config.vipRemaining : config.generalRemaining;
  const maxQtyAllowed = Math.max(0, Math.min(6, remainingForSelected));

  useEffect(() => {
    if (remainingForSelected <= 0) {
      const alt =
        category === 'General' && config.vipRemaining > 0
          ? 'VIP'
          : category === 'VIP' && config.generalRemaining > 0
          ? 'General'
          : category;
      if (alt !== category) setCategory(alt);
    }
  }, [
    category,
    remainingForSelected,
    config.generalRemaining,
    config.vipRemaining,
  ]);

  useEffect(() => {
    if (maxQtyAllowed > 0 && qty > maxQtyAllowed) {
      setQty(maxQtyAllowed);
    } else if (qty < 1 && maxQtyAllowed > 0) {
      setQty(1);
    }
  }, [qty, maxQtyAllowed]);

  const priceBreakdown = useMemo(
    () => calculateConcertPrice({ category, qty, config }),
    [category, qty, config]
  );

  // Only generate Dynamic UPI QR once buyer passes Step 1 anti-bot verification
  const upiUri = useMemo(() => {
    if (
      bookingStep !== 2 ||
      !config.upiId ||
      priceBreakdown.finalAmount <= 0
    ) {
      return '';
    }
    const params = new URLSearchParams();
    params.set('pa', config.upiId);
    params.set('pn', config.upiPayeeName || 'Jateswar Pragati Sangha');
    params.set('am', String(priceBreakdown.finalAmount));
    params.set('cu', 'INR');
    params.set('tn', `JPS Concert Token ${category} x${qty}`.slice(0, 40));
    return `upi://pay?${params.toString()}`;
  }, [
    bookingStep,
    config.upiId,
    config.upiPayeeName,
    priceBreakdown.finalAmount,
    category,
    qty,
  ]);

  useEffect(() => {
    let cancelled = false;
    if (bookingStep !== 2 || !upiUri) {
      setUpiQrDataUrl('');
      return;
    }
    QRCode.toDataURL(upiUri, {
      width: 240,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => {
        if (!cancelled) setUpiQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setUpiQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [bookingStep, upiUri]);

  const utrValidation = useMemo(() => validateStrictUtr(utr), [utr]);
  const maskedUpiText = useMemo(
    () => maskUpiId(config.upiId),
    [config.upiId]
  );

  const handleRefreshMathChallenge = () => {
    setMathChallenge(createMathChallenge());
    setMathAnswer('');
    setStep1Error('');
  };

  const handleUnlockPaymentQr = (e) => {
    e.preventDefault();
    setStep1Error('');

    if (!config.bookingOpen) {
      setStep1Error('Online E-Token booking is currently paused.');
      return;
    }
    if (remainingForSelected <= 0) {
      setStep1Error(`Sorry, ${category} online quota is currently sold out.`);
      return;
    }

    const cleanName = buyerName.trim();
    const cleanMobile = mobile.replace(/\D/g, '').slice(-10);
    const cleanEmail = email.trim();
    const expectedAnswer = mathChallenge.a + mathChallenge.b;
    const numericAnswer = Number(String(mathAnswer).trim());

    if (cleanName.length < 3) {
      setStep1Error('Please enter your Full Name (minimum 3 characters).');
      return;
    }
    if (!/^\d{10}$/.test(cleanMobile)) {
      setStep1Error('Please enter a valid 10-digit Mobile Number.');
      return;
    }
    if (cleanEmail && !isValidOptionalEmail(cleanEmail)) {
      setStep1Error('Please enter a valid Email Address (or leave it blank).');
      return;
    }
    if (
      String(mathAnswer).trim() === '' ||
      Number.isNaN(numericAnswer) ||
      numericAnswer !== expectedAnswer
    ) {
      setStep1Error(
        'Incorrect verification answer. Please solve the math check to unlock payment.'
      );
      return;
    }

    setSubmitError('');
    setBookingStep(2);
  };

  const handleEditDetails = () => {
    setBookingStep(1);
    setSubmitError('');
    handleRefreshMathChallenge();
  };

  const handleScreenshotChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setScreenshotError('');
    setSubmitError('');
    setIsCompressingScreenshot(true);

    try {
      const base64 = await compressImageToBase64(file, 900, 0.72);
      setScreenshotBase64(base64);
    } catch (err) {
      setScreenshotError(
        err?.message || 'Could not process payment screenshot image.'
      );
    } finally {
      setIsCompressingScreenshot(false);
      if (screenshotInputRef.current) {
        screenshotInputRef.current.value = '';
      }
    }
  };

  const handleRemoveScreenshot = () => {
    setScreenshotBase64('');
    setScreenshotError('');
    if (screenshotInputRef.current) {
      screenshotInputRef.current.value = '';
    }
  };

  const handleSubmitBooking = async (e) => {
    e.preventDefault();
    setSubmitError('');

    if (bookingStep !== 2) {
      setBookingStep(1);
      return;
    }
    if (!config.bookingOpen) {
      setSubmitError('Online E-Token booking is currently paused.');
      return;
    }
    if (remainingForSelected <= 0) {
      setSubmitError(`Sorry, ${category} online quota is currently sold out.`);
      return;
    }

    const cleanName = buyerName.trim();
    const cleanMobile = mobile.replace(/\D/g, '').slice(-10);
    const cleanEmail = email.trim();
    const cleanUtr = utr.replace(/\D/g, '').slice(0, 12);
    const checkUtr = validateStrictUtr(cleanUtr);

    if (cleanName.length < 3) {
      setSubmitError('Please enter your Full Name (minimum 3 characters).');
      return;
    }
    if (!/^\d{10}$/.test(cleanMobile)) {
      setSubmitError('Please enter a valid 10-digit Mobile Number.');
      return;
    }
    if (cleanEmail && !isValidOptionalEmail(cleanEmail)) {
      setSubmitError('Please enter a valid Email Address (or leave it blank).');
      return;
    }
    if (!checkUtr.valid) {
      setSubmitError(checkUtr.error);
      return;
    }
    if (!screenshotBase64) {
      setSubmitError(
        'Please upload a screenshot of your UPI payment confirmation before submitting.'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await concertCreateBooking({
        buyerName: cleanName,
        mobile: cleanMobile,
        email: cleanEmail,
        category,
        qty,
        utr: cleanUtr,
        screenshotBase64,
      });

      const created = normalizeConcertBooking(res?.booking || res, 0);
      setBookingSuccess({
        bookingId:
          res?.bookingId || res?.Booking_ID || created?.bookingId || 'SUBMITTED',
        buyerName: cleanName,
        mobile: cleanMobile,
        email: cleanEmail,
        category,
        qty,
        amount: priceBreakdown.finalAmount,
        utr: cleanUtr,
      });
      setBuyerName('');
      setMobile('');
      setEmail('');
      setUtr('');
      setScreenshotBase64('');
      setMathAnswer('');
      setMathChallenge(createMathChallenge());
      setBookingStep(1);
      await fetchConfig(true);
    } catch (err) {
      setSubmitError(
        err?.message || 'Could not submit booking request. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const runLookup = async (targetMobile) => {
    const cleanMobile = String(targetMobile || '')
      .replace(/\D/g, '')
      .slice(-10);
    if (!/^\d{10}$/.test(cleanMobile)) {
      setLookupError('Please enter a valid 10-digit Mobile Number.');
      return;
    }

    setLookupError('');
    setIsLookingUp(true);
    try {
      const res = await concertLookupTickets({ mobile: cleanMobile });
      const rawList = Array.isArray(res?.bookings)
        ? res.bookings
        : Array.isArray(res?.tickets)
        ? res.tickets
        : Array.isArray(res?.data)
        ? res.data
        : [];
      const normalized = rawList
        .map((item, idx) => normalizeConcertBooking(item, idx))
        .filter(Boolean);
      setLookupResults(normalized);
    } catch (err) {
      setLookupError(
        err?.message || 'Could not look up E-Tokens for this mobile number.'
      );
      setLookupResults(null);
    } finally {
      setIsLookingUp(false);
    }
  };

  const handleLookupSubmit = (e) => {
    e.preventDefault();
    runLookup(lookupMobile);
  };

  const handleGoToLookupWithMobile = (phone) => {
    setLookupMobile(phone);
    setActiveTab('lookup');
    runLookup(phone);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleHeroBuyClick = () => {
    setActiveTab('book');
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        bookingFormRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        });
      });
    });
  };

  const handleHeroMyTokenClick = () => {
    setActiveTab('lookup');
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        lookupSectionRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        });
      });
    });
  };

  return (
    <div className="flex flex-col flex-1 bg-slate-100">
      {/* Top Back Strip */}
      <div className="bg-slate-900 border-b border-slate-800">
        <div className="max-w-5xl mx-auto px-3 sm:px-6 py-2.5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-amber-300 hover:text-amber-200 transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Home
          </button>

          <button
            type="button"
            onClick={() => fetchConfig(false)}
            disabled={isLoadingConfig}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer disabled:opacity-60"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isLoadingConfig ? 'animate-spin' : ''}`}
            />
            Refresh Quota
          </button>
        </div>
      </div>

      {/* Concert Event Hero Header + Animated Artwork Banner */}
      <section className="bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 text-white border-b-4 border-amber-500">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-9 space-y-5">
          {/* Animated Official Concert Artwork Banner (aspect-safe contain on dark stage backdrop) */}
          <div
            className={`relative overflow-hidden rounded-2xl border-2 transition-all duration-700 animate-jps-spotlight ${
              bannerTheme === 'vip'
                ? 'bg-gradient-to-br from-zinc-950 via-amber-950/70 to-slate-950 border-amber-400 shadow-[0_0_32px_rgba(251,191,36,0.28)]'
                : 'bg-gradient-to-br from-emerald-950 via-slate-950 to-teal-950 border-emerald-400 shadow-[0_0_32px_rgba(52,211,153,0.28)]'
            }`}
          >
            {/* Top Controls Bar above Artwork so faces & titles are never obscured */}
            <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2.5 bg-slate-950/75 border-b border-white/10">
              <span
                className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] sm:text-xs font-black tracking-wider uppercase shadow-sm border ${
                  bannerTheme === 'vip'
                    ? 'bg-amber-400/95 text-slate-950 border-amber-200'
                    : 'bg-emerald-400/95 text-slate-950 border-emerald-200'
                }`}
              >
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-600 opacity-85" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-600" />
                </span>
                LIVE IN CONCERT • 05 JAN 2027
              </span>

              <div className="inline-flex items-center rounded-full bg-slate-900 border border-white/20 p-0.5">
                {[
                  { id: 'general', label: `General ₹${formatInrCount(config.generalPrice)}` },
                  { id: 'vip', label: `VIP ₹${formatInrCount(config.vipPrice)}` },
                ].map((pill) => (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setBannerTheme(pill.id)}
                    className={`px-2.5 py-1 rounded-full text-[10px] sm:text-[11px] font-extrabold transition cursor-pointer ${
                      bannerTheme === pill.id
                        ? pill.id === 'vip'
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-emerald-400 text-slate-950'
                        : 'text-slate-200 hover:text-white'
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Artwork Stage Frame: full unstretched contain view */}
            <div className="relative w-full aspect-[16/9] sm:aspect-[21/10] overflow-hidden">
              {bannerFailed.vip && bannerFailed.general && (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
                  <div className="text-xs font-extrabold uppercase tracking-widest text-amber-300">
                    {CONCERT_EVENT.presenter}
                  </div>
                  <div className="mt-1 text-xl sm:text-3xl font-black text-white">
                    {CONCERT_EVENT.title}
                  </div>
                </div>
              )}

              {!bannerFailed.vip && (
                <img
                  src={CONCERT_ARTWORK.vip[bannerImgIdx.vip]}
                  alt="JPS VIP Concert Banner"
                  onError={() => handleBannerImgError('vip')}
                  className={`absolute inset-0 w-full h-full object-contain object-center p-1.5 sm:p-2 animate-jps-concert-pan transition-opacity duration-1000 ${
                    bannerTheme === 'vip' ? 'opacity-100' : 'opacity-0'
                  }`}
                />
              )}
              {!bannerFailed.general && (
                <img
                  src={CONCERT_ARTWORK.general[bannerImgIdx.general]}
                  alt="JPS General Concert Banner"
                  onError={() => handleBannerImgError('general')}
                  className={`absolute inset-0 w-full h-full object-contain object-center p-1.5 sm:p-2 animate-jps-concert-pan transition-opacity duration-1000 ${
                    bannerTheme === 'general' ? 'opacity-100' : 'opacity-0'
                  }`}
                />
              )}
            </div>
          </div>

          {/* Event Title & Club Branding Row + Front Above-the-Fold CTAs */}
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center gap-4 min-w-0">
              <ClubLogo
                sizeClass="w-14 h-14 sm:w-16 sm:h-16"
                textClass="text-base sm:text-lg"
                className="ring-2 ring-amber-400 shadow-lg shrink-0"
              />
              <div className="space-y-1 min-w-0">
                <div className="text-[11px] sm:text-xs font-extrabold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                  <Music2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{CONCERT_EVENT.presenter}</span>
                </div>
                <h1 className="text-xl sm:text-3xl font-black tracking-tight text-white leading-tight">
                  {CONCERT_EVENT.title}
                </h1>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-slate-200 font-semibold pt-0.5">
                  <span className="inline-flex items-center gap-1.5 text-amber-300">
                    <Calendar className="w-4 h-4" />
                    {CONCERT_EVENT.dateLabel} • {CONCERT_EVENT.timeLabel}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-emerald-400" />
                    Venue: {CONCERT_EVENT.venue}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={handleHeroBuyClick}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 hover:from-amber-300 hover:to-yellow-200 text-slate-950 text-sm sm:text-base font-black tracking-tight shadow-[0_0_24px_rgba(251,191,36,0.55)] ring-2 ring-amber-200/80 transition cursor-pointer"
              >
                <Ticket className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                Buy E-Token Pass
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>

              <button
                type="button"
                onClick={handleHeroMyTokenClick}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/30 text-sm font-bold backdrop-blur-xs transition cursor-pointer"
              >
                <Search className="w-4 h-4 text-amber-300 shrink-0" />
                My E-Token
              </button>
            </div>
          </div>

          {/* Counter Pickup Explanation & Live Remaining Quota */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="md:col-span-1 rounded-xl bg-white/10 border border-white/15 px-4 py-3 text-xs sm:text-sm font-semibold text-amber-100 flex items-center gap-2.5">
              <Ticket className="w-5 h-5 text-amber-400 shrink-0" />
              <span>
                Book online E-Token &amp; collect your reserved physical ticket
                from the club counter
              </span>
            </div>

            <div className="rounded-xl bg-emerald-950/70 border border-emerald-400/40 px-4 py-3 flex items-center justify-between">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                  General Pass
                </div>
                <div className="text-lg font-black text-white">
                  ₹{formatInrCount(config.generalPrice)}
                </div>
              </div>
              <span
                className={`px-3 py-1 rounded-full text-xs font-extrabold ${
                  config.generalRemaining > 0
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-rose-500 text-white'
                }`}
              >
                {isLoadingConfig
                  ? '...'
                  : config.generalRemaining > 0
                  ? `${config.generalRemaining} left`
                  : 'Sold Out'}
              </span>
            </div>

            <div className="rounded-xl bg-amber-950/60 border border-amber-400/50 px-4 py-3 flex items-center justify-between">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                  VIP Pass
                </div>
                <div className="text-lg font-black text-white">
                  ₹{formatInrCount(config.vipPrice)}
                </div>
              </div>
              <span
                className={`px-3 py-1 rounded-full text-xs font-extrabold ${
                  config.vipRemaining > 0
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-rose-500 text-white'
                }`}
              >
                {isLoadingConfig
                  ? '...'
                  : config.vipRemaining > 0
                  ? `${config.vipRemaining} left`
                  : 'Sold Out'}
              </span>
            </div>
          </div>

          {/* Combo Offer Banner */}
          {config.offerEnabled && (
            <div className="rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 text-slate-950 px-4 py-3 flex items-center gap-2.5 shadow-md">
              <Sparkles className="w-5 h-5 shrink-0 text-slate-950" />
              <span className="text-xs sm:text-sm font-black tracking-tight">
                {config.offerLabel ||
                  `Combo Offer: Book ${config.offerMinQty}+ tickets & save ₹${config.offerDiscountValue}!`}
              </span>
            </div>
          )}
        </div>
      </section>

      {/* Main Content Workspace */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-3 sm:px-6 py-6 sm:py-8 space-y-6">
        {configError && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 flex items-center gap-2 text-xs sm:text-sm text-amber-950 font-medium">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>{configError}</span>
          </div>
        )}

        {/* 2 Clean Tabs: Book E-Token | My E-Token */}
        <div className="grid grid-cols-2 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xs gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('book')}
            className={`py-3 px-4 rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 transition cursor-pointer ${
              activeTab === 'book'
                ? 'bg-slate-900 text-amber-300 shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Ticket className="w-4 h-4" />
            Book E-Token
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('lookup')}
            className={`py-3 px-4 rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 transition cursor-pointer ${
              activeTab === 'lookup'
                ? 'bg-slate-900 text-amber-300 shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Search className="w-4 h-4" />
            My E-Token
          </button>
        </div>

        {/* TAB 1: BOOK E-TOKEN */}
        {activeTab === 'book' && (
          <div ref={bookingFormRef} className="scroll-mt-4">
            {!config.bookingOpen ? (
              <div className="bg-white rounded-2xl border-2 border-amber-300 p-8 text-center space-y-3 shadow-xs">
                <Clock className="w-10 h-10 text-amber-500 mx-auto" />
                <h2 className="text-lg font-extrabold text-slate-900">
                  Online E-Token Booking Currently Paused
                </h2>
                <p className="text-sm text-slate-600 max-w-md mx-auto">
                  Online reservations are temporarily paused by the club admin.
                  If you already booked, open the <strong>My E-Token</strong>{' '}
                  tab to check status or download your pass.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('lookup')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 text-amber-300 text-sm font-bold cursor-pointer"
                >
                  <Search className="w-4 h-4" />
                  Check My E-Token
                </button>
              </div>
            ) : bookingSuccess ? (
              <div className="bg-white rounded-2xl border-2 border-emerald-400 p-6 sm:p-8 shadow-sm space-y-5 text-center">
                <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <div className="space-y-1.5">
                  <span className="inline-block px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-extrabold">
                    Pending Payment Verification
                  </span>
                  <h2 className="text-xl sm:text-2xl font-black text-slate-900">
                    E-Token Booking Request Submitted!
                  </h2>
                  <p className="text-sm text-slate-600 max-w-lg mx-auto">
                    Thank you, <strong>{bookingSuccess.buyerName}</strong>. Once
                    our admin verifies your UPI UTR{' '}
                    <strong className="font-mono">{bookingSuccess.utr}</strong>,
                    your official QR E-Token(s) will unlock in{' '}
                    <strong>My E-Token</strong>.
                  </p>
                </div>

                <div className="max-w-md mx-auto rounded-xl bg-slate-50 border border-slate-200 p-4 text-left text-xs sm:text-sm space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Booking Ref:</span>
                    <strong className="font-mono text-indigo-800">
                      {bookingSuccess.bookingId}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Category &amp; Qty:</span>
                    <strong>
                      {bookingSuccess.category} × {bookingSuccess.qty}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Paid Amount:</span>
                    <strong className="text-emerald-700">
                      ₹{formatInrCount(bookingSuccess.amount)}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Mobile:</span>
                    <strong>{bookingSuccess.mobile}</strong>
                  </div>
                  {bookingSuccess.email && (
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Email:</span>
                      <strong className="truncate">{bookingSuccess.email}</strong>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() =>
                      handleGoToLookupWithMobile(bookingSuccess.mobile)
                    }
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold shadow-xs cursor-pointer"
                  >
                    <Search className="w-4 h-4" />
                    Check Status in My E-Token
                  </button>

                  <button
                    type="button"
                    onClick={() => setBookingSuccess(null)}
                    className="px-5 py-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold cursor-pointer"
                  >
                    Book Another Pass
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                {/* 2-Step Wizard Progress Indicator */}
                <div className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-4 shadow-xs grid grid-cols-2 gap-3">
                  <div
                    className={`rounded-xl px-3.5 py-2.5 border flex items-center gap-2.5 ${
                      bookingStep === 1
                        ? 'bg-indigo-50 border-indigo-400 text-indigo-950'
                        : 'bg-emerald-50 border-emerald-300 text-emerald-900'
                    }`}
                  >
                    <span
                      className={`w-6 h-6 rounded-full text-xs font-black flex items-center justify-center shrink-0 ${
                        bookingStep === 1
                          ? 'bg-indigo-600 text-white'
                          : 'bg-emerald-600 text-white'
                      }`}
                    >
                      1
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold truncate">
                        Step 1: Buyer Details
                      </div>
                      <div className="text-[10px] font-semibold opacity-80 truncate">
                        Pass selection &amp; anti-bot check
                      </div>
                    </div>
                  </div>

                  <div
                    className={`rounded-xl px-3.5 py-2.5 border flex items-center gap-2.5 ${
                      bookingStep === 2
                        ? 'bg-indigo-50 border-indigo-400 text-indigo-950'
                        : 'bg-slate-50 border-slate-200 text-slate-500'
                    }`}
                  >
                    <span
                      className={`w-6 h-6 rounded-full text-xs font-black flex items-center justify-center shrink-0 ${
                        bookingStep === 2
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-300 text-slate-700'
                      }`}
                    >
                      {bookingStep === 2 ? '2' : <Lock className="w-3 h-3" />}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold truncate">
                        Step 2: Locked Payment QR
                      </div>
                      <div className="text-[10px] font-semibold opacity-80 truncate">
                        Scan QR, 12-digit UTR &amp; screenshot
                      </div>
                    </div>
                  </div>
                </div>

                {/* STEP 1: BUYER DETAILS & ANTI-BOT MATH CHECK */}
                {bookingStep === 1 && (
                  <form
                    onSubmit={handleUnlockPaymentQr}
                    className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
                  >
                    {/* Left: Category, Quantity & Price Preview */}
                    <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
                      <h2 className="text-base font-extrabold text-slate-900">
                        1. Choose Ticket Category &amp; Quantity
                      </h2>

                      <div className="grid grid-cols-2 gap-3">
                        {[
                          {
                            id: 'General',
                            title: 'General Pass',
                            price: config.generalPrice,
                            rem: config.generalRemaining,
                          },
                          {
                            id: 'VIP',
                            title: 'VIP Pass',
                            price: config.vipPrice,
                            rem: config.vipRemaining,
                          },
                        ].map((opt) => {
                          const active = category === opt.id;
                          const soldOut = opt.rem <= 0;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              disabled={soldOut}
                              onClick={() => setCategory(opt.id)}
                              className={`text-left rounded-xl border-2 p-3.5 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                                active
                                  ? opt.id === 'VIP'
                                    ? 'border-amber-500 bg-amber-50 ring-2 ring-amber-400/30'
                                    : 'border-emerald-600 bg-emerald-50 ring-2 ring-emerald-500/20'
                                  : 'border-slate-200 bg-white hover:border-slate-300'
                              }`}
                            >
                              <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                                {opt.title}
                              </div>
                              <div className="text-xl font-black text-slate-900 mt-0.5">
                                ₹{formatInrCount(opt.price)}
                              </div>
                              <div
                                className={`mt-1 text-[11px] font-bold ${
                                  soldOut ? 'text-rose-600' : 'text-emerald-700'
                                }`}
                              >
                                {soldOut ? 'Sold Out' : `${opt.rem} remaining`}
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Number of Passes (Max 6)
                          </span>
                          {config.offerEnabled && (
                            <span className="text-[11px] font-bold text-amber-700">
                              Book {config.offerMinQty}+ for combo discount!
                            </span>
                          )}
                        </div>
                        <div className="grid grid-cols-6 gap-2">
                          {[1, 2, 3, 4, 5, 6].map((n) => {
                            const disabled = n > remainingForSelected;
                            return (
                              <button
                                key={n}
                                type="button"
                                disabled={disabled}
                                onClick={() => setQty(n)}
                                className={`py-2.5 rounded-xl text-sm font-extrabold border transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                                  qty === n
                                    ? 'bg-slate-900 text-amber-300 border-slate-900'
                                    : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                                }`}
                              >
                                {n}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-1.5 text-sm">
                        <div className="flex justify-between text-slate-600 font-medium">
                          <span>
                            Subtotal ({qty} × ₹
                            {formatInrCount(priceBreakdown.unitPrice)})
                          </span>
                          <span>₹{formatInrCount(priceBreakdown.subtotal)}</span>
                        </div>
                        {priceBreakdown.discount > 0 && (
                          <div className="flex justify-between text-emerald-700 font-bold">
                            <span>Combo Offer Discount</span>
                            <span>
                              − ₹{formatInrCount(priceBreakdown.discount)}
                            </span>
                          </div>
                        )}
                        <div className="pt-1.5 border-t border-slate-200 flex justify-between items-center text-base font-black text-slate-950">
                          <span>Total Payable</span>
                          <span className="text-xl text-indigo-800">
                            ₹{formatInrCount(priceBreakdown.finalAmount)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Right: Buyer Details & Human Verification Math Check */}
                    <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-base font-extrabold text-slate-900">
                          2. Buyer Info &amp; Human Check
                        </h2>
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-800 text-[11px] font-bold">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          QR Protected
                        </span>
                      </div>
                      <p className="text-xs text-slate-500">
                        Verify your details and solve the quick math check below
                        to unlock the official JPS Payment QR Code.
                      </p>

                      <div>
                        <label
                          htmlFor="concert-buyer-name"
                          className="block text-xs font-bold text-slate-700 mb-1"
                        >
                          Buyer Full Name (min 3 chars){' '}
                          <span className="text-red-600">*</span>
                        </label>
                        <div className="relative">
                          <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            id="concert-buyer-name"
                            type="text"
                            required
                            minLength={3}
                            value={buyerName}
                            onChange={(e) => {
                              setBuyerName(e.target.value);
                              if (step1Error) setStep1Error('');
                            }}
                            placeholder="Enter full name for counter ID verification"
                            className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 py-2.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
                          />
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="concert-mobile"
                          className="block text-xs font-bold text-slate-700 mb-1"
                        >
                          10-Digit Mobile Number{' '}
                          <span className="text-red-600">*</span>
                        </label>
                        <div className="relative">
                          <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            id="concert-mobile"
                            type="tel"
                            inputMode="numeric"
                            maxLength={10}
                            required
                            value={mobile}
                            onChange={(e) => {
                              setMobile(
                                e.target.value.replace(/\D/g, '').slice(0, 10)
                              );
                              if (step1Error) setStep1Error('');
                            }}
                            placeholder="e.g. 9832012345"
                            className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 py-2.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
                          />
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="concert-email"
                          className="block text-xs font-bold text-slate-700 mb-1"
                        >
                          Email Address (Optional)
                        </label>
                        <div className="relative">
                          <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            id="concert-email"
                            type="email"
                            value={email}
                            onChange={(e) => {
                              setEmail(e.target.value);
                              if (step1Error) setStep1Error('');
                            }}
                            placeholder="e.g. name@example.com"
                            className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 py-2.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
                          />
                        </div>
                        <p className="mt-1 text-[11px] text-slate-500">
                          Optional — for club updates / manual E-Token copy
                        </p>
                      </div>

                      {/* Anti-Bot Human Verification Math Challenge */}
                      <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3.5 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <label
                            htmlFor="concert-math-check"
                            className="text-xs font-extrabold text-indigo-950 flex items-center gap-1.5"
                          >
                            <ShieldCheck className="w-4 h-4 text-indigo-600" />
                            Human Verification Check *
                          </label>
                          <button
                            type="button"
                            onClick={handleRefreshMathChallenge}
                            title="New math challenge"
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-700 hover:text-indigo-950 cursor-pointer"
                          >
                            <RefreshCw className="w-3 h-3" />
                            New Question
                          </button>
                        </div>

                        <div className="flex items-center gap-3">
                          <span className="px-3.5 py-2 rounded-lg bg-slate-900 text-amber-300 font-mono text-sm font-black tracking-wider shrink-0">
                            {mathChallenge.a} + {mathChallenge.b} = ?
                          </span>
                          <input
                            id="concert-math-check"
                            type="tel"
                            inputMode="numeric"
                            required
                            value={mathAnswer}
                            onChange={(e) => {
                              setMathAnswer(
                                e.target.value.replace(/\D/g, '').slice(0, 3)
                              );
                              if (step1Error) setStep1Error('');
                            }}
                            placeholder="Enter answer"
                            className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-bold text-slate-900 focus:border-indigo-600 focus:outline-none"
                          />
                        </div>
                      </div>

                      {step1Error && (
                        <div className="rounded-xl border border-red-200 bg-red-50 p-3 flex items-start gap-2 text-xs text-red-800 font-medium">
                          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                          <span>{step1Error}</span>
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={remainingForSelected <= 0}
                        className="w-full py-3.5 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 text-white text-sm sm:text-base font-extrabold shadow-xs flex items-center justify-center gap-2 transition cursor-pointer disabled:cursor-not-allowed"
                      >
                        <Lock className="w-4 h-4" />
                        Verify &amp; Unlock Payment QR (₹
                        {formatInrCount(priceBreakdown.finalAmount)})
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </form>
                )}

                {/* STEP 2: LOCKED PAYMENT QR & MANDATORY PROOF UPLOAD */}
                {bookingStep === 2 && (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    {/* Left: Locked Dynamic UPI QR Card */}
                    <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                          <QrCode className="w-4 h-4 text-indigo-600" />
                          Scan &amp; Pay ₹
                          {formatInrCount(priceBreakdown.finalAmount)}
                        </h2>
                        <button
                          type="button"
                          onClick={handleEditDetails}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
                        >
                          <ArrowLeft className="w-3.5 h-3.5" />
                          Edit Details
                        </button>
                      </div>

                      {/* Locked Buyer Summary */}
                      <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
                        <span className="text-slate-700 font-semibold">
                          <strong>{buyerName.trim()}</strong> • {mobile}
                          {email.trim() ? ` • ${email.trim()}` : ''}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-900 font-bold">
                          {category} × {qty}
                        </span>
                      </div>

                      {config.upiId ? (
                        <div className="flex flex-col sm:flex-row items-center gap-4 rounded-xl bg-slate-950 text-white p-4 border-2 border-amber-400">
                          <div className="bg-white p-2 rounded-xl shrink-0">
                            {upiQrDataUrl ? (
                              <img
                                src={upiQrDataUrl}
                                alt="JPS Concert UPI QR"
                                className="w-44 h-44 block"
                              />
                            ) : (
                              <div className="w-44 h-44 flex items-center justify-center text-slate-400 text-xs">
                                Generating QR...
                              </div>
                            )}
                          </div>

                          <div className="flex-1 text-center sm:text-left space-y-2 min-w-0">
                            <div className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
                              {config.upiPayeeName || 'Jateswar Pragati Sangha'}
                            </div>
                            <div className="text-3xl font-black text-white">
                              ₹{formatInrCount(priceBreakdown.finalAmount)}
                            </div>

                            {maskedUpiText && (
                              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 font-mono text-xs text-amber-200">
                                <Lock className="w-3 h-3 text-amber-300 shrink-0" />
                                <span>UPI ID: {maskedUpiText}</span>
                              </div>
                            )}

                            <p className="text-[11px] text-slate-300 font-medium">
                              Scan this QR directly using GPay, PhonePe, Paytm,
                              or any UPI app. Exact payable amount is locked.
                            </p>

                            {config.upiHolderNote && (
                              <p className="text-[11px] text-amber-200/95 font-semibold">
                                {config.upiHolderNote}
                              </p>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs sm:text-sm text-amber-900 font-medium">
                          Club UPI ID is not configured yet. Please contact the
                          club counter or try refreshing shortly.
                        </div>
                      )}
                    </div>

                    {/* Right: Strict 12-Digit UTR + Mandatory Screenshot Upload */}
                    <form
                      onSubmit={handleSubmitBooking}
                      className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4"
                    >
                      <h2 className="text-base font-extrabold text-slate-900">
                        Submit 12-Digit UTR &amp; Payment Screenshot
                      </h2>

                      <div>
                        <label
                          htmlFor="concert-utr"
                          className="block text-xs font-bold text-slate-700 mb-1"
                        >
                          12-Digit Numeric UPI UTR No.{' '}
                          <span className="text-red-600">*</span>
                        </label>
                        <input
                          id="concert-utr"
                          type="tel"
                          inputMode="numeric"
                          maxLength={12}
                          required
                          value={utr}
                          onChange={(e) => {
                            const digits = e.target.value
                              .replace(/\D/g, '')
                              .slice(0, 12);
                            setUtr(digits);
                            if (submitError) setSubmitError('');
                          }}
                          placeholder="Enter 12 digits (e.g. 412345678901)"
                          className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 ${
                            utr.length === 0
                              ? 'border-slate-300 focus:border-indigo-600 focus:ring-indigo-600/20'
                              : utrValidation.valid
                              ? 'border-emerald-500 focus:border-emerald-600 focus:ring-emerald-600/20'
                              : 'border-amber-400 focus:border-amber-500 focus:ring-amber-500/20'
                          }`}
                        />
                        <p
                          className={`mt-1 text-[11px] font-medium ${
                            utr.length > 0 && !utrValidation.valid
                              ? 'text-rose-600'
                              : 'text-slate-500'
                          }`}
                        >
                          {utr.length > 0 && !utrValidation.valid
                            ? utrValidation.error
                            : 'Enter the exact 12-digit numeric UTR from your UPI payment receipt'}
                        </p>
                      </div>

                      {/* Mandatory Payment Screenshot Upload */}
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <label
                            htmlFor="concert-screenshot-upload"
                            className="text-xs font-bold text-slate-800 flex items-center gap-1.5"
                          >
                            <ImageIcon className="w-4 h-4 text-indigo-600" />
                            Upload UPI Payment Screenshot{' '}
                            <span className="text-red-600">*</span>
                          </label>
                          <span className="text-[10px] font-bold text-slate-500 uppercase">
                            Mandatory
                          </span>
                        </div>

                        <input
                          ref={screenshotInputRef}
                          id="concert-screenshot-upload"
                          type="file"
                          accept="image/*"
                          onChange={handleScreenshotChange}
                          className="sr-only"
                        />

                        {isCompressingScreenshot ? (
                          <div className="py-5 flex items-center justify-center gap-2 text-xs font-semibold text-indigo-700">
                            <Loader2 className="w-4 h-4 animate-spin" />
                            Compressing payment screenshot...
                          </div>
                        ) : screenshotBase64 ? (
                          <div className="flex items-center gap-3.5">
                            <div className="w-20 h-24 rounded-lg border border-slate-300 bg-white overflow-hidden shrink-0">
                              <img
                                src={screenshotBase64}
                                alt="Payment screenshot preview"
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="flex-1 space-y-2">
                              <p className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Payment screenshot attached
                              </p>
                              <div className="flex flex-wrap gap-2">
                                <label
                                  htmlFor="concert-screenshot-upload"
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
                                >
                                  <Upload className="w-3 h-3" />
                                  Replace
                                </label>
                                <button
                                  type="button"
                                  onClick={handleRemoveScreenshot}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-red-50 text-slate-700 hover:text-red-700 text-xs font-semibold cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                  Remove
                                </button>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <label
                            htmlFor="concert-screenshot-upload"
                            className="flex flex-col items-center justify-center gap-1.5 py-5 px-3 rounded-xl border-2 border-dashed border-slate-300 bg-white hover:border-indigo-400 hover:bg-indigo-50/40 text-center cursor-pointer transition"
                          >
                            <Upload className="w-6 h-6 text-indigo-600" />
                            <span className="text-xs font-bold text-slate-800">
                              Tap to Upload UPI Payment Screenshot
                            </span>
                            <span className="text-[11px] text-slate-500">
                              Must clearly show UTR No. &amp; Paid Amount ₹
                              {formatInrCount(priceBreakdown.finalAmount)}
                            </span>
                          </label>
                        )}

                        {screenshotError && (
                          <p className="text-xs font-semibold text-red-600">
                            {screenshotError}
                          </p>
                        )}
                      </div>

                      {submitError && (
                        <div className="rounded-xl border border-red-200 bg-red-50 p-3 flex items-start gap-2 text-xs text-red-800 font-medium">
                          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                          <span>{submitError}</span>
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={
                          isSubmitting ||
                          isCompressingScreenshot ||
                          remainingForSelected <= 0 ||
                          !utrValidation.valid ||
                          !screenshotBase64
                        }
                        className="w-full py-3.5 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white text-sm sm:text-base font-extrabold shadow-xs flex items-center justify-center gap-2 transition cursor-pointer disabled:cursor-not-allowed"
                      >
                        {isSubmitting ? (
                          <>
                            <Loader2 className="w-5 h-5 animate-spin" />
                            Submitting Request...
                          </>
                        ) : (
                          <>
                            <Ticket className="w-5 h-5" />
                            Submit E-Token Request (₹
                            {formatInrCount(priceBreakdown.finalAmount)})
                          </>
                        )}
                      </button>
                    </form>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: MY E-TOKEN LOOKUP */}
        {activeTab === 'lookup' && (
          <div ref={lookupSectionRef} className="space-y-5 scroll-mt-4">
            <form
              onSubmit={handleLookupSubmit}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3"
            >
              <h2 className="text-base font-extrabold text-slate-900">
                Find &amp; Download Your Concert E-Tokens
              </h2>
              <p className="text-xs text-slate-500">
                Enter the 10-digit mobile number used during booking to check
                payment verification status and download your QR E-Token PNG.
              </p>

              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={lookupMobile}
                    onChange={(e) =>
                      setLookupMobile(
                        e.target.value.replace(/\D/g, '').slice(0, 10)
                      )
                    }
                    placeholder="Enter 10-digit mobile number..."
                    className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 py-2.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isLookingUp}
                  className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white text-sm font-bold shadow-xs transition cursor-pointer shrink-0"
                >
                  {isLookingUp ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Searching...
                    </>
                  ) : (
                    <>
                      <Search className="w-4 h-4" />
                      Find My E-Tokens
                    </>
                  )}
                </button>
              </div>

              {lookupError && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 flex items-center gap-2 text-xs text-red-800 font-medium">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                  <span>{lookupError}</span>
                </div>
              )}
            </form>

            {lookupResults !== null && (
              <>
                {lookupResults.length === 0 ? (
                  <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
                    No concert bookings found for mobile{' '}
                    <strong>{lookupMobile}</strong>.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {lookupResults.map((booking) => {
                      const stCat = getBookingStatusCategory(booking);
                      const unitPrice = booking.isVip
                        ? config.vipPrice
                        : config.generalPrice;

                      return (
                        <div
                          key={booking.bookingId}
                          className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-100">
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-xs font-extrabold px-2 py-0.5 rounded bg-indigo-50 text-indigo-900 border border-indigo-200">
                                  {booking.bookingId}
                                </span>
                                <span
                                  className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                                    stCat === 'collected'
                                      ? 'bg-slate-200 text-slate-800'
                                      : stCat === 'approved'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : stCat === 'rejected'
                                      ? 'bg-rose-100 text-rose-800'
                                      : 'bg-amber-100 text-amber-800'
                                  }`}
                                >
                                  {stCat === 'collected'
                                    ? 'Physical Ticket Collected'
                                    : stCat === 'approved'
                                    ? 'Confirmed — Ready for Counter Pickup'
                                    : stCat === 'rejected'
                                    ? 'Rejected'
                                    : 'Pending Verification'}
                                </span>
                              </div>
                              <h3 className="text-base font-extrabold text-slate-900">
                                {booking.buyerName} • {booking.category} ×{' '}
                                {booking.qty}
                              </h3>
                              <p className="text-xs text-slate-500">
                                UTR: <strong className="font-mono">{booking.utr || '—'}</strong>{' '}
                                • Paid: <strong>₹{formatInrCount(booking.amount)}</strong>
                              </p>
                            </div>
                          </div>

                          {stCat === 'pending' && (
                            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-900 font-medium">
                              Your payment is currently being verified by our
                              club admin. Check back soon to download your
                              official QR E-Token pass!
                            </div>
                          )}

                          {stCat === 'rejected' && (
                            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-xs text-rose-900 font-medium">
                              This request could not be verified.{' '}
                              {booking.remarks
                                ? `Remarks: ${booking.remarks}`
                                : 'Please contact the club counter with your UPI receipt.'}
                            </div>
                          )}

                          {(stCat === 'approved' || stCat === 'collected') &&
                            booking.tokens.length > 0 && (
                              <div className="space-y-3">
                                {booking.tokens.map((tNo) => (
                                  <TokenCardTile
                                    key={tNo}
                                    booking={booking}
                                    tokenNo={tNo}
                                    unitPrice={unitPrice}
                                  />
                                ))}
                              </div>
                            )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
