import { useEffect, useRef, useState } from 'react';
import { toBlob, toPng } from 'html-to-image';
import { Download, Info, Loader2, Share2, X } from 'lucide-react';
import ClubLogo from '../ClubLogo';
import {
  formatInr,
  formatShortDate,
  getMemberInstallments,
  getMemberTotalPaid,
  getPaymentAmount,
  getPaymentDate,
  getPaymentId,
  getPaymentMode,
  getPaymentStatusCategory,
  getPaymentType,
} from './adminHelpers';

export default function MoneyReceiptModal({
  isOpen,
  onClose,
  member,
  payments,
}) {
  const receiptRef = useRef(null);
  const previewWrapperRef = useRef(null);

  const [scale, setScale] = useState(1);
  const [receiptHeight, setReceiptHeight] = useState(640);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [helperNote, setHelperNote] = useState('');
  const [error, setError] = useState('');

  const installments = getMemberInstallments(member, payments);
  const totalPaid = getMemberTotalPaid(member, payments);
  const statusCategory = getPaymentStatusCategory(member);

  const displayRows =
    installments.length > 0
      ? installments
      : totalPaid > 0
      ? [
          {
            Payment_ID: 'LEGACY',
            Date: member?.Submitted_At || '',
            Payment_Type:
              member?.Member_Type === 'New'
                ? 'New Membership Fees'
                : 'Membership Renewal Fees',
            Mode: 'Cash',
            Amount: totalPaid,
          },
        ]
      : [];

  const permanentReceiptNo =
    member?.Receipt_No ||
    installments.find((p) => p.Receipt_No || p.receiptNo)?.Receipt_No ||
    installments.find((p) => p.receiptNo)?.receiptNo ||
    'PENDING';

  useEffect(() => {
    if (!isOpen) {
      setHelperNote('');
      setError('');
      return;
    }

    const wrapper = previewWrapperRef.current;
    const node = receiptRef.current;
    if (!wrapper) return;

    const updateDimensions = () => {
      const availableWidth = wrapper.clientWidth;
      const nextScale =
        availableWidth > 0 ? Math.min(1, availableWidth / 680) : 1;
      setScale(nextScale);
      if (node) {
        setReceiptHeight(node.offsetHeight || 640);
      }
    };

    updateDimensions();
    const observer = new ResizeObserver(updateDimensions);
    observer.observe(wrapper);
    if (node) observer.observe(node);

    return () => observer.disconnect();
  }, [isOpen, member, payments]);

  if (!isOpen || !member) return null;

  const sanitizedName = (member.Full_Name || 'MEMBER')
    .replace(/[^A-Z0-9]+/gi, '_')
    .replace(/^_+|_+$/g, '');
  const fileName = `JPS_Receipt_${sanitizedName}_${permanentReceiptNo}.png`;

  const getCaptureOptions = () => ({
    pixelRatio: 2,
    backgroundColor: '#ffffff',
    width: 680,
    height: receiptRef.current ? receiptRef.current.offsetHeight : 640,
    cacheBust: true,
    style: {
      transform: 'none',
      transformOrigin: 'top left',
      margin: '0',
    },
  });

  const triggerDownload = (dataUrl) => {
    const link = document.createElement('a');
    link.download = fileName;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownloadPng = async () => {
    if (!receiptRef.current) return;
    setError('');
    setHelperNote('');
    setIsDownloading(true);
    try {
      const dataUrl = await toPng(receiptRef.current, getCaptureOptions());
      triggerDownload(dataUrl);
    } catch (err) {
      setError(err?.message || 'Failed to generate receipt PNG.');
    } finally {
      setIsDownloading(false);
    }
  };

  const buildWhatsAppUrl = () => {
    const cleanMobile = String(member.Mobile ?? '').replace(/\D/g, '');
    const statusLabel =
      statusCategory === 'paid' ? 'FULLY PAID' : 'PARTIAL PAID';
    const message = [
      `*JATESWAR PRAGATI SANGHA*`,
      `Official Money Receipt: *${permanentReceiptNo}*`,
      `Member: ${member.Full_Name || '—'}`,
      `JPS ID: ${member.JPS_ID || '—'}${
        member.Sl_No ? ` | Sl. No.: ${member.Sl_No}` : ''
      }`,
      `Total Paid: *₹${formatInr(totalPaid)}* (${statusLabel})`,
      `Please find your receipt image attached.`,
    ].join('\n');

    const encoded = encodeURIComponent(message);
    if (cleanMobile.length === 10) {
      return `https://wa.me/91${cleanMobile}?text=${encoded}`;
    }
    return `https://wa.me/?text=${encoded}`;
  };

  const handleShareWhatsApp = async () => {
    if (!receiptRef.current) return;
    setError('');
    setHelperNote('');
    setIsSharing(true);

    const statusLabel =
      statusCategory === 'paid' ? 'FULLY PAID' : 'PARTIAL PAID';
    const shareText = `Jateswar Pragati Sangha — Money Receipt ${permanentReceiptNo} for ${member.Full_Name} (${member.JPS_ID || 'Member'}). Total Paid: ₹${formatInr(totalPaid)} (${statusLabel}).`;

    try {
      const blob = await toBlob(receiptRef.current, getCaptureOptions());
      if (!blob) throw new Error('Could not generate receipt image.');

      const file = new File([blob], fileName, { type: 'image/png' });
      const canNativeShareFiles =
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [file] });

      if (canNativeShareFiles) {
        await navigator.share({
          files: [file],
          title: `JPS Money Receipt - ${permanentReceiptNo}`,
          text: shareText,
        });
      } else {
        const blobUrl = URL.createObjectURL(blob);
        triggerDownload(blobUrl);
        setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
        window.open(buildWhatsAppUrl(), '_blank', 'noopener,noreferrer');
        setHelperNote(
          'Receipt PNG has been downloaded and WhatsApp chat opened with pre-filled details — please attach the downloaded receipt PNG image in WhatsApp.'
        );
      }
    } catch (err) {
      if (err?.name === 'AbortError') return;
      try {
        const dataUrl = await toPng(receiptRef.current, getCaptureOptions());
        triggerDownload(dataUrl);
        window.open(buildWhatsAppUrl(), '_blank', 'noopener,noreferrer');
        setHelperNote(
          'Receipt PNG downloaded. Please attach the downloaded image in the opened WhatsApp chat.'
        );
      } catch {
        setError('Failed to prepare receipt image for sharing.');
      }
    } finally {
      setIsSharing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="money-receipt-modal-title"
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Top Modal Header */}
        <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
          <h2
            id="money-receipt-modal-title"
            className="text-base sm:text-lg font-bold text-slate-900"
          >
            Consolidated Money Receipt ({permanentReceiptNo})
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition cursor-pointer"
            aria-label="Close receipt modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
          {/* Action Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={handleDownloadPng}
              disabled={isDownloading || isSharing}
              className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white font-semibold text-sm transition cursor-pointer disabled:cursor-not-allowed"
            >
              {isDownloading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              Download Receipt (PNG)
            </button>

            <button
              type="button"
              onClick={handleShareWhatsApp}
              disabled={isDownloading || isSharing}
              className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white font-semibold text-sm transition cursor-pointer disabled:cursor-not-allowed"
            >
              {isSharing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Share2 className="w-4 h-4" />
              )}
              Share on WhatsApp
            </button>
          </div>

          {helperNote && (
            <div className="rounded-xl border border-sky-200 bg-sky-50 p-3 flex items-start gap-2.5 text-xs sm:text-sm text-sky-900">
              <Info className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
              <p>{helperNote}</p>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs sm:text-sm text-red-700 font-medium">
              {error}
            </div>
          )}

          {/* Responsive Official Money Receipt Preview */}
          <div
            ref={previewWrapperRef}
            className="w-full overflow-hidden rounded-xl border border-slate-300 bg-slate-200/70 flex justify-center p-2"
            style={{
              height: `${Math.ceil(receiptHeight * scale) + 16}px`,
            }}
          >
            <div
              style={{
                width: '680px',
                transform: `scale(${scale})`,
                transformOrigin: 'top center',
              }}
            >
              {/* Printable White-Paper Official Club Receipt */}
              <div
                ref={receiptRef}
                style={{
                  width: '680px',
                  backgroundColor: '#ffffff',
                  color: '#0f172a',
                  padding: '24px',
                  boxSizing: 'border-box',
                  fontFamily: "'Segoe UI', Arial, sans-serif",
                }}
              >
                <div
                  style={{
                    border: '2px solid #0f172a',
                    borderRadius: '10px',
                    overflow: 'hidden',
                    backgroundColor: '#ffffff',
                  }}
                >
                  {/* Navy/Gold Club Banner Header */}
                  <div
                    style={{
                      backgroundColor: '#0f172a',
                      color: '#ffffff',
                      padding: '18px 22px',
                      borderBottom: '4px solid #f59e0b',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '16px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                      <ClubLogo
                        sizeClass="w-14 h-14"
                        textClass="text-base"
                        className="ring-2 ring-amber-400"
                      />
                      <div>
                        <div
                          style={{
                            fontSize: '20px',
                            fontWeight: 800,
                            letterSpacing: '0.5px',
                            color: '#ffffff',
                            lineHeight: 1.2,
                          }}
                        >
                          Jateswar Pragati Sangha
                        </div>
                        <div
                          style={{
                            fontSize: '12px',
                            color: '#fde68a',
                            marginTop: '3px',
                            fontWeight: 700,
                          }}
                        >
                          Estd- 1952 • Regd. No- S/1L/6804 (2011-12)
                        </div>
                        <div
                          style={{
                            fontSize: '11px',
                            color: '#e2e8f0',
                            marginTop: '2px',
                            fontWeight: 700,
                            letterSpacing: '0.6px',
                          }}
                        >
                          JATESWAR, ALIPURDUAR
                        </div>
                      </div>
                    </div>

                    <div
                      style={{
                        backgroundColor: '#f59e0b',
                        color: '#0f172a',
                        padding: '6px 12px',
                        borderRadius: '6px',
                        fontSize: '11px',
                        fontWeight: 800,
                        letterSpacing: '0.8px',
                        textTransform: 'uppercase',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      MONEY RECEIPT
                    </div>
                  </div>

                  {/* Receipt Metadata & Member Info */}
                  <div style={{ padding: '20px 22px' }}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '10px',
                        paddingBottom: '14px',
                        borderBottom: '1px solid #e2e8f0',
                      }}
                    >
                      <div>
                        <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 700 }}>
                          RECEIPT NO.
                        </div>
                        <div
                          style={{
                            fontSize: '18px',
                            fontWeight: 800,
                            color: '#0f172a',
                          }}
                        >
                          {permanentReceiptNo}
                        </div>
                      </div>

                      <div style={{ textAlign: 'right' }}>
                        <span
                          style={{
                            display: 'inline-block',
                            padding: '5px 12px',
                            borderRadius: '9999px',
                            fontSize: '11.5px',
                            fontWeight: 800,
                            letterSpacing: '0.5px',
                            backgroundColor:
                              statusCategory === 'paid' ? '#dcfce7' : '#fef3c7',
                            color:
                              statusCategory === 'paid' ? '#166534' : '#92400e',
                            border:
                              statusCategory === 'paid'
                                ? '1px solid #86efac'
                                : '1px solid #fcd34d',
                          }}
                        >
                          {statusCategory === 'paid' ? 'FULLY PAID' : 'PARTIAL'}
                        </span>
                      </div>
                    </div>

                    {/* Member Identity Grid */}
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '1fr 1fr',
                        gap: '10px 18px',
                        padding: '14px 0',
                        fontSize: '13px',
                        borderBottom: '1px solid #e2e8f0',
                      }}
                    >
                      <div>
                        <span style={{ color: '#64748b', fontWeight: 600 }}>
                          Member Name:{' '}
                        </span>
                        <strong style={{ color: '#0f172a' }}>
                          {member.Full_Name || '—'}
                        </strong>
                      </div>
                      <div>
                        <span style={{ color: '#64748b', fontWeight: 600 }}>
                          JPS ID:{' '}
                        </span>
                        <strong style={{ color: '#0f172a' }}>
                          {member.JPS_ID || '—'}
                        </strong>
                      </div>
                      <div>
                        <span style={{ color: '#64748b', fontWeight: 600 }}>
                          Mobile No.:{' '}
                        </span>
                        <strong style={{ color: '#0f172a' }}>
                          {member.Mobile || '—'}
                        </strong>
                      </div>
                      <div>
                        <span style={{ color: '#64748b', fontWeight: 600 }}>
                          Sl. No.:{' '}
                        </span>
                        <strong style={{ color: '#0f172a' }}>
                          {member.Sl_No || '—'}
                        </strong>
                      </div>
                    </div>

                    {/* Itemized Installments Table */}
                    <div style={{ marginTop: '16px' }}>
                      <div
                        style={{
                          fontSize: '11.5px',
                          fontWeight: 800,
                          textTransform: 'uppercase',
                          letterSpacing: '0.6px',
                          color: '#334155',
                          marginBottom: '8px',
                        }}
                      >
                        Itemized Installments Paid
                      </div>

                      <table
                        style={{
                          width: '100%',
                          borderCollapse: 'collapse',
                          fontSize: '12.5px',
                          border: '1px solid #cbd5e1',
                        }}
                      >
                        <thead>
                          <tr
                            style={{
                              backgroundColor: '#f1f5f9',
                              color: '#0f172a',
                            }}
                          >
                            <th
                              style={{
                                padding: '8px 10px',
                                borderBottom: '1px solid #cbd5e1',
                                textAlign: 'left',
                              }}
                            >
                              #
                            </th>
                            <th
                              style={{
                                padding: '8px 10px',
                                borderBottom: '1px solid #cbd5e1',
                                textAlign: 'left',
                              }}
                            >
                              Date
                            </th>
                            <th
                              style={{
                                padding: '8px 10px',
                                borderBottom: '1px solid #cbd5e1',
                                textAlign: 'left',
                              }}
                            >
                              Type
                            </th>
                            <th
                              style={{
                                padding: '8px 10px',
                                borderBottom: '1px solid #cbd5e1',
                                textAlign: 'left',
                              }}
                            >
                              Mode
                            </th>
                            <th
                              style={{
                                padding: '8px 10px',
                                borderBottom: '1px solid #cbd5e1',
                                textAlign: 'right',
                              }}
                            >
                              Amount (₹)
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {displayRows.map((inst, idx) => (
                            <tr
                              key={getPaymentId(inst) || idx}
                              style={{
                                borderBottom: '1px solid #e2e8f0',
                              }}
                            >
                              <td style={{ padding: '8px 10px' }}>{idx + 1}</td>
                              <td style={{ padding: '8px 10px' }}>
                                {formatShortDate(getPaymentDate(inst))}
                              </td>
                              <td style={{ padding: '8px 10px' }}>
                                {getPaymentType(inst)}
                                {inst.Remarks ? ` (${inst.Remarks})` : ''}
                              </td>
                              <td style={{ padding: '8px 10px' }}>
                                {getPaymentMode(inst)}
                              </td>
                              <td
                                style={{
                                  padding: '8px 10px',
                                  textAlign: 'right',
                                  fontWeight: 700,
                                }}
                              >
                                ₹{formatInr(getPaymentAmount(inst))}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Grand Total + Official Signature Footer */}
                    <div
                      style={{
                        marginTop: '18px',
                        paddingTop: '14px',
                        borderTop: '2px solid #0f172a',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'flex-end',
                        }}
                      >
                        <div
                          style={{
                            backgroundColor: '#f8fafc',
                            border: '1.5px solid #0f172a',
                            borderRadius: '8px',
                            padding: '10px 18px',
                            textAlign: 'right',
                            minWidth: '180px',
                          }}
                        >
                          <div
                            style={{
                              fontSize: '11px',
                              fontWeight: 700,
                              color: '#475569',
                              textTransform: 'uppercase',
                            }}
                          >
                            Grand Total Paid
                          </div>
                          <div
                            style={{
                              fontSize: '22px',
                              fontWeight: 800,
                              color: '#0f172a',
                              marginTop: '2px',
                            }}
                          >
                            ₹{formatInr(totalPaid)}
                          </div>
                        </div>
                      </div>

                      <div
                        style={{
                          marginTop: '38px',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'flex-end',
                          gap: '24px',
                        }}
                      >
                        <div style={{ textAlign: 'center', minWidth: '170px' }}>
                          <div
                            style={{
                              borderTop: '1px solid #0f172a',
                              paddingTop: '5px',
                              fontSize: '12px',
                              fontWeight: 700,
                              color: '#0f172a',
                            }}
                          >
                            Member&apos;s Sign
                          </div>
                        </div>

                        <div style={{ textAlign: 'center', minWidth: '190px' }}>
                          <div
                            style={{
                              borderTop: '1px solid #0f172a',
                              paddingTop: '5px',
                              fontSize: '12px',
                              fontWeight: 700,
                              color: '#0f172a',
                            }}
                          >
                            Authorised Signature
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
