import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  LogOut,
  Menu,
  Receipt,
  RefreshCw,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import {
  adminDeleteMember,
  adminGetAccountsData,
  adminGetMembers,
  getPhotoBase64,
} from '../../utils/api';
import OfficialFormModal from '../OfficialFormModal';
import AdminDeleteModal from './AdminDeleteModal';
import AdminLoginCard from './AdminLoginCard';
import AdminMemberModal from './AdminMemberModal';
import AdminSidebar, { ADMIN_NAV_ITEMS } from './AdminSidebar';
import AccountStatementSection from './AccountStatementSection';
import CashierHandoverSection from './CashierHandoverSection';
import ConcertTicketsSection from './ConcertTicketsSection';
import FastCollectionDesk from './FastCollectionDesk';
import MembersTableSection from './MembersTableSection';
import MoneyReceiptModal from './MoneyReceiptModal';
import OverviewSection from './OverviewSection';
import PaidMembersSection from './PaidMembersSection';
import RecordPaymentModal from './RecordPaymentModal';
import ReportsSection from './ReportsSection';
import {
  formatInr,
  getHandoverAmount,
  getMemberRowIndex,
  getPaymentAmount,
  getPaymentMode,
  getPaymentStatusCategory,
  isMemberApproved,
  isMemberMissingPhoto,
  sortMembersBySlNo,
} from './adminHelpers';

const SESSION_ADMIN_PIN_KEY = 'jps_admin_pin';

export default function AdminPortal({ onBackToPublic }) {
  const [adminPin, setAdminPin] = useState(() => {
    try {
      return sessionStorage.getItem(SESSION_ADMIN_PIN_KEY) || '';
    } catch {
      return '';
    }
  });
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [isBootstrapping, setIsBootstrapping] = useState(Boolean(adminPin));

  const [members, setMembers] = useState([]);
  const [payments, setPayments] = useState([]);
  const [handovers, setHandovers] = useState([]);

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [toast, setToast] = useState(null); // { message, receiptMember? }
  const [undoDeleteState, setUndoDeleteState] = useState(null); // { member, secondsLeft }
  const pendingDeleteRef = useRef(null); // { member, timeoutId, countdownId }

  // Navigation & Sidebar UI state
  const [activeSection, setActiveSection] = useState('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  // Table Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [membersSubFilter, setMembersSubFilter] = useState('all');
  const [paymentsSubFilter, setPaymentsSubFilter] = useState('all');

  // Modals
  const [memberModalState, setMemberModalState] = useState({
    isOpen: false,
    mode: 'add',
    member: null,
  });
  const [paymentModalMember, setPaymentModalMember] = useState(null);
  const [receiptModalMember, setReceiptModalMember] = useState(null);
  const [deleteModalMember, setDeleteModalMember] = useState(null);

  // Official Form PNG state
  const [formModalMember, setFormModalMember] = useState(null);
  const [formPhotoBase64, setFormPhotoBase64] = useState('');
  const [preparingFormKey, setPreparingFormKey] = useState(null);

  const loadAllAdminData = useCallback(async (pinToUse) => {
    const [membersList, accountsData] = await Promise.all([
      adminGetMembers(pinToUse),
      adminGetAccountsData(pinToUse),
    ]);
    return {
      membersList,
      paymentsList: accountsData.payments || [],
      handoversList: accountsData.handovers || [],
    };
  }, []);

  // Verify stored PIN on initial load
  useEffect(() => {
    if (!adminPin || isUnlocked) {
      setIsBootstrapping(false);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const { membersList, paymentsList, handoversList } =
          await loadAllAdminData(adminPin);
        if (!cancelled) {
          setMembers(membersList);
          setPayments(paymentsList);
          setHandovers(handoversList);
          setIsUnlocked(true);
        }
      } catch {
        if (!cancelled) {
          setAdminPin('');
          try {
            sessionStorage.removeItem(SESSION_ADMIN_PIN_KEY);
          } catch {
            // Ignore storage errors
          }
        }
      } finally {
        if (!cancelled) setIsBootstrapping(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [adminPin, isUnlocked, loadAllAdminData]);

  const handleUnlocked = async (pin, initialMembers) => {
    setAdminPin(pin);
    setMembers(initialMembers);
    setIsUnlocked(true);
    setLoadError('');
    try {
      sessionStorage.setItem(SESSION_ADMIN_PIN_KEY, pin);
    } catch {
      // Ignore storage errors
    }

    try {
      const accountsData = await adminGetAccountsData(pin);
      setPayments(accountsData.payments || []);
      setHandovers(accountsData.handovers || []);
    } catch (err) {
      setLoadError(
        err.message || 'Loaded members, but failed to fetch accounts ledger.'
      );
    }
  };

  const refreshAll = useCallback(
    async (silent = false) => {
      if (!adminPin) return null;
      if (!silent) setIsRefreshing(true);
      setLoadError('');
      try {
        const { membersList, paymentsList, handoversList } =
          await loadAllAdminData(adminPin);
        setMembers(membersList);
        setPayments(paymentsList);
        setHandovers(handoversList);
        return { membersList, paymentsList, handoversList };
      } catch (err) {
        setLoadError(err.message || 'Failed to refresh dashboard data.');
        return null;
      } finally {
        if (!silent) setIsRefreshing(false);
      }
    },
    [adminPin, loadAllAdminData]
  );

  const clearPendingDeleteTimers = useCallback(() => {
    if (pendingDeleteRef.current) {
      clearTimeout(pendingDeleteRef.current.timeoutId);
      clearInterval(pendingDeleteRef.current.countdownId);
      pendingDeleteRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearPendingDeleteTimers();
    };
  }, [clearPendingDeleteTimers]);

  const handleLogout = () => {
    clearPendingDeleteTimers();
    setUndoDeleteState(null);
    setIsUnlocked(false);
    setAdminPin('');
    setMembers([]);
    setPayments([]);
    setHandovers([]);
    setToast(null);
    try {
      sessionStorage.removeItem(SESSION_ADMIN_PIN_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  // Fixed numeric Sl_No ascending sort + strict split: Approved Members vs Pending Applicants
  const sortedAllRows = useMemo(() => sortMembersBySlNo(members), [members]);

  const approvedMembers = useMemo(
    () => sortedAllRows.filter(isMemberApproved),
    [sortedAllRows]
  );

  const pendingMembers = useMemo(
    () => sortedAllRows.filter((m) => !isMemberApproved(m)),
    [sortedAllRows]
  );

  // Member KPI counts (calculated strictly from approvedMembers; pendingMembers counted separately)
  const stats = useMemo(() => {
    let paid = 0;
    let partial = 0;
    let unpaid = 0;
    let missingPhoto = 0;

    for (const m of approvedMembers) {
      const cat = getPaymentStatusCategory(m);
      if (cat === 'paid') paid += 1;
      else if (cat === 'partial') partial += 1;
      else unpaid += 1;

      if (isMemberMissingPhoto(m)) missingPhoto += 1;
    }

    return {
      total: approvedMembers.length,
      pending: pendingMembers.length,
      approved: approvedMembers.length,
      paid,
      partial,
      unpaid,
      missingPhoto,
    };
  }, [approvedMembers, pendingMembers]);

  // Live Financial Totals
  const financials = useMemo(() => {
    let cashTotal = 0;
    let upiTotal = 0;
    for (const p of payments) {
      const amt = getPaymentAmount(p);
      if (getPaymentMode(p) === 'UPI') upiTotal += amt;
      else cashTotal += amt;
    }
    const totalCollected = cashTotal + upiTotal;
    const totalDeposited = handovers.reduce(
      (sum, h) => sum + getHandoverAmount(h),
      0
    );
    const balanceInHand = totalCollected - totalDeposited;

    return {
      totalCollected,
      cashTotal,
      upiTotal,
      totalDeposited,
      balanceInHand,
    };
  }, [payments, handovers]);

  const handleOpenFormPng = async (member) => {
    const rowKey = getMemberRowIndex(member) ?? member.JPS_ID ?? member.Full_Name;
    setPreparingFormKey(rowKey);
    setLoadError('');

    try {
      const photoUrl = String(member.Photo_URL ?? '').trim();
      const base64 = photoUrl ? await getPhotoBase64(photoUrl) : '';
      setFormPhotoBase64(base64 || '');
      setFormModalMember(member);
    } catch (err) {
      setLoadError(
        err.message || 'Could not load member photograph for Form PNG.'
      );
    } finally {
      setPreparingFormKey(null);
    }
  };

  const handlePaymentRecorded = async (result, originalMember, paidAmount) => {
    setPaymentModalMember(null);
    const refreshed = await refreshAll(false);

    const updatedMember =
      refreshed?.membersList?.find(
        (m) =>
          String(getMemberRowIndex(m)) ===
          String(getMemberRowIndex(originalMember))
      ) ||
      result?.member ||
      originalMember;

    const idInfo = updatedMember?.JPS_ID
      ? ` • JPS ID: ${updatedMember.JPS_ID}`
      : '';
    const rcptInfo = updatedMember?.Receipt_No
      ? ` • Receipt: ${updatedMember.Receipt_No}`
      : '';

    setToast({
      message: `Recorded ₹${formatInr(paidAmount)} for ${
        updatedMember?.Full_Name || 'member'
      }${idInfo}${rcptInfo}`,
      receiptMember: updatedMember,
    });
  };

  const handleApproveOnlySuccess = async (result, originalMember) => {
    const refreshed = await refreshAll(false);
    const updatedMember =
      refreshed?.membersList?.find(
        (m) =>
          String(getMemberRowIndex(m)) ===
          String(getMemberRowIndex(originalMember))
      ) ||
      result?.member ||
      originalMember;

    const assignedId =
      updatedMember?.JPS_ID || result?.jpsId || result?.JPS_ID || '';
    const idInfo = assignedId ? ` • JPS ID: ${assignedId}` : '';

    setToast({
      message: `Approved ${
        updatedMember?.Full_Name || 'member'
      } without payment${idInfo} (Unpaid • New Member).`,
    });
  };

  const handleDataChangedWithToast = async (message) => {
    const refreshed = await refreshAll(false);
    if (paymentModalMember && refreshed?.membersList) {
      const updated = refreshed.membersList.find(
        (m) =>
          String(getMemberRowIndex(m)) ===
          String(getMemberRowIndex(paymentModalMember))
      );
      if (updated) setPaymentModalMember(updated);
    }
    setToast({ message });
  };

  const handleMemberSaved = async (result, mode) => {
    setMemberModalState({ isOpen: false, mode: 'add', member: null });
    const savedName = result?.member?.Full_Name || 'Member';
    setToast({
      message:
        mode === 'edit'
          ? `Updated record for ${savedName}.`
          : `Added ${savedName} successfully.`,
    });
    await refreshAll(false);
  };

  const commitPermanentDelete = useCallback(
    async (memberToDelete) => {
      try {
        await adminDeleteMember(adminPin, getMemberRowIndex(memberToDelete));
        setToast({
          message: `Permanently deleted ${
            memberToDelete.Full_Name || memberToDelete.JPS_ID || 'member'
          }.`,
        });
        await refreshAll(true);
      } catch (err) {
        setMembers((prev) => [...prev, memberToDelete]);
        setLoadError(
          err.message ||
            `Failed to permanently delete ${
              memberToDelete.Full_Name || 'member'
            }. Restored to list.`
        );
      }
    },
    [adminPin, refreshAll]
  );

  const handleMemberDeleted = (member) => {
    setDeleteModalMember(null);
    setLoadError('');

    // If a previous delete is still in its 10s Undo window, commit it immediately
    if (pendingDeleteRef.current) {
      const prevMember = pendingDeleteRef.current.member;
      clearPendingDeleteTimers();
      commitPermanentDelete(prevMember);
    }

    const targetRow = String(getMemberRowIndex(member));
    setMembers((prev) =>
      prev.filter((m) => String(getMemberRowIndex(m)) !== targetRow)
    );
    setUndoDeleteState({ member, secondsLeft: 10 });

    const countdownId = setInterval(() => {
      setUndoDeleteState((prev) => {
        if (!prev) return null;
        return { ...prev, secondsLeft: Math.max(0, prev.secondsLeft - 1) };
      });
    }, 1000);

    const timeoutId = setTimeout(() => {
      clearInterval(countdownId);
      pendingDeleteRef.current = null;
      setUndoDeleteState(null);
      commitPermanentDelete(member);
    }, 10000);

    pendingDeleteRef.current = { member, timeoutId, countdownId };
  };

  const handleUndoDelete = () => {
    if (!pendingDeleteRef.current) return;
    const restoredMember = pendingDeleteRef.current.member;
    clearPendingDeleteTimers();
    setUndoDeleteState(null);
    setMembers((prev) => [...prev, restoredMember]);
    setToast({
      message: `Restored ${
        restoredMember.Full_Name || restoredMember.JPS_ID || 'member'
      }.`,
    });
  };

  if (isBootstrapping) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-amber-400" />
        <p className="text-sm font-medium text-slate-300">
          Restoring Admin Session...
        </p>
      </div>
    );
  }

  if (!isUnlocked) {
    return (
      <AdminLoginCard
        onUnlocked={handleUnlocked}
        onBackToPublic={onBackToPublic}
      />
    );
  }

  const currentNavItem =
    ADMIN_NAV_ITEMS.find((item) => item.id === activeSection) ||
    ADMIN_NAV_ITEMS[0];

  return (
    <div className="min-h-screen bg-slate-100 flex">
      {/* Left Collapsible Sidebar */}
      <AdminSidebar
        activeSection={activeSection}
        onSelectSection={(sec) => {
          setActiveSection(sec);
          setSearchQuery('');
        }}
        isCollapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        mobileOpen={mobileDrawerOpen}
        onCloseMobile={() => setMobileDrawerOpen(false)}
        pendingCount={stats.pending}
        onBackToPublic={onBackToPublic}
      />

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean Top Header Bar */}
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-3 sm:px-6 h-16 flex items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
              aria-label="Open navigation drawer"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-extrabold text-slate-900 truncate">
                {currentNavItem.label}
              </h1>
              <p className="text-[11px] text-slate-500 hidden sm:block">
                Jateswar Pragati Sangha • Admin &amp; Accounts Management
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => refreshAll(false)}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold transition cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`}
              />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-semibold transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Logout</span>
            </button>
          </div>
        </header>

        {/* Main View Area */}
        <main className="flex-1 p-3 sm:p-6 max-w-7xl w-full mx-auto space-y-6">
          {/* 10-Second Undo Delete Banner */}
          {undoDeleteState && (
            <div
              role="status"
              className="rounded-2xl border-2 border-amber-400 bg-amber-50 p-4 flex flex-wrap items-center justify-between gap-3 text-amber-950 shadow-sm"
            >
              <div className="flex items-center gap-2.5 text-sm font-semibold">
                <Trash2 className="w-5 h-5 text-red-600 shrink-0" />
                <span>
                  Member deleted (
                  <strong>
                    {undoDeleteState.member.Full_Name ||
                      undoDeleteState.member.JPS_ID ||
                      'Record'}
                  </strong>
                  ). Deleting permanently in{' '}
                  <strong>{undoDeleteState.secondsLeft}s</strong>...
                </span>
              </div>

              <button
                type="button"
                onClick={handleUndoDelete}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 text-xs sm:text-sm font-bold shadow-xs transition cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Undo
              </button>
            </div>
          )}

          {/* Action Toast Banner */}
          {toast && (
            <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4 flex flex-wrap items-center justify-between gap-3 text-emerald-950 shadow-xs">
              <div className="flex items-center gap-2.5 text-sm font-semibold">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                <span>{toast.message}</span>
              </div>

              <div className="flex items-center gap-2">
                {toast.receiptMember && (
                  <button
                    type="button"
                    onClick={() => setReceiptModalMember(toast.receiptMember)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold shadow-xs transition cursor-pointer"
                  >
                    <Receipt className="w-3.5 h-3.5" />
                    View / Share Receipt PNG
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setToast(null)}
                  className="p-1 text-emerald-700 hover:text-emerald-950 cursor-pointer"
                  aria-label="Dismiss notification"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {loadError && (
            <div
              role="alert"
              className="rounded-2xl border border-red-300 bg-red-50 p-4 text-sm text-red-800 font-medium"
            >
              {loadError}
            </div>
          )}

          {/* Section 1: Overview */}
          {activeSection === 'overview' && (
            <OverviewSection
              stats={stats}
              totalCollected={financials.totalCollected}
              cashTotal={financials.cashTotal}
              upiTotal={financials.upiTotal}
              totalDeposited={financials.totalDeposited}
              balanceInHand={financials.balanceInHand}
              payments={payments}
              onNavigateSection={(sec) => {
                setActiveSection(sec);
                setSearchQuery('');
              }}
            />
          )}

          {/* Section 2: All-in-One Fast Desk */}
          {activeSection === 'fast_desk' && (
            <FastCollectionDesk
              approvedMembers={approvedMembers}
              payments={payments}
              pin={adminPin}
              onRefreshData={() => refreshAll(false)}
              onOpenReceipt={(m) => setReceiptModalMember(m)}
              onOpenForm={handleOpenFormPng}
              preparingFormKey={preparingFormKey}
              onEditMember={(m) =>
                setMemberModalState({
                  isOpen: true,
                  mode: 'edit',
                  member: m,
                })
              }
            />
          )}

          {/* Section 2, 3, 4: All Members / Pending Approvals / Payments & Renewals */}
          {(activeSection === 'members' ||
            activeSection === 'pending' ||
            activeSection === 'payments') && (
            <MembersTableSection
              section={activeSection}
              pin={adminPin}
              sortedMembers={
                activeSection === 'pending' ? pendingMembers : approvedMembers
              }
              payments={payments}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              subFilter={
                activeSection === 'payments'
                  ? paymentsSubFilter
                  : membersSubFilter
              }
              onSubFilterChange={
                activeSection === 'payments'
                  ? setPaymentsSubFilter
                  : setMembersSubFilter
              }
              onOpenAddMember={() =>
                setMemberModalState({
                  isOpen: true,
                  mode: 'add',
                  member: null,
                })
              }
              onOpenEditMember={(m) =>
                setMemberModalState({
                  isOpen: true,
                  mode: 'edit',
                  member: m,
                })
              }
              onOpenCollectPayment={(m) => setPaymentModalMember(m)}
              onApproveOnlySuccess={handleApproveOnlySuccess}
              onOpenReceipt={(m) => setReceiptModalMember(m)}
              onOpenFormPng={handleOpenFormPng}
              onOpenDeleteMember={(m) => setDeleteModalMember(m)}
              preparingFormKey={preparingFormKey}
              onRefreshData={() => refreshAll(false)}
              onToast={(message) => setToast({ message })}
            />
          )}

          {/* Section 4b: Paid Members & WhatsApp PNG/PDF */}
          {activeSection === 'paid_members' && (
            <PaidMembersSection
              sortedMembers={approvedMembers}
              payments={payments}
              onOpenReceipt={(m) => setReceiptModalMember(m)}
              onOpenCollectPayment={(m) => setPaymentModalMember(m)}
              onToast={(message) => setToast({ message })}
            />
          )}

          {/* Section 5: Cashier Handover */}
          {activeSection === 'handover' && (
            <CashierHandoverSection
              pin={adminPin}
              handovers={handovers}
              totalCollected={financials.totalCollected}
              cashTotal={financials.cashTotal}
              upiTotal={financials.upiTotal}
              totalDeposited={financials.totalDeposited}
              balanceInHand={financials.balanceInHand}
              onDataChanged={handleDataChangedWithToast}
            />
          )}

          {/* Section 5b: Bank-Style Account Statement */}
          {activeSection === 'statement' && (
            <AccountStatementSection
              payments={payments}
              handovers={handovers}
              onToast={(message) => setToast({ message })}
            />
          )}

          {/* Section 6: Reports & WhatsApp Share */}
          {activeSection === 'reports' && (
            <ReportsSection
              sortedMembers={approvedMembers}
              payments={payments}
              handovers={handovers}
              pin={adminPin}
              onRefreshData={() => refreshAll(false)}
              onToast={(message) => setToast({ message })}
              totalCollected={financials.totalCollected}
              cashTotal={financials.cashTotal}
              upiTotal={financials.upiTotal}
              totalDeposited={financials.totalDeposited}
              balanceInHand={financials.balanceInHand}
            />
          )}

          {/* Section 7: Concert E-Tokens & Counter Pickup Desk */}
          {activeSection === 'concert' && (
            <ConcertTicketsSection
              pin={adminPin}
              onToast={(message) => setToast({ message })}
            />
          )}
        </main>
      </div>

      {/* Add / Edit Member Modal */}
      <AdminMemberModal
        isOpen={memberModalState.isOpen}
        mode={memberModalState.mode}
        member={memberModalState.member}
        members={members}
        pin={adminPin}
        onClose={() =>
          setMemberModalState({ isOpen: false, mode: 'add', member: null })
        }
        onSwitchToEdit={(existingMember) =>
          setMemberModalState({
            isOpen: true,
            mode: 'edit',
            member: existingMember,
          })
        }
        onSaved={handleMemberSaved}
      />

      {/* Record Payment / Installment Modal */}
      <RecordPaymentModal
        isOpen={Boolean(paymentModalMember)}
        member={paymentModalMember}
        payments={payments}
        pin={adminPin}
        onClose={() => setPaymentModalMember(null)}
        onPaymentRecorded={handlePaymentRecorded}
        onDataChanged={handleDataChangedWithToast}
        onOpenReceipt={(m) => {
          setPaymentModalMember(null);
          setReceiptModalMember(m);
        }}
      />

      {/* Consolidated Money Receipt PNG Modal */}
      <MoneyReceiptModal
        isOpen={Boolean(receiptModalMember)}
        onClose={() => setReceiptModalMember(null)}
        member={receiptModalMember}
        payments={payments}
      />

      {/* Delete Confirmation Modal */}
      <AdminDeleteModal
        isOpen={Boolean(deleteModalMember)}
        member={deleteModalMember}
        onClose={() => setDeleteModalMember(null)}
        onConfirmDelete={handleMemberDeleted}
      />

      {/* Official Form PNG Modal */}
      <OfficialFormModal
        isOpen={Boolean(formModalMember)}
        onClose={() => setFormModalMember(null)}
        member={formModalMember}
        photoBase64={formPhotoBase64}
      />
    </div>
  );
}
