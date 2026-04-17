import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import DashboardLayout from "./components/DashboardLayout";
import Home from "./pages/Home";
import Contacts from "./pages/Contacts";
import Owners from "./pages/Owners";
import AIBot from "./pages/AIBot";
import Sync from "./pages/Sync";
import DataQuality from "./pages/DataQuality";
import DatabricksPage from "./pages/Databricks";
import Transactions from "./pages/Transactions";
import TimelinePage from "./pages/Timeline";
import ZonesPage from "./pages/Zones";
import Deals from "./pages/Deals";
import Agents from "./pages/Agents";
import Areas from "./pages/Areas";
import DLDProjects from "./pages/DLDProjects";
import Clients from "./pages/Clients";

function Router() {
  return (
    <DashboardLayout>
      <Switch>
        <Route path={"/"} component={Home} />
        <Route path={"/contacts"} component={Contacts} />
        <Route path={"/owners"} component={Owners} />
        <Route path={"/ai-bot"} component={AIBot} />
        <Route path={"/sync"} component={Sync} />
        <Route path={"/data-quality"} component={DataQuality} />
        <Route path={"/databricks"} component={DatabricksPage} />
        <Route path={"/transactions"} component={Transactions} />
        <Route path={"/timeline"} component={TimelinePage} />
        <Route path={"/zones"} component={ZonesPage} />
        <Route path={"/deals"} component={Deals} />
        <Route path={"/agents"} component={Agents} />
        <Route path={"/areas"} component={Areas} />
        <Route path={"/dld-projects"} component={DLDProjects} />
        <Route path={"/clients"} component={Clients} />
        <Route path={"/404"} component={NotFound} />
        <Route component={NotFound} />
      </Switch>
    </DashboardLayout>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
