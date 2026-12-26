import React, { useState, useEffect, useRef } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { LanguageProvider, useLanguage } from './context/LanguageContext.tsx';
import { ThemeProvider } from './context/ThemeContext.tsx';
import {
  getRecoveryEventActive,
  subscribeRecoveryEvent,
  clearRecoveryEventState,
  initialAuthUrlState
} from './lib/supabase.ts';
import type { UserRole } from './types.ts';

// Public Views & Layouts
import { PublicHeader } from './components/layout/PublicHeader.tsx';
import { PublicFooter } from './components/layout/PublicFooter.tsx';
import { HomePage } from './views/public/HomePage.tsx';
import { AboutPage } from './views/public/AboutPage.tsx';
import { CitizenGuidePage } from './views/public/CitizenGuidePage.tsx';
import { OfficersPage } from './views/public/OfficersPage.tsx';
import { ContactPage } from './views/public/ContactPage.tsx';
import { LoginPage } from './views/auth/LoginPage.tsx';
import { RegisterPage } from './views/auth/RegisterPage.tsx';
import { VerifyEmailPage } from './views/auth/VerifyEmailPage.tsx';
import { ForgotPasswordPage } from './views/auth/ForgotPasswordPage.tsx';
import { ResetPasswordPage } from './views/auth/ResetPasswordPage.tsx';

// Citizen Views & Layout
import { CitizenLayout, type CitizenTab } from './components/layout/CitizenLayout.tsx';
import { CitizenDashboard } from './views/citizen/CitizenDashboard.tsx';
import { LodgeGrievancePage } from './views/citizen/LodgeGrievancePage.tsx';
import { MyGrievancesPage } from './views/citizen/MyGrievancesPage.tsx';
import { CitizenTrackPage } from './views/citizen/CitizenTrackPage.tsx';
import { CitizenFeedbackPage } from './views/citizen/CitizenFeedbackPage.tsx';

// Officer Views & Layout
import { OfficerLayout, type OfficerTab } from './components/layout/OfficerLayout.tsx';
import { OfficerDashboard } from './views/officer/OfficerDashboard.tsx';
import { OfficerGrievancesPage } from './views/officer/OfficerGrievancesPage.tsx';
import { OfficerProfilePage } from './views/officer/OfficerProfilePage.tsx';

// Admin Views & Layout
import { AdminLayout, type AdminTab } from './components/layout/AdminLayout.tsx';
import { AdminDashboard } from './views/admin/AdminDashboard.tsx';
import { AdminGrievancesPage } from './views/admin/AdminGrievancesPage.tsx';
import { AdminOfficersPage } from './views/admin/AdminOfficersPage.tsx';
import { AdminDepartmentsPage } from './views/admin/AdminDepartmentsPage.tsx';
import { AdminCategoriesPage } from './views/admin/AdminCategoriesPage.tsx';
import { AdminReportsPage } from './views/admin/AdminReportsPage.tsx';
import { AdminFeedbackReviewPage } from './views/admin/AdminFeedbackReviewPage.tsx';
import { AdminContactMessagesPage } from './views/admin/AdminContactMessagesPage.tsx';
import { GlobalChatbot } from './components/common/GlobalChatbot.tsx';

type PublicNav = 'home' | 'about' | 'citizen-guide' | 'officers' | 'contact' | 'login' | 'register' | 'verify-email' | 'forgot-password' | 'reset-password';

const PUBLIC_NAV_PATHS: Record<PublicNav, string> = {
  home: '/',
  about: '/about',
  'citizen-guide': '/citizen-guide',
  officers: '/officers',
  contact: '/contact',
  login: '/login',
  register: '/register',
  'verify-email': '/verify-email',
  'forgot-password': '/forgot-password',
  'reset-password': '/reset-password'
};

const MainContent: React.FC = () => {
  const { user, isAuthenticated, isLoading } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const initialRouteHandledRef = useRef(false);

  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(() =>
    getRecoveryEventActive() || initialAuthUrlState.hasRecoveryHint
  );

  // Parse verification token or action from URL parameters if present
  const [verifyToken, setVerifyToken] = useState<string | undefined>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const action = params.get('action');
      const token = params.get('token');
      const hash = window.location.hash;
      if (action === 'verify-email' || token || (hash && hash.includes('type=signup'))) {
        return token || undefined;
      }
    }
    return undefined;
  });

  const navigatePublic = (view: PublicNav) => {
    if (view !== 'reset-password') {
      setIsPasswordRecovery(false);
    }
    navigate(PUBLIC_NAV_PATHS[view] || '/');
  };

  // Subscribe to global Supabase PASSWORD_RECOVERY events
  useEffect(() => {
    const unsubscribe = subscribeRecoveryEvent((active) => {
      setIsPasswordRecovery(active);
      if (active && location.pathname !== '/reset-password') {
        navigate(`/reset-password${location.search}${location.hash}`, { replace: true });
      }
    });
    return unsubscribe;
  }, [location.pathname, location.search, location.hash, navigate]);

  // Restore saved accessibility text size across all portals
  useEffect(() => {
    try {
      const saved = localStorage.getItem('scgp_font_scale');
      const map: Record<string, string> = { sm: '14.5px', md: '16px', lg: '17.5px' };
      if (saved && map[saved]) {
        document.documentElement.style.fontSize = map[saved];
      }
    } catch {}
  }, []);

  // Handle legacy query/hash routes (e.g. /?action=reset-password, #reset-password, #access_token=...&type=recovery)
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const action = params.get('action');
    const viewParam = params.get('view');
    const typeParam = params.get('type');
    const rawHash = location.hash || '';
    const hashName = rawHash.replace('#', '');

    // 1. Recovery links & PASSWORD_RECOVERY callbacks always route to /reset-password
    const isRecoveryUrl =
      action === 'reset-password' ||
      viewParam === 'reset-password' ||
      hashName === 'reset-password' ||
      rawHash.includes('type=recovery') ||
      typeParam === 'recovery' ||
      (!initialRouteHandledRef.current && initialAuthUrlState.hasRecoveryHint);

    initialRouteHandledRef.current = true;

    if (isRecoveryUrl) {
      setIsPasswordRecovery(true);
      if (location.pathname !== '/reset-password') {
        navigate(`/reset-password${location.search}${location.hash}`, { replace: true });
      }
      return;
    }

    // 2. Forgot password legacy query/hash
    if (action === 'forgot-password' || viewParam === 'forgot-password' || hashName === 'forgot-password') {
      if (location.pathname !== '/forgot-password') {
        navigate('/forgot-password', { replace: true });
      }
      return;
    }

    // 3. Email verification callback
    if (
      location.pathname !== '/reset-password' &&
      (action === 'verify-email' ||
        params.get('token') ||
        (rawHash &&
          (rawHash.includes('type=signup') ||
            rawHash.includes('access_token') ||
            rawHash.includes('error=') ||
            rawHash.includes('error_code='))))
    ) {
      if (location.pathname !== '/verify-email') {
        navigate(`/verify-email${location.search}${location.hash}`, { replace: true });
      }
      return;
    }

    // 4. Named hash or view routes
    const namedViews: PublicNav[] = ['home', 'about', 'citizen-guide', 'officers', 'contact', 'login', 'register', 'verify-email', 'forgot-password', 'reset-password'];
    if (namedViews.includes(hashName as PublicNav)) {
      const target = PUBLIC_NAV_PATHS[hashName as PublicNav];
      if (location.pathname !== target) {
        navigate(target, { replace: true });
      }
      return;
    }

    if (viewParam && namedViews.includes(viewParam as PublicNav)) {
      const target = PUBLIC_NAV_PATHS[viewParam as PublicNav];
      if (location.pathname !== target) {
        navigate(target, { replace: true });
      }
      return;
    }

    if (params.get('verified') === 'true' && location.pathname !== '/login') {
      navigate('/login', { replace: true });
    }
  }, [location.pathname, location.search, location.hash, navigate]);

  const [loginRole, setLoginRole] = useState<UserRole>('CITIZEN');
  const [loginEmail, setLoginEmail] = useState<string>('');
  const [loginNotice, setLoginNotice] = useState<string | undefined>(undefined);
  const [verifiedRegistration, setVerifiedRegistration] = useState<{ email: string; token: string } | null>(null);
  const [loginVerifiedBanner, setLoginVerifiedBanner] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      return params.get('verified') === 'true' || params.get('status') === 'success';
    }
    return false;
  });

  // Role-specific Tab states (persisted per role in sessionStorage for refresh continuity)
  const CITIZEN_TABS: CitizenTab[] = ['dashboard', 'lodge', 'my-grievances', 'track', 'feedback'];
  const OFFICER_TABS: OfficerTab[] = ['dashboard', 'assigned', 'profile'];
  const ADMIN_TABS: AdminTab[] = [
    'dashboard',
    'officers',
    'departments',
    'categories',
    'grievances',
    'reports',
    'feedback-review',
    'sla',
    'contact-messages'
  ];

  const [citizenTab, setCitizenTabState] = useState<CitizenTab>(() => {
    try {
      const saved = sessionStorage.getItem('scgp_citizen_tab') as CitizenTab | null;
      return saved && CITIZEN_TABS.includes(saved) ? saved : 'dashboard';
    } catch {
      return 'dashboard';
    }
  });
  const setCitizenTab = (tab: CitizenTab) => {
    setCitizenTabState(tab);
    try {
      sessionStorage.setItem('scgp_citizen_tab', tab);
    } catch {}
  };
  const [selectedCitizenGrievanceId, setSelectedCitizenGrievanceId] = useState<string | undefined>(undefined);

  const [officerTab, setOfficerTabState] = useState<OfficerTab>(() => {
    try {
      const saved = sessionStorage.getItem('scgp_officer_tab') as OfficerTab | null;
      return saved && OFFICER_TABS.includes(saved) ? saved : 'dashboard';
    } catch {
      return 'dashboard';
    }
  });
  const setOfficerTab = (tab: OfficerTab) => {
    setOfficerTabState(tab);
    try {
      sessionStorage.setItem('scgp_officer_tab', tab);
    } catch {}
  };

  const [adminTab, setAdminTabState] = useState<AdminTab>(() => {
    try {
      const saved = sessionStorage.getItem('scgp_admin_tab') as AdminTab | null;
      return saved && ADMIN_TABS.includes(saved) ? saved : 'dashboard';
    } catch {
      return 'dashboard';
    }
  });
  const setAdminTab = (tab: AdminTab) => {
    setAdminTabState(tab);
    try {
      sessionStorage.setItem('scgp_admin_tab', tab);
    } catch {}
  };
  const [selectedAdminGrievanceId, setSelectedAdminGrievanceId] = useState<string | undefined>(undefined);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-900 text-slate-500 dark:text-slate-400 text-sm">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin" />
          <p className="font-medium text-slate-700 dark:text-slate-300">{t('connectingToPortal', 'Connecting to Smart Citizen Grievance Portal...')}</p>
        </div>
      </div>
    );
  }

  // Keep /reset-password and active password recovery sessions accessible without dashboard/login redirects
  const isResetRouteActive = location.pathname === '/reset-password' || isPasswordRecovery;

  // 1. CITIZEN ROLE
  if (!isResetRouteActive && isAuthenticated && user?.role === 'CITIZEN') {
    return (
      <CitizenLayout currentTab={citizenTab} onNavigate={setCitizenTab}>
        {citizenTab === 'dashboard' && (
          <CitizenDashboard
            onNavigate={setCitizenTab}
            onSelectGrievance={(id) => {
              setSelectedCitizenGrievanceId(id);
              setCitizenTab('my-grievances');
            }}
          />
        )}
        {citizenTab === 'lodge' && (
          <LodgeGrievancePage
            onNavigate={setCitizenTab}
            onSelectGrievance={(id) => {
              setSelectedCitizenGrievanceId(id);
              setCitizenTab('my-grievances');
            }}
          />
        )}
        {citizenTab === 'my-grievances' && (
          <MyGrievancesPage
            onNavigate={setCitizenTab}
            initialSelectedId={selectedCitizenGrievanceId}
          />
        )}
        {citizenTab === 'track' && <CitizenTrackPage />}
        {citizenTab === 'feedback' && <CitizenFeedbackPage />}
      </CitizenLayout>
    );
  }

  // 2. OFFICER ROLE
  if (!isResetRouteActive && isAuthenticated && user?.role === 'OFFICER') {
    return (
      <OfficerLayout currentTab={officerTab} onNavigate={setOfficerTab}>
        {officerTab === 'dashboard' && (
          <OfficerDashboard onNavigate={setOfficerTab} />
        )}
        {officerTab === 'assigned' && (
          <OfficerGrievancesPage />
        )}
        {officerTab === 'profile' && (
          <OfficerProfilePage />
        )}
      </OfficerLayout>
    );
  }

  // 3. ADMIN ROLE
  if (!isResetRouteActive && isAuthenticated && user?.role === 'ADMIN') {
    return (
      <AdminLayout currentTab={adminTab} onNavigate={setAdminTab}>
        {adminTab === 'dashboard' && (
          <AdminDashboard
            onNavigate={setAdminTab}
            onSelectGrievance={(id) => {
              setSelectedAdminGrievanceId(id);
              setAdminTab('grievances');
            }}
          />
        )}
        {adminTab === 'grievances' && (
          <AdminGrievancesPage
            initialSelectedId={selectedAdminGrievanceId}
          />
        )}
        {adminTab === 'officers' && <AdminOfficersPage />}
        {adminTab === 'departments' && <AdminDepartmentsPage />}
        {adminTab === 'categories' && <AdminCategoriesPage />}
        {adminTab === 'reports' && <AdminReportsPage />}
        {adminTab === 'feedback-review' && (
          <AdminFeedbackReviewPage
            onSelectGrievance={(id) => {
              setSelectedAdminGrievanceId(id);
              setAdminTab('grievances');
            }}
          />
        )}
        {adminTab === 'contact-messages' && <AdminContactMessagesPage />}
        {adminTab === 'sla' && <AdminCategoriesPage />}
      </AdminLayout>
    );
  }

  const headerTab: 'home' | 'about' | 'citizen-guide' | 'contact' =
    location.pathname === '/about'
      ? 'about'
      : location.pathname === '/citizen-guide'
      ? 'citizen-guide'
      : location.pathname === '/contact'
      ? 'contact'
      : 'home';

  const handleResetToLogin = (email?: string, notice?: string) => {
    clearRecoveryEventState();
    setIsPasswordRecovery(false);
    setLoginVerifiedBanner(false);
    if (email) setLoginEmail(email);
    setLoginNotice(notice);
    navigate('/login');
  };

  // 4. PUBLIC PORTAL (React Router routes)
  return (
    <div className="min-h-screen flex flex-col bg-[#eef4fb] dark:bg-[#0b1220] text-slate-900 dark:text-slate-100 font-sans selection:bg-navy-800 selection:text-white transition-colors duration-150">
      <PublicHeader
        currentTab={headerTab}
        onNavigate={(tab) => navigatePublic(tab)}
        onOpenLogin={() => {
          setLoginNotice(undefined);
          navigatePublic('login');
        }}
        onOpenRegister={() => {
          setVerifiedRegistration(null);
          navigatePublic('register');
        }}
      />

      <main id="main-content" className="flex-1">
        <Routes>
          <Route
            path="/"
            element={
              <HomePage
                onNavigate={(tab) => navigatePublic(tab)}
                onOpenLogin={() => {
                  setLoginNotice(undefined);
                  navigatePublic('login');
                }}
                onOpenRegister={() => {
                  setVerifiedRegistration(null);
                  setVerifyToken(undefined);
                  navigatePublic('register');
                }}
              />
            }
          />
          <Route path="/about" element={<AboutPage />} />
          <Route
            path="/citizen-guide"
            element={
              <CitizenGuidePage
                onOpenLodge={() => {
                  setLoginNotice(undefined);
                  setCitizenTab('lodge');
                  navigatePublic('login');
                }}
              />
            }
          />
          <Route
            path="/officers"
            element={<OfficersPage onBackToHome={() => navigatePublic('home')} />}
          />
          <Route path="/contact" element={<ContactPage />} />
          <Route
            path="/verify-email"
            element={
              <VerifyEmailPage
                token={verifyToken}
                onNavigateToRegister={(email, token) => {
                  setVerifiedRegistration({ email, token });
                  navigatePublic('register');
                }}
                onNavigateToLogin={(email, verified) => {
                  if (email) setLoginEmail(email);
                  if (verified) setLoginVerifiedBanner(true);
                  navigatePublic('login');
                }}
              />
            }
          />
          <Route
            path="/forgot-password"
            element={
              <ForgotPasswordPage
                onNavigateToLogin={(email, notice) => {
                  if (email) setLoginEmail(email);
                  setLoginNotice(notice);
                  navigatePublic('login');
                }}
              />
            }
          />
          <Route
            path="/reset-password"
            element={
              <ResetPasswordPage
                onNavigateToLogin={handleResetToLogin}
                onRequestNewLink={() => {
                  clearRecoveryEventState();
                  setIsPasswordRecovery(false);
                  navigatePublic('forgot-password');
                }}
              />
            }
          />
          <Route
            path="/login"
            element={
              <LoginPage
                initialRole={loginRole}
                prefilledEmail={loginEmail}
                verifiedBanner={loginVerifiedBanner}
                initialNotice={loginNotice}
                onNavigateToRegister={() => {
                  setVerifiedRegistration(null);
                  setVerifyToken(undefined);
                  setLoginNotice(undefined);
                  navigatePublic('register');
                }}
                onNavigateToForgotPassword={(email) => {
                  if (email) setLoginEmail(email);
                  setLoginNotice(undefined);
                  navigatePublic('forgot-password');
                }}
                onSuccess={() => {
                  // Context will automatically update state and trigger role view
                }}
              />
            }
          />
          <Route
            path="/register"
            element={
              <RegisterPage
                initialToken={verifiedRegistration?.token}
                initialVerifiedEmail={verifiedRegistration?.email}
                onNavigateToLogin={(email) => {
                  if (email) {
                    setLoginEmail(email);
                    setLoginRole('CITIZEN');
                    setLoginVerifiedBanner(true);
                  }
                  setLoginNotice(undefined);
                  navigatePublic('login');
                }}
                onSuccess={() => {
                  navigatePublic('login');
                }}
              />
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      <PublicFooter
        onNavigate={(tab) => navigatePublic(tab)}
        onOpenTrack={() => navigatePublic('home')}
        onOpenLogin={() => {
          setLoginNotice(undefined);
          navigatePublic('login');
        }}
        onOpenRegister={() => {
          setVerifiedRegistration(null);
          setVerifyToken(undefined);
          navigatePublic('register');
        }}
      />
    </div>
  );
};

const GmpQuotaBanner: React.FC = () => {
  const [isQuotaExceeded, setIsQuotaExceeded] = useState(false);

  useEffect(() => {
    const handleQuota = () => setIsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuota);
  }, []);

  if (!isQuotaExceeded) return null;

  return (
    <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-xs">
      <span>
        Google Maps Platform quota reached. If you are the app owner, visit{' '}
        <a
          href="https://developers.google.com/maps/documentation/javascript/error-messages#over-quota-error"
          target="_blank"
          rel="noopener noreferrer"
          className="underline font-semibold text-amber-950 hover:text-amber-800"
        >
          maps developer site
        </a>{' '}
        for instructions to update your account.
      </span>
    </div>
  );
};

export default function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <LanguageProvider>
          <AuthProvider>
            <GmpQuotaBanner />
            <MainContent />
            <GlobalChatbot />
          </AuthProvider>
        </LanguageProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}

