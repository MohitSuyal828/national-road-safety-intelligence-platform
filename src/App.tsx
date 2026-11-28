import { Layout } from './components/Layout';
import { Login } from './components/Login';
import { Toasts } from './components/ui';
import { match, RouterProvider, useRoute } from './lib/router';
import { AppProvider, useApp } from './store/AppContext';
import { Home } from './pages/Home';
import { InvestigationDetail } from './pages/InvestigationDetail';
import { InvestigationNew } from './pages/InvestigationNew';
import { Investigations } from './pages/Investigations';
import { LeadDetail, Leads } from './pages/Leads';
import { PrintReport } from './pages/PrintReport';
import { ReportDetail, ReportNew, SiteDetail, SiteNew, Sites } from './pages/Sites';
import { EmptyState, LinkButton } from './components/ui';

function Routes() {
  const { path } = useRoute();
  let m: Record<string, string> | null;
  if (path === '/') return <Home />;
  if (path === '/leads') return <Leads />;
  if ((m = match('/leads/:id', path))) return <LeadDetail id={m.id} />;
  if (path === '/investigations') return <Investigations />;
  if (path === '/investigations/new') return <InvestigationNew />;
  if ((m = match('/investigations/:id', path))) return <InvestigationDetail id={m.id} />;
  if (path === '/sites') return <Sites />;
  if (path === '/sites/new') return <SiteNew />;
  if ((m = match('/sites/:id/report/new', path))) return <ReportNew siteId={m.id} />;
  if ((m = match('/sites/:id', path))) return <SiteDetail id={m.id} />;
  if ((m = match('/reports/:id', path))) return <ReportDetail id={m.id} />;
  return <EmptyState title="Page not found" action={<LinkButton href="/">Go to Home</LinkButton>} />;
}

function Shell() {
  const { user, db } = useApp();
  const { path } = useRoute();
  if (!user || !db) return <Login />;
  const print = match('/investigations/:id/print', path);
  if (print) return <div className="min-h-full bg-slate-100 print:bg-white"><PrintReport id={print.id} /><Toasts /></div>;
  return <Layout><Routes /></Layout>;
}

export function App() {
  return (
    <AppProvider>
      <RouterProvider>
        <Shell />
      </RouterProvider>
    </AppProvider>
  );
}
