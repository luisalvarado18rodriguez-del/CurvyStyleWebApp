import { ConfigProvider, App as AntdApp, Spin } from 'antd';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { curvystyleTheme } from './styles/theme';
import { MainLayout } from './layouts/MainLayout';
import { DashboardPage } from './modules/dashboard/pages/DashboardPage';
import { InventoryPage } from './modules/inventory/pages/InventoryPage';
import { SalesPage } from './modules/sales/pages/SalesPage';
import { HistoryPage } from './modules/history/pages/HistoryPage';
import { UserManagementPage } from './modules/users/pages/UserManagementPage';
import { CashPage } from './modules/cash/pages/CashPage';
import { UsersPage } from './modules/users/pages/UsersPage';
import { LoginPage } from './modules/auth/pages/LoginPage';
import { AuthProvider, useAuth } from './context/AuthContext';

import './styles/index.css';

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
        <Route path="/history" element={<HistoryPage />} />
        <Route path="/cash" element={<CashPage />} />
        
        {/* Admin only routes */}
        <Route 
          path="/users" 
          element={user?.role === 'admin' ? <UsersPage /> : <Navigate to="/" replace />} 
        />
        
        <Route path="/sales" element={<div className="page-transition"><h1>Historial de Ventas</h1><p>Módulo en desarrollo...</p></div>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </MainLayout>
  );
};

function App() {
  return (
    <ConfigProvider theme={curvystyleTheme}>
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


