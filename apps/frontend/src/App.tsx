import { Button, ConfigProvider, Layout, Typography, Space, Card } from 'antd';
import { curvystyleTheme } from './theme';
import './index.css';

const { Header, Content, Footer } = Layout;
const { Title } = Typography;

function App() {
  return (
    <ConfigProvider theme={curvystyleTheme}>
      <Layout style={{ minHeight: '100vh' }}>
        <Header style={{ background: '#fff', borderBottom: '1px solid #f0f0f0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 48px' }}>
          <Title level={3} style={{ margin: 0 }}>Curvystyle</Title>
          <Space>
            <Button type="text">Productos</Button>
            <Button type="text">Ventas</Button>
            <Button type="primary">Inventario</Button>
          </Space>
        </Header>
        
        <Content style={{ padding: '48px' }}>
          <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
            <Card className="glass-card" bordered={false} style={{ textAlign: 'center', padding: '40px 0' }}>
              <Title>Software POS Premium</Title>
              <Typography.Text type="secondary" style={{ fontSize: '18px', display: 'block', marginBottom: '24px' }}>
                Gestión comercial y operativa enfocada en el control de tallas y arqueo de caja.
              </Typography.Text>
              <Space size="large">
                <Button type="primary" size="large">Nueva Venta</Button>
                <Button size="large">Ver Inventario</Button>
              </Space>
            </Card>
          </div>
        </Content>

        <Footer style={{ textAlign: 'center', background: 'transparent' }}>
          Curvystyle ©{new Date().getFullYear()} — Elegancia en cada curva
        </Footer>
      </Layout>
    </ConfigProvider>
  );
}

export default App;
