import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { LanguageProvider, useLanguage } from './context/LanguageContext.tsx';
import { ThemeProvider } from './context/ThemeContext.tsx';
import type { UserRole } from './types.ts';

// Public Views & Layouts
import { PublicHeader } from './components/layout/PublicHeader.tsx';
import { PublicFooter } from './components/layout/PublicFooter.tsx';
import { HomePage } from './views/public/HomePage.tsx';
import { AboutPage } from './views/public/AboutPage.tsx';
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

type PublicNav = 'home' | 'about' | 'contact' | 'login' | 'register' | 'verify-email' | 'forgot-password' | 'reset-password';

const MainContent: React.FC = () => {
  const { user, isAuthenticated, isLoading } = useAuth();
  const { t } = useLanguage();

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

  // Public routing state
  const [publicView, setPublicView] = useState<PublicNav>(() => {
    if (typeof window !== 'undefined') {
      const rawHash = window.location.hash;
      const hash = rawHash.replace('#', '');
      const params = new URLSearchParams(window.location.search);
      const action = params.get('action');
      const viewParam = params.get('view');

      // 1. Password reset callback from Supabase email link or direct navigation
      if (
        action === 'reset-password' ||
        viewParam === 'reset-password' ||
        hash === 'reset-password' ||
        rawHash.includes('type=recovery')
      ) {
        return 'reset-password';
      }

      // 2. Forgot password page navigation
      if (
        action === 'forgot-password' ||
        viewParam === 'forgot-password' ||
        hash === 'forgot-password'
      ) {
        return 'forgot-password';
      }

      // 3. Named hash routes
      if (['home', 'about', 'contact', 'login', 'register', 'verify-email', 'forgot-password', 'reset-password'].includes(hash)) {
        return hash as PublicNav;
      }

      if (viewParam && ['home', 'about', 'contact', 'login', 'register', 'verify-email', 'forgot-password', 'reset-password'].includes(viewParam)) {
        return viewParam as PublicNav;
      }

      // 4. Email verification callback
      if (
        action === 'verify-email' || 
        params.get('token') || 
        (rawHash && (
          rawHash.includes('type=signup') || 
          rawHash.includes('access_token') || 
          rawHash.includes('error=') ||
          rawHash.includes('error_code=')
        ))
      ) {
        return 'verify-email';
      }

      if (params.get('verified') === 'true') {
        return 'login';
      }
    }
    return 'home';
  });

  const navigatePublic = (view: PublicNav) => {
    setPublicView(view);
    if (typeof window !== 'undefined') {
      window.location.hash = view;
    }
  };

  useEffect(() => {
    const handleHash = () => {
      const rawHash = window.location.hash;
      const hash = rawHash.replace('#', '');
      if (rawHash.includes('type=recovery')) {
        setPublicView('reset-password');
        return;
      }
      if (['home', 'about', 'contact', 'login', 'register', 'verify-email', 'forgot-password', 'reset-password'].includes(hash)) {
        setPublicView(hash as PublicNav);
      }
    };
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, []);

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

  // Role-specific Tab states
  const [citizenTab, setCitizenTab] = useState<CitizenTab>('dashboard');
  const [selectedCitizenGrievanceId, setSelectedCitizenGrievanceId] = useState<string | undefined>(undefined);

  const [officerTab, setOfficerTab] = useState<OfficerTab>('dashboard');

  const [adminTab, setAdminTab] = useState<AdminTab>('dashboard');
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

  // 1. CITIZEN ROLE
  if (isAuthenticated && user?.role === 'CITIZEN') {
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
  if (isAuthenticated && user?.role === 'OFFICER') {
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
  if (isAuthenticated && user?.role === 'ADMIN') {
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

  // 4. PUBLIC PORTAL (When not logged in)
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-sans selection:bg-blue-600 selection:text-white transition-colors duration-150">
      <PublicHeader
        currentTab={publicView === 'about' || publicView === 'contact' ? publicView : 'home'}
        onNavigate={(tab) => navigatePublic(tab)}
        onOpenLogin={() => {
          navigatePublic('login');
        }}
        onOpenRegister={() => {
          setVerifiedRegistration(null);
          navigatePublic('register');
        }}
      />

      <main className="flex-1">
        {publicView === 'home' && (
          <HomePage
            onOpenLogin={() => {
              navigatePublic('login');
            }}
            onOpenRegister={() => {
              setVerifiedRegistration(null);
              setVerifyToken(undefined);
              navigatePublic('register');
            }}
          />
        )}

        {publicView === 'about' && <AboutPage />}

        {publicView === 'contact' && <ContactPage />}

        {publicView === 'verify-email' && (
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
        )}

        {publicView === 'forgot-password' && (
          <ForgotPasswordPage
            onNavigateToLogin={(email, notice) => {
              if (email) setLoginEmail(email);
              if (notice) setLoginNotice(notice);
              navigatePublic('login');
            }}
          />
        )}

        {publicView === 'reset-password' && (
          <ResetPasswordPage
            onNavigateToLogin={(email, notice) => {
              if (email) setLoginEmail(email);
              if (notice) setLoginNotice(notice);
              navigatePublic('login');
            }}
            onRequestNewLink={() => {
              navigatePublic('forgot-password');
            }}
          />
        )}

        {publicView === 'login' && (
          <LoginPage
            initialRole={loginRole}
            prefilledEmail={loginEmail}
            verifiedBanner={loginVerifiedBanner}
            initialNotice={loginNotice}
            onNavigateToRegister={() => {
              setVerifiedRegistration(null);
              setVerifyToken(undefined);
              navigatePublic('register');
            }}
            onNavigateToForgotPassword={(email) => {
              if (email) setLoginEmail(email);
              navigatePublic('forgot-password');
            }}
            onSuccess={() => {
              // Context will automatically update state and trigger role view
            }}
          />
        )}

        {publicView === 'register' && (
          <RegisterPage
            initialToken={verifiedRegistration?.token}
            initialVerifiedEmail={verifiedRegistration?.email}
            onNavigateToLogin={(email) => {
              if (email) {
                setLoginEmail(email);
                setLoginRole('CITIZEN');
                setLoginVerifiedBanner(true);
              }
              navigatePublic('login');
            }}
            onSuccess={() => {
              navigatePublic('login');
            }}
          />
        )}
      </main>

      <PublicFooter
        onNavigate={(tab) => navigatePublic(tab)}
        onOpenTrack={() => navigatePublic('home')}
        onOpenLogin={() => {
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
          href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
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
    <ThemeProvider>
      <LanguageProvider>
        <AuthProvider>
          <GmpQuotaBanner />
          <MainContent />
          <GlobalChatbot />
        </AuthProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}
