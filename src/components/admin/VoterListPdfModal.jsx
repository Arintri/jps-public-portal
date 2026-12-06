import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Info, Printer, User, X } from 'lucide-react';
import ClubLogo from '../ClubLogo';
import DrivePhoto from '../DrivePhoto';
import { isMemberMissingPhoto, sortMembersBySlNo } from './adminHelpers';

const MEMBERS_PER_PAGE = 24; // 3 columns x 8 rows

function formatSlNo(slNo) {
  const num = parseInt(slNo, 10);
  if (!Number.isNaN(num) && num > 0) {
    return `#${String(num).padStart(3, '0')}`;
  }
  return '#—';
}

export default function VoterListPdfModal({
  isOpen,
  onClose,
  approvedMembers = [],
  filteredMembers = [],
}) {
  const [filterMode, setFilterMode] = useState('all'); // 'all' | 'filtered' | 'with_photo'

  useEffect(() => {
    if (!isOpen) return;
    document.body.classList.add('jps-voter-print-active');
    return () => {
      document.body.classList.remove('jps-voter-print-active');
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      setFilterMode('all');
    }
  }, [isOpen]);

  const activeMembers = useMemo(() => {
    let baseList = approvedMembers;
    if (filterMode === 'filtered') {
      baseList = filteredMembers;
    } else if (filterMode === 'with_photo') {
      baseList = approvedMembers.filter((m) => !isMemberMissingPhoto(m));
    }
    return sortMembersBySlNo(baseList);
  }, [approvedMembers, filteredMembers, filterMode]);

  const pages = useMemo(() => {
    const chunks = [];
    for (let i = 0; i < activeMembers.length; i += MEMBERS_PER_PAGE) {
      chunks.push(activeMembers.slice(i, i + MEMBERS_PER_PAGE));
    }
    return chunks;
  }, [activeMembers]);

  if (!isOpen || typeof document === 'undefined') return null;

  const totalMembersCount = activeMembers.length;
  const totalPagesCount = pages.length;

  return createPortal(
    <div
      className="voter-list-modal-backdrop fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-labelledby="voter-list-pdf-title"
    >
      {/* Top Toolbar (Hidden in Print) */}
      <div className="print:hidden bg-slate-900 text-white border-b border-slate-800 px-3 sm:px-6 py-3 shrink-0 shadow-md">
        <div className="max-w-7xl mx-auto flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center justify-between gap-3">
            <div>
              <h2
                id="voter-list-pdf-title"
                className="text-sm sm:text-base font-extrabold tracking-tight"
              >
                Members Directory (Voter List PDF)
              </h2>
              <p className="text-xs text-amber-300 font-semibold mt-0.5">
                {totalMembersCount}{' '}
                {totalMembersCount === 1 ? 'Member' : 'Members'} •{' '}
                {totalPagesCount} {totalPagesCount === 1 ? 'Page' : 'Pages'}
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="lg:hidden p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
              aria-label="Close directory preview"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Quick Filter Toggle */}
            <div
              role="group"
              aria-label="Directory member filter"
              className="inline-flex items-center rounded-xl bg-slate-950 border border-slate-700 p-1 gap-1"
            >
              {[
                { id: 'all', label: 'All Approved' },
                { id: 'filtered', label: 'Current Filtered' },
                { id: 'with_photo', label: 'With Photo Only' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFilterMode(opt.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    filterMode === opt.id
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              disabled={totalMembersCount === 0}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-400 text-white text-xs sm:text-sm font-bold shadow-xs transition cursor-pointer disabled:cursor-not-allowed"
            >
              <Printer className="w-4 h-4" />
              Print / Save as PDF
            </button>

            <button
              type="button"
              onClick={onClose}
              className="hidden lg:inline-flex items-center justify-center p-2 rounded-xl border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800 transition cursor-pointer"
              aria-label="Close directory preview"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Short Print Hint */}
        <div className="max-w-7xl mx-auto mt-2 flex items-center gap-1.5 text-[11px] sm:text-xs text-slate-300">
          <Info className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>
            In the print dialog, choose &ldquo;Save as PDF&rdquo; and enable
            &ldquo;Background graphics&rdquo;.
          </span>
        </div>
      </div>

      {/* Scrollable A4 Preview Area */}
      <div className="voter-list-scroll-area flex-1 overflow-y-auto p-3 sm:p-6 bg-slate-800/70">
        {pages.length === 0 ? (
          <div className="max-w-md mx-auto bg-white rounded-2xl p-8 text-center text-slate-600 text-sm shadow-lg">
            No members available for the selected filter.
          </div>
        ) : (
          <div className="voter-list-print-root flex flex-col items-center gap-6">
            {pages.map((pageMembers, pageIdx) => {
              const isLastPage = pageIdx === pages.length - 1;
              return (
                <section
                  key={`page-${pageIdx + 1}`}
                  className={`voter-list-page bg-white text-slate-900 shadow-2xl rounded-sm ${
                    !isLastPage ? 'voter-list-page--break' : ''
                  }`}
                  style={{
                    width: '210mm',
                    maxWidth: '100%',
                    padding: '8mm',
                    boxSizing: 'border-box',
                  }}
                >
                  {/* Page Header (Every A4 Page) */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '12px',
                      borderBottom: '2px solid #0f172a',
                      paddingBottom: '6px',
                      marginBottom: '8px',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        minWidth: 0,
                      }}
                    >
                      <ClubLogo
                        sizeClass="w-10 h-10"
                        textClass="text-xs"
                        className="ring-1 ring-amber-500"
                      />
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontSize: '13.5px',
                            fontWeight: 800,
                            color: '#0f172a',
                            letterSpacing: '0.4px',
                            lineHeight: 1.2,
                          }}
                        >
                          JATESWAR PRAGATI SANGHA — OFFICIAL MEMBERS LIST
                        </div>
                        <div
                          style={{
                            fontSize: '10px',
                            fontWeight: 600,
                            color: '#475569',
                            marginTop: '2px',
                          }}
                        >
                          Regd. No. S/IL/6804 of 2001-2002 | P.O. Jateswar,
                          Alipurduar
                        </div>
                      </div>
                    </div>

                    <div
                      style={{
                        textAlign: 'right',
                        fontSize: '10.5px',
                        fontWeight: 700,
                        color: '#0f172a',
                        whiteSpace: 'nowrap',
                        flexShrink: 0,
                      }}
                    >
                      <div>
                        Page {pageIdx + 1} of {totalPagesCount}
                      </div>
                      <div style={{ color: '#475569', fontWeight: 600 }}>
                        Total: {totalMembersCount}
                      </div>
                    </div>
                  </div>

                  {/* 3 Columns x 8 Rows Electoral Roll Grid */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                      gap: '2.2mm',
                    }}
                  >
                    {pageMembers.map((member, cardIdx) => {
                      const hasPhoto = Boolean(
                        String(member.Photo_URL ?? '').trim()
                      );
                      const mobileText = String(member.Mobile ?? '').trim()
                        ? `Mob: ${String(member.Mobile).trim()}`
                        : 'Mob: N/A';

                      return (
                        <article
                          key={
                            member.JPS_ID ||
                            member.Sl_No ||
                            `${pageIdx}-${cardIdx}`
                          }
                          className="voter-list-card"
                          style={{
                            border: '1px solid #1e293b',
                            backgroundColor: '#ffffff',
                            display: 'flex',
                            flexDirection: 'column',
                            overflow: 'hidden',
                            boxSizing: 'border-box',
                          }}
                        >
                          {/* Top Header Strip */}
                          <div
                            style={{
                              backgroundColor: '#f1f5f9',
                              borderBottom: '1px solid #cbd5e1',
                              padding: '3px 6px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: '4px',
                            }}
                          >
                            <span
                              style={{
                                border: '1px solid #1e293b',
                                backgroundColor: '#ffffff',
                                padding: '0px 4px',
                                fontSize: '9.5px',
                                fontWeight: 800,
                                color: '#0f172a',
                                lineHeight: 1.35,
                              }}
                            >
                              {formatSlNo(member.Sl_No)}
                            </span>

                            <span
                              style={{
                                fontFamily:
                                  'ui-monospace, SFMono-Regular, Menlo, monospace',
                                fontSize: '9.5px',
                                fontWeight: 700,
                                color: '#0f172a',
                              }}
                            >
                              {member.JPS_ID || '—'}
                            </span>
                          </div>

                          {/* Card Body (2-column flex) */}
                          <div
                            style={{
                              padding: '5px 6px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: '6px',
                              minHeight: '72px',
                            }}
                          >
                            {/* Left: Text Details */}
                            <div
                              style={{
                                flex: 1,
                                minWidth: 0,
                                display: 'flex',
                                flexDirection: 'column',
                                justifyContent: 'space-between',
                                gap: '4px',
                              }}
                            >
                              <div
                                style={{
                                  fontSize: '10.5px',
                                  fontWeight: 800,
                                  color: '#0f172a',
                                  textTransform: 'uppercase',
                                  lineHeight: 1.25,
                                  display: '-webkit-box',
                                  WebkitLineClamp: 2,
                                  WebkitBoxOrient: 'vertical',
                                  overflow: 'hidden',
                                  wordBreak: 'break-word',
                                }}
                              >
                                {member.Full_Name || 'UNNAMED'}
                              </div>

                              <div
                                style={{
                                  fontSize: '9.5px',
                                  fontWeight: 600,
                                  color: '#334155',
                                  whiteSpace: 'nowrap',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                }}
                              >
                                {mobileText}
                              </div>
                            </div>

                            {/* Right: 52px x 64px Passport Photo Box */}
                            <div
                              style={{
                                width: '52px',
                                height: '64px',
                                border: '1px solid #94a3b8',
                                backgroundColor: '#f8fafc',
                                flexShrink: 0,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                overflow: 'hidden',
                              }}
                            >
                              {hasPhoto ? (
                                <DrivePhoto
                                  photoUrl={member.Photo_URL}
                                  alt={member.Full_Name || 'Member'}
                                  className="w-full h-full object-cover object-[50%_18%]"
                                  emptyLabel="No Photo"
                                />
                              ) : (
                                <div
                                  style={{
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    color: '#94a3b8',
                                    textAlign: 'center',
                                    padding: '2px',
                                  }}
                                >
                                  <User size={16} />
                                  <span
                                    style={{
                                      fontSize: '8px',
                                      lineHeight: 1.1,
                                      marginTop: '2px',
                                      fontWeight: 600,
                                    }}
                                  >
                                    No Photo
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
