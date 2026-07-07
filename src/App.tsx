import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { RequireAuth } from './components/RequireAuth';
import { AppShell } from './layouts/AppShell';
import { Dashboard } from './pages/Dashboard';
import { Projects } from './pages/Projects';
import { Teams } from './pages/Teams';
import { Employees } from './pages/Employees';
import { Attendance } from './pages/Attendance';
import { JobCards } from './pages/JobCards';
import { PettyCash } from './pages/PettyCash';
import { ToolsAndPpe } from './pages/ToolsAndPpe';
import { Payroll } from './pages/Payroll';
import { Invoices } from './pages/Invoices';

function App() {
  return (
    <BrowserRouter>
      <RequireAuth>
      <Routes>
        <Route element={<AppShell />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/projects" element={<Projects />} />
          <Route path="/teams" element={<Teams />} />
          <Route path="/employees" element={<Employees />} />
          <Route path="/attendance" element={<Attendance />} />
          <Route path="/job-cards" element={<JobCards />} />
          <Route path="/petty-cash" element={<PettyCash />} />
          <Route path="/tools" element={<ToolsAndPpe />} />
          <Route path="/payroll" element={<Payroll />} />
          <Route path="/invoices" element={<Invoices />} />
        </Route>
      </Routes>
      </RequireAuth>
    </BrowserRouter>
  );
}

export default App;
