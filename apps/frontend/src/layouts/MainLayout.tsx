import { Layout, Menu, Typography, Avatar, Space, Button, Badge, Breadcrumb, Divider } from 'antd';
import { 
  ShoppingOutlined, 
  InboxOutlined, 
  HistoryOutlined, 
  UserOutlined, 
  DashboardOutlined,
  LogoutOutlined,
  BellOutlined,
  TransactionOutlined,
  HomeOutlined
} from '@ant-design/icons';
import { Link, useLocation } from 'react-router-dom';

const { Header, Content, Sider } = Layout;
const { Title, Text } = Typography;

interface MainLayoutProps {
  children: React.ReactNode;
}


export const MainLayout: React.FC<MainLayoutProps> = ({ children }) => {
  const location = useLocation();

  const menuItems: any[] = [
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
      key: '/sales',
      icon: <HistoryOutlined />,
      label: <Link to="/sales">Historial</Link>,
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
    },
  ];


  // Logic for Breadcrumbs
  const breadcrumbItems: any[] = [
    {
      title: <Link to="/"><HomeOutlined /></Link>,
    },
  ];

  const currentItem = menuItems.find(item => item.key === location.pathname);
  if (currentItem && location.pathname !== '/') {
    breadcrumbItems.push({
      title: <span>{currentItem.breadcrumbName}</span>,
    });
  }


  return (
    <Layout style={{ minHeight: '100vh', background: 'transparent' }}>
      <Sider
        breakpoint="lg"
        collapsedWidth="0"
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

        <div style={{ position: 'absolute', bottom: 24, width: '100%', padding: '0 24px' }}>
          <Button 
            block 
            danger 
            type="text" 
            icon={<LogoutOutlined />} 
            style={{ borderRadius: '10px', height: '44px' }}
          >
            Cerrar Sesión
          </Button>
        </div>
      </Sider>

      <Layout style={{ marginLeft: 260 }}>
        <Header className="glass-header" style={{ padding: '0 40px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Space direction="vertical" size={0}>
            <Breadcrumb items={breadcrumbItems} style={{ fontSize: '12px', marginBottom: '4px' }} />
            <Title level={4} style={{ margin: 0, fontWeight: 700 }}>
              {currentItem?.label?.props?.children || 'Dashboard'}
            </Title>
          </Space>
          
          <Space size="large">
            <Badge dot color="#6C4947">
              <Button type="text" icon={<BellOutlined style={{ fontSize: '20px' }} />} />
            </Badge>
            <Divider type="vertical" />
            <Space style={{ cursor: 'pointer', padding: '4px 12px', borderRadius: '12px', background: 'rgba(108, 73, 71, 0.03)' }} className="hover-effect">
              <div style={{ textAlign: 'right' }}>
                <Text strong style={{ display: 'block', lineHeight: 1.2, fontSize: '14px' }}>Administrador</Text>
                <Text type="secondary" style={{ fontSize: '11px' }}>Admin Role</Text>
              </div>
              <Avatar size="large" icon={<UserOutlined />} style={{ backgroundColor: '#6C4947' }} />
            </Space>
          </Space>
        </Header>

        <Content style={{ padding: '40px', minHeight: 'calc(100vh - 72px)' }} className="page-transition">
          {children}
        </Content>
      </Layout>
    </Layout>
  );
};

