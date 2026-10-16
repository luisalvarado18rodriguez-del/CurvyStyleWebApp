import { Row, Col, Card, Statistic, Typography, Table, Tag, Space, Button } from 'antd';
import { 
  RiseOutlined, 
  ShoppingOutlined, 
  UserOutlined, 
  TransactionOutlined,
  ExportOutlined,
  FilterOutlined
} from '@ant-design/icons';

const { Title, Text } = Typography;

export const DashboardPage = () => {
  // Mock data for initial view
  const stats = [
    { title: 'Ventas del Día', value: 'S/ 1,250.40', icon: <RiseOutlined />, color: '#6C4947' },
    { title: 'Productos Vendidos', value: '42', icon: <ShoppingOutlined />, color: '#8B9467' },
    { title: 'Nuevos Clientes', value: '8', icon: <UserOutlined />, color: '#D4A373' },
    { title: 'Caja Actual', value: 'S/ 350.00', icon: <TransactionOutlined />, color: '#A63D40' },
  ];

  const recentSales = [
    { key: '1', date: '2024-03-24 14:30', items: '2', total: 'S/ 120.00', status: 'confirmada' },
    { key: '2', date: '2024-03-24 13:15', items: '1', total: 'S/ 85.00', status: 'confirmada' },
    { key: '3', date: '2024-03-24 12:45', items: '3', total: 'S/ 245.00', status: 'cancelada' },
  ];

  const columns = [
    { title: 'Fecha/Hora', dataIndex: 'date', key: 'date' },
    { title: 'Artículos', dataIndex: 'items', key: 'items' },
    { title: 'Total', dataIndex: 'total', key: 'total', render: (text: string) => <Text strong>{text}</Text> },
    { 
      title: 'Estado', 
      dataIndex: 'status', 
      key: 'status',
      render: (status: string) => (
        <Tag color={status === 'confirmada' ? 'success' : 'error'} style={{ borderRadius: '6px' }}>
          {status.toUpperCase()}
        </Tag>
      )
    },
  ];

  return (
    <div className="dashboard-container" style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <div>
          <Title level={2} style={{ margin: 0, fontWeight: 700 }}>Resumen de Actividad</Title>
          <Text type="secondary">Bienvenido de nuevo, aquí tienes lo más relevante de hoy.</Text>
        </div>
        <Space>
          <Button icon={<FilterOutlined />}>Filtrar</Button>
          <Button type="primary" icon={<ExportOutlined />}>Reporte</Button>
        </Space>
      </div>

      <Row gutter={[24, 24]}>
        {stats.map((stat, idx) => (
          <Col xs={24} sm={12} lg={6} key={idx}>
            <Card 
              className="glass-card stagger-card" 
              variant="borderless" 
              style={{ overflow: 'hidden', position: 'relative', animationDelay: `${idx * 0.1}s` }}
            >

              <div style={{ position: 'absolute', right: '-10px', bottom: '-10px', fontSize: '64px', opacity: 0.05, color: stat.color }}>
                {stat.icon}
              </div>
              <Statistic
                title={<Text type="secondary" style={{ fontSize: '14px' }}>{stat.title}</Text>}
                value={stat.value}
                prefix={stat.icon}
                styles={{ content: { color: stat.color, fontWeight: 700, fontSize: '24px' } }}
              />
            </Card>
          </Col>
        ))}
      </Row>

      <Row gutter={[24, 24]} style={{ marginTop: '24px', flex: 1, minHeight: 0 }}>
        <Col span={24} style={{ height: '100%' }}>
          <Card 
            title={<Title level={4} style={{ margin: 0 }}>Ventas Recientes</Title>} 
            extra={<Button type="link">Ver todo</Button>}
            className="glass-card"
            variant="borderless"
            style={{ height: '100%', display: 'flex', flexDirection: 'column' }}
            styles={{ body: { flex: 1, minHeight: 0, overflow: 'auto' } }}
          >
            <Table 
              columns={columns} 
              dataSource={recentSales} 
              pagination={false} 
              style={{ background: 'transparent' }}
            />
          </Card>
        </Col>
      </Row>
    </div>
  );
};
