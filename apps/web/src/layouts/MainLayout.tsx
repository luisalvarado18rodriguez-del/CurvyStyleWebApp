import React from 'react';
import { Layout, Menu, Typography, Avatar, Space, Button, Badge, Breadcrumb, Divider, Tooltip, Drawer } from 'antd';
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
  AppstoreOutlined,
  RightOutlined,
  UnorderedListOutlined,
} from '@ant-design/icons';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ProfileDrawer } from '../modules/users/components/ProfileDrawer';
import { useIsMobile } from '../hooks/useIsMobile';

const { Header, Content, Sider } = Layout;
const { Title, Text } = Typography;

interface MainLayoutProps {
  children: React.ReactNode;
}


export const MainLayout: React.FC<MainLayoutProps> = ({ children }) => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [isProfileOpen, setIsProfileOpen] = React.useState(false);
  const [isMoreOpen, setIsMoreOpen] = React.useState(false);
  const isMobile = useIsMobile();
  const gutter = isMobile ? 16 : 40;

  const allMenuItems: any[] = [
    {
      key: '/',
      icon: <DashboardOutlined />,
      label: <Link to="/">Inicio</Link>,
      breadcrumbName: 'Inicio',
    },
    {
      key: '/pos',
      icon: <ShoppingOutlined />,
      label: <Link to="/pos">Nueva Venta</Link>,
      breadcrumbName: 'Nueva Venta',
    },
    {
      key: '/sales',
      icon: <UnorderedListOutlined />,
      label: <Link to="/sales">{user?.role === 'admin' ? 'Ventas' : 'Mis ventas'}</Link>,
      breadcrumbName: user?.role === 'admin' ? 'Ventas' : 'Mis ventas',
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
      adminOnly: true,
    },
    {
      key: '/cash',
      icon: <TransactionOutlined />,
      label: <Link to="/cash">Caja</Link>,
      breadcrumbName: 'Caja',
    },
    {
      key: '/users',
      icon: <UserOutlined />,
      label: <Link to="/users">Personal</Link>,
      breadcrumbName: 'Personal',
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

  // Phone navigation: the four daily screens as tabs, the rest under "Más".
  const tabItems = [
    { key: '/', icon: <DashboardOutlined />, label: 'Inicio' },
    { key: '/pos', icon: <ShoppingOutlined />, label: 'Vender' },
    { key: '/inventory', icon: <InboxOutlined />, label: 'Inventario' },
    { key: '/cash', icon: <TransactionOutlined />, label: 'Caja' },
  ];
  const moreItems = [
    { key: '/sales', icon: <UnorderedListOutlined />, label: user?.role === 'admin' ? 'Ventas' : 'Mis ventas' },
    ...(user?.role === 'admin'
      ? [
          { key: '/history', icon: <HistoryOutlined />, label: 'Historial de movimientos' },
          { key: '/users', icon: <UserOutlined />, label: 'Personal' },
        ]
      : []),
  ];
  const moreActive = moreItems.some((item) => item.key === location.pathname);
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
            zIndex: 101,
            borderRadius: 0,
          }}
        >
          {sidebar}
        </Sider>
      )}

      <Layout style={{ marginLeft: isMobile ? 0 : 260, minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
        {isMobile ? (
          // Phones: a compact app bar with just the screen name and the profile.
          <header className="m-appbar">
            <h1 className="m-appbar-title">{currentItem?.breadcrumbName || 'Inicio'}</h1>
            <button type="button" className="m-appbar-avatar" onClick={() => setIsProfileOpen(true)} aria-label="Mi perfil">
              <Avatar size={36} icon={<UserOutlined />} style={{ backgroundColor: '#3b2726' }} />
            </button>
          </header>
        ) : (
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
            zIndex: 100,
          }}
        >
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
        )}

        <Content
          style={isMobile ? { padding: `8px ${gutter}px 96px` } : { padding: gutter, height: 'calc(100vh - 80px)', overflow: 'auto' }}
          className="page-transition"
        >
          {children}
        </Content>
      </Layout>

      {isMobile && (
        <>
          <nav className="m-tabbar">
            {tabItems.map((tab) => (
              <Link key={tab.key} to={tab.key} className={`m-tab${location.pathname === tab.key ? ' active' : ''}`}>
                <span className="m-tab-icon">{tab.icon}</span>
                <span>{tab.label}</span>
              </Link>
            ))}
            <button type="button" className={`m-tab${moreActive ? ' active' : ''}`} onClick={() => setIsMoreOpen(true)}>
              <span className="m-tab-icon"><AppstoreOutlined /></span>
              <span>Más</span>
            </button>
          </nav>

          <Drawer
            placement="bottom"
            open={isMoreOpen}
            onClose={() => setIsMoreOpen(false)}
            closable={false}
            size="auto"
            styles={{ section: { borderRadius: '24px 24px 0 0' }, body: { padding: '8px 16px 24px' } }}
          >
            <div className="m-sheet-handle" />
            <div className="m-sheet-user">
              <Avatar size={44} icon={<UserOutlined />} style={{ backgroundColor: '#3b2726' }} />
              <div>
                <Text strong style={{ display: 'block' }}>{user?.fullName || 'Usuario'}</Text>
                <Text type="secondary" style={{ fontSize: 12 }}>{user?.role === 'admin' ? 'Administradora' : 'Vendedora'}</Text>
              </div>
            </div>
            <div className="m-sheet-list">
              {moreItems.map((item) => (
                <Link key={item.key} to={item.key} className="m-sheet-item" onClick={() => setIsMoreOpen(false)}>
                  <span className="m-sheet-icon">{item.icon}</span>
                  <span style={{ flex: 1 }}>{item.label}</span>
                  <RightOutlined style={{ fontSize: 12, color: '#b39a93' }} />
                </Link>
              ))}
              <button type="button" className="m-sheet-item" onClick={() => { setIsMoreOpen(false); setIsProfileOpen(true); }}>
                <span className="m-sheet-icon"><UserOutlined /></span>
                <span style={{ flex: 1 }}>Mi perfil y contraseña</span>
                <RightOutlined style={{ fontSize: 12, color: '#b39a93' }} />
              </button>
              <button type="button" className="m-sheet-item danger" onClick={logout}>
                <span className="m-sheet-icon"><LogoutOutlined /></span>
                <span style={{ flex: 1 }}>Cerrar sesión</span>
              </button>
            </div>
          </Drawer>
        </>
      )}

      <ProfileDrawer 
        open={isProfileOpen} 
        onClose={() => setIsProfileOpen(false)} 
      />
    </Layout>
  );
};

