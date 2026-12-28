import { MediaPage } from '@/pages/public/MediaPage';
import { lazy, Suspense, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';

import { LoadingScreen } from '@/components/common/LoadingScreen';
import { Preloader } from '@/components/Preloader';

import { AuthProvider } from '@/contexts/AuthProvider';
import { CongregationProvider } from '@/contexts/CongregationProvider';
import { CurrentUserProvider } from '@/contexts/CurrentUserProvider';
import { MemberProvider } from '@/contexts/MemberProvider';
import { ToastProvider } from '@/contexts/ToastProvider';

import { PublicLayout } from '@/layouts/PublicLayout';

import { MemberProtectedRoute } from '@/routes/MemberProtectedRoute';
import { PermissionRoute } from '@/routes/PermissionRoute';
import { ProtectedRoute } from '@/routes/ProtectedRoute';






import { AgendaPage } from '@/pages/public/AgendaPage';
import { ChurchPage } from '@/pages/public/ChurchPage';
import { CongregationsPage } from '@/pages/public/CongregationsPage';
import { ContactPage } from '@/pages/public/ContactPage';
import { HomePage } from '@/pages/public/HomePage';
import { AppDownloadPage } from '@/pages/public/AppDownloadPage';
import { MissionsPage } from '@/pages/public/MissionsPage';
import { PublicRegistrationPage } from '@/pages/public/PublicRegistrationPage';
import { PublicVisitorRegistrationPage } from '@/pages/public/PublicVisitorRegistrationPage';
import { PRIVATE_MEMBER_REGISTRATION_PATH } from '@/lib/publicRegistration';
import { APP_DOWNLOAD_PATH, ROUTER_BASENAME } from '@/lib/appPaths';
// O Portal do Membro e o painel são baixados só quando a pessoa entra neles.
import {
  AdminLayout,
  AdminLeadershipClass,
  AreaPreloader,
  DashboardIndex,
  LeadershipClass,
  LeadershipDepartment,
  LeadershipDiaconato,
  LeadershipHub,
  LeadershipMinistry,
  LoginPage,
  MemberActivationPage,
  MemberLayout,
  MemberLoginPage,
  MemberPortalPage,
} from '@/routes/lazyRoutes';
import { StandaloneScopeGuard } from '@/routes/StandaloneScopeGuard';
import { ScrollToTop } from '@/routes/ScrollToTop';
import { StorageNotice } from '@/components/legal/StorageNotice';
import { AppUpdateWatcher } from '@/components/pwa/AppUpdateWatcher';
import { PrivacyPolicyPage } from '@/pages/public/legal/PrivacyPolicyPage';
import { TermsOfUsePage } from '@/pages/public/legal/TermsOfUsePage';

/* ============================================================
   LAZY LOADING
============================================================ */

const PessoasPage = lazy(() =>
  import('@/pages/dashboard/pessoas/PessoasPage').then((module) => ({
    default: module.PessoasPage,
  }))
);

const PessoaFormPage = lazy(() =>
  import('@/pages/dashboard/pessoas/PessoaFormPage').then((module) => ({
    default: module.PessoaFormPage,
  }))
);

const PessoaDetailPage = lazy(() =>
  import('@/pages/dashboard/pessoas/PessoaDetailPage').then((module) => ({
    default: module.PessoaDetailPage,
  }))
);

const VisitorsPage = lazy(() =>
  import('@/pages/dashboard/pessoas/VisitorsPage').then((module) => ({
    default: module.VisitorsPage,
  }))
);

const FamiliasPage = lazy(() =>
  import('@/pages/dashboard/familias/FamiliasPage').then((module) => ({
    default: module.FamiliasPage,
  }))
);

const FamiliaFormPage = lazy(() =>
  import('@/pages/dashboard/familias/FamiliaFormPage').then((module) => ({
    default: module.FamiliaFormPage,
  }))
);

const FamiliaDetailPage = lazy(() =>
  import('@/pages/dashboard/familias/FamiliaDetailPage').then((module) => ({
    default: module.FamiliaDetailPage,
  }))
);

const FinancePage = lazy(() =>
  import('@/pages/dashboard/financeiro/FinancePage').then((module) => ({
    default: module.FinancePage,
  }))
);

const FinancialEntryFormPage = lazy(() =>
  import('@/pages/dashboard/financeiro/FinancialEntryFormPage').then(
    (module) => ({
      default: module.FinancialEntryFormPage,
    })
  )
);

const FinancialReportsPage = lazy(() =>
  import('@/pages/dashboard/financeiro/FinancialReportsPage').then(
    (module) => ({
      default: module.FinancialReportsPage,
    })
  )
);

const DepartmentsPage = lazy(() =>
  import('@/pages/dashboard/departamentos/DepartmentsPage').then((module) => ({
    default: module.DepartmentsPage,
  }))
);

const DepartmentFormPage = lazy(() =>
  import('@/pages/dashboard/departamentos/DepartmentFormPage').then(
    (module) => ({
      default: module.DepartmentFormPage,
    })
  )
);

const DepartmentDetailPage = lazy(() =>
  import('@/pages/dashboard/departamentos/DepartmentDetailPage').then(
    (module) => ({
      default: module.DepartmentDetailPage,
    })
  )
);

const GroupsPage = lazy(() =>
  import('@/pages/dashboard/grupos/GroupsPage').then((module) => ({
    default: module.GroupsPage,
  }))
);

const GroupFormPage = lazy(() =>
  import('@/pages/dashboard/grupos/GroupFormPage').then((module) => ({
    default: module.GroupFormPage,
  }))
);

const GroupDetailPage = lazy(() =>
  import('@/pages/dashboard/grupos/GroupDetailPage').then((module) => ({
    default: module.GroupDetailPage,
  }))
);

const DiaconatoPage = lazy(() => import('@/pages/dashboard/diaconato/DiaconatoPage').then(module => ({ default: module.DiaconatoPage })));
const StoreAdminPage = lazy(() => import('@/pages/dashboard/loja/StoreAdminPage').then(module => ({ default: module.StoreAdminPage })));
const MagazineOrdersPage = lazy(() => import('@/pages/dashboard/ensino/MagazineOrdersPage').then(module => ({ default: module.MagazineOrdersPage })));
const StoreMagazinesPage = lazy(() => import('@/pages/dashboard/loja/StoreMagazinesPage').then(module => ({ default: module.StoreMagazinesPage })));
const EbdMagazinesPage = lazy(() => import('@/pages/dashboard/ensino/EbdMagazinesPage').then(module => ({ default: module.EbdMagazinesPage })));

const TeachingPage = lazy(() =>
  import('@/pages/dashboard/ensino/TeachingPage').then((module) => ({
    default: module.TeachingPage,
  }))
);

const TeachingClassFormPage = lazy(() =>
  import('@/pages/dashboard/ensino/TeachingClassFormPage').then((module) => ({
    default: module.TeachingClassFormPage,
  }))
);

const TeachingClassDetailPage = lazy(() =>
  import('@/pages/dashboard/ensino/TeachingClassDetailPage').then((module) => ({
    default: module.TeachingClassDetailPage,
  }))
);

const TeachingAttendancePage = lazy(() =>
  import('@/pages/dashboard/ensino/TeachingAttendancePage').then((module) => ({
    default: module.TeachingAttendancePage,
  }))
);

const PatrimonyPage = lazy(() =>
  import('@/pages/dashboard/patrimonio/PatrimonyPage').then((module) => ({
    default: module.PatrimonyPage,
  }))
);

const PatrimonyFormPage = lazy(() =>
  import('@/pages/dashboard/patrimonio/PatrimonyFormPage').then((module) => ({
    default: module.PatrimonyFormPage,
  }))
);

const PatrimonyDetailPage = lazy(() =>
  import('@/pages/dashboard/patrimonio/PatrimonyDetailPage').then((module) => ({
    default: module.PatrimonyDetailPage,
  }))
);

const AgendaAdminPage = lazy(() =>
  import('@/pages/dashboard/agenda/AgendaAdminPage').then((module) => ({
    default: module.AgendaAdminPage,
  }))
);

const AgendaEventFormPage = lazy(() =>
  import('@/pages/dashboard/agenda/AgendaEventFormPage').then((module) => ({
    default: module.AgendaEventFormPage,
  }))
);

const CommunicationPage = lazy(() =>
  import('@/pages/dashboard/comunicacao/CommunicationPage').then((module) => ({
    default: module.CommunicationPage,
  }))
);

const CommunicationFormPage = lazy(() =>
  import('@/pages/dashboard/comunicacao/CommunicationFormPage').then(
    (module) => ({
      default: module.CommunicationFormPage,
    })
  )
);

const DocumentsPage = lazy(() =>
  import('@/pages/dashboard/documentos/DocumentsPage').then((module) => ({
    default: module.DocumentsPage,
  }))
);

const GenerateDocumentPage = lazy(() => import('@/pages/dashboard/documentos/GenerateDocumentPage').then(module => ({ default: module.GenerateDocumentPage })));

const DocumentFormPage = lazy(() =>
  import('@/pages/dashboard/documentos/DocumentFormPage').then((module) => ({
    default: module.DocumentFormPage,
  }))
);

const ReportsHubPage = lazy(() =>
  import('@/pages/dashboard/relatorios/ReportsHubPage').then((module) => ({
    default: module.ReportsHubPage,
  }))
);

const MemberReportsPage = lazy(() =>
  import('@/pages/dashboard/relatorios/MemberReportsPage').then((module) => ({
    default: module.MemberReportsPage,
  }))
);

const ChurchReportPage = lazy(() => import("@/pages/dashboard/relatorios/ChurchReportPage").then(m => ({ default:m.ChurchReportPage })));

const SettingsPage = lazy(() =>
  import('@/pages/dashboard/configuracoes/SettingsPage').then((module) => ({
    default: module.SettingsPage,
  }))
);

const PraisePage = lazy(() =>
  import('@/pages/dashboard/louvor/PraisePage').then((module) => ({
    default: module.PraisePage,
  }))
);

const CoralPage = lazy(() =>
  import('@/pages/dashboard/coral/CoralPage').then((module) => ({
    default: module.CoralPage,
  }))
);

const PreRegistrationsPage = lazy(() =>
  import('@/pages/dashboard/pessoas/PreRegistrationsPage').then((module) => ({
    default: module.PreRegistrationsPage,
  }))
);

const MemberCardsPage = lazy(() =>
  import('@/pages/dashboard/cartoes/MemberCardsPage').then((module) => ({
    default: module.MemberCardsPage,
  }))
);

/* ============================================================
   APP
============================================================ */

/** Redireciona mantendo os parâmetros (ex.: ?periodo= dos avisos antigos). */
function KeepSearchRedirect({ to }: { to: string }) {
  const { search } = useLocation();
  return <Navigate to={`${to}${search}`} replace />;
}

function App() {
  const [preloaderFinished, setPreloaderFinished] = useState(false);

  return (
    <>
      {/* ======================================================
          PRELOADER
      ====================================================== */}

      <Preloader
        onComplete={() => {
          setPreloaderFinished(true);
        }}
      />

      {/* ======================================================
          SISTEMA
          O sistema carrega atrás do Preloader.
          Quando a animação termina, ele aparece suavemente.
      ====================================================== */}

      <div
        className={`
          min-h-screen
          transition-opacity
          duration-700
          ${
            preloaderFinished
              ? 'opacity-100'
              : 'pointer-events-none opacity-0'
          }
        `}
      >
        <AuthProvider>
          <CurrentUserProvider>
            <MemberProvider>
              <CongregationProvider>
                <ToastProvider>
                  <BrowserRouter basename={ROUTER_BASENAME}>
                    <StandaloneScopeGuard />
                    <ScrollToTop />
                    <StorageNotice />
                    <AppUpdateWatcher />
                    <AreaPreloader />
                    <Suspense
                      fallback={
                        <LoadingScreen message="Carregando módulo..." />
                      }
                    >
                      <Routes>
                        {/* ======================================
                            ÁREA PÚBLICA
                        ====================================== */}

                        <Route element={<PublicLayout />}>
                          <Route path="/" element={<HomePage />} />
                          <Route path="/videos" element={<MediaPage />} />

                          <Route
                            path="/igreja"
                            element={<ChurchPage />}
                          />

                          <Route
                            path="/congregacoes"
                            element={<CongregationsPage />}
                          />

                          <Route
                            path="/agenda"
                            element={<AgendaPage />}
                          />

                          <Route
                            path="/missoes"
                            element={<MissionsPage />}
                          />

                          <Route
                            path="/contato"
                            element={<ContactPage />}
                          />

                          <Route
                            path={PRIVATE_MEMBER_REGISTRATION_PATH}
                            element={<PublicRegistrationPage />}
                          />
                          <Route path="/cadastro/visitantes/:congregacao" element={<PublicVisitorRegistrationPage />} />
                          <Route path={APP_DOWNLOAD_PATH} element={<AppDownloadPage />} />
                          {/* Endereço curto para divulgar; a página fica no endereço do Portal. */}
                          <Route path="/app" element={<Navigate to={APP_DOWNLOAD_PATH} replace />} />
                          <Route path="/privacidade" element={<PrivacyPolicyPage />} />
                          <Route path="/termos" element={<TermsOfUsePage />} />
                        </Route>

                        {/* ======================================
                            LOGIN ADMINISTRATIVO
                        ====================================== */}

                        <Route
                          path="/login"
                          element={<LoginPage />}
                        />
                        {/* Entrada do aplicativo administrativo instalado na tela de início. */}
                        <Route path="/dashboard/entrar" element={<LoginPage />} />

                        {/* ======================================
                            PORTAL DO MEMBRO
                        ====================================== */}

                        <Route
                          path="/membro/login"
                          element={<MemberLoginPage />}
                        />

                        <Route
                          path="/membro/ativar"
                          element={<MemberActivationPage />}
                        />

                        <Route
                          path="/membro"
                          element={
                            <MemberProtectedRoute>
                              <Suspense fallback={<LoadingScreen message="Carregando seu portal..." />}>
                                <MemberLayout />
                              </Suspense>
                            </MemberProtectedRoute>
                          }
                        >
                          <Route
                            index
                            element={<MemberPortalPage />}
                          />
                          <Route path="lideranca" element={<LeadershipHub />} />
                          <Route path="lideranca/louvor" element={<LeadershipMinistry module="louvor" />} />
                          <Route path="lideranca/coral" element={<LeadershipMinistry module="coral" />} />
                          <Route path="lideranca/diaconato" element={<LeadershipDiaconato />} />
                          <Route path="lideranca/turmas/:id" element={<LeadershipClass />} />
                          <Route path="lideranca/turmas/:id/aulas/:aulaId/presenca" element={<LeadershipClass attendance />} />
                          <Route path="lideranca/departamentos/:id" element={<LeadershipDepartment />} />
                        </Route>

                        {/* ======================================
                            PAINEL ADMINISTRATIVO
                        ====================================== */}

                        <Route
                          path="/dashboard"
                          element={
                            <ProtectedRoute>
                              <Suspense fallback={<LoadingScreen message="Verificando autorização..." />}>
                                <AdminLayout />
                              </Suspense>
                            </ProtectedRoute>
                          }
                        >
                          {/* Dashboard */}

                          <Route
                            index
                            element={<DashboardIndex />}
                          />
                          {/* App de gestão: classe da EBD de quem é professor ou secretário dela. */}
                          <Route path="lideranca" element={<Navigate to="/dashboard" replace />} />
                          <Route path="lideranca/turmas/:id" element={<AdminLeadershipClass />} />
                          <Route path="lideranca/turmas/:id/aulas/:aulaId/presenca" element={<AdminLeadershipClass attendance />} />
                          <Route path="loja" element={<PermissionRoute any permission={['loja.visualizar', 'ensino.visualizar']}><StoreAdminPage /></PermissionRoute>} />
                          <Route path="loja/revistas" element={<PermissionRoute any permission={['loja.visualizar', 'ensino.visualizar']}><StoreMagazinesPage /></PermissionRoute>} />
                          <Route path="loja/pedidos-revistas" element={<PermissionRoute permission="ensino.visualizar"><MagazineOrdersPage /></PermissionRoute>} />
                          <Route path="loja/controle-revistas" element={<PermissionRoute permission="ensino.visualizar"><EbdMagazinesPage /></PermissionRoute>} />

                          {/* Pessoas */}

                          <Route
                            path="pessoas"
                            element={
                              <PermissionRoute permission="pessoas.visualizar">
                                <PessoasPage />
                              </PermissionRoute>
                            }
                          />

                          <Route
                            path="pessoas/nova"
                            element={
                              <PermissionRoute permission="pessoas.criar">
                                <PessoaFormPage />
                              </PermissionRoute>
                            }
                          />

                          <Route
                            path="pessoas/:id"
                            element={
                              <PermissionRoute permission="pessoas.visualizar">
                                <PessoaDetailPage />
                              </PermissionRoute>
                            }
                          />

                          <Route
                            path="pessoas/:id/editar"
                            element={
                              <PermissionRoute permission="pessoas.editar">
                                <PessoaFormPage />
                              </PermissionRoute>
                            }
                          />

                          {/* Famílias */}

                          <Route
                            path="familias"
                            element={
                              <PermissionRoute permission="pessoas.visualizar">
                                <FamiliasPage />
                              </PermissionRoute>
                            }
                          />

                          <Route
                            path="familias/nova"
                            element={
                              <PermissionRoute permission="pessoas.criar">
                                <FamiliaFormPage />
                              </PermissionRoute>
                            }
                          />

                          <Route
                            path="familias/:id"
                            element={
                              <PermissionRoute permission="pessoas.visualizar">
                                <FamiliaDetailPage />
                              </PermissionRoute>
                            }
                          />

                          <Route
                            path="familias/:id/editar"
                            element={
                              <PermissionRoute permission="pessoas.editar">
                                <FamiliaFormPage />
                              </PermissionRoute>
                            }
                          />

                          {/* Departamentos */}

                          <Route
                            path="departamentos"
                            element={
                              <PermissionRoute permission="departamentos.visualizar">
                                <DepartmentsPage />
                              </PermissionRoute>
                            }
                          />

                          <Route
                            path="departamentos/novo"
                            element={
                              <PermissionRoute permission="departamentos.gerenciar">
                                <DepartmentFormPage />
                              </PermissionRoute>
                            }
                          />

                          <Route
                            path="departamentos/:id"
                            element={
                              <PermissionRoute permission="departamentos.visualizar">
                                <DepartmentDetailPage />
                              </PermissionRoute>
                            }
                          />

                          <Route
                            path="departamentos/:id/editar"
                            element={
                              <PermissionRoute permission="departamentos.gerenciar">
                                <DepartmentFormPage />
                              </PermissionRoute>
                            }
                          />

                          {/* Grupos */}

                          <Route
                            path="grupos"
                            element={
                              <PermissionRoute permission="grupos.visualizar">
                                <GroupsPage />
                              </PermissionRoute>
                            }
                          />

                          <Route
                            path="grupos/novo"
                            element={
                              <PermissionRoute permission="grupos.gerenciar">
                                <GroupFormPage />
                              </PermissionRoute>
                            }
                          />

                          <Route
                            path="grupos/:id"
                            element={
                              <PermissionRoute permission="grupos.visualizar">
                                <GroupDetailPage />
                              </PermissionRoute>
                            }
                          />

                          <Route
                            path="grupos/:id/editar"
                            element={
                              <PermissionRoute permission="grupos.gerenciar">
                                <GroupFormPage />
                              </PermissionRoute>
                            }
                          />

                          {/* Louvor */}

                          <Route
                            path="louvor"
                            element={
                              <PermissionRoute permission="louvor.visualizar">
                                <PraisePage />
                              </PermissionRoute>
                            }
                          />

                          {/* Coral */}

                          <Route
                            path="coral"
                            element={
                              <PermissionRoute permission="coral.visualizar">
                                <CoralPage />
                              </PermissionRoute>
                            }
                          />

                          {/* Pré-cadastros */}

                          <Route
                            path="pre-cadastros"
                            element={
                              <PermissionRoute permission="pre_cadastros.visualizar">
                                <PreRegistrationsPage />
                              </PermissionRoute>
                            }
                          />

                          <Route path="visitantes" element={<PermissionRoute permission="visitantes.visualizar"><VisitorsPage /></PermissionRoute>} />
                          <Route path="relatorios/geral" element={<PermissionRoute permission={["relatorios.visualizar","relatorios.geral"]}><ChurchReportPage /></PermissionRoute>} />
                          {/* Cartões */}

                          <Route
                            path="cartoes"
                            element={
                              <PermissionRoute permission="cartoes.visualizar">
                                <MemberCardsPage />
                              </PermissionRoute>
                            }
                          />

                          {/* Ensino */}

                          <Route path="diaconato" element={<PermissionRoute permission="diaconato.visualizar"><DiaconatoPage /></PermissionRoute>} />
                          {/* Revistas foram para a Loja; relatórios viraram aba da EBD. Links antigos continuam funcionando. */}
                          <Route path="ensino/pedidos-revistas" element={<KeepSearchRedirect to="/dashboard/loja/pedidos-revistas" />} />
                          <Route path="ensino/revistas" element={<Navigate to="/dashboard/loja/controle-revistas" replace />} />
                          <Route path="ensino/relatorios" element={<Navigate to="/dashboard/ensino?aba=relatorios" replace />} />
                          <Route
                            path="ensino"
                            element={
                              <PermissionRoute permission="ensino.visualizar">
                                <TeachingPage />
                              </PermissionRoute>
                            }
                          />

                          <Route
                            path="ensino/turmas/nova"
                            element={
                              <PermissionRoute permission="ensino.gerenciar">
                                <TeachingClassFormPage />
                              </PermissionRoute>
                            }
                          />

                          <Route
                            path="ensino/turmas/:id"
                            element={
                              <PermissionRoute permission="ensino.visualizar">
                                <TeachingClassDetailPage />
                              </PermissionRoute>
                            }
                          />

                          <Route
                            path="ensino/turmas/:id/editar"
                            element={
                              <PermissionRoute permission="ensino.gerenciar">
                                <TeachingClassFormPage />
                              </PermissionRoute>
                            }
                          />

                          <Route
                            path="ensino/turmas/:id/aulas/:aulaId/presenca"
                            element={
                              <PermissionRoute permission="ensino.gerenciar">
                                <TeachingAttendancePage />
                              </PermissionRoute>
                            }
                          />

                          {/* Patrimônio */}

                          <Route
                            path="patrimonio"
                            element={
                              <PermissionRoute permission="patrimonio.visualizar">
                                <PatrimonyPage />
                              </PermissionRoute>
                            }
                          />

                          <Route
                            path="patrimonio/novo"
                            element={
                              <PermissionRoute permission="patrimonio.criar">
                                <PatrimonyFormPage />
                              </PermissionRoute>
                            }
                          />

                          <Route
                            path="patrimonio/:id"
                            element={
                              <PermissionRoute permission="patrimonio.visualizar">
                                <PatrimonyDetailPage />
                              </PermissionRoute>
                            }
                          />

                          <Route
                            path="patrimonio/:id/editar"
                            element={
                              <PermissionRoute permission="patrimonio.editar">
                                <PatrimonyFormPage />
                              </PermissionRoute>
                            }
                          />

                          {/* Agenda */}

                          <Route
                            path="agenda"
                            element={
                              <PermissionRoute permission="agenda.visualizar">
                                <AgendaAdminPage />
                              </PermissionRoute>
                            }
                          />

                          <Route
                            path="agenda/novo"
                            element={
                              <PermissionRoute permission="agenda.gerenciar">
                                <AgendaEventFormPage />
                              </PermissionRoute>
                            }
                          />

                          <Route
                            path="agenda/:id/editar"
                            element={
                              <PermissionRoute permission="agenda.gerenciar">
                                <AgendaEventFormPage />
                              </PermissionRoute>
                            }
                          />

                          {/* Comunicação */}

                          <Route
                            path="comunicacao"
                            element={
                              <PermissionRoute permission="comunicacao.visualizar">
                                <CommunicationPage />
                              </PermissionRoute>
                            }
                          />

                          <Route
                            path="comunicacao/novo"
                            element={
                              <PermissionRoute permission="comunicacao.gerenciar">
                                <CommunicationFormPage />
                              </PermissionRoute>
                            }
                          />

                          <Route
                            path="comunicacao/:id/editar"
                            element={
                              <PermissionRoute permission="comunicacao.gerenciar">
                                <CommunicationFormPage />
                              </PermissionRoute>
                            }
                          />

                          {/* Documentos */}

                          <Route
                            path="documentos"
                            element={
                              <PermissionRoute permission="documentos.visualizar">
                                <DocumentsPage />
                              </PermissionRoute>
                            }
                          />

                          <Route path="documentos/gerar" element={<PermissionRoute permission="documentos.gerenciar"><GenerateDocumentPage /></PermissionRoute>} />

                          <Route
                            path="documentos/novo"
                            element={
                              <PermissionRoute permission="documentos.gerenciar">
                                <DocumentFormPage />
                              </PermissionRoute>
                            }
                          />

                          <Route
                            path="documentos/:id/editar"
                            element={
                              <PermissionRoute permission="documentos.gerenciar">
                                <DocumentFormPage />
                              </PermissionRoute>
                            }
                          />

                          {/* Financeiro */}

                          <Route
                            path="financeiro"
                            element={
                              <PermissionRoute permission="financeiro.visualizar">
                                <FinancePage />
                              </PermissionRoute>
                            }
                          />

                          <Route
                            path="financeiro/novo"
                            element={
                              <PermissionRoute permission="financeiro.criar">
                                <FinancialEntryFormPage />
                              </PermissionRoute>
                            }
                          />

                          <Route
                            path="financeiro/:id/editar"
                            element={
                              <PermissionRoute permission="financeiro.editar">
                                <FinancialEntryFormPage />
                              </PermissionRoute>
                            }
                          />

                          <Route
                            path="financeiro/relatorios"
                            element={
                              <PermissionRoute permission="relatorios.visualizar">
                                <FinancialReportsPage />
                              </PermissionRoute>
                            }
                          />

                          {/* Relatórios */}

                          <Route
                            path="relatorios"
                            element={
                              <PermissionRoute permission="relatorios.visualizar">
                                <ReportsHubPage />
                              </PermissionRoute>
                            }
                          />

                          <Route
                            path="relatorios/financeiro"
                            element={
                              <PermissionRoute
                                permission={[
                                  'relatorios.visualizar',
                                  'financeiro.visualizar',
                                ]}
                              >
                                <FinancialReportsPage />
                              </PermissionRoute>
                            }
                          />

                          <Route
                            path="relatorios/membros"
                            element={
                              <PermissionRoute
                                permission={[
                                  'relatorios.visualizar',
                                  'pessoas.visualizar',
                                ]}
                              >
                                <MemberReportsPage />
                              </PermissionRoute>
                            }
                          />

                          {/* Configurações */}

                          <Route
                            path="configuracoes"
                            element={<SettingsPage />}
                          />
                        </Route>

                        {/* ======================================
                            ROTA DESCONHECIDA
                        ====================================== */}

                        <Route
                          path="*"
                          element={<Navigate to="/" replace />}
                        />
                      </Routes>
                    </Suspense>
                  </BrowserRouter>
                </ToastProvider>
              </CongregationProvider>
            </MemberProvider>
          </CurrentUserProvider>
        </AuthProvider>
      </div>
    </>
  );
}

export default App;
