import { ConfigProvider, App as AntdApp } from 'antd';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { curvystyleTheme } from './styles/theme';
import { MainLayout } from './layouts/MainLayout';
import { DashboardPage } from './modules/dashboard/pages/DashboardPage';
import { InventoryPage } from './modules/inventory/pages/InventoryPage';
import { POSPage } from './modules/pos/pages/POSPage';
import { CashPage } from './modules/cash/pages/CashPage';
import { UsersPage } from './modules/users/pages/UsersPage';

import './styles/index.css';

function App() {
  return (
    <ConfigProvider theme={curvystyleTheme}>
      <AntdApp>
        <Router>
          <MainLayout>
            <Routes>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/inventory" element={<InventoryPage />} />
              <Route path="/pos" element={<POSPage />} />
              <Route path="/cash" element={<CashPage />} />
              <Route path="/users" element={<UsersPage />} />
              <Route path="/sales" element={<div className="page-transition"><h1>Historial de Ventas</h1><p>Módulo en desarrollo...</p></div>} />
            </Routes>
          </MainLayout>
        </Router>
      </AntdApp>
    </ConfigProvider>
  );
}

export default App;


