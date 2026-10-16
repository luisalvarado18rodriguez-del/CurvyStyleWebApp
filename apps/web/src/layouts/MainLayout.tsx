import React from 'react';
import { Layout, Menu, Typography, Avatar, Space, Button, Badge, Breadcrumb, Divider, Tooltip, Drawer, Grid } from 'antd';
import { 
  ShoppingOutlined, 
  InboxOutlined, 
  HistoryOutlined, 
  UserOutlined, 
  DashboardOutlined,
  LogoutOutlined,
  BellOutlined,
  TransactionOutlined,
  HomeOutlined,
  MenuOutlined
} from '@ant-design/icons';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ProfileDrawer } from '../modules/users/components/ProfileDrawer';

const { Header, Content, Sider } = Layout;
const { Title, Text } = Typography;

interface MainLayoutProps {
  children: React.ReactNode;
}


export const MainLayout: React.FC<MainLayoutProps> = ({ children }) => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [isProfileOpen, setIsProfileOpen] = React.useState(false);
  const [isMenuOpen, setIsMenuOpen] = React.useState(false);
  const isMobile = !Grid.useBreakpoint().lg;
  const gutter = isMobile ? 16 : 40;

  const allMenuItems: any[] = [
    {
      key: '/',
      icon: <DashboardOutlined />,
      label: <Link to="/">Dashboard</Link>,
      breadcrumbName: 'Inicio',
    },
    {
      key: '/pos',
      icon: <ShoppingOutlined />,
      label: <Link to="/pos">Nueva Venta</Link>,
      breadcrumbName: 'POS',
    },
    {
      key: '/inventory',
      icon: <InboxOutlined />,
      label: <Link to="/inventory">Inventario</Link>,
      breadcrumbName: 'Inventario',
    },
    {
      key: '/history',
      icon: <HistoryOutlined />,
      label: <Link to="/history">Historial</Link>,
      breadcrumbName: 'Historial',
    },
    {
      key: '/cash',
      icon: <TransactionOutlined />,
      label: <Link to="/cash">Arqueo de Caja</Link>,
      breadcrumbName: 'Arqueo',
    },
    {
      key: '/users',
      icon: <UserOutlined />,
      label: <Link to="/users">Usuarios</Link>,
      breadcrumbName: 'Gestión de Personal',
      adminOnly: true,
    },
  ];

  const menuItems = allMenuItems
    .filter(item => {
      if (item.adminOnly && user?.role !== 'admin') return false;
      return true;
    })
    .map(({ adminOnly, breadcrumbName, ...item }) => item);


  // Logic for Breadcrumbs
  const breadcrumbItems: any[] = [
    {
      title: <Link to="/"><HomeOutlined /></Link>,
    },
  ];

  const currentItem = allMenuItems.find(item => item.key === location.pathname);
  if (currentItem && location.pathname !== '/') {
    breadcrumbItems.push({
      title: <span>{currentItem.breadcrumbName}</span>,
    });
  }


  const sidebar = (
    <>
        <div style={{ padding: '32px 24px', textAlign: 'center' }}>
          <div style={{ 
            width: '48px', 
            height: '48px', 
            background: '#6C4947', 
            borderRadius: '12px', 
            margin: '0 auto 12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 4px 12px rgba(108, 73, 71, 0.2)'
          }}>
            <ShoppingOutlined style={{ color: '#fff', fontSize: '24px' }} />
          </div>
          <Title level={4} style={{ margin: 0, color: '#6C4947', letterSpacing: '2px', fontSize: '18px', fontWeight: 800 }}>
            CURVYSTYLE
          </Title>
          <Text type="secondary" style={{ fontSize: '10px', textTransform: 'uppercase', letterSpacing: '1px' }}>
            Luxury Retail POS
          </Text>
        </div>
        
        <Menu
          mode="inline"
          selectedKeys={[location.pathname]}
          items={menuItems}
          onClick={() => setIsMenuOpen(false)}
          style={{ borderRight: 0, padding: '0 12px' }}
        />
    </>
  );

  return (
    <Layout style={{ minHeight: '100vh', background: 'transparent' }}>
      {!isMobile && (
        <Sider
          width={260}
          theme="light"
          className="glass-card"
          style={{
            borderRight: '1px solid rgba(108, 73, 71, 0.05)',
            position: 'fixed',
            left: 0,
            top: 0,
            bottom: 0,
            zIndex: 1001,
            borderRadius: 0,
          }}
        >
          {sidebar}
        </Sider>
      )}
      <Drawer
        placement="left"
        size={260}
        open={isMobile && isMenuOpen}
        onClose={() => setIsMenuOpen(false)}
        styles={{ body: { padding: 0 } }}
      >
        {sidebar}
      </Drawer>

      <Layout style={{ marginLeft: isMobile ? 0 : 260, minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
        <Header 
          className="glass-header" 
          style={{ 
            padding: `0 ${gutter}px`, 
            height: '80px', 
            lineHeight: '80px', 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'space-between',
            background: 'rgba(255, 255, 255, 0.7)',
            backdropFilter: 'blur(10px)',
            borderBottom: '1px solid rgba(108, 73, 71, 0.08)',
            position: 'sticky',
            top: 0,
            zIndex: 1000,
          }}
        >
          {isMobile && (
            <Button type="text" icon={<MenuOutlined />} onClick={() => setIsMenuOpen(true)} style={{ marginRight: 12 }} />
          )}
          <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', height: '100%', lineHeight: '1.2', flex: 1, minWidth: 0 }}>
            <Breadcrumb items={breadcrumbItems} style={{ fontSize: '11px', marginBottom: '4px', opacity: 0.6 }} />
            <Title level={4} style={{ margin: 0, fontWeight: 800, color: '#6C4947', fontSize: '20px' }}>
              {currentItem?.breadcrumbName || 'Dashboard'}
            </Title>
          </div>
          
          {/* Right Side: Actions & Profile */}
          <Space size={isMobile ? 8 : 24} style={{ height: '100%', alignItems: 'center' }}>
            <Badge dot color="#6C4947" offset={[-2, 6]}>
              <Button 
                type="text" 
                icon={<BellOutlined style={{ fontSize: '20px', color: 'rgba(108, 73, 71, 0.7)' }} />} 
                style={{ width: '40px', height: '40px', borderRadius: '12px' }}
                className="hover-effect"
              />
            </Badge>
            
            <Divider orientation="vertical" style={{ height: '32px', borderColor: 'rgba(108, 73, 71, 0.1)' }} />
            
            <div 
              style={{ 
                display: 'flex', 
                alignItems: 'center', 
                gap: '12px',
                padding: '6px 16px',
                background: 'rgba(108, 73, 71, 0.04)',
                borderRadius: '16px',
                border: '1px solid rgba(108, 73, 71, 0.05)',
                transition: 'all 0.3s ease',
                cursor: 'pointer'
              }} 
              className="hover-effect"
              onClick={() => setIsProfileOpen(true)}
            >
              {!isMobile && <div style={{ textAlign: 'right', lineHeight: '1.2' }}>
                <Text strong style={{ display: 'block', fontSize: '14px', color: '#6C4947' }}>
                  {user?.fullName || 'Usuario'}
                </Text>
                <Text type="secondary" style={{ fontSize: '11px', fontWeight: 500, opacity: 0.7 }}>
                  {user?.role === 'admin' ? 'ADMINISTRADOR' : 'VENDEDOR'}
                </Text>
              </div>}
              <Avatar 
                size={40} 
                icon={<UserOutlined />} 
                style={{ 
                  backgroundColor: '#6C4947',
                  boxShadow: '0 4px 8px rgba(108, 73, 71, 0.15)'
                }} 
              />
            </div>

            <Tooltip title="Cerrar Sesión">
              <Button 
                type="text" 
                danger 
                icon={<LogoutOutlined style={{ fontSize: '18px' }} />} 
                onClick={logout}
                style={{ 
                  width: '40px', 
                  height: '40px', 
                  borderRadius: '12px',
                  background: 'rgba(255, 77, 79, 0.05)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }} 
                className="hover-effect"
              />
            </Tooltip>
          </Space>
        </Header>

        <Content style={{ padding: gutter, height: 'calc(100vh - 80px)', overflow: 'auto' }} className="page-transition">
          {children}
        </Content>
      </Layout>

      <ProfileDrawer 
        open={isProfileOpen} 
        onClose={() => setIsProfileOpen(false)} 
      />
    </Layout>
  );
};

