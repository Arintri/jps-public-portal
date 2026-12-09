import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  IndianRupee,
  Landmark,
  LayoutDashboard,
  Ticket,
  Users,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import ClubLogo from '../ClubLogo';

export const ADMIN_NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'fast_desk', label: 'Fast Desk', icon: Zap },
  { id: 'members', label: 'All Members', icon: Users },
  { id: 'pending', label: 'Pending Approvals', icon: Clock },
  { id: 'payments', label: 'Payments & Renewals', icon: IndianRupee },
  { id: 'paid_members', label: 'Paid Members', icon: CheckCircle2 },
  { id: 'handover', label: 'Cashier Handover', icon: Wallet },
  { id: 'statement', label: 'Account Statement', icon: Landmark },
  { id: 'reports', label: 'Reports & WhatsApp Share', icon: BarChart3 },
  { id: 'concert', label: 'Concert E-Tokens', icon: Ticket },
];

export default function AdminSidebar({
  activeSection,
  onSelectSection,
  isCollapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  pendingCount,
  onBackToPublic,
}) {
  const handleSelect = (id) => {
    onSelectSection(id);
    onCloseMobile();
  };

  const renderNavContent = (collapsedMode) => (
    <div className="flex flex-col h-full">
      {/* Brand Header */}
      <div
        className={`flex items-center ${
          collapsedMode ? 'justify-center px-2' : 'justify-between px-4'
        } h-16 border-b border-slate-800 shrink-0`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <ClubLogo
            sizeClass="w-9 h-9"
            textClass="text-xs"
            className="ring-2 ring-amber-400/50"
          />
          {!collapsedMode && (
            <div className="min-w-0 leading-tight">
              <div className="text-sm font-extrabold text-white truncate">
                JPS Admin
              </div>
              <div className="text-[11px] font-medium text-amber-300/90 truncate">
                Accounts &amp; Members
              </div>
            </div>
          )}
        </div>

        {/* Mobile Close */}
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          aria-label="Close sidebar"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Desktop Collapse Toggle */}
        {!collapsedMode && (
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Collapse sidebar"
            className="hidden lg:inline-flex p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        )}
      </div>

      {collapsedMode && (
        <div className="hidden lg:flex justify-center py-2 border-b border-slate-800/70">
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Expand sidebar"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Navigation Links */}
      <nav className="flex-1 px-2.5 py-4 space-y-1.5 overflow-y-auto">
        {ADMIN_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          const showPendingBadge = item.id === 'pending' && pendingCount > 0;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              title={collapsedMode ? item.label : undefined}
              className={`w-full flex items-center ${
                collapsedMode ? 'justify-center px-2' : 'justify-between px-3.5'
              } py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer relative ${
                isActive
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon className="w-5 h-5 shrink-0" />
                {!collapsedMode && (
                  <span className="truncate">{item.label}</span>
                )}
              </span>

              {showPendingBadge && !collapsedMode && (
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
                    isActive
                      ? 'bg-slate-950 text-amber-300'
                      : 'bg-amber-500 text-slate-950'
                  }`}
                >
                  {pendingCount}
                </span>
              )}

              {showPendingBadge && collapsedMode && (
                <span className="absolute top-1 right-1 w-2.5 h-2.5 rounded-full bg-amber-400 ring-2 ring-slate-950" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom Back to Public Link */}
      <div className="p-3 border-t border-slate-800 shrink-0">
        <button
          type="button"
          onClick={onBackToPublic}
          title={collapsedMode ? 'Back to Public Portal' : undefined}
          className={`w-full flex items-center ${
            collapsedMode ? 'justify-center px-2' : 'gap-2.5 px-3.5'
          } py-2.5 rounded-xl text-xs font-semibold text-amber-300 hover:text-amber-200 hover:bg-slate-800/80 transition cursor-pointer`}
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          {!collapsedMode && <span>Back to Public Portal</span>}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed/Collapsible Sidebar */}
      <aside
        className={`hidden lg:flex flex-col bg-slate-950 text-white border-r border-slate-800 shrink-0 transition-all duration-200 sticky top-0 h-screen ${
          isCollapsed ? 'w-20' : 'w-64'
        }`}
      >
        {renderNavContent(isCollapsed)}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] bg-slate-950 text-white h-full shadow-2xl border-r border-slate-800 z-10">
            {renderNavContent(false)}
          </aside>
        </div>
      )}
    </>
  );
}
