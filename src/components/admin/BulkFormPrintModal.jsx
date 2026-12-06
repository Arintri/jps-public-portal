import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  FileCheck2,
  FilePenLine,
  Info,
  Layers,
  Loader2,
  Printer,
  RotateCcw,
  X,
} from 'lucide-react';
import { CLUB_INFO, DECLARATION_TEXT } from '../../constants/formConfig';
import {
  adminMarkFormsPrinted,
  getPhotoBase64,
  normalizeDobForInput,
} from '../../utils/api';
import { formatDateDDMMYYYY } from '../../utils/imageUtils';
import ClubLogo from '../ClubLogo';
import MemberCategoryBadge from './MemberCategoryBadge';
import {
  getMemberCategory,
  getMemberRowIndex,
  isFormComplete,
  isFormPrinted,
  isMemberApproved,
  sortMembersBySlNo,
} from './adminHelpers';

const PRINT_MODES = [
  {
    id: 'unprinted_complete',
    title: 'Unprinted Completed Forms',
    subtitle: 'Smart Batch (skips already printed)',
    icon: FileCheck2,
  },
  {
    id: 'incomplete',
    title: 'Incomplete Forms Only',
    subtitle: 'Hand fill-up blank lines',
    icon: FilePenLine,
  },
  {
    id: 'master',
    title: 'Master Club Form Register',
    subtitle: 'All approved members by Sl. No.',
    icon: Layers,
  },
];

const BATCH_LIMITS = [
  { id: '25', label: '25' },
  { id: '50', label: '50' },
  { id: '100', label: '100' },
  { id: 'all', label: 'All' },
];

const CATEGORY_OPTIONS = [
  { id: 'all', label: 'All Types' },
  { id: 'renewal', label: 'Renewal' },
  { id: 'new_member', label: 'New Member' },
];

function getMemberKey(member) {
  return String(
    getMemberRowIndex(member) ?? member?.JPS_ID ?? member?.Sl_No ?? ''
  );
}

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
    // Graceful fallback to clean blank photo box
  }
  return '';
}

function PrintableFieldRow({ number, label, value }) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'flex-end',
        gap: '8px',
        fontSize: '12.5px',
        lineHeight: '1.35',
        minHeight: '24px',
      }}
    >
      <div style={{ whiteSpace: 'nowrap', fontWeight: 600 }}>
        {number}. {label} :
      </div>
      <div
        style={{
          flex: 1,
          borderBottom: '1px dotted #000000',
          paddingBottom: '1px',
          paddingLeft: '6px',
          fontWeight: 500,
          minHeight: '18px',
        }}
      >
        {value || '\u00A0'}
      </div>
    </div>
  );
}

function PrintableMemberFormSheet({
  member,
  resolvedPhotoSrc,
  isLastPage,
  todayFormatted,
}) {
  const fullName = String(
    member?.Full_Name ?? member?.Name ?? ''
  ).toUpperCase();
  const guardianName = String(
    member?.Guardian_Name ?? member?.Father_Name ?? ''
  ).trim();
  const rawAddress = String(member?.Address ?? '').trim();
  const po = String(member?.PO ?? '').trim();
  const district = String(member?.District ?? '').trim();
  const fullAddressLine = rawAddress
    ? [
        rawAddress,
        po ? `P.O.- ${po}` : '',
        district ? `Dist.- ${district}` : '',
      ]
        .filter(Boolean)
        .join(', ')
    : '';

  const dobNormalized = normalizeDobForInput(member?.DOB);
  const dobFormatted = dobNormalized ? formatDateDDMMYYYY(dobNormalized) : '';
  const ageStr =
    member?.Age !== undefined && member?.Age !== null
      ? String(member.Age).trim()
      : '';
  const sexStr = String(member?.Sex ?? '').trim();
  const occupationStr = String(member?.Occupation ?? '').trim();
  const bloodGroupStr = String(member?.Blood_Group ?? '').trim();
  const educationStr = String(member?.Education ?? '').trim();
  const mobileStr =
    member?.Mobile !== undefined && member?.Mobile !== null
      ? String(member.Mobile).replace(/\D/g, '').slice(0, 10)
      : '';
  const voterIdStr = String(
    member?.Voter_ID ?? member?.Voter_Id ?? member?.voterId ?? ''
  ).trim();
  const aadhaarStr = String(
    member?.Aadhaar_No ?? member?.Aadhaar ?? member?.aadhaarNo ?? ''
  ).trim();

  const blankAckLine = (val, minWidth) => (
    <span
      style={{
        display: 'inline-block',
        minWidth,
        fontWeight: 700,
        borderBottom: '1px dotted #000000',
        padding: '0 4px',
        textAlign: val ? 'left' : 'center',
      }}
    >
      {val || '\u00A0'}
    </span>
  );

  return (
    <article
      className={`bulk-form-page bg-white text-black shadow-2xl rounded-sm ${
        !isLastPage ? 'bulk-form-page--break' : ''
      }`}
      style={{
        width: '210mm',
        maxWidth: '100%',
        minHeight: '297mm',
        padding: '8mm',
        boxSizing: 'border-box',
        fontFamily: "'Times New Roman', Georgia, serif",
      }}
    >
      {/* Outer Official Form Frame */}
      <div
        style={{
          border: '2px solid #000000',
          padding: '15px 20px',
          height: '100%',
          minHeight: '275mm',
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#ffffff',
        }}
      >
        {/* Top Section: Main Application Form */}
        <div>
          {/* Subtle Office Sl. No. & JPS ID strip */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: '10px',
              fontWeight: 700,
              color: '#334155',
              marginBottom: '6px',
              fontFamily: 'system-ui, -apple-system, sans-serif',
            }}
          >
            <span>
              Sl. No.: {member?.Sl_No ? `#${member.Sl_No}` : '________'}
            </span>
            <span>
              JPS ID: {member?.JPS_ID || '________________'}
            </span>
          </div>

          {/* Header: Club Logo + Club Title + Top-Right Passport Photo Box */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              gap: '12px',
            }}
          >
            <div style={{ flexShrink: 0, paddingTop: '4px' }}>
              <ClubLogo
                sizeClass="w-16 h-16"
                textClass="text-sm"
                className="ring-1 ring-slate-900"
              />
            </div>

            <div style={{ flex: 1, textAlign: 'center', paddingTop: '2px' }}>
              <h2
                style={{
                  margin: 0,
                  fontSize: '23px',
                  fontWeight: 800,
                  letterSpacing: '0.7px',
                  lineHeight: 1.15,
                  color: '#000000',
                }}
              >
                {CLUB_INFO.title}
              </h2>
              <p
                style={{
                  margin: '4px 0 0',
                  fontSize: '12px',
                  fontWeight: 700,
                  color: '#000000',
                }}
              >
                Estd.- 1952 &nbsp;|&nbsp; Regd. No.- S/IL/6804 of 2001-2002
              </p>
              <p
                style={{
                  margin: '2px 0 0',
                  fontSize: '11.5px',
                  fontWeight: 600,
                  color: '#000000',
                }}
              >
                {CLUB_INFO.affiliation}
              </p>
              <p
                style={{
                  margin: '3px 0 0',
                  fontSize: '12px',
                  fontWeight: 700,
                  letterSpacing: '0.4px',
                  color: '#000000',
                }}
              >
                {CLUB_INFO.paperAddress}
              </p>
            </div>

            {/* Top-Right Photo Box */}
            <div
              style={{
                width: '104px',
                height: '126px',
                border: '1.5px solid #000000',
                flexShrink: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
                backgroundColor: '#ffffff',
              }}
            >
              {resolvedPhotoSrc ? (
                <img
                  src={resolvedPhotoSrc}
                  alt={fullName || 'Applicant'}
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    objectPosition: '50% 18%',
                    display: 'block',
                  }}
                />
              ) : (
                <span
                  style={{
                    fontSize: '10px',
                    textAlign: 'center',
                    color: '#475569',
                    fontWeight: 600,
                  }}
                >
                  PHOTOGRAPH
                </span>
              )}
            </div>
          </div>

          {/* Black Title Bar */}
          <div
            style={{
              backgroundColor: '#000000',
              color: '#ffffff',
              textAlign: 'center',
              fontWeight: 700,
              fontSize: '13.5px',
              letterSpacing: '1.2px',
              padding: '4px 10px',
              marginTop: '10px',
              marginBottom: '14px',
            }}
          >
            {CLUB_INFO.paperSectionTitle}
          </div>

          {/* Numbered Fields 1 to 10 */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '9px' }}>
            <PrintableFieldRow
              number={1}
              label="Name of the Applicant (in Block Letters)"
              value={fullName}
            />

            <PrintableFieldRow
              number={2}
              label="Father's / Mother's Name"
              value={guardianName}
            />

            <PrintableFieldRow
              number={3}
              label="Address in Full"
              value={fullAddressLine}
            />

            {/* Row 4: Date of Birth, Age, Sex */}
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-end',
                gap: '10px',
                fontSize: '12.5px',
                lineHeight: '1.35',
                minHeight: '24px',
              }}
            >
              <div style={{ whiteSpace: 'nowrap', fontWeight: 600 }}>
                4. Date of Birth :
              </div>
              <div
                style={{
                  width: '130px',
                  borderBottom: '1px dotted #000000',
                  paddingBottom: '1px',
                  paddingLeft: '6px',
                  fontWeight: 500,
                }}
              >
                {dobFormatted || '\u00A0'}
              </div>

              <div style={{ whiteSpace: 'nowrap', fontWeight: 600 }}>
                Age :
              </div>
              <div
                style={{
                  width: '80px',
                  borderBottom: '1px dotted #000000',
                  paddingBottom: '1px',
                  paddingLeft: '6px',
                  fontWeight: 500,
                }}
              >
                {ageStr ? `${ageStr} Yrs` : '\u00A0'}
              </div>

              <div style={{ whiteSpace: 'nowrap', fontWeight: 600 }}>
                Sex :
              </div>
              <div
                style={{
                  flex: 1,
                  borderBottom: '1px dotted #000000',
                  paddingBottom: '1px',
                  paddingLeft: '6px',
                  fontWeight: 500,
                }}
              >
                {sexStr || '\u00A0'}
              </div>
            </div>

            <PrintableFieldRow
              number={5}
              label="Occupation"
              value={occupationStr}
            />

            <PrintableFieldRow
              number={6}
              label="Blood Group"
              value={bloodGroupStr}
            />

            <PrintableFieldRow
              number={7}
              label="Educational Qualification"
              value={educationStr}
            />

            <PrintableFieldRow
              number={8}
              label="Mobile No."
              value={mobileStr}
            />

            <PrintableFieldRow
              number={9}
              label="Voter ID No."
              value={voterIdStr}
            />

            <PrintableFieldRow
              number={10}
              label="Aadhaar No."
              value={aadhaarStr}
            />
          </div>

          {/* Declaration Section */}
          <div style={{ marginTop: '16px' }}>
            <p
              style={{
                margin: 0,
                fontSize: '12.5px',
                lineHeight: 1.5,
                textAlign: 'justify',
              }}
            >
              <strong>Declaration :</strong> {DECLARATION_TEXT}
            </p>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-end',
                marginTop: '26px',
                fontSize: '12.5px',
              }}
            >
              <div
                style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}
              >
                <div>
                  <strong>Date :</strong>{' '}
                  <span
                    style={{
                      display: 'inline-block',
                      minWidth: '105px',
                      borderBottom: '1px dotted #000000',
                      paddingLeft: '4px',
                    }}
                  >
                    {todayFormatted}
                  </span>
                </div>
                <div>
                  <strong>Place :</strong>{' '}
                  <span
                    style={{
                      display: 'inline-block',
                      minWidth: '105px',
                      borderBottom: '1px dotted #000000',
                      paddingLeft: '4px',
                    }}
                  >
                    Jateswar
                  </span>
                </div>
              </div>

              <div style={{ textAlign: 'center', minWidth: '195px' }}>
                <div
                  style={{
                    borderTop: '1px solid #000000',
                    paddingTop: '4px',
                    fontWeight: 600,
                    fontSize: '12px',
                  }}
                >
                  Signature of the applicant
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Dashed Cut-Line + Acknowledgment Section */}
        <div style={{ marginTop: '16px' }}>
          <div
            style={{
              borderTop: '2px dashed #000000',
              margin: '0 -6px 12px -6px',
            }}
          />

          <div style={{ textAlign: 'center', marginBottom: '10px' }}>
            <span
              style={{
                fontSize: '14px',
                fontWeight: 800,
                letterSpacing: '1.5px',
                borderBottom: '1.5px solid #000000',
                paddingBottom: '2px',
              }}
            >
              ACKNOWLEDGMENT
            </span>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              gap: '16px',
            }}
          >
            {/* Left Acknowledgment Body */}
            <div
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                minHeight: '130px',
              }}
            >
              <p
                style={{
                  margin: 0,
                  fontSize: '12.5px',
                  lineHeight: 1.75,
                  textAlign: 'justify',
                }}
              >
                I hereby declare that Sri / Smt.{' '}
                {blankAckLine(fullName, '150px')}, S/D of{' '}
                {blankAckLine(guardianName, '140px')}, of{' '}
                {blankAckLine(rawAddress, '150px')}, P.O.{' '}
                {blankAckLine(rawAddress ? po || 'Jateswar' : po, '85px')},
                Dist.{' '}
                {blankAckLine(
                  rawAddress ? district || 'Alipurduar' : district,
                  '90px'
                )}{' '}
                is personally known to me for .......... years.
              </p>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-end',
                  marginTop: '22px',
                  fontSize: '12.5px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px',
                    flex: 1,
                    paddingRight: '18px',
                  }}
                >
                  <div>
                    <strong>Date :</strong>{' '}
                    <span
                      style={{
                        display: 'inline-block',
                        minWidth: '95px',
                        borderBottom: '1px dotted #000000',
                        paddingLeft: '4px',
                      }}
                    >
                      {todayFormatted}
                    </span>
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'flex-end',
                      gap: '6px',
                    }}
                  >
                    <strong>Remarks :</strong>
                    <span
                      style={{
                        flex: 1,
                        borderBottom: '1px dotted #000000',
                        minWidth: '125px',
                      }}
                    >
                      {'\u00A0'}
                    </span>
                  </div>
                </div>

                <div style={{ textAlign: 'center', minWidth: '165px' }}>
                  <div
                    style={{
                      borderTop: '1px solid #000000',
                      paddingTop: '4px',
                      fontWeight: 700,
                      fontSize: '12px',
                    }}
                  >
                    President / Secretary
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom-Right Photograph Box */}
            <div
              style={{
                width: '94px',
                height: '112px',
                border: '1.5px solid #000000',
                flexShrink: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
                backgroundColor: '#ffffff',
              }}
            >
              {resolvedPhotoSrc ? (
                <img
                  src={resolvedPhotoSrc}
                  alt="Applicant acknowledgment"
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    objectPosition: '50% 18%',
                    display: 'block',
                  }}
                />
              ) : (
                <span
                  style={{
                    fontSize: '9.5px',
                    textAlign: 'center',
                    color: '#475569',
                    fontWeight: 600,
                  }}
                >
                  PHOTOGRAPH
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

export default function BulkFormPrintModal({
  isOpen,
  onClose,
  members = [],
  pin,
  onRefreshData,
}) {
  const [printMode, setPrintMode] = useState('unprinted_complete');
  const [incompleteScope, setIncompleteScope] = useState('unprinted'); // 'unprinted' | 'all'
  const [categoryFilter, setCategoryFilter] = useState('all'); // 'all' | 'renewal' | 'new_member'
  const [ignorePhoto, setIgnorePhoto] = useState(false);
  const [batchLimit, setBatchLimit] = useState('50');
  const [userPickedLimit, setUserPickedLimit] = useState(false);
  const [viewMode, setViewMode] = useState('queue'); // 'queue' | 'preview'

  // Set of manually excluded member keys in the current batch slice
  const [excludedKeys, setExcludedKeys] = useState(() => new Set());

  // Photo preloading state
  const photoCacheRef = useRef(new Map());
  const [resolvedPhotos, setResolvedPhotos] = useState({});
  const [photoProgress, setPhotoProgress] = useState({
    loading: false,
    loaded: 0,
    total: 0,
  });

  // Post-print confirmation & reset tracking
  const [postPrintBatch, setPostPrintBatch] = useState(null); // { rowIndexes, count }
  const [isMarkingPrinted, setIsMarkingPrinted] = useState(false);
  const [resettingKey, setResettingKey] = useState('');
  const [statusBanner, setStatusBanner] = useState(null); // { type: 'success'|'error', text }

  useEffect(() => {
    if (!isOpen) return;
    document.body.classList.add('jps-bulk-form-print-active');
    return () => {
      document.body.classList.remove('jps-bulk-form-print-active');
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    setPrintMode('unprinted_complete');
    setIncompleteScope('unprinted');
    setCategoryFilter('all');
    setIgnorePhoto(false);
    setBatchLimit('50');
    setUserPickedLimit(false);
    setViewMode('queue');
    setExcludedKeys(new Set());
    setPostPrintBatch(null);
    setStatusBanner(null);
  }, [isOpen]);

  // Approved members sorted strictly by Sl_No ascending, filtered by Category
  const approvedMembers = useMemo(
    () => sortMembersBySlNo(members.filter(isMemberApproved)),
    [members]
  );

  const categoryFilteredMembers = useMemo(() => {
    if (categoryFilter === 'all') return approvedMembers;
    return approvedMembers.filter((m) => {
      const cat = getMemberCategory(m);
      return categoryFilter === 'renewal'
        ? cat === 'Renewal'
        : cat === 'New Member';
    });
  }, [approvedMembers, categoryFilter]);

  // Live counts & pools per Print Mode
  const modePools = useMemo(() => {
    const completeOptions = { ignorePhoto };
    const unprintedComplete = categoryFilteredMembers.filter(
      (m) => isFormComplete(m, completeOptions) && !isFormPrinted(m)
    );
    const allIncomplete = categoryFilteredMembers.filter(
      (m) => !isFormComplete(m, completeOptions)
    );
    const unprintedIncomplete = allIncomplete.filter((m) => !isFormPrinted(m));
    const master = categoryFilteredMembers;

    return {
      unprintedComplete,
      allIncomplete,
      unprintedIncomplete,
      master,
    };
  }, [categoryFilteredMembers, ignorePhoto]);

  const modeFilteredList = useMemo(() => {
    if (printMode === 'unprinted_complete') return modePools.unprintedComplete;
    if (printMode === 'incomplete') {
      return incompleteScope === 'unprinted'
        ? modePools.unprintedIncomplete
        : modePools.allIncomplete;
    }
    return modePools.master;
  }, [printMode, incompleteScope, modePools]);

  // Auto-default batch limit to 50 when list > 50 (unless user manually picked one)
  useEffect(() => {
    if (userPickedLimit) return;
    setBatchLimit(modeFilteredList.length > 50 ? '50' : 'all');
  }, [modeFilteredList.length, userPickedLimit]);

  // Clear manual exclusions when filter/mode/limit changes
  useEffect(() => {
    setExcludedKeys(new Set());
  }, [printMode, incompleteScope, categoryFilter, ignorePhoto, batchLimit]);

  const batchSliceMembers = useMemo(() => {
    if (batchLimit === 'all') return modeFilteredList;
    const limitNum = parseInt(batchLimit, 10);
    if (Number.isNaN(limitNum) || limitNum <= 0) return modeFilteredList;
    return modeFilteredList.slice(0, limitNum);
  }, [modeFilteredList, batchLimit]);

  const queuedPrintMembers = useMemo(
    () => batchSliceMembers.filter((m) => !excludedKeys.has(getMemberKey(m))),
    [batchSliceMembers, excludedKeys]
  );

  const printedInSliceCount = useMemo(
    () => queuedPrintMembers.filter(isFormPrinted).length,
    [queuedPrintMembers]
  );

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

  const handleOpenA4Preview = async () => {
    setViewMode('preview');
    if (queuedPrintMembers.length > 0) {
      await preloadPhotosForList(queuedPrintMembers);
    }
  };

  const handleGeneratePrint = async () => {
    if (queuedPrintMembers.length === 0 || photoProgress.loading) return;
    setStatusBanner(null);

    await preloadPhotosForList(queuedPrintMembers);

    const rowIndexes = queuedPrintMembers
      .map((m) => getMemberRowIndex(m))
      .filter((r) => r !== undefined && r !== null && String(r).trim() !== '');

    // Wait two animation frames so newly cached <img> elements mount cleanly
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve))
    );
    await new Promise((resolve) => setTimeout(resolve, 120));

    window.print();

    if (rowIndexes.length > 0) {
      setPostPrintBatch({
        rowIndexes,
        count: queuedPrintMembers.length,
      });
    }
  };

  const handleConfirmMarkPrinted = async () => {
    if (!postPrintBatch || isMarkingPrinted) return;
    setIsMarkingPrinted(true);
    setStatusBanner(null);

    try {
      await adminMarkFormsPrinted({
        pin,
        rowIndexes: postPrintBatch.rowIndexes,
        reset: false,
      });
      const countMarked = postPrintBatch.count;
      setPostPrintBatch(null);
      if (onRefreshData) {
        await onRefreshData();
      }
      setStatusBanner({
        type: 'success',
        text: `Marked ${countMarked} ${
          countMarked === 1 ? 'member' : 'members'
        } as Printed. They will be skipped in future Unprinted Smart Batches.`,
      });
    } catch (err) {
      setStatusBanner({
        type: 'error',
        text: err.message || 'Failed to update Form_Printed status.',
      });
    } finally {
      setIsMarkingPrinted(false);
    }
  };

  const handleResetPrintedStatus = async (targetMembers, singleKey = '') => {
    const rowIndexes = targetMembers
      .filter(isFormPrinted)
      .map((m) => getMemberRowIndex(m))
      .filter((r) => r !== undefined && r !== null && String(r).trim() !== '');

    if (rowIndexes.length === 0) return;

    setResettingKey(singleKey || '__bulk__');
    setStatusBanner(null);
    try {
      await adminMarkFormsPrinted({
        pin,
        rowIndexes,
        reset: true,
      });
      if (onRefreshData) {
        await onRefreshData();
      }
      setStatusBanner({
        type: 'success',
        text: `Reset Printed status for ${rowIndexes.length} ${
          rowIndexes.length === 1 ? 'member' : 'members'
        }.`,
      });
    } catch (err) {
      setStatusBanner({
        type: 'error',
        text: err.message || 'Failed to reset printed status.',
      });
    } finally {
      setResettingKey('');
    }
  };

  const toggleMemberCheck = (key) => {
    setExcludedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleSelectAllInBatch = () => {
    setExcludedKeys(new Set());
  };

  const handleDeselectAllInBatch = () => {
    setExcludedKeys(new Set(batchSliceMembers.map(getMemberKey)));
  };

  const todayFormatted = useMemo(() => formatDateDDMMYYYY(new Date()), []);

  if (!isOpen || typeof document === 'undefined') return null;

  const getModeCount = (modeId) => {
    if (modeId === 'unprinted_complete') {
      return modePools.unprintedComplete.length;
    }
    if (modeId === 'incomplete') {
      return incompleteScope === 'unprinted'
        ? modePools.unprintedIncomplete.length
        : modePools.allIncomplete.length;
    }
    return modePools.master.length;
  };

  return createPortal(
    <div
      className="bulk-form-modal-backdrop fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bulk-form-print-title"
    >
      {/* Top Toolbar (Hidden in Print) */}
      <div className="print:hidden bg-slate-900 text-white border-b border-slate-800 px-3 sm:px-6 py-3 shrink-0 shadow-md">
        <div className="max-w-7xl mx-auto flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center justify-between gap-3">
            <div>
              <h2
                id="bulk-form-print-title"
                className="text-sm sm:text-base font-extrabold tracking-tight"
              >
                Bulk Official Form Print Desk
              </h2>
              <p className="text-xs text-amber-300 font-semibold mt-0.5">
                {queuedPrintMembers.length} Selected for PDF •{' '}
                {modeFilteredList.length} Matching Mode •{' '}
                {approvedMembers.length} Total Approved
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="lg:hidden p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
              aria-label="Close Bulk Print Desk"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Queue vs A4 Preview Toggle */}
            <div className="inline-flex rounded-xl bg-slate-950 border border-slate-700 p-1 gap-1">
              <button
                type="button"
                onClick={() => setViewMode('queue')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  viewMode === 'queue'
                    ? 'bg-slate-700 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Batch Queue ({batchSliceMembers.length})
              </button>
              <button
                type="button"
                onClick={handleOpenA4Preview}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  viewMode === 'preview'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                A4 Preview
              </button>
            </div>

            <button
              type="button"
              onClick={handleGeneratePrint}
              disabled={
                queuedPrintMembers.length === 0 || photoProgress.loading
              }
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-400 text-white text-xs sm:text-sm font-bold shadow-xs transition cursor-pointer disabled:cursor-not-allowed"
            >
              {photoProgress.loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Preparing Photos ({photoProgress.loaded}/
                  {photoProgress.total})
                </>
              ) : (
                <>
                  <Printer className="w-4 h-4" />
                  Generate &amp; Save PDF / Print ({queuedPrintMembers.length})
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              className="hidden lg:inline-flex items-center justify-center p-2 rounded-xl border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800 transition cursor-pointer"
              aria-label="Close Bulk Print Desk"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Short Print Hint & Progress */}
        <div className="max-w-7xl mx-auto mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs text-slate-300">
          <div className="flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>
              In the print dialog, choose &ldquo;Save as PDF&rdquo; and enable
              &ldquo;Background graphics&rdquo;. Printing 50–100 forms per batch
              keeps PDF generation fast and crisp.
            </span>
          </div>
          {photoProgress.loading && (
            <span className="text-amber-300 font-bold">
              Preloading member photos: {photoProgress.loaded} of{' '}
              {photoProgress.total}...
            </span>
          )}
        </div>
      </div>

      {/* Main Scroll Area */}
      <div className="bulk-form-scroll-area flex-1 overflow-y-auto bg-slate-100">
        {/* Post-Print Confirmation & Status Banners (Hidden in Print) */}
        <div className="print:hidden max-w-7xl mx-auto px-3 sm:px-6 pt-4 space-y-3">
          {postPrintBatch && (
            <div className="rounded-2xl border-2 border-amber-400 bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-amber-950 shadow-sm">
              <div className="flex items-start gap-2.5 text-xs sm:text-sm font-bold">
                <CheckCircle2 className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  Did the PDF save/print properly? Mark these{' '}
                  <strong>{postPrintBatch.count}</strong>{' '}
                  {postPrintBatch.count === 1 ? 'member' : 'members'} as Printed
                  so they are skipped in future unprinted batches.
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={isMarkingPrinted}
                  onClick={() => setPostPrintBatch(null)}
                  className="px-3 py-2 rounded-xl border border-amber-300 bg-white hover:bg-amber-100 text-amber-900 text-xs font-bold cursor-pointer"
                >
                  Dismiss
                </button>
                <button
                  type="button"
                  disabled={isMarkingPrinted}
                  onClick={handleConfirmMarkPrinted}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white text-xs sm:text-sm font-bold shadow-xs transition cursor-pointer"
                >
                  {isMarkingPrinted ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <FileCheck2 className="w-4 h-4" />
                      Mark {postPrintBatch.count} as Printed
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {statusBanner && (
            <div
              className={`rounded-2xl border p-3.5 flex items-center justify-between gap-3 text-xs sm:text-sm font-semibold ${
                statusBanner.type === 'error'
                  ? 'border-red-300 bg-red-50 text-red-900'
                  : 'border-emerald-300 bg-emerald-50 text-emerald-950'
              }`}
            >
              <div className="flex items-center gap-2">
                {statusBanner.type === 'error' ? (
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                )}
                <span>{statusBanner.text}</span>
              </div>
              <button
                type="button"
                onClick={() => setStatusBanner(null)}
                className="p-1 rounded hover:bg-black/5 cursor-pointer"
                aria-label="Dismiss banner"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* Batch Controls & Member Queue View (Hidden in Print) */}
        {viewMode === 'queue' && (
          <div className="print:hidden max-w-7xl mx-auto p-3 sm:p-6 space-y-5">
            {/* 3 Print Mode Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {PRINT_MODES.map((mode) => {
                const Icon = mode.icon;
                const active = printMode === mode.id;
                const count = getModeCount(mode.id);
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setPrintMode(mode.id)}
                    className={`text-left rounded-2xl border p-4 transition cursor-pointer flex items-start justify-between gap-3 ${
                      active
                        ? 'border-indigo-600 bg-indigo-50/90 ring-2 ring-indigo-600/20 shadow-xs'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Icon
                          className={`w-4 h-4 ${
                            active ? 'text-indigo-700' : 'text-slate-500'
                          }`}
                        />
                        <span
                          className={`text-sm font-extrabold ${
                            active ? 'text-indigo-950' : 'text-slate-900'
                          }`}
                        >
                          {mode.title}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">{mode.subtitle}</p>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-extrabold shrink-0 ${
                        active
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Category, Batch Size & Option Controls */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                {/* Category Filter */}
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Category:
                  </span>
                  <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5 gap-0.5">
                    {CATEGORY_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setCategoryFilter(opt.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                          categoryFilter === opt.id
                            ? 'bg-slate-900 text-white shadow-2xs'
                            : 'text-slate-700 hover:text-slate-950'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Batch Size Selector */}
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Batch Size:
                  </span>
                  <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5 gap-0.5">
                    {BATCH_LIMITS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setUserPickedLimit(true);
                          setBatchLimit(opt.id);
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                          batchLimit === opt.id
                            ? 'bg-indigo-600 text-white shadow-2xs'
                            : 'text-slate-700 hover:text-slate-950'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Extra Controls Row: Ignore Photo + Incomplete Sub-toggle + Selection Helpers */}
              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-4">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={ignorePhoto}
                      onChange={(e) => setIgnorePhoto(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    Ignore Photo Requirement for &ldquo;Complete&rdquo; check
                  </label>

                  {printMode === 'incomplete' && (
                    <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 gap-0.5">
                      {[
                        {
                          id: 'unprinted',
                          label: `Unprinted Only (${modePools.unprintedIncomplete.length})`,
                        },
                        {
                          id: 'all',
                          label: `All Incomplete (${modePools.allIncomplete.length})`,
                        },
                      ].map((subOpt) => (
                        <button
                          key={subOpt.id}
                          type="button"
                          onClick={() => setIncompleteScope(subOpt.id)}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition cursor-pointer ${
                            incompleteScope === subOpt.id
                              ? 'bg-slate-800 text-white'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {subOpt.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSelectAllInBatch}
                    disabled={batchSliceMembers.length === 0}
                    className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer disabled:opacity-50"
                  >
                    Select All ({batchSliceMembers.length})
                  </button>
                  <button
                    type="button"
                    onClick={handleDeselectAllInBatch}
                    disabled={queuedPrintMembers.length === 0}
                    className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer disabled:opacity-50"
                  >
                    Clear All
                  </button>

                  {printedInSliceCount > 0 && (
                    <button
                      type="button"
                      disabled={Boolean(resettingKey)}
                      onClick={() =>
                        handleResetPrintedStatus(queuedPrintMembers)
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-bold cursor-pointer disabled:opacity-60"
                    >
                      {resettingKey === '__bulk__' ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <RotateCcw className="w-3 h-3" />
                      )}
                      Reset Printed Status ({printedInSliceCount})
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Queued Members Table */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
              {batchSliceMembers.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-500">
                  {printMode === 'unprinted_complete'
                    ? 'All completed forms matching this filter are already marked as Printed.'
                    : 'No approved members match the selected print mode and filters.'}
                </div>
              ) : (
                <div className="overflow-x-auto max-h-[55vh] overflow-y-auto">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm">
                    <thead className="sticky top-0 z-10 bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                      <tr>
                        <th className="py-3 px-3 w-10">Use</th>
                        <th className="py-3 px-3">Sl. No.</th>
                        <th className="py-3 px-3">JPS ID</th>
                        <th className="py-3 px-3">Member Name</th>
                        <th className="py-3 px-3">Completeness</th>
                        <th className="py-3 px-3">Print Status</th>
                        <th className="py-3 px-3 text-right">Reset</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {batchSliceMembers.map((member) => {
                        const key = getMemberKey(member);
                        const checked = !excludedKeys.has(key);
                        const complete = isFormComplete(member, {
                          ignorePhoto,
                        });
                        const printed = isFormPrinted(member);
                        const isResettingThis = resettingKey === key;

                        return (
                          <tr
                            key={key}
                            onClick={() => toggleMemberCheck(key)}
                            className={`cursor-pointer transition ${
                              checked
                                ? 'hover:bg-indigo-50/40'
                                : 'bg-slate-50/70 opacity-60'
                            }`}
                          >
                            <td
                              className="py-2.5 px-3"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleMemberCheck(key)}
                                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                                aria-label={`Include ${
                                  member.Full_Name || 'member'
                                }`}
                              />
                            </td>

                            <td className="py-2.5 px-3 font-bold text-slate-700 whitespace-nowrap">
                              {member.Sl_No ? `#${member.Sl_No}` : '—'}
                            </td>

                            <td className="py-2.5 px-3 whitespace-nowrap">
                              {member.JPS_ID ? (
                                <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-900 border border-indigo-200 text-[11px] font-bold">
                                  {member.JPS_ID}
                                </span>
                              ) : (
                                '—'
                              )}
                            </td>

                            <td className="py-2.5 px-3 font-bold text-slate-900">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span>
                                  {member.Full_Name || member.Name || '—'}
                                </span>
                                <MemberCategoryBadge member={member} compact />
                              </div>
                            </td>

                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <span
                                className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                  complete
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                {complete ? 'Complete' : 'Incomplete'}
                              </span>
                            </td>

                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <span
                                className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                  printed
                                    ? 'bg-sky-100 text-sky-800'
                                    : 'bg-slate-100 text-slate-700'
                                }`}
                              >
                                {printed ? 'Printed' : 'Unprinted'}
                              </span>
                            </td>

                            <td
                              className="py-2.5 px-3 text-right whitespace-nowrap"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {printed ? (
                                <button
                                  type="button"
                                  disabled={Boolean(resettingKey)}
                                  onClick={() =>
                                    handleResetPrintedStatus([member], key)
                                  }
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 bg-white hover:bg-amber-50 text-slate-700 hover:text-amber-900 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                                  title="Reset Form_Printed status for reprint"
                                >
                                  {isResettingThis ? (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                  ) : (
                                    <RotateCcw className="w-3 h-3" />
                                  )}
                                  Reset
                                </button>
                              ) : (
                                <span className="text-slate-300 text-xs">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Multi-Page A4 Print Container (Visible on A4 Preview tab OR Always in @media print) */}
        <div
          className={`bulk-form-print-root ${
            viewMode === 'preview'
              ? 'flex flex-col items-center gap-6 p-3 sm:p-6 bg-slate-800/75 min-h-full'
              : 'hidden print:block'
          }`}
        >
          {queuedPrintMembers.length === 0 ? (
            <div className="max-w-md mx-auto bg-white rounded-2xl p-8 text-center text-slate-600 text-sm shadow-lg print:hidden">
              No forms selected in the current batch.
            </div>
          ) : (
            queuedPrintMembers.map((member, idx) => {
              const photoUrl = String(member?.Photo_URL || '').trim();
              const resolvedPhotoSrc = photoUrl
                ? resolvedPhotos[photoUrl] || ''
                : '';

              return (
                <PrintableMemberFormSheet
                  key={getMemberKey(member) || idx}
                  member={member}
                  resolvedPhotoSrc={resolvedPhotoSrc}
                  isLastPage={idx === queuedPrintMembers.length - 1}
                  todayFormatted={todayFormatted}
                />
              );
            })
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
