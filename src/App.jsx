import { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import Navbar from './components/Navbar';
import HomePage from './components/HomePage';
import ClubHeader from './components/ClubHeader';
import RegistrationForm from './components/RegistrationForm';
import SuccessView from './components/SuccessView';
import ExistingMemberUpdate from './components/ExistingMemberUpdate';
import MemberLogin from './components/MemberLogin';
import MemberDashboard from './components/MemberDashboard';
import TrackApplication from './components/TrackApplication';
import AdminPortal from './components/admin/AdminPortal';
import Footer from './components/Footer';
import ConcertTicketsPage from './pages/ConcertTicketsPage';
import { useLanguage } from './context/LanguageContext';

const SESSION_MEMBER_KEY = 'jps_logged_in_member';

function checkIsAdminRoute() {
  if (typeof window === 'undefined') return false;
  return (
    window.location.pathname.startsWith('/admin') ||
    window.location.hash === '#admin'
  );
}

function checkIsConcertRoute() {
  if (typeof window === 'undefined') return false;
  return (
    window.location.pathname.startsWith('/concert') ||
    window.location.hash === '#concert'
  );
}

function readStoredMember() {
  try {
    const raw = sessionStorage.getItem(SESSION_MEMBER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export default function App() {
  const { t } = useLanguage();
  const [isAdminRoute, setIsAdminRoute] = useState(checkIsAdminRoute);
  const [loggedInMember, setLoggedInMember] = useState(readStoredMember);
  const [activeView, setActiveView] = useState(() => {
    if (checkIsConcertRoute()) return 'concert';
    return readStoredMember() ? 'dashboard' : 'home';
  });
  const [submittedData, setSubmittedData] = useState(null);
  const [loginPrefillJpsId, setLoginPrefillJpsId] = useState('');
  const [trackPrefillMobile, setTrackPrefillMobile] = useState('');

  useEffect(() => {
    const syncRoute = () => {
      setIsAdminRoute(checkIsAdminRoute());
      if (checkIsConcertRoute()) {
        setActiveView('concert');
      } else if (
        typeof window !== 'undefined' &&
        !window.location.pathname.startsWith('/admin') &&
        window.location.pathname === '/'
      ) {
        setActiveView((prev) => (prev === 'concert' ? 'home' : prev));
      }
    };
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, []);

  const handleBackToPublicPortal = () => {
    if (
      window.location.pathname.startsWith('/admin') ||
      window.location.pathname.startsWith('/concert') ||
      window.location.hash === '#admin' ||
      window.location.hash === '#concert'
    ) {
      window.history.pushState({}, '', '/');
    }
    setIsAdminRoute(false);
    setActiveView('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (isAdminRoute) {
    return <AdminPortal onBackToPublic={handleBackToPublicPortal} />;
  }

  const handleNavigate = (view) => {
    if (view === 'concert') {
      if (!window.location.pathname.startsWith('/concert')) {
        window.history.pushState({}, '', '/concert');
      }
      setActiveView('concert');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (window.location.pathname.startsWith('/concert')) {
      window.history.pushState({}, '', '/');
    }

    if (view === 'login' && loggedInMember) {
      setActiveView('dashboard');
    } else {
      if (view === 'track') {
        setTrackPrefillMobile('');
      }
      setActiveView(view);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartRegistration = () => {
    setSubmittedData(null);
    handleNavigate('register');
  };

  const handleTrackApplication = (mobile = '') => {
    setTrackPrefillMobile(mobile);
    setActiveView('track');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGoToLogin = (prefillId = '') => {
    if (prefillId) {
      setLoggedInMember(null);
      try {
        sessionStorage.removeItem(SESSION_MEMBER_KEY);
      } catch {
        // Ignore storage restrictions
      }
      setLoginPrefillJpsId(prefillId);
      setActiveView('login');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    handleNavigate('login');
  };

  const handleLoginSuccess = (member) => {
    setLoggedInMember(member);
    try {
      sessionStorage.setItem(SESSION_MEMBER_KEY, JSON.stringify(member));
    } catch {
      // Ignore storage restrictions
    }
    setActiveView('dashboard');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleMemberUpdated = (updatedMember) => {
    setLoggedInMember(updatedMember);
    try {
      sessionStorage.setItem(SESSION_MEMBER_KEY, JSON.stringify(updatedMember));
    } catch {
      // Ignore storage restrictions
    }
  };

  const handleLogout = () => {
    setLoggedInMember(null);
    setLoginPrefillJpsId('');
    try {
      sessionStorage.removeItem(SESSION_MEMBER_KEY);
    } catch {
      // Ignore storage restrictions
    }
    setActiveView('login');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSuccess = (payload) => {
    setSubmittedData(payload);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleReset = () => {
    setSubmittedData(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-100">
      <Navbar
        activeView={activeView}
        isLoggedIn={Boolean(loggedInMember)}
        onNavigate={handleNavigate}
      />

      <div className="flex-1 flex flex-col">
        {activeView === 'home' && (
          <HomePage
            onStartLogin={() => handleNavigate('login')}
            onGoToLoginWithId={handleGoToLogin}
            onOpenConcert={() => handleNavigate('concert')}
          />
        )}

        {activeView === 'concert' && (
          <ConcertTicketsPage onBackHome={handleBackToPublicPortal} />
        )}

        {activeView === 'register' && (
          <>
            <div className="bg-slate-900 border-b border-slate-800">
              <div className="max-w-4xl mx-auto px-3 sm:px-6 py-2.5">
                <button
                  type="button"
                  onClick={() => handleNavigate('home')}
                  className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-amber-300 hover:text-amber-200 transition cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  {t('backToHome')}
                </button>
              </div>
            </div>

            <ClubHeader />

            <main className="flex-1 w-full max-w-4xl mx-auto px-3 sm:px-6 py-6 sm:py-8">
              {submittedData ? (
                <SuccessView
                  submittedData={submittedData}
                  onReset={handleReset}
                  onCheckStatus={handleTrackApplication}
                />
              ) : (
                <RegistrationForm
                  onSuccess={handleSuccess}
                  onTrackApplication={handleTrackApplication}
                />
              )}
            </main>
          </>
        )}

        {activeView === 'track' && (
          <main className="flex-1 w-full max-w-4xl mx-auto px-3 sm:px-6 py-6 sm:py-8">
            <TrackApplication
              initialMobile={trackPrefillMobile}
              onBackHome={() => handleNavigate('home')}
              onGoToLogin={handleGoToLogin}
            />
          </main>
        )}

        {activeView === 'update' && (
          <main className="flex-1 w-full max-w-4xl mx-auto px-3 sm:px-6 py-6 sm:py-8">
            <ExistingMemberUpdate
              onBackHome={() => handleNavigate('home')}
              onGoToLogin={handleGoToLogin}
            />
          </main>
        )}

        {activeView === 'login' && (
          <main className="flex-1 w-full max-w-4xl mx-auto px-3 sm:px-6 py-6 sm:py-8">
            <MemberLogin
              initialJpsId={loginPrefillJpsId}
              onBackHome={() => handleNavigate('home')}
              onGoToUpdate={() => handleNavigate('update')}
              onLoginSuccess={handleLoginSuccess}
            />
          </main>
        )}

        {activeView === 'dashboard' && loggedInMember && (
          <main className="flex-1 w-full max-w-5xl mx-auto px-3 sm:px-6 py-6 sm:py-8">
            <MemberDashboard
              member={loggedInMember}
              onMemberUpdated={handleMemberUpdated}
              onLogout={handleLogout}
            />
          </main>
        )}
      </div>

      <Footer />
    </div>
  );
}
