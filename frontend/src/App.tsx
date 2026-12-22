import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { PreferencesProvider } from './contexts/PreferencesContext';
import ProtectedRoute from './components/ProtectedRoute';
import AppLayout from './components/AppLayout';
import AccessibilityOnboarding from './components/AccessibilityOnboarding';
import PremiumGuard from './components/PremiumGuard';
import BlockedGuard from './components/BlockedGuard';
import { routeImporters } from './utils/routePrefetch';
import ConsentBanner from './components/ConsentBanner';
import { initAnalytics, trackPageView } from './utils/analytics';

// Páginas públicas
const Landing = lazy(routeImporters.landing);
const Login = lazy(routeImporters.login);
const Register = lazy(routeImporters.register);
const ForgotPassword = lazy(routeImporters.forgotPassword);
const ResetPassword = lazy(routeImporters.resetPassword);

// Páginas do app — cada uma vira um chunk separado
const Dashboard = lazy(routeImporters.dashboard);
const Planner = lazy(routeImporters.planner);
const Flashcards = lazy(routeImporters.flashcards);
const Schedule = lazy(routeImporters.schedule);
const Analytics = lazy(routeImporters.analytics);
const Settings = lazy(routeImporters.settings);
const Upgrade = lazy(routeImporters.upgrade);
const PaymentSuccess = lazy(routeImporters.paymentSuccess);
const JarvisPage = lazy(routeImporters.jarvis);
const MindMapPage = lazy(routeImporters.mindmap);
const QuestionBankPage = lazy(routeImporters.questionBank);
const ReminderSessionPage = lazy(routeImporters.reminders);
const PomodoroPage = lazy(routeImporters.pomodoro);
const Blocked = lazy(routeImporters.blocked);
const ManualsPage = lazy(routeImporters.manuals);
const PdfLibraryPage = lazy(routeImporters.pdfLibrary);
const StudySummariesPage = lazy(routeImporters.studySummaries);
const CoursesPage = lazy(routeImporters.courses);
const CommunityPage = lazy(routeImporters.community);
const HowToStudyPage = lazy(routeImporters.howToStudy);
const NotesPage = lazy(routeImporters.notes);
const LessonsPage = lazy(routeImporters.lessons);
const StoriesPage = lazy(routeImporters.stories);
const GoalsManagerPage = lazy(routeImporters.goalsManager);
const PublicDecksPage = lazy(routeImporters.publicDecks);
const MockExamsPage = lazy(routeImporters.mockExams);
const LeaderboardsPage = lazy(routeImporters.leaderboards);
const AchievementsPage = lazy(routeImporters.achievements);
const CourseLandingPage = lazy(() => import('./pages/app/CourseLanding'));
const CoursePlayerPage = lazy(() => import('./pages/app/CoursePlayer'));
const CertificatesPage = lazy(() => import('./pages/app/Certificates'));
const AdminPricingPage = lazy(() => import('./pages/app/AdminPricing'));
const AdminStatsPage = lazy(() => import('./pages/app/AdminStats'));
const AdminSuggestionsPage = lazy(() => import('./pages/app/AdminSuggestions'));
const SupportPage = lazy(routeImporters.support);
const TermsPage = lazy(() => import('./pages/Legal').then(m => ({ default: m.TermsPage })));
const PrivacyPage = lazy(() => import('./pages/Legal').then(m => ({ default: m.PrivacyPage })));
const GratisPage = lazy(routeImporters.gratis);

// Fallback mínimo durante carregamento do chunk
function PageLoader() {
  return (
    <div className="flex items-center justify-center min-h-[200px]" role="status" aria-live="polite" aria-label="Carregando página">
      <div className="w-5 h-5 rounded-full border-2 border-primary-500 border-t-transparent animate-spin" />
    </div>
  );
}

// Envia page_view ao Google Analytics a cada navegação da SPA (após consentimento).
function AnalyticsTracker() {
  const location = useLocation();
  useEffect(() => {
    initAnalytics();
    trackPageView(location.pathname + location.search);
  }, [location.pathname, location.search]);
  return null;
}


// Título, canonical e indexação por rota pública (a SPA serve o mesmo index.html).
const DEFAULT_DESCRIPTION =
  'Monte seu cronograma de estudos com IA, revisões no dia certo e flashcards. Teste 7 dias grátis, sem cartão; depois, R$ 19,90/mês.';
const PUBLIC_SEO: Record<string, { title: string; canonical: string; description?: string }> = {
  '/': { title: 'Ordex Estudos — plano de estudos inteligente com IA', canonical: 'https://www.ordexestudos.com/' },
  '/gratis': {
    title: 'Plano de Estudos de 7 Dias grátis | Ordex Estudos',
    canonical: 'https://www.ordexestudos.com/gratis',
    description:
      'Baixe grátis o Plano de Estudos de 7 Dias e monte sua semana em 15 minutos, mesmo com só 2h/dia: grade pronta, revisão em 24h/7d/30d e checklist diário.',
  },
  '/suporte': { title: 'Suporte e sugestões | Ordex Estudos', canonical: 'https://www.ordexestudos.com/suporte' },
  '/termos': { title: 'Termos de Uso | Ordex Estudos', canonical: 'https://www.ordexestudos.com/termos' },
  '/privacidade': { title: 'Política de Privacidade | Ordex Estudos', canonical: 'https://www.ordexestudos.com/privacidade' },
};

function setMetaContent(selector: string, create: () => HTMLMetaElement, content: string) {
  let meta = document.head.querySelector<HTMLMetaElement>(selector);
  if (!meta) {
    meta = create();
    document.head.appendChild(meta);
  }
  meta.content = content;
}

function SeoMeta() {
  const location = useLocation();
  useEffect(() => {
    const seo = PUBLIC_SEO[location.pathname];
    document.title = seo ? seo.title : 'Ordex Estudos';
    const description = seo?.description || DEFAULT_DESCRIPTION;
    setMetaContent('meta[name="description"]', () => {
      const meta = document.createElement('meta');
      meta.name = 'description';
      return meta;
    }, description);
    setMetaContent('meta[property="og:title"]', () => {
      const meta = document.createElement('meta');
      meta.setAttribute('property', 'og:title');
      return meta;
    }, document.title);
    setMetaContent('meta[property="og:description"]', () => {
      const meta = document.createElement('meta');
      meta.setAttribute('property', 'og:description');
      return meta;
    }, description);
    if (seo) {
      setMetaContent('meta[property="og:url"]', () => {
        const meta = document.createElement('meta');
        meta.setAttribute('property', 'og:url');
        return meta;
      }, seo.canonical);
    }
    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (seo) {
      if (!canonical) {
        canonical = document.createElement('link');
        canonical.rel = 'canonical';
        document.head.appendChild(canonical);
      }
      canonical.href = seo.canonical;
    } else if (canonical) {
      canonical.remove();
    }
    let robots = document.head.querySelector<HTMLMetaElement>('meta[name="robots"]');
    const noindex = !seo;
    if (noindex) {
      if (!robots) {
        robots = document.createElement('meta');
        robots.name = 'robots';
        document.head.appendChild(robots);
      }
      robots.content = 'noindex, nofollow';
    } else if (robots) {
      robots.remove();
    }
  }, [location.pathname]);
  return null;
}

export default function App() {
  return (
    <PreferencesProvider>
      <AuthProvider>
        <BrowserRouter>
          <AnalyticsTracker />
          <SeoMeta />
          <ConsentBanner />
          <Suspense fallback={<PageLoader />}>
          <Routes>
          {/* Public routes */}
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/gratis" element={<GratisPage />} />
          <Route path="/suporte" element={<SupportPage />} />
          <Route path="/termos" element={<TermsPage />} />
          <Route path="/privacidade" element={<PrivacyPage />} />
          <Route path="/reset-password" element={<ResetPassword />} />

          {/* Blocked access page */}
          <Route
            path="/app/blocked"
            element={
              <ProtectedRoute>
                <Blocked />
              </ProtectedRoute>
            }
          />

          {/* Protected app routes */}
          <Route path="/app" element={<Navigate to="/app/dashboard" replace />} />
          <Route
            path="/app/dashboard"
            element={
              <ProtectedRoute>
                <BlockedGuard>
                  <AppLayout>
                    <Dashboard />
                  </AppLayout>
                </BlockedGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/upgrade"
            element={
              <ProtectedRoute>
                <AppLayout>
                  <Upgrade />
                </AppLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/payment-success"
            element={
              <ProtectedRoute>
                <AppLayout>
                  <PaymentSuccess />
                </AppLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/planner"
            element={
              <ProtectedRoute>
                <BlockedGuard>
                  <AppLayout>
                    <PremiumGuard feature="Planner Kanban">
                      <Planner />
                    </PremiumGuard>
                  </AppLayout>
                </BlockedGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/flashcards"
            element={
              <ProtectedRoute>
                <BlockedGuard>
                  <AppLayout>
                    <PremiumGuard feature="Flashcards com revisão espaçada">
                      <Flashcards />
                    </PremiumGuard>
                  </AppLayout>
                </BlockedGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/schedule"
            element={
              <ProtectedRoute>
                <BlockedGuard>
                  <AppLayout>
                    <PremiumGuard feature="Cronograma automático">
                      <Schedule />
                    </PremiumGuard>
                  </AppLayout>
                </BlockedGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/analytics"
            element={
              <ProtectedRoute>
                <BlockedGuard>
                  <AppLayout>
                    <PremiumGuard feature="Análises e estatísticas">
                      <Analytics />
                    </PremiumGuard>
                  </AppLayout>
                </BlockedGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/jarvis"
            element={
              <ProtectedRoute>
                <BlockedGuard>
                  <AppLayout>
                    <PremiumGuard feature="Tigas IA">
                      <JarvisPage />
                    </PremiumGuard>
                  </AppLayout>
                </BlockedGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/mindmap"
            element={
              <ProtectedRoute>
                <BlockedGuard>
                  <AppLayout>
                    <PremiumGuard feature="Mapa Mental">
                      <MindMapPage />
                    </PremiumGuard>
                  </AppLayout>
                </BlockedGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/reminders"
            element={
              <ProtectedRoute>
                <BlockedGuard>
                  <AppLayout>
                    <ReminderSessionPage />
                  </AppLayout>
                </BlockedGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/pomodoro"
            element={
              <ProtectedRoute>
                <BlockedGuard>
                  <AppLayout>
                    <PomodoroPage />
                  </AppLayout>
                </BlockedGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/settings"
            element={
              <ProtectedRoute>
                <BlockedGuard>
                  <AppLayout>
                    <Settings />
                  </AppLayout>
                </BlockedGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/question-bank"
            element={
              <ProtectedRoute>
                <BlockedGuard>
                  <AppLayout>
                    <PremiumGuard feature="Banco de Questões">
                      <QuestionBankPage />
                    </PremiumGuard>
                  </AppLayout>
                </BlockedGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/pdf-library"
            element={
              <ProtectedRoute>
                <BlockedGuard>
                  <AppLayout>
                    <PremiumGuard feature="Biblioteca de PDFs">
                      <PdfLibraryPage />
                    </PremiumGuard>
                  </AppLayout>
                </BlockedGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/summaries"
            element={
              <ProtectedRoute>
                <BlockedGuard>
                  <AppLayout>
                    <PremiumGuard feature="Biblioteca de Resumos">
                      <StudySummariesPage />
                    </PremiumGuard>
                  </AppLayout>
                </BlockedGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/manuals"
            element={
              <ProtectedRoute>
                <BlockedGuard>
                  <AppLayout>
                    <ManualsPage />
                  </AppLayout>
                </BlockedGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/courses"
            element={
              <ProtectedRoute>
                <BlockedGuard>
                  <AppLayout>
                    <CoursesPage />
                  </AppLayout>
                </BlockedGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/how-to-study"
            element={
              <ProtectedRoute>
                <BlockedGuard>
                  <AppLayout>
                    <HowToStudyPage />
                  </AppLayout>
                </BlockedGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/community"
            element={
              <ProtectedRoute>
                <BlockedGuard>
                  <AppLayout>
                    <CommunityPage />
                  </AppLayout>
                </BlockedGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/notes"
            element={
              <ProtectedRoute>
                <BlockedGuard>
                  <AppLayout>
                    <NotesPage />
                  </AppLayout>
                </BlockedGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/lessons"
            element={
              <ProtectedRoute>
                <BlockedGuard>
                  <AppLayout>
                    <LessonsPage />
                  </AppLayout>
                </BlockedGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/stories"
            element={
              <ProtectedRoute>
                <BlockedGuard>
                  <AppLayout>
                    <StoriesPage />
                  </AppLayout>
                </BlockedGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/goals"
            element={
              <ProtectedRoute>
                <BlockedGuard>
                  <AppLayout>
                    <GoalsManagerPage />
                  </AppLayout>
                </BlockedGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/public-decks"
            element={
              <ProtectedRoute>
                <BlockedGuard>
                  <AppLayout>
                    <PublicDecksPage />
                  </AppLayout>
                </BlockedGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/mock-exams"
            element={
              <ProtectedRoute>
                <BlockedGuard>
                  <AppLayout>
                    <MockExamsPage />
                  </AppLayout>
                </BlockedGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/leaderboards"
            element={
              <ProtectedRoute>
                <BlockedGuard>
                  <AppLayout>
                    <LeaderboardsPage />
                  </AppLayout>
                </BlockedGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/achievements"
            element={
              <ProtectedRoute>
                <BlockedGuard>
                  <AppLayout>
                    <AchievementsPage />
                  </AppLayout>
                </BlockedGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/courses/:id"
            element={
              <ProtectedRoute>
                <BlockedGuard>
                  <AppLayout>
                    <CourseLandingPage />
                  </AppLayout>
                </BlockedGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/course-player"
            element={
              <ProtectedRoute>
                <BlockedGuard>
                  <AppLayout>
                    <CoursePlayerPage />
                  </AppLayout>
                </BlockedGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/certificates"
            element={
              <ProtectedRoute>
                <BlockedGuard>
                  <AppLayout>
                    <CertificatesPage />
                  </AppLayout>
                </BlockedGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/admin/pricing"
            element={
              <ProtectedRoute>
                <AppLayout>
                  <AdminPricingPage />
                </AppLayout>
              </ProtectedRoute>
            }
          />


          <Route
            path="/app/admin/estatisticas"
            element={
              <ProtectedRoute>
                <AppLayout>
                  <AdminStatsPage />
                </AppLayout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/app/admin/sugestoes"
            element={
              <ProtectedRoute>
                <AppLayout>
                  <AdminSuggestionsPage />
                </AppLayout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/app/support"
            element={
              <ProtectedRoute>
                <AppLayout>
                  <SupportPage />
                </AppLayout>
              </ProtectedRoute>
            }
          />

          {/* Catch-all */}
          <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </Suspense>
          <AccessibilityOnboarding />
        </BrowserRouter>
      </AuthProvider>
    </PreferencesProvider>
  );
}
