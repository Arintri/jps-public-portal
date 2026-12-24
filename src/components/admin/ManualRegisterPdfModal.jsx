import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Info, Loader2, Printer, X } from 'lucide-react';
import { getPhotoBase64 } from '../../utils/api';
import ClubLogo from '../ClubLogo';
import {
  formatInr,
  formatShortDate,
  getMemberRowIndex,
  getMemberTotalPaid,
  getPaymentStatusCategory,
  getTodayIsoDate,
  sortMembersBySlNo,
} from './adminHelpers';

function testDirectImageLoad(url, timeoutMs = 4500) {
  return new Promise((resolve) => {
    const img = new Image();
    let settled = false;

    const finish = (ok) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      img.onload = null;
      img.onerror = null;
      resolve(ok);
    };

    const timer = setTimeout(() => finish(false), timeoutMs);
    img.onload = () => finish(img.naturalWidth > 0);
    img.onerror = () => finish(false);
    img.src = url;
  });
}

async function resolvePrintablePhoto(photoUrl) {
  const cleanUrl = String(photoUrl || '').trim();
  if (!cleanUrl) return '';

  const directOk = await testDirectImageLoad(cleanUrl, 4000);
  if (directOk) return cleanUrl;

  try {
    const base64 = await getPhotoBase64(cleanUrl);
    if (base64) {
      await testDirectImageLoad(base64, 3000);
      return base64;
    }
  } catch {
    // Graceful fallback to clean "No Photo" box
  }
  return '';
}

async function waitForMountedImages(container, timeoutMs = 3500) {
  if (!container) return;
  const imgs = Array.from(container.querySelectorAll('img'));
  if (imgs.length === 0) return;

  await Promise.race([
    Promise.all(
      imgs.map(
        (img) =>
          new Promise((resolve) => {
            if (img.complete) {
              resolve();
              return;
            }
            const done = () => {
              img.removeEventListener('load', done);
              img.removeEventListener('error', done);
              resolve();
            };
            img.addEventListener('load', done);
            img.addEventListener('error', done);
          })
      )
    ),
    new Promise((resolve) => setTimeout(resolve, timeoutMs)),
  ]);
}

export default function ManualRegisterPdfModal({
  isOpen,
  onClose,
  members = [],
  payments = [],
  activeFilterLabel = 'All Approved Members',
}) {
  const printRootRef = useRef(null);
  const photoCacheRef = useRef(new Map());
  const [resolvedPhotos, setResolvedPhotos] = useState({});
  const [failedUrls, setFailedUrls] = useState(() => new Set());
  const [photoProgress, setPhotoProgress] = useState({
    loading: false,
    loaded: 0,
    total: 0,
  });
  const [isPrinting, setIsPrinting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    document.body.classList.add('jps-manual-register-print-active');
    return () => {
      document.body.classList.remove('jps-manual-register-print-active');
    };
  }, [isOpen]);

  const orderedMembers = useMemo(() => sortMembersBySlNo(members), [members]);

  const rowsData = useMemo(() => {
    let totalPaidSum = 0;
    const rows = orderedMembers.map((member, idx) => {
      const totalPaid = getMemberTotalPaid(member, payments);
      const payCat = getPaymentStatusCategory(member);
      if (totalPaid > 0) {
        totalPaidSum += totalPaid;
      }
      return {
        sl: idx + 1,
        member,
        totalPaid,
        payCat,
        photoUrl: String(member?.Photo_URL || '').trim(),
      };
    });
    return { rows, totalPaidSum };
  }, [orderedMembers, payments]);

  const preloadPhotosForList = useCallback(async (targetMembers) => {
    const urlsToFetch = Array.from(
      new Set(
        targetMembers
          .map((m) => String(m?.Photo_URL || '').trim())
          .filter((url) => url && !photoCacheRef.current.has(url))
      )
    );

    if (urlsToFetch.length === 0) {
      const snapshot = {};
      photoCacheRef.current.forEach((val, key) => {
        snapshot[key] = val;
      });
      setResolvedPhotos(snapshot);
      return snapshot;
    }

    setPhotoProgress({
      loading: true,
      loaded: 0,
      total: urlsToFetch.length,
    });

    let completed = 0;
    let cursor = 0;
    const concurrency = Math.min(5, urlsToFetch.length);

    const worker = async () => {
      while (cursor < urlsToFetch.length) {
        const idx = cursor++;
        const url = urlsToFetch[idx];
        const resolved = await resolvePrintablePhoto(url);
        photoCacheRef.current.set(url, resolved);
        completed += 1;
        setPhotoProgress({
          loading: true,
          loaded: completed,
          total: urlsToFetch.length,
        });
      }
    };

    await Promise.all(Array.from({ length: concurrency }, worker));

    const snapshot = {};
    photoCacheRef.current.forEach((val, key) => {
      snapshot[key] = val;
    });
    setResolvedPhotos(snapshot);
    setPhotoProgress({ loading: false, loaded: 0, total: 0 });
    return snapshot;
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setFailedUrls(new Set());
    if (orderedMembers.length > 0) {
      preloadPhotosForList(orderedMembers);
    }
  }, [isOpen, orderedMembers, preloadPhotosForList]);

  const handleTriggerPrint = async () => {
    if (rowsData.rows.length === 0 || isPrinting) return;
    setIsPrinting(true);
    try {
      await preloadPhotosForList(orderedMembers);
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve))
      );
      await waitForMountedImages(printRootRef.current, 4000);
      await new Promise((resolve) => setTimeout(resolve, 100));
      window.print();
    } finally {
      setIsPrinting(false);
    }
  };

  if (!isOpen || typeof document === 'undefined') return null;

  const printDateDisplay = formatShortDate(getTodayIsoDate());
  const totalCount = rowsData.rows.length;
  const photosBusy = photoProgress.loading || isPrinting;

  return createPortal(
    <div
      className="manual-register-modal-backdrop fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-labelledby="manual-register-pdf-title"
    >
      {/* Top Toolbar (Hidden in Print) */}
      <div className="print:hidden bg-slate-900 text-white border-b border-slate-800 px-3 sm:px-6 py-3 shrink-0 shadow-md">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2
              id="manual-register-pdf-title"
              className="text-sm sm:text-base font-extrabold tracking-tight"
            >
              All Members Manual Register — Compact A4 Portrait PDF
            </h2>
            <p className="text-xs text-amber-300 font-semibold mt-0.5">
              {totalCount} {totalCount === 1 ? 'Member' : 'Members'} • Filter:{' '}
              {activeFilterLabel} • Total Paid: ₹
              {formatInr(rowsData.totalPaidSum)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {photoProgress.loading && (
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-800 border border-slate-700 text-xs font-semibold text-amber-300">
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                <span>
                  Loading photos ({photoProgress.loaded}/{photoProgress.total})
                  ...
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={handleTriggerPrint}
              disabled={totalCount === 0 || photosBusy}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-400 text-white text-xs sm:text-sm font-bold shadow-xs transition cursor-pointer disabled:cursor-not-allowed"
            >
              {photosBusy ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Printer className="w-4 h-4" />
              )}
              {photoProgress.loading
                ? 'Preparing Photos...'
                : isPrinting
                ? 'Opening Print...'
                : 'Print / Save as PDF'}
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800 transition cursor-pointer"
              aria-label="Close Manual Register preview"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="max-w-7xl mx-auto mt-1.5 flex items-center gap-1.5 text-[11px] sm:text-xs text-slate-300">
          <Info className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>
            Optimized for compact <strong>A4 Portrait</strong> (~18–22 rows per
            page) &amp; pen entry. Choose &ldquo;Save as PDF&rdquo; or your
            printer and enable &ldquo;Background graphics&rdquo;.
          </span>
        </div>
      </div>

      {/* Scrollable Compact A4 Portrait Sheet Area */}
      <div className="manual-register-scroll-area flex-1 overflow-y-auto p-3 sm:p-6 bg-slate-800/75">
        {totalCount === 0 ? (
          <div className="max-w-md mx-auto bg-white rounded-2xl p-8 text-center text-slate-600 text-sm shadow-lg">
            No members available in the current filter.
          </div>
        ) : (
          <div
            ref={printRootRef}
            className="manual-register-print-root mx-auto bg-white text-slate-950 shadow-2xl"
            style={{
              width: '210mm',
              maxWidth: '100%',
              padding: '6mm 7mm',
              boxSizing: 'border-box',
            }}
          >
            {/* Slim Single-Row Compact Club Header */}
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-900 mb-2">
              <div className="flex items-center gap-2 min-w-0">
                <ClubLogo
                  sizeClass="w-7 h-7"
                  textClass="text-[10px]"
                  className="ring-1 ring-amber-500 shrink-0"
                />
                <h1 className="text-[12.5px] font-black tracking-tight text-slate-950 leading-none truncate">
                  JATESWAR PRAGATI SANGHA — MANUAL REGISTER
                </h1>
              </div>

              <div className="text-right text-[9.5px] font-bold text-slate-700 whitespace-nowrap shrink-0">
                <span>Filter: {activeFilterLabel}</span>
                <span className="mx-1.5 text-slate-400">•</span>
                <span>Date: {printDateDisplay}</span>
                <span className="mx-1.5 text-slate-400">•</span>
                <span className="font-black text-slate-950">
                  Total: {totalCount}
                </span>
              </div>
            </div>

            {/* 7-Column Compact Print-Ready Manual Register Grid */}
            <table
              className="manual-register-table w-full border-collapse"
              style={{ tableLayout: 'fixed', width: '100%' }}
            >
              <thead>
                <tr className="bg-slate-900 text-white text-[9.5px]">
                  <th
                    className="text-center font-extrabold uppercase tracking-wide"
                    style={{
                      border: '1px solid #cbd5e1',
                      width: '6%',
                      padding: '4px 3px',
                    }}
                  >
                    SL.
                  </th>
                  <th
                    className="text-center font-extrabold uppercase tracking-wide"
                    style={{
                      border: '1px solid #cbd5e1',
                      width: '8%',
                      padding: '4px 3px',
                    }}
                  >
                    PHOTO
                  </th>
                  <th
                    className="text-left font-extrabold uppercase tracking-wide"
                    style={{
                      border: '1px solid #cbd5e1',
                      width: '30%',
                      padding: '4px 4px',
                    }}
                  >
                    MEMBER NAME &amp; JPS ID
                  </th>
                  <th
                    className="text-left font-extrabold uppercase tracking-wide"
                    style={{
                      border: '1px solid #cbd5e1',
                      width: '15%',
                      padding: '4px 4px',
                    }}
                  >
                    PHONE
                  </th>
                  <th
                    className="text-right font-extrabold uppercase tracking-wide"
                    style={{
                      border: '1px solid #cbd5e1',
                      width: '13%',
                      padding: '4px 4px',
                    }}
                  >
                    AMOUNT (₹)
                  </th>
                  <th
                    className="text-center font-extrabold uppercase tracking-wide"
                    style={{
                      border: '1px solid #cbd5e1',
                      width: '11%',
                      padding: '4px 3px',
                    }}
                  >
                    F. PASS
                  </th>
                  <th
                    className="text-center font-extrabold uppercase tracking-wide"
                    style={{
                      border: '1px solid #cbd5e1',
                      width: '17%',
                      padding: '4px 4px',
                    }}
                  >
                    REMARKS
                  </th>
                </tr>
              </thead>

              <tbody>
                {rowsData.rows.map(
                  ({ sl, member, totalPaid, payCat, photoUrl }) => {
                    const rowKey =
                      getMemberRowIndex(member) ?? member.JPS_ID ?? sl;
                    const resolvedSrc = photoUrl
                      ? resolvedPhotos[photoUrl] || ''
                      : '';
                    const showPhoto =
                      Boolean(resolvedSrc) && !failedUrls.has(resolvedSrc);
                    const phoneDisplay = String(member.Mobile ?? '').trim();

                    return (
                      <tr
                        key={rowKey}
                        className={sl % 2 === 0 ? 'bg-slate-50/40' : 'bg-white'}
                        style={{
                          height: '35px',
                          breakInside: 'avoid',
                          pageBreakInside: 'avoid',
                        }}
                      >
                        {/* 1. SL. (6%) */}
                        <td
                          className="text-center font-extrabold text-[10.5px] text-slate-900 align-middle"
                          style={{
                            border: '1px solid #cbd5e1',
                            padding: '3px 4px',
                          }}
                        >
                          {sl}
                        </td>

                        {/* 2. PHOTO (8%, 26px x 30px) */}
                        <td
                          className="text-center align-middle"
                          style={{
                            border: '1px solid #cbd5e1',
                            padding: '3px 4px',
                          }}
                        >
                          <div
                            className="mx-auto flex items-center justify-center overflow-hidden bg-slate-100 border border-slate-300"
                            style={{ width: '26px', height: '30px' }}
                          >
                            {showPhoto ? (
                              <img
                                src={resolvedSrc}
                                alt={member.Full_Name || 'Member'}
                                onError={() => {
                                  setFailedUrls((prev) => {
                                    const next = new Set(prev);
                                    next.add(resolvedSrc);
                                    return next;
                                  });
                                }}
                                className="w-full h-full object-cover object-[50%_18%] block"
                              />
                            ) : null}
                          </div>
                        </td>

                        {/* 3. MEMBER NAME & JPS ID (30%) */}
                        <td
                          className="align-middle overflow-hidden"
                          style={{
                            border: '1px solid #cbd5e1',
                            padding: '3px 4px',
                          }}
                        >
                          <div
                            className="font-bold text-[11px] text-slate-950 truncate"
                            style={{ lineHeight: '1.15' }}
                          >
                            {member.Full_Name || '—'}
                          </div>
                          <div
                            className="font-mono text-[9px] font-bold text-slate-600 truncate"
                            style={{ lineHeight: '1.1', marginTop: '1px' }}
                          >
                            {member.JPS_ID || '—'}
                          </div>
                        </td>

                        {/* 4. PHONE (15%) */}
                        <td
                          className="font-semibold text-[10.5px] text-slate-900 whitespace-nowrap align-middle overflow-hidden"
                          style={{
                            border: '1px solid #cbd5e1',
                            padding: '3px 4px',
                          }}
                        >
                          {phoneDisplay || '—'}
                        </td>

                        {/* 5. AMOUNT (₹) (13%) - blank when ₹0 */}
                        <td
                          className="text-right align-middle whitespace-nowrap"
                          style={{
                            border: '1px solid #cbd5e1',
                            padding: '3px 4px',
                          }}
                        >
                          {totalPaid > 0 ? (
                            <div className="inline-flex flex-col items-end leading-none">
                              <span className="font-extrabold text-[11px] text-slate-950">
                                ₹{formatInr(totalPaid)}
                              </span>
                              <span
                                className={`text-[8px] font-bold px-1 rounded mt-0.5 ${
                                  payCat === 'paid'
                                    ? 'bg-emerald-100 text-emerald-900'
                                    : 'bg-amber-100 text-amber-900'
                                }`}
                              >
                                {payCat === 'paid' ? 'Full' : 'Part'}
                              </span>
                            </div>
                          ) : (
                            <span>{'\u00A0'}</span>
                          )}
                        </td>

                        {/* 6. F. PASS (11%) - compact blank box */}
                        <td
                          className="align-middle"
                          style={{
                            border: '1px solid #cbd5e1',
                            padding: '3px 4px',
                          }}
                        >
                          {'\u00A0'}
                        </td>

                        {/* 7. REMARKS (17%) - compact blank box */}
                        <td
                          className="align-middle"
                          style={{
                            border: '1px solid #cbd5e1',
                            padding: '3px 4px',
                          }}
                        >
                          {'\u00A0'}
                        </td>
                      </tr>
                    );
                  }
                )}

                {/* Final Compact Summary Footer Row */}
                <tr
                  className="bg-slate-900 text-white font-extrabold text-[10.5px]"
                  style={{ breakInside: 'avoid', pageBreakInside: 'avoid' }}
                >
                  <td
                    colSpan={4}
                    style={{
                      border: '1px solid #cbd5e1',
                      padding: '4px 6px',
                    }}
                  >
                    TOTAL MEMBERS PRINTED: {totalCount}
                  </td>
                  <td
                    className="text-right text-amber-300 whitespace-nowrap"
                    style={{
                      border: '1px solid #cbd5e1',
                      padding: '4px 4px',
                    }}
                  >
                    ₹{formatInr(rowsData.totalPaidSum)}
                  </td>
                  <td
                    colSpan={2}
                    className="text-right text-[9px] font-semibold text-slate-300"
                    style={{
                      border: '1px solid #cbd5e1',
                      padding: '4px 6px',
                    }}
                  >
                    Jateswar Pragati Sangha • Manual Register
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
