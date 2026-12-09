import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  AlertCircle,
  Camera,
  CameraOff,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  Mail,
  QrCode,
  RefreshCw,
  Save,
  Search,
  Settings,
  Share2,
  ShieldAlert,
  Sparkles,
  Ticket,
  X,
  XCircle,
} from 'lucide-react';
import {
  adminConcertGetData,
  adminConcertSaveConfig,
  adminConcertUpdateBooking,
  adminConcertVerifyQr,
  getPhotoBase64,
} from '../../utils/api';
import {
  DEFAULT_CONCERT_CONFIG,
  buildConcertTokenMailtoUrl,
  extractDriveFileId,
  formatInrCount,
  getBookingStatusCategory,
  isTokenCollected,
  normalizeConcertBooking,
  normalizeConcertConfig,
  parseTokenList,
} from '../../utils/concertHelpers';
import {
  downloadConcertTokenPng,
  shareConcertTokenWhatsApp,
} from '../../utils/concertTokenGenerator';

const SUB_TABS = [
  { id: 'bookings', label: 'Bookings & Counter Handover', icon: Ticket },
  { id: 'settings', label: 'Quota, UPI & Offer Settings', icon: Settings },
  { id: 'scanner', label: 'Counter Pickup QR Scanner', icon: QrCode },
];

const BOOKING_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'pending', label: 'Pending' },
  { id: 'approved', label: 'Approved (Pending Pickup)' },
  { id: 'collected', label: 'Collected' },
  { id: 'rejected', label: 'Rejected' },
];

export default function ConcertTicketsSection({ pin, onToast }) {
  const [subTab, setSubTab] = useState('bookings');

  const [config, setConfig] = useState(DEFAULT_CONCERT_CONFIG);
  const [bookings, setBookings] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Bookings filter & search
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [busyRowAction, setBusyRowAction] = useState(''); // e.g., `${rowIndex}_approve`
  const [busyTokenAction, setBusyTokenAction] = useState('');

  // Handover modal (optional physical ticket serial no. in Remarks + individual/all token selection)
  const [handoverModalBooking, setHandoverModalBooking] = useState(null);
  const [handoverTargetTokens, setHandoverTargetTokens] = useState([]);
  const [handoverSerialRemarks, setHandoverSerialRemarks] = useState('');
  const [handoverError, setHandoverError] = useState('');
  const [isHandingOver, setIsHandingOver] = useState(false);

  // Payment proof verification modal state
  const [proofModalBooking, setProofModalBooking] = useState(null);
  const [proofCandidateIdx, setProofCandidateIdx] = useState(0);
  const [proofFallbackBase64, setProofFallbackBase64] = useState('');
  const [isLoadingProofFallback, setIsLoadingProofFallback] = useState(false);
  const [proofImgFailed, setProofImgFailed] = useState(false);

  // Instant post-approval WhatsApp & Email dispatch modal
  const [approvedDispatchBooking, setApprovedDispatchBooking] = useState(null);
  const [dispatchSelectedToken, setDispatchSelectedToken] = useState('');
  const [copiedEmailKey, setCopiedEmailKey] = useState('');

  // Settings form state
  const [settingsForm, setSettingsForm] = useState(DEFAULT_CONCERT_CONFIG);
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState(null); // { type, text }

  // Counter Pickup QR Scanner state
  const videoRef = useRef(null);
  const scanCanvasRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const lastScannedRef = useRef({ code: '', at: 0 });

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [manualTokenInput, setManualTokenInput] = useState('');
  const [isVerifyingQr, setIsVerifyingQr] = useState(false);
  const [scanResult, setScanResult] = useState(null); // { state: 'valid'|'already_collected'|'invalid', title, message, tokenNo, buyerName, mobile, category, bookingId, collectedAt }

  const loadConcertAdminData = useCallback(
    async (silent = false) => {
      if (!pin) return;
      if (!silent) setIsLoading(true);
      setLoadError('');
      try {
        const res = await adminConcertGetData({ pin });
        const normCfg = normalizeConcertConfig(res);
        const rawBookings = Array.isArray(res?.bookings)
          ? res.bookings
          : Array.isArray(res?.tickets)
          ? res.tickets
          : Array.isArray(res?.data)
          ? res.data
          : [];
        const normBookings = rawBookings
          .map((b, idx) => normalizeConcertBooking(b, idx))
          .filter(Boolean)
          .reverse(); // Newest first

        setConfig(normCfg);
        setSettingsForm(normCfg);
        setBookings(normBookings);
        return { config: normCfg, bookings: normBookings };
      } catch (err) {
        setLoadError(
          err?.message || 'Failed to load Concert E-Token admin data.'
        );
        return null;
      } finally {
        if (!silent) setIsLoading(false);
      }
    },
    [pin]
  );

  useEffect(() => {
    loadConcertAdminData(false);
  }, [loadConcertAdminData]);

  // Stop camera helper
  const stopCamera = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    if (subTab !== 'scanner') {
      stopCamera();
    }
  }, [subTab, stopCamera]);

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  // KPI Metrics
  const metrics = useMemo(() => {
    let totalTokensReserved = 0;
    let generalReserved = 0;
    let vipReserved = 0;
    let pendingApprovals = 0;
    let collectedTokensCount = 0;
    let totalRevenue = 0;

    for (const b of bookings) {
      const st = getBookingStatusCategory(b);
      if (st === 'pending') {
        pendingApprovals += 1;
      }
      if (st === 'approved' || st === 'collected') {
        totalTokensReserved += b.qty;
        if (b.isVip) vipReserved += b.qty;
        else generalReserved += b.qty;
        totalRevenue += b.amount;
      }
      if (st === 'collected') {
        collectedTokensCount += b.tokens.length || b.qty;
      } else if (b.collectedTokens.length > 0) {
        collectedTokensCount += b.collectedTokens.length;
      }
    }

    return {
      totalTokensReserved,
      generalReserved,
      vipReserved,
      pendingApprovals,
      collectedTokensCount,
      totalRevenue,
    };
  }, [bookings]);

  const filteredBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bookings.filter((b) => {
      const st = getBookingStatusCategory(b);
      if (statusFilter !== 'all' && st !== statusFilter) return false;

      if (!q) return true;
      return (
        b.buyerName.toLowerCase().includes(q) ||
        b.mobile.toLowerCase().includes(q) ||
        (b.email || '').toLowerCase().includes(q) ||
        b.utr.toLowerCase().includes(q) ||
        b.bookingId.toLowerCase().includes(q) ||
        b.tokens.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [bookings, statusFilter, searchQuery]);

  // Approve or Reject booking
  const handleUpdateBookingStatus = async (booking, nextStatus) => {
    const cleanStatus =
      nextStatus === 'Approved' || nextStatus === 'Rejected'
        ? nextStatus
        : String(nextStatus || '').trim();
    const numericRowIndex = Number(booking.rowIndex);
    const actionKey = `${numericRowIndex}_${cleanStatus}`;
    setBusyRowAction(actionKey);
    setLoadError('');

    try {
      const res = await adminConcertUpdateBooking({
        pin,
        rowIndex: numericRowIndex,
        status: cleanStatus,
        remarks: booking.remarks || '',
      });

      const returnedTokens = parseTokenList(
        res?.ticketNumbers ??
          res?.Ticket_Numbers ??
          res?.ticket_numbers ??
          res?.tokens ??
          res?.tokenNos ??
          res?.Token_Nos ??
          res?.booking?.Ticket_Numbers ??
          res?.booking?.ticketNumbers ??
          res?.booking?.ticket_numbers ??
          ''
      );

      // Immediately reflect approval & returned ticketNumbers in local state
      setBookings((prev) =>
        prev.map((b) => {
          if (
            b.rowIndex !== numericRowIndex &&
            b.bookingId !== booking.bookingId
          ) {
            return b;
          }
          return {
            ...b,
            status: cleanStatus,
            tokens: returnedTokens.length > 0 ? returnedTokens : b.tokens,
          };
        })
      );

      // Re-fetch authoritative sheet data (quota, revenue, Ticket_Numbers)
      const refreshed = await loadConcertAdminData(true);
      const refreshedMatch = refreshed?.bookings?.find(
        (b) =>
          b.rowIndex === numericRowIndex || b.bookingId === booking.bookingId
      );

      // Preserve returnedTokens in state if re-fetched sheet row hasn't propagated yet
      if (
        returnedTokens.length > 0 &&
        refreshedMatch &&
        refreshedMatch.tokens.length === 0
      ) {
        setBookings((prev) =>
          prev.map((b) =>
            b.rowIndex === numericRowIndex || b.bookingId === booking.bookingId
              ? { ...b, status: cleanStatus, tokens: returnedTokens }
              : b
          )
        );
      }

      const finalTokens =
        refreshedMatch?.tokens?.length > 0
          ? refreshedMatch.tokens
          : returnedTokens;

      if (cleanStatus === 'Approved' && finalTokens.length === 0) {
        setLoadError(
          `Booking ${booking.bookingId} was updated to Approved, but no ticketNumbers were returned by the backend. Please verify the sheet and click Refresh.`
        );
      } else {
        setProofModalBooking((cur) =>
          cur &&
          (cur.rowIndex === numericRowIndex ||
            cur.bookingId === booking.bookingId)
            ? null
            : cur
        );

        if (cleanStatus === 'Approved' && finalTokens.length > 0) {
          const dispatchBooking = {
            ...(refreshedMatch || booking),
            status: 'Approved',
            tokens: finalTokens,
            email: refreshedMatch?.email || booking.email || '',
          };
          setApprovedDispatchBooking(dispatchBooking);
          setDispatchSelectedToken(finalTokens[0]);
        }

        onToast?.(
          cleanStatus === 'Approved'
            ? `Approved ${booking.bookingId} for ${booking.buyerName}. E-Tokens: ${finalTokens.join(', ')}`
            : `Marked booking ${booking.bookingId} as ${cleanStatus}.`
        );
      }
    } catch (err) {
      setLoadError(
        err?.message || `Failed to mark booking as ${cleanStatus}.`
      );
    } finally {
      setBusyRowAction('');
    }
  };

  // Payment proof viewer helpers
  const proofCandidates = useMemo(() => {
    const rawUrl = String(proofModalBooking?.screenshotUrl || '').trim();
    if (!rawUrl) return [];
    const fileId = extractDriveFileId(rawUrl);
    if (!fileId) return [rawUrl];
    const ucViewUrl = `https://drive.google.com/uc?export=view&id=${fileId}`;
    const thumbUrl = `https://drive.google.com/thumbnail?id=${fileId}&sz=w1200`;
    return Array.from(new Set([ucViewUrl, rawUrl, thumbUrl]));
  }, [proofModalBooking]);

  const openProofModal = (booking) => {
    setProofModalBooking(booking);
    setProofCandidateIdx(0);
    setProofFallbackBase64('');
    setIsLoadingProofFallback(false);
    setProofImgFailed(false);
  };

  const handleCopyEmail = async (emailVal, key) => {
    const cleanEmail = String(emailVal || '').trim();
    if (!cleanEmail) return;
    try {
      await navigator.clipboard.writeText(cleanEmail);
      setCopiedEmailKey(key);
      onToast?.(`Copied email: ${cleanEmail}`);
      setTimeout(() => {
        setCopiedEmailKey((cur) => (cur === key ? '' : cur));
      }, 2200);
    } catch {
      onToast?.(`Buyer email: ${cleanEmail}`);
    }
  };

  const handleProofImgError = async () => {
    if (proofFallbackBase64 || isLoadingProofFallback) {
      setProofImgFailed(true);
      return;
    }
    const nextIdx = proofCandidateIdx + 1;
    if (nextIdx < proofCandidates.length) {
      setProofCandidateIdx(nextIdx);
      return;
    }

    const rawUrl = String(proofModalBooking?.screenshotUrl || '').trim();
    if (!rawUrl) {
      setProofImgFailed(true);
      return;
    }
    setIsLoadingProofFallback(true);
    try {
      const b64 = await getPhotoBase64(rawUrl);
      if (b64) {
        setProofFallbackBase64(b64);
      } else {
        setProofImgFailed(true);
      }
    } catch {
      setProofImgFailed(true);
    } finally {
      setIsLoadingProofFallback(false);
    }
  };

  // Hand Over Physical Ticket (sequentially verifies tokens via adminConcertVerifyQr + saves optional serial remarks AFTER)
  const openHandoverModal = (booking, singleToken = null) => {
    const pendingList =
      Array.isArray(booking?.pendingTokens) && booking.pendingTokens.length > 0
        ? booking.pendingTokens
        : (booking?.tokens || []).filter((t) => !isTokenCollected(booking, t));

    setHandoverModalBooking(booking);
    setHandoverTargetTokens(singleToken ? [singleToken] : pendingList);
    setHandoverSerialRemarks(booking?.remarks || '');
    setHandoverError('');
  };

  const handleConfirmHandover = async (e) => {
    e.preventDefault();
    if (!handoverModalBooking || isHandingOver) return;

    const target = handoverModalBooking;
    const tokensToVerify = handoverTargetTokens.filter(Boolean);
    if (tokensToVerify.length === 0) {
      setHandoverError('No pending E-Tokens selected for handover.');
      return;
    }

    setIsHandingOver(true);
    setHandoverError('');
    setLoadError('');

    const verifiedNow = [];
    const alreadyUsedList = [];

    try {
      // Strictly sequential verification so Google Apps Script Checked_In_Tickets cell never races
      for (const tokenNo of tokensToVerify) {
        const res = await adminConcertVerifyQr({ pin, ticketNo: tokenNo });
        const statusUpper = String(res?.status || res?.code || '')
          .trim()
          .toUpperCase();

        if (!res || res.success !== true) {
          throw new Error(
            res?.error ||
              res?.message ||
              `Verification failed for token ${tokenNo}.`
          );
        }

        if (
          res.valid === false ||
          statusUpper === 'INVALID' ||
          statusUpper === 'UNAPPROVED'
        ) {
          throw new Error(
            res?.message || `Token ${tokenNo} is invalid or unapproved.`
          );
        }

        if (
          res.alreadyCollected === true ||
          statusUpper === 'ALREADY_USED' ||
          statusUpper === 'ALREADY_COLLECTED'
        ) {
          alreadyUsedList.push(tokenNo);
        } else {
          verifiedNow.push(tokenNo);
        }
      }

      // Sequentially save physical ticket serial / remarks AFTER token verification
      const trimmedRemarks = handoverSerialRemarks.trim();
      if (trimmedRemarks !== (target.remarks || '').trim()) {
        await adminConcertUpdateBooking({
          pin,
          rowIndex: Number(target.rowIndex),
          status: 'Approved',
          remarks: trimmedRemarks,
        });
      }

      // Optimistically update local booking state immediately
      const allMarkedSet = new Set(
        [
          ...(target.collectedTokens || []),
          ...verifiedNow,
          ...alreadyUsedList,
        ].map((t) => t.toUpperCase())
      );

      setBookings((prev) =>
        prev.map((b) => {
          if (
            b.rowIndex !== target.rowIndex &&
            b.bookingId !== target.bookingId
          ) {
            return b;
          }
          const nextCollected = b.tokens.filter((t) =>
            allMarkedSet.has(t.toUpperCase())
          );
          const nextPending = b.tokens.filter(
            (t) => !allMarkedSet.has(t.toUpperCase())
          );
          const nextFullyCollected =
            b.tokens.length > 0 && nextPending.length === 0;
          return {
            ...b,
            collectedTokens: nextCollected,
            pendingTokens: nextPending,
            isFullyCollected: nextFullyCollected,
            isCollected: nextFullyCollected,
            remarks: trimmedRemarks,
          };
        })
      );

      setHandoverModalBooking(null);
      await loadConcertAdminData(true);

      const summaryTokens = [...verifiedNow, ...alreadyUsedList].join(', ');
      onToast?.(
        verifiedNow.length > 0
          ? `Handed over physical ticket(s) for ${target.buyerName} (${summaryTokens}).`
          : `Token(s) ${summaryTokens} were already marked collected.`
      );
    } catch (err) {
      const msg =
        err?.message || 'Failed to complete physical ticket handover.';
      setHandoverError(msg);
      setLoadError(msg);
    } finally {
      setIsHandingOver(false);
    }
  };

  // Save Quota, UPI & Offer Settings
  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setIsSavingSettings(true);
    setSettingsMsg(null);
    try {
      const payloadConfig = {
        bookingOpen: Boolean(settingsForm.bookingOpen),
        generalPrice: Math.max(1, Number(settingsForm.generalPrice) || 500),
        vipPrice: Math.max(1, Number(settingsForm.vipPrice) || 1000),
        generalQuota: Math.max(0, Number(settingsForm.generalQuota) || 0),
        vipQuota: Math.max(0, Number(settingsForm.vipQuota) || 0),
        upiId: String(settingsForm.upiId || '').trim(),
        upiPayeeName:
          String(settingsForm.upiPayeeName || '').trim() ||
          'Jateswar Pragati Sangha',
        upiHolderNote: String(settingsForm.upiHolderNote || '').trim(),
        offerEnabled: Boolean(settingsForm.offerEnabled),
        offerMinQty: Math.max(2, Number(settingsForm.offerMinQty) || 2),
        offerDiscountType:
          settingsForm.offerDiscountType === 'per_ticket'
            ? 'per_ticket'
            : 'flat',
        offerDiscountValue: Math.max(
          0,
          Number(settingsForm.offerDiscountValue) || 0
        ),
        offerLabel: String(settingsForm.offerLabel || '').trim(),
      };

      await adminConcertSaveConfig({ pin, config: payloadConfig });
      await loadConcertAdminData(true);
      setSettingsMsg({
        type: 'success',
        text: 'Concert Quota, UPI & Offer settings saved!',
      });
      onToast?.('Concert E-Token settings updated.');
    } catch (err) {
      setSettingsMsg({
        type: 'error',
        text: err?.message || 'Failed to save concert settings.',
      });
    } finally {
      setIsSavingSettings(false);
    }
  };

  // Verify scanned or manual E-Token No.
  const handleVerifyTokenNo = useCallback(
    async (rawTicketNo) => {
      const cleanToken = String(rawTicketNo || '').trim();
      if (!cleanToken || isVerifyingQr) return;

      setIsVerifyingQr(true);
      setManualTokenInput(cleanToken);

      try {
        const res = await adminConcertVerifyQr({ pin, ticketNo: cleanToken });
        const statusStr = String(res?.status || res?.code || '').toUpperCase();
        const isAlready =
          Boolean(res?.alreadyCollected) ||
          statusStr.includes('ALREADY') ||
          String(res?.message || '')
            .toLowerCase()
            .includes('already collected');

        const isInvalid =
          res?.valid === false ||
          statusStr.includes('INVALID') ||
          statusStr.includes('UNAPPROVED');

        const detail = res?.booking || res?.ticket || res || {};

        if (isAlready) {
          setScanResult({
            state: 'already_collected',
            title: 'ALREADY COLLECTED',
            message:
              res?.message ||
              'Physical ticket for this E-Token was already handed over earlier!',
            tokenNo: cleanToken,
            buyerName: detail.buyerName || detail.Buyer_Name || '—',
            mobile: detail.mobile || detail.Mobile || '—',
            category: detail.category || detail.Category || '—',
            bookingId: detail.bookingId || detail.Booking_ID || '—',
            collectedAt:
              detail.collectedAt ||
              detail.Collected_At ||
              res?.collectedAt ||
              'Earlier timestamp recorded',
          });
        } else if (isInvalid) {
          setScanResult({
            state: 'invalid',
            title: 'INVALID / UNAPPROVED TOKEN',
            message:
              res?.message ||
              'This E-Token is invalid or has not been approved yet.',
            tokenNo: cleanToken,
          });
        } else {
          setScanResult({
            state: 'valid',
            title: 'VALID E-TOKEN — HAND OVER PHYSICAL TICKET',
            message:
              res?.message ||
              'Verified! Marked as Collected. Please hand over 1 physical printed ticket.',
            tokenNo: cleanToken,
            buyerName: detail.buyerName || detail.Buyer_Name || 'Verified Guest',
            mobile: detail.mobile || detail.Mobile || '—',
            category: detail.category || detail.Category || 'Pass',
            bookingId: detail.bookingId || detail.Booking_ID || '—',
            collectedAt: detail.collectedAt || detail.Collected_At || 'Just now',
          });
          await loadConcertAdminData(true);
        }
      } catch (err) {
        const msg = String(err?.message || 'Verification failed.');
        const lower = msg.toLowerCase();
        if (lower.includes('already')) {
          setScanResult({
            state: 'already_collected',
            title: 'ALREADY COLLECTED',
            message: msg,
            tokenNo: cleanToken,
            collectedAt: 'Previously collected',
          });
        } else {
          setScanResult({
            state: 'invalid',
            title: 'INVALID / UNAPPROVED TOKEN',
            message: msg,
            tokenNo: cleanToken,
          });
        }
      } finally {
        setIsVerifyingQr(false);
      }
    },
    [pin, isVerifyingQr, loadConcertAdminData]
  );

  const startCameraScanner = async () => {
    setCameraError('');
    setScanResult(null);

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setCameraError(
        'Camera access is not available in this browser. Use Manual Token No. lookup below.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);

      // Attach stream after video element renders
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      });

      const scanFrame = () => {
        const video = videoRef.current;
        const canvas = scanCanvasRef.current;
        if (!streamRef.current) return;

        if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
          const w = video.videoWidth;
          const h = video.videoHeight;
          if (w > 0 && h > 0) {
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            if (ctx) {
              ctx.drawImage(video, 0, 0, w, h);
              const imgData = ctx.getImageData(0, 0, w, h);
              const decoded = jsQR(imgData.data, w, h, {
                inversionAttempts: 'dontInvert',
              });
              if (decoded?.data) {
                const now = Date.now();
                const code = decoded.data.trim();
                const last = lastScannedRef.current;
                if (code && (code !== last.code || now - last.at > 4000)) {
                  lastScannedRef.current = { code, at: now };
                  stopCamera();
                  handleVerifyTokenNo(code);
                  return;
                }
              }
            }
          }
        }
        rafRef.current = requestAnimationFrame(scanFrame);
      };

      rafRef.current = requestAnimationFrame(scanFrame);
    } catch (err) {
      setCameraError(
        err?.message ||
          'Could not start camera. Allow camera permission or enter Token No. manually.'
      );
      stopCamera();
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Sub-Tabs & Refresh */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {SUB_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-amber-300 shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
                {tab.id === 'bookings' && metrics.pendingApprovals > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[11px] font-black">
                    {metrics.pendingApprovals}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => loadConcertAdminData(false)}
          disabled={isLoading}
          className="self-start lg:self-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer disabled:opacity-50"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`}
          />
          Refresh Concert Data
        </button>
      </div>

      {loadError && (
        <div className="rounded-2xl border border-red-300 bg-red-50 p-4 flex items-center gap-2 text-sm text-red-800 font-medium">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          <span>{loadError}</span>
        </div>
      )}

      {/* SUB-TAB 1: BOOKINGS & COUNTER HANDOVER */}
      {subTab === 'bookings' && (
        <div className="space-y-5">
          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                E-Tokens Reserved
              </div>
              <div className="mt-1 text-2xl font-extrabold text-slate-900">
                {metrics.totalTokensReserved}
              </div>
              <div className="mt-1 text-xs text-slate-600 font-semibold">
                Gen: {metrics.generalReserved} • VIP: {metrics.vipReserved}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Remaining Quota
              </div>
              <div className="mt-1 text-2xl font-extrabold text-indigo-700">
                {config.generalRemaining + config.vipRemaining}
              </div>
              <div className="mt-1 text-xs text-slate-600 font-semibold">
                Gen: {config.generalRemaining} • VIP: {config.vipRemaining}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-amber-200 p-4 shadow-xs">
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
                Pending Approvals
              </div>
              <div className="mt-1 text-2xl font-extrabold text-amber-700">
                {metrics.pendingApprovals}
              </div>
              <div className="mt-1 text-xs text-slate-500 font-medium">
                Verify UTR &amp; approve
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-emerald-200 p-4 shadow-xs">
              <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                Physical Handed Over
              </div>
              <div className="mt-1 text-2xl font-extrabold text-emerald-700">
                {metrics.collectedTokensCount}
              </div>
              <div className="mt-1 text-xs text-slate-500 font-medium">
                Tickets collected at counter
              </div>
            </div>

            <div className="col-span-2 lg:col-span-1 bg-slate-900 text-white rounded-2xl border border-amber-400/60 p-4 shadow-xs">
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                Online Revenue
              </div>
              <div className="mt-1 text-2xl font-black text-white">
                ₹{formatInrCount(metrics.totalRevenue)}
              </div>
              <div className="mt-1 text-xs text-slate-300 font-medium">
                Approved online passes
              </div>
            </div>
          </div>

          {/* Filters & Search */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3">
            <div className="flex flex-wrap gap-2">
              {BOOKING_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setStatusFilter(f.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                    statusFilter === f.id
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by Buyer Name, Mobile, UTR, Booking ID, or Token No..."
                className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 py-2.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
              />
            </div>
          </div>

          {/* Bookings List */}
          {isLoading ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 flex items-center justify-center gap-2 text-slate-500 text-sm">
              <Loader2 className="w-5 h-5 animate-spin text-indigo-600" />
              Loading concert bookings...
            </div>
          ) : filteredBookings.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500 text-sm">
              No concert E-Token bookings match the current filter.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredBookings.map((booking) => {
                const st = getBookingStatusCategory(booking);
                const unitPrice = booking.isVip
                  ? config.vipPrice
                  : config.generalPrice;
                const isApproving =
                  busyRowAction === `${booking.rowIndex}_Approved`;
                const isRejecting =
                  busyRowAction === `${booking.rowIndex}_Rejected`;

                return (
                  <div
                    key={`${booking.bookingId}_${booking.rowIndex}`}
                    className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-extrabold px-2 py-0.5 rounded bg-indigo-50 text-indigo-900 border border-indigo-200">
                            {booking.bookingId}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                              booking.isVip
                                ? 'bg-amber-100 text-amber-900'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {booking.category} × {booking.qty}
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                              st === 'collected'
                                ? 'bg-slate-200 text-slate-800'
                                : st === 'approved'
                                ? 'bg-emerald-100 text-emerald-800'
                                : st === 'rejected'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-900'
                            }`}
                          >
                            {st === 'collected'
                              ? 'Collected'
                              : st === 'approved'
                              ? 'Approved (Pending Pickup)'
                              : st === 'rejected'
                              ? 'Rejected'
                              : 'Pending Verification'}
                          </span>
                        </div>

                        <div className="text-base font-extrabold text-slate-900">
                          {booking.buyerName}{' '}
                          <span className="text-sm font-semibold text-slate-600">
                            • {booking.mobile || '—'}
                          </span>
                        </div>

                        <div className="text-xs text-slate-600 flex flex-wrap gap-x-4 gap-y-1">
                          <span>
                            Amount:{' '}
                            <strong className="text-emerald-700">
                              ₹{formatInrCount(booking.amount)}
                            </strong>
                          </span>
                          <span>
                            UTR:{' '}
                            <strong className="font-mono text-slate-900">
                              {booking.utr || '—'}
                            </strong>
                          </span>
                          {booking.remarks && (
                            <span>
                              Remarks:{' '}
                              <strong className="text-indigo-800">
                                {booking.remarks}
                              </strong>
                            </span>
                          )}
                        </div>

                        {booking.email && (
                          <div className="pt-1 flex flex-wrap items-center gap-2 text-xs">
                            <span className="inline-flex items-center gap-1 text-slate-600 font-medium">
                              <Mail className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                              <strong className="text-slate-800">
                                {booking.email}
                              </strong>
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                handleCopyEmail(
                                  booking.email,
                                  `row_${booking.bookingId}_${booking.rowIndex}`
                                )
                              }
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 text-[11px] font-bold cursor-pointer"
                            >
                              {copiedEmailKey ===
                              `row_${booking.bookingId}_${booking.rowIndex}` ? (
                                <Check className="w-3 h-3 text-emerald-600" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                              {copiedEmailKey ===
                              `row_${booking.bookingId}_${booking.rowIndex}`
                                ? 'Copied'
                                : 'Copy Email'}
                            </button>
                            <a
                              href={buildConcertTokenMailtoUrl(booking)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-[11px] font-bold"
                            >
                              <Mail className="w-3 h-3" />
                              Open Mail App
                            </a>
                          </div>
                        )}
                      </div>

                      {/* Row Actions */}
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {booking.screenshotUrl && (
                          <button
                            type="button"
                            onClick={() => openProofModal(booking)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-indigo-300 bg-indigo-50 hover:bg-indigo-100 text-indigo-900 text-xs font-bold shadow-2xs cursor-pointer"
                          >
                            <ImageIcon className="w-3.5 h-3.5 text-indigo-600" />
                            View Payment Proof
                          </button>
                        )}

                        {st === 'pending' && (
                          <>
                            <button
                              type="button"
                              disabled={Boolean(busyRowAction)}
                              onClick={() =>
                                handleUpdateBookingStatus(booking, 'Approved')
                              }
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white text-xs font-bold shadow-xs cursor-pointer"
                            >
                              {isApproving ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Check className="w-3.5 h-3.5" />
                              )}
                              Approve &amp; Issue E-Token
                            </button>

                            <button
                              type="button"
                              disabled={Boolean(busyRowAction)}
                              onClick={() =>
                                handleUpdateBookingStatus(booking, 'Rejected')
                              }
                              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-800 text-xs font-bold cursor-pointer"
                            >
                              {isRejecting ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <XCircle className="w-3.5 h-3.5" />
                              )}
                              Reject
                            </button>
                          </>
                        )}

                        {st === 'approved' && booking.tokens.length > 0 && (
                          <button
                            type="button"
                            onClick={() => openHandoverModal(booking)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 text-xs font-bold shadow-xs cursor-pointer"
                          >
                            <Ticket className="w-3.5 h-3.5" />
                            Hand Over Physical Ticket
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Generated Token Badges with 1-Click Download & WhatsApp Share */}
                    {booking.tokens.length > 0 && (
                      <div className="pt-3 border-t border-slate-100 flex flex-wrap gap-2">
                        {booking.tokens.map((tNo) => {
                          const collected = isTokenCollected(booking, tNo);
                          const dlKey = `dl_${tNo}`;
                          const shKey = `sh_${tNo}`;
                          return (
                            <div
                              key={tNo}
                              className="inline-flex flex-wrap items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50"
                            >
                              <span className="font-mono text-xs font-extrabold text-slate-900">
                                {tNo}
                              </span>
                              <span
                                className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                                  collected
                                    ? 'bg-slate-200 text-slate-700'
                                    : 'bg-emerald-100 text-emerald-800'
                                }`}
                              >
                                {collected ? 'Collected' : 'Pending Pickup'}
                              </span>

                              <button
                                type="button"
                                disabled={Boolean(busyTokenAction)}
                                onClick={async () => {
                                  setBusyTokenAction(dlKey);
                                  setLoadError('');
                                  try {
                                    await downloadConcertTokenPng({
                                      tokenNo: tNo,
                                      category: booking.category,
                                      buyerName: booking.buyerName,
                                      mobile: booking.mobile,
                                      bookingId: booking.bookingId,
                                      unitPrice,
                                      collected,
                                    });
                                  } catch (err) {
                                    console.error(
                                      'Download E-Token PNG failed:',
                                      err
                                    );
                                    setLoadError(
                                      err?.message ||
                                        `Could not download E-Token PNG for ${tNo}.`
                                    );
                                  } finally {
                                    setBusyTokenAction('');
                                  }
                                }}
                                title="Download E-Token PNG"
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold cursor-pointer"
                              >
                                {busyTokenAction === dlKey ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <Download className="w-3 h-3" />
                                )}
                                PNG
                              </button>

                              <button
                                type="button"
                                disabled={Boolean(busyTokenAction)}
                                onClick={async () => {
                                  setBusyTokenAction(shKey);
                                  setLoadError('');
                                  try {
                                    await shareConcertTokenWhatsApp({
                                      tokenNo: tNo,
                                      category: booking.category,
                                      buyerName: booking.buyerName,
                                      mobile: booking.mobile,
                                      bookingId: booking.bookingId,
                                      unitPrice,
                                      collected,
                                      onToast,
                                    });
                                  } catch (err) {
                                    console.error(
                                      'Share E-Token WhatsApp failed:',
                                      err
                                    );
                                    setLoadError(
                                      err?.message ||
                                        `Could not share E-Token PNG for ${tNo}.`
                                    );
                                  } finally {
                                    setBusyTokenAction('');
                                  }
                                }}
                                title="Send E-Token PNG on WhatsApp to Buyer"
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                              >
                                {busyTokenAction === shKey ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <Share2 className="w-3 h-3" />
                                )}
                                WhatsApp
                              </button>

                              {!collected && st === 'approved' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    openHandoverModal(booking, tNo)
                                  }
                                  title={`Hand over physical ticket for ${tNo}`}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-amber-300 text-[11px] font-bold cursor-pointer"
                                >
                                  <Ticket className="w-3 h-3" />
                                  Hand Over
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 2: QUOTA, UPI & OFFER SETTINGS */}
      {subTab === 'settings' && (
        <form
          onSubmit={handleSaveSettings}
          className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                Concert Quota, UPI &amp; Combo Offer Settings
              </h2>
              <p className="text-xs text-slate-500">
                Changes take effect immediately on the public{' '}
                <code>/concert</code> booking page.
              </p>
            </div>

            <label className="inline-flex items-center gap-2.5 px-4 py-2 rounded-xl border border-slate-300 bg-slate-50 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={settingsForm.bookingOpen}
                onChange={(e) =>
                  setSettingsForm((prev) => ({
                    ...prev,
                    bookingOpen: e.target.checked,
                  }))
                }
                className="h-4 w-4 rounded text-emerald-600"
              />
              <span className="text-xs sm:text-sm font-extrabold text-slate-900">
                {settingsForm.bookingOpen
                  ? 'Online Booking OPEN'
                  : 'Online Booking PAUSED'}
              </span>
            </label>
          </div>

          {/* Quotas & Prices */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                General Online Quota
              </label>
              <input
                type="number"
                min="0"
                value={settingsForm.generalQuota}
                onChange={(e) =>
                  setSettingsForm((prev) => ({
                    ...prev,
                    generalQuota: e.target.value,
                  }))
                }
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-bold text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                General Ticket Price (₹)
              </label>
              <input
                type="number"
                min="1"
                value={settingsForm.generalPrice}
                onChange={(e) =>
                  setSettingsForm((prev) => ({
                    ...prev,
                    generalPrice: e.target.value,
                  }))
                }
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-bold text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                VIP Online Quota
              </label>
              <input
                type="number"
                min="0"
                value={settingsForm.vipQuota}
                onChange={(e) =>
                  setSettingsForm((prev) => ({
                    ...prev,
                    vipQuota: e.target.value,
                  }))
                }
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-bold text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                VIP Ticket Price (₹)
              </label>
              <input
                type="number"
                min="1"
                value={settingsForm.vipPrice}
                onChange={(e) =>
                  setSettingsForm((prev) => ({
                    ...prev,
                    vipPrice: e.target.value,
                  }))
                }
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-bold text-slate-900"
              />
            </div>
          </div>

          {/* UPI Settings */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Member / Club UPI ID
              </label>
              <input
                type="text"
                value={settingsForm.upiId}
                onChange={(e) =>
                  setSettingsForm((prev) => ({ ...prev, upiId: e.target.value }))
                }
                placeholder="e.g. name@okaxis"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Club Display Name (UPI Payee)
              </label>
              <input
                type="text"
                value={settingsForm.upiPayeeName}
                onChange={(e) =>
                  setSettingsForm((prev) => ({
                    ...prev,
                    upiPayeeName: e.target.value,
                  }))
                }
                placeholder="Jateswar Pragati Sangha"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Authorized Collector Note (Optional)
              </label>
              <input
                type="text"
                value={settingsForm.upiHolderNote}
                onChange={(e) =>
                  setSettingsForm((prev) => ({
                    ...prev,
                    upiHolderNote: e.target.value,
                  }))
                }
                placeholder="e.g. Authorized Club Collector: ..."
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900"
              />
            </div>
          </div>

          {/* Combo Offer Controls */}
          <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-extrabold text-sm text-amber-950">
                <Sparkles className="w-4 h-4 text-amber-600" />
                2+ Ticket Combo Offer Controls
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-extrabold text-amber-950 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settingsForm.offerEnabled}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({
                      ...prev,
                      offerEnabled: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 rounded text-amber-600"
                />
                {settingsForm.offerEnabled ? 'Offer Enabled' : 'Offer Off'}
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Minimum Qty
                </label>
                <input
                  type="number"
                  min="2"
                  value={settingsForm.offerMinQty}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({
                      ...prev,
                      offerMinQty: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Discount Type
                </label>
                <select
                  value={settingsForm.offerDiscountType}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({
                      ...prev,
                      offerDiscountType: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold"
                >
                  <option value="flat">Flat ₹ Off</option>
                  <option value="per_ticket">Per Ticket ₹ Off</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Discount Amount (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  value={settingsForm.offerDiscountValue}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({
                      ...prev,
                      offerDiscountValue: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Offer Banner Text
                </label>
                <input
                  type="text"
                  value={settingsForm.offerLabel}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({
                      ...prev,
                      offerLabel: e.target.value,
                    }))
                  }
                  placeholder="Combo Offer: Book 2+ tickets & get ₹100 OFF!"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>
            </div>
          </div>

          {settingsMsg && (
            <div
              className={`rounded-xl border p-3.5 text-xs sm:text-sm font-semibold flex items-center gap-2 ${
                settingsMsg.type === 'error'
                  ? 'border-red-200 bg-red-50 text-red-900'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-950'
              }`}
            >
              {settingsMsg.type === 'error' ? (
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              )}
              <span>{settingsMsg.text}</span>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isSavingSettings}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white text-sm font-bold shadow-xs cursor-pointer"
            >
              {isSavingSettings ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Saving Settings...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  Save Settings
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* SUB-TAB 3: COUNTER PICKUP QR SCANNER */}
      {subTab === 'scanner' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Camera + Manual Input */}
          <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <QrCode className="w-5 h-5 text-indigo-600" />
                Counter E-Token QR Scanner
              </h2>

              {cameraActive ? (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                >
                  <CameraOff className="w-3.5 h-3.5" />
                  Stop Camera
                </button>
              ) : (
                <button
                  type="button"
                  onClick={startCameraScanner}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  Start Camera Scan
                </button>
              )}
            </div>

            {cameraActive && (
              <div className="relative rounded-2xl overflow-hidden border-2 border-indigo-500 bg-black aspect-video">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="w-48 h-48 border-2 border-amber-400 rounded-2xl shadow-[0_0_0_9999px_rgba(2,6,23,0.45)]" />
                </div>
              </div>
            )}
            <canvas ref={scanCanvasRef} className="hidden" />

            {cameraError && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 font-medium">
                {cameraError}
              </div>
            )}

            {/* Manual Token Entry Fallback */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleVerifyTokenNo(manualTokenInput);
              }}
              className="pt-2 border-t border-slate-100 space-y-2.5"
            >
              <label
                htmlFor="manual-token-input"
                className="block text-xs font-bold uppercase tracking-wider text-slate-500"
              >
                Or Enter E-Token No. Manually
              </label>
              <div className="flex gap-2">
                <input
                  id="manual-token-input"
                  type="text"
                  value={manualTokenInput}
                  onChange={(e) =>
                    setManualTokenInput(e.target.value.toUpperCase())
                  }
                  placeholder="e.g. ON-500-001 or ON-VIP-001"
                  className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono font-bold text-slate-900 uppercase focus:border-indigo-600 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={isVerifyingQr || !manualTokenInput.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-amber-300 text-xs sm:text-sm font-bold cursor-pointer"
                >
                  {isVerifyingQr ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  Verify
                </button>
              </div>
            </form>
          </div>

          {/* Right: Volunteer Counter Pickup Status Card */}
          <div className="lg:col-span-6">
            {!scanResult ? (
              <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center space-y-2 text-slate-500">
                <QrCode className="w-10 h-10 mx-auto text-slate-400" />
                <p className="text-sm font-bold text-slate-700">
                  Ready for Counter Verification
                </p>
                <p className="text-xs">
                  Scan a buyer&apos;s E-Token QR code or enter the Token No. to
                  verify and issue their physical printed ticket.
                </p>
              </div>
            ) : scanResult.state === 'valid' ? (
              <div className="rounded-2xl border-4 border-emerald-500 bg-emerald-50 p-6 shadow-lg space-y-4">
                <div className="flex items-center gap-3 text-emerald-900">
                  <CheckCircle2 className="w-10 h-10 text-emerald-600 shrink-0" />
                  <div>
                    <div className="text-xs font-extrabold uppercase tracking-wider text-emerald-700">
                      Counter Verification Passed
                    </div>
                    <h3 className="text-lg sm:text-xl font-black">
                      {scanResult.title}
                    </h3>
                  </div>
                </div>

                <div className="rounded-xl bg-white border border-emerald-200 p-4 space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-500">E-Token No.:</span>
                    <strong className="font-mono text-indigo-900">
                      {scanResult.tokenNo}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Buyer Name:</span>
                    <strong>{scanResult.buyerName}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Mobile:</span>
                    <strong>{scanResult.mobile}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Category:</span>
                    <strong className="text-emerald-700">
                      {scanResult.category}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Status:</span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-extrabold">
                      Marked Collected
                    </span>
                  </div>
                </div>
              </div>
            ) : scanResult.state === 'already_collected' ? (
              <div className="rounded-2xl border-4 border-amber-500 bg-amber-50 p-6 shadow-lg space-y-4">
                <div className="flex items-center gap-3 text-amber-950">
                  <ShieldAlert className="w-10 h-10 text-rose-600 shrink-0" />
                  <div>
                    <div className="text-xs font-extrabold uppercase tracking-wider text-rose-700">
                      Duplicate Pickup Blocked
                    </div>
                    <h3 className="text-lg sm:text-xl font-black text-rose-900">
                      {scanResult.title}
                    </h3>
                  </div>
                </div>

                <p className="text-sm font-semibold text-amber-950">
                  {scanResult.message}
                </p>

                <div className="rounded-xl bg-white border border-amber-300 p-4 space-y-1.5 text-xs sm:text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Token No.:</span>
                    <strong className="font-mono">{scanResult.tokenNo}</strong>
                  </div>
                  {scanResult.buyerName && (
                    <div className="flex justify-between">
                      <span className="text-slate-500">Buyer:</span>
                      <strong>{scanResult.buyerName}</strong>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-slate-500">Collected At:</span>
                    <strong className="text-rose-700">
                      {scanResult.collectedAt}
                    </strong>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border-4 border-rose-500 bg-rose-50 p-6 shadow-lg space-y-3">
                <div className="flex items-center gap-3 text-rose-950">
                  <XCircle className="w-10 h-10 text-rose-600 shrink-0" />
                  <div>
                    <div className="text-xs font-extrabold uppercase tracking-wider text-rose-700">
                      Verification Failed
                    </div>
                    <h3 className="text-lg sm:text-xl font-black">
                      {scanResult.title}
                    </h3>
                  </div>
                </div>
                <p className="text-sm font-semibold text-rose-900">
                  {scanResult.message}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Instant Post-Approval WhatsApp & Email Dispatch Modal */}
      {approvedDispatchBooking && (() => {
        const dispatchTokens = approvedDispatchBooking.tokens || [];
        const activeToken =
          dispatchSelectedToken && dispatchTokens.includes(dispatchSelectedToken)
            ? dispatchSelectedToken
            : dispatchTokens[0] || '';
        const unitPrice = approvedDispatchBooking.isVip
          ? config.vipPrice
          : config.generalPrice;
        const dispatchCollected = activeToken
          ? isTokenCollected(approvedDispatchBooking, activeToken)
          : false;
        const mailtoHref = buildConcertTokenMailtoUrl(
          approvedDispatchBooking,
          dispatchTokens
        );

        return (
          <div
            className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="approved-dispatch-title"
          >
            <div className="w-full max-w-lg rounded-2xl bg-white border border-emerald-300 shadow-2xl overflow-hidden">
              <div className="bg-gradient-to-r from-emerald-700 to-slate-900 px-5 py-4 flex items-center justify-between text-white">
                <div className="flex items-center gap-2.5 min-w-0">
                  <CheckCircle2 className="w-5 h-5 text-amber-300 shrink-0" />
                  <h3
                    id="approved-dispatch-title"
                    className="text-sm sm:text-base font-extrabold truncate"
                  >
                    E-Token Approved — Send to Buyer
                  </h3>
                </div>
                <button
                  type="button"
                  disabled={Boolean(busyTokenAction)}
                  onClick={() => setApprovedDispatchBooking(null)}
                  className="p-1 rounded-lg text-slate-200 hover:text-white hover:bg-white/10 cursor-pointer"
                  aria-label="Close dispatch modal"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-5 space-y-4">
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-xs sm:text-sm">
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Buyer Name:</span>
                    <strong className="text-slate-900 text-right">
                      {approvedDispatchBooking.buyerName}
                    </strong>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Mobile:</span>
                    <strong className="font-mono text-slate-900">
                      {approvedDispatchBooking.mobile || '—'}
                    </strong>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Pass &amp; Amount:</span>
                    <strong className="text-emerald-700">
                      {approvedDispatchBooking.category} ×{' '}
                      {approvedDispatchBooking.qty} (₹
                      {formatInrCount(approvedDispatchBooking.amount)})
                    </strong>
                  </div>
                  {approvedDispatchBooking.email && (
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Email:</span>
                      <strong className="text-indigo-800 truncate">
                        {approvedDispatchBooking.email}
                      </strong>
                    </div>
                  )}
                </div>

                {/* Generated Token Number(s) */}
                <div className="space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Issued Official E-Token No(s)
                    {dispatchTokens.length > 1
                      ? ' — Select pass for PNG'
                      : ''}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {dispatchTokens.map((tNo) => {
                      const selected = tNo === activeToken;
                      return (
                        <button
                          key={tNo}
                          type="button"
                          onClick={() => setDispatchSelectedToken(tNo)}
                          className={`px-3 py-1.5 rounded-xl font-mono text-xs sm:text-sm font-black border transition cursor-pointer ${
                            selected
                              ? 'bg-slate-900 text-amber-300 border-amber-400 shadow-xs'
                              : 'bg-slate-100 text-slate-800 border-slate-300 hover:bg-slate-200'
                          }`}
                        >
                          {tNo}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Primary 1-Click WhatsApp + Download PNG Buttons */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={!activeToken || Boolean(busyTokenAction)}
                    onClick={async () => {
                      if (!activeToken) return;
                      const key = `modal_wa_${activeToken}`;
                      setBusyTokenAction(key);
                      setLoadError('');
                      try {
                        await shareConcertTokenWhatsApp({
                          tokenNo: activeToken,
                          allTokens: dispatchTokens,
                          category: approvedDispatchBooking.category,
                          buyerName: approvedDispatchBooking.buyerName,
                          mobile: approvedDispatchBooking.mobile,
                          bookingId: approvedDispatchBooking.bookingId,
                          unitPrice,
                          collected: dispatchCollected,
                          onToast,
                        });
                      } catch (err) {
                        setLoadError(
                          err?.message ||
                            `Could not share E-Token ${activeToken} on WhatsApp.`
                        );
                      } finally {
                        setBusyTokenAction('');
                      }
                    }}
                    className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white text-xs sm:text-sm font-extrabold shadow-xs cursor-pointer"
                  >
                    {busyTokenAction === `modal_wa_${activeToken}` ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Share2 className="w-4 h-4" />
                    )}
                    Send E-Token on WhatsApp
                  </button>

                  <button
                    type="button"
                    disabled={!activeToken || Boolean(busyTokenAction)}
                    onClick={async () => {
                      if (!activeToken) return;
                      const key = `modal_dl_${activeToken}`;
                      setBusyTokenAction(key);
                      setLoadError('');
                      try {
                        await downloadConcertTokenPng({
                          tokenNo: activeToken,
                          category: approvedDispatchBooking.category,
                          buyerName: approvedDispatchBooking.buyerName,
                          mobile: approvedDispatchBooking.mobile,
                          bookingId: approvedDispatchBooking.bookingId,
                          unitPrice,
                          collected: dispatchCollected,
                        });
                        onToast?.(`Downloaded E-Token PNG: ${activeToken}`);
                      } catch (err) {
                        setLoadError(
                          err?.message ||
                            `Could not download E-Token ${activeToken} PNG.`
                        );
                      } finally {
                        setBusyTokenAction('');
                      }
                    }}
                    className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white text-xs sm:text-sm font-extrabold shadow-xs cursor-pointer"
                  >
                    {busyTokenAction === `modal_dl_${activeToken}` ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Download className="w-4 h-4" />
                    )}
                    Download PNG
                  </button>
                </div>

                {/* Optional Manual Email Copy & Mailto Strip */}
                {approvedDispatchBooking.email && (
                  <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-indigo-950 flex items-center gap-1.5 min-w-0">
                        <Mail className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                        <span className="truncate">
                          {approvedDispatchBooking.email}
                        </span>
                      </span>
                      <span className="text-[10px] font-bold uppercase text-indigo-700 shrink-0">
                        Manual Email
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyEmail(
                            approvedDispatchBooking.email,
                            'modal_dispatch_email'
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-indigo-300 bg-white hover:bg-indigo-50 text-indigo-900 text-xs font-bold cursor-pointer"
                      >
                        {copiedEmailKey === 'modal_dispatch_email' ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        {copiedEmailKey === 'modal_dispatch_email'
                          ? 'Email Copied!'
                          : 'Copy Email'}
                      </button>

                      <a
                        href={mailtoHref}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-amber-300 text-xs font-bold"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        Open Mail App
                      </a>
                    </div>
                  </div>
                )}

                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={() => setApprovedDispatchBooking(null)}
                    className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Physical Ticket Handover Modal (Optional Serial No. in Remarks) */}
      {handoverModalBooking && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleConfirmHandover}
            className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
          >
            <div className="bg-slate-900 px-5 py-4 flex items-center justify-between text-white">
              <h3 className="text-sm sm:text-base font-extrabold flex items-center gap-2">
                <Ticket className="w-4 h-4 text-amber-400" />
                Hand Over Physical Ticket(s)
              </h3>
              <button
                type="button"
                disabled={isHandingOver}
                onClick={() => setHandoverModalBooking(null)}
                className="p-1 rounded-lg text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {(() => {
                const pendingList =
                  handoverModalBooking.pendingTokens?.length > 0
                    ? handoverModalBooking.pendingTokens
                    : handoverModalBooking.tokens.filter(
                        (t) => !isTokenCollected(handoverModalBooking, t)
                      );
                return (
                  <div className="space-y-2.5">
                    <div className="text-xs sm:text-sm text-slate-700">
                      Mark{' '}
                      <strong className="font-mono text-slate-950">
                        {handoverTargetTokens.join(', ')}
                      </strong>{' '}
                      for <strong>{handoverModalBooking.buyerName}</strong> as
                      physically collected?
                    </div>

                    {pendingList.length > 1 && (
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => setHandoverTargetTokens(pendingList)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                            handoverTargetTokens.length === pendingList.length
                              ? 'bg-slate-900 text-amber-300 border-slate-900'
                              : 'bg-slate-50 text-slate-700 border-slate-300'
                          }`}
                        >
                          Hand Over All ({pendingList.length})
                        </button>
                        {pendingList.map((tNo) => {
                          const selectedSingle =
                            handoverTargetTokens.length === 1 &&
                            handoverTargetTokens[0] === tNo;
                          return (
                            <button
                              key={tNo}
                              type="button"
                              onClick={() => setHandoverTargetTokens([tNo])}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold border cursor-pointer ${
                                selectedSingle
                                  ? 'bg-indigo-600 text-white border-indigo-600'
                                  : 'bg-slate-50 text-slate-700 border-slate-300'
                              }`}
                            >
                              Only {tNo}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })()}

              <div>
                <label
                  htmlFor="handover-serial-remarks"
                  className="block text-xs font-bold text-slate-700 mb-1"
                >
                  Physical Ticket Serial No. / Remarks (Optional)
                </label>
                <input
                  id="handover-serial-remarks"
                  type="text"
                  value={handoverSerialRemarks}
                  onChange={(e) => setHandoverSerialRemarks(e.target.value)}
                  placeholder="e.g. Printed Ticket #401-402"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
                />
              </div>

              {handoverError && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 flex items-start gap-2 text-xs text-red-800 font-medium">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span>{handoverError}</span>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={isHandingOver}
                  onClick={() => setHandoverModalBooking(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs sm:text-sm font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isHandingOver}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold cursor-pointer"
                >
                  {isHandingOver ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Confirming...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      Confirm Handover
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Payment Verification Modal (Screenshot Proof + Expected Amount + Direct Approve/Reject) */}
      {proofModalBooking && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="payment-proof-modal-title"
        >
          <div className="w-full max-w-3xl max-h-[92vh] rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col">
            <div className="bg-slate-900 px-5 py-3.5 flex items-center justify-between text-white shrink-0">
              <div className="min-w-0">
                <h3
                  id="payment-proof-modal-title"
                  className="text-sm sm:text-base font-extrabold flex items-center gap-2"
                >
                  <ImageIcon className="w-4 h-4 text-amber-400 shrink-0" />
                  Payment Verification — {proofModalBooking.bookingId}
                </h3>
              </div>
              <button
                type="button"
                disabled={Boolean(busyRowAction)}
                onClick={() => setProofModalBooking(null)}
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
                aria-label="Close payment verification modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
              {/* Left: Screenshot Preview + Drive Fallback */}
              <div className="md:col-span-7 space-y-2.5">
                <div className="rounded-xl border border-slate-200 bg-slate-950/5 overflow-hidden min-h-[260px] max-h-[65vh] flex items-center justify-center">
                  {isLoadingProofFallback ? (
                    <div className="flex flex-col items-center gap-2 text-indigo-700 p-6">
                      <Loader2 className="w-6 h-6 animate-spin" />
                      <span className="text-xs font-semibold">
                        Loading payment screenshot...
                      </span>
                    </div>
                  ) : proofImgFailed ? (
                    <div className="text-center p-6 space-y-2 text-slate-700">
                      <AlertCircle className="w-8 h-8 text-amber-500 mx-auto" />
                      <p className="text-xs font-medium">
                        Inline preview blocked by browser privacy settings.
                      </p>
                      <a
                        href={proofModalBooking.screenshotUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-400 text-slate-950 text-xs font-extrabold"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Open Screenshot in Drive
                      </a>
                    </div>
                  ) : (
                    <img
                      src={
                        proofFallbackBase64 || proofCandidates[proofCandidateIdx]
                      }
                      alt={`Payment proof for ${proofModalBooking.buyerName}`}
                      onError={handleProofImgError}
                      className="w-full max-h-[65vh] object-contain rounded-lg bg-slate-950/5 block"
                    />
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-500 font-medium">
                    Verify UTR &amp; Paid Amount match screenshot
                  </span>
                  <a
                    href={proofModalBooking.screenshotUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-bold text-indigo-700 hover:text-indigo-950"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Open in Drive
                  </a>
                </div>
              </div>

              {/* Right: Expected Details & 1-Step Approve / Reject */}
              <div className="md:col-span-5 space-y-4">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2.5 text-xs sm:text-sm">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Buyer Name
                    </div>
                    <div className="font-extrabold text-slate-900">
                      {proofModalBooking.buyerName}
                    </div>
                  </div>

                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Mobile &amp; Passes
                    </div>
                    <div className="font-bold text-slate-800">
                      {proofModalBooking.mobile || '—'} •{' '}
                      {proofModalBooking.category} × {proofModalBooking.qty}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-200">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Expected Payable Amount
                    </div>
                    <div className="text-2xl font-black text-emerald-700">
                      ₹{formatInrCount(proofModalBooking.amount)}
                    </div>
                  </div>

                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Submitted 12-Digit UTR
                    </div>
                    <div className="mt-0.5 px-2.5 py-1.5 rounded-lg bg-slate-900 text-amber-300 font-mono text-sm font-extrabold inline-block">
                      {proofModalBooking.utr || '—'}
                    </div>
                  </div>

                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Current Status
                    </div>
                    <div className="font-bold text-slate-900">
                      {proofModalBooking.status}
                    </div>
                  </div>
                </div>

                {getBookingStatusCategory(proofModalBooking) === 'pending' && (
                  <div className="space-y-2.5">
                    <button
                      type="button"
                      disabled={Boolean(busyRowAction)}
                      onClick={() =>
                        handleUpdateBookingStatus(proofModalBooking, 'Approved')
                      }
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white text-sm font-extrabold shadow-xs cursor-pointer"
                    >
                      {busyRowAction ===
                      `${proofModalBooking.rowIndex}_Approved` ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Check className="w-4 h-4" />
                      )}
                      Approve &amp; Issue E-Token
                    </button>

                    <button
                      type="button"
                      disabled={Boolean(busyRowAction)}
                      onClick={() =>
                        handleUpdateBookingStatus(proofModalBooking, 'Rejected')
                      }
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-800 text-xs sm:text-sm font-bold cursor-pointer"
                    >
                      {busyRowAction ===
                      `${proofModalBooking.rowIndex}_Rejected` ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <XCircle className="w-4 h-4" />
                      )}
                      Reject Booking
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
