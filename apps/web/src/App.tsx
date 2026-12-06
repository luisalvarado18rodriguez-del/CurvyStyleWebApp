import { ConfigProvider, App as AntdApp, Spin } from 'antd';
import esES from 'antd/locale/es_ES';
import dayjs from 'dayjs';
import 'dayjs/locale/es';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { curvystyleTheme } from './styles/theme';
import { MainLayout } from './layouts/MainLayout';
import { DashboardPage } from './modules/dashboard/pages/DashboardPage';
import { InventoryPage } from './modules/inventory/pages/InventoryPage';
import { SalesPage } from './modules/sales/pages/SalesPage';
import { SalesListPage } from './modules/sales/pages/SalesListPage';
import { HistoryPage } from './modules/history/pages/HistoryPage';
import { CashPage } from './modules/cash/pages/CashPage';
import { UsersPage } from './modules/users/pages/UsersPage';
import { LoginPage } from './modules/auth/pages/LoginPage';
import { AuthProvider, useAuth } from './context/AuthContext';

import './styles/index.css';

// Dates, calendars and "Hoy/Ayer" labels in Spanish.
dayjs.locale('es');

const AppRoutes = () => {
  const { isAuthenticated, isLoading, user } = useAuth();

  if (isLoading) {
    return (
      <div style={{ height: '100vh', display: 'flex', justifyContent: 'center', alignItems: 'center', background: '#fcf6f4' }}>
        <Spin size="large" description="Cargando CurvyStyle..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  return (
    <MainLayout>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/inventory" element={<InventoryPage />} />
        <Route path="/pos" element={<SalesPage />} />
        <Route path="/history" element={user?.role === 'admin' ? <HistoryPage /> : <Navigate to="/sales" replace />} />
        <Route path="/cash" element={<CashPage />} />
        
        {/* Admin only routes */}
        <Route 
          path="/users" 
          element={user?.role === 'admin' ? <UsersPage /> : <Navigate to="/" replace />} 
        />
        
        <Route path="/sales" element={<SalesListPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </MainLayout>
  );
};

function App() {
  return (
    <ConfigProvider theme={curvystyleTheme} locale={esES}>
      <AntdApp>
        <AuthProvider>
          <Router>
            <AppRoutes />
          </Router>
        </AuthProvider>
      </AntdApp>
    </ConfigProvider>
  );
}

export default App;


