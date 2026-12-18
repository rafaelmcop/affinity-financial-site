// Fase 2 (velocidade): páginas internas (admin/agentes/afiliados) via
// lazy() — o visitante da home não baixa mais o código dos portais.
// Só entra em produção após sincronizar a fonte atual para o GitHub.
import { lazy, Suspense } from "react";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import { LanguageProvider } from "./contexts/LanguageContext";
import Home from "./pages/Home";
const AffiliateLogin = lazy(() => import("./pages/AffiliateLogin"));
const AffiliateRegister = lazy(() => import("./pages/AffiliateRegister"));
const AffiliateDashboard = lazy(() => import("./pages/AffiliateDashboard"));
const AdminLogin = lazy(() => import("./pages/AdminLogin"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const SmtpConfig = lazy(() => import("./pages/SmtpConfig"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const AdminTestimonials = lazy(() => import("./pages/AdminTestimonials"));
const AdminCrm = lazy(() => import("./pages/AdminCrm"));
const ReviewPage = lazy(() => import("./pages/ReviewPage"));
const AdminReviews = lazy(() => import("./pages/AdminReviews"));
const AgentLogin = lazy(() => import("./pages/AgentLogin"));
const AdminAffiliateLeads = lazy(() => import("./pages/AdminAffiliateLeads"));
const AgentDashboard = lazy(() => import("./pages/AgentDashboard"));
const AgentPolicies = lazy(() => import("./pages/AgentPolicies"));
const AgentTasks = lazy(() => import("./pages/AgentTasks"));
const AgentMessages = lazy(() => import("./pages/AgentMessages"));
const AgentClients = lazy(() => import("./pages/AgentClients"));
const AgentSettings = lazy(() => import("./pages/AgentSettings"));
const AdminUsers = lazy(() => import("./pages/AdminUsers"));

function Router() {
  return (
    <Suspense fallback={null}>
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/avaliar" component={ReviewPage} />
      <Route path="/afiliados" component={AffiliateLogin} />
      <Route path="/afiliados/login" component={AffiliateLogin} />
      <Route path="/afiliados/registrar" component={AffiliateRegister} />
      <Route path="/afiliados/dashboard" component={AffiliateDashboard} />
      <Route path="/admin/login" component={AdminLogin} />
      <Route path="/admin/dashboard" component={AdminDashboard} />
      <Route path="/admin/afiliados" component={AdminUsers} />
        <Route path="/admin/smtp-config" component={SmtpConfig} />
        <Route path="/admin/affiliates" component={AdminUsers} />
      <Route path="/admin/testimonials" component={AdminTestimonials} />
      <Route path="/admin/avaliacoes" component={AdminReviews} />
      <Route path="/admin/administradores" component={AdminUsers} />
      <Route path="/admin/usuarios" component={AdminUsers} />
      <Route path="/admin/crm">{() => <AdminCrm />}</Route>
      <Route path="/admin/leads-afiliados" component={AdminAffiliateLeads} />
      <Route path="/agentes" component={AgentLogin} />
      <Route path="/agentes/login" component={AgentLogin} />
      <Route path="/agentes/crm">{() => <AdminCrm agentMode />}</Route>
      <Route path="/agentes/dashboard" component={AgentDashboard} />
      <Route path="/agentes/clientes" component={AgentClients} />
      <Route path="/agentes/apolices">{() => <AgentPolicies />}</Route>
      <Route path="/agentes/pcsheet">{() => <AgentPolicies uploadOnly />}</Route>
      <Route path="/agentes/tarefas" component={AgentTasks} />
      <Route path="/agentes/mensagens" component={AgentMessages} />
      <Route path="/agentes/configuracoes" component={AgentSettings} />
      <Route path="/reset-password" component={ResetPassword} />
      <Route path="/404" component={NotFound} />
      <Route component={NotFound} />
    </Switch>
    </Suspense>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="dark">
        <LanguageProvider>
          <TooltipProvider>
            <Toaster />
            <Router />
          </TooltipProvider>
        </LanguageProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
