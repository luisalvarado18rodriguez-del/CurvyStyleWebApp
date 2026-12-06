import { useEffect, useState } from 'react';
import { App, Button, Card, Col, Empty, List, Row, Spin, Statistic, Table, Tag, Typography } from 'antd';
import {
  RiseOutlined,
  ShoppingOutlined,
  TransactionOutlined,
  WarningOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { Link } from 'react-router-dom';
import { useAuth } from '../../../context/AuthContext';
import { dashboardService, type DashboardSummary } from '../services/dashboardService';

const { Title, Text } = Typography;
const soles = (value: number) => `S/ ${Number(value).toFixed(2)}`;

export const DashboardPage = () => {
  const { message } = App.useApp();
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      setSummary(await dashboardService.getSummary());
    } catch (error: any) {
      message.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  if (loading && !summary)
    return <div style={{ textAlign: 'center', padding: 60 }}><Spin size="large" /></div>;
  if (!summary) return <Empty description="No se pudo cargar el resumen" />;

  const { today } = summary;
  const stats = [
    { title: isAdmin ? 'Ventas de hoy (tienda)' : 'Mis ventas de hoy', value: soles(today.total), icon: <RiseOutlined />, color: '#6C4947' },
    { title: 'Prendas vendidas', value: String(today.units), icon: <ShoppingOutlined />, color: '#8B9467' },
    { title: 'Tallas con stock bajo', value: String(summary.lowStock.length), icon: <WarningOutlined />, color: '#D4A373' },
    {
      title: 'Mi caja',
      value: summary.cashSession ? soles(summary.cashSession.expectedBalance) : 'Cerrada',
      icon: <TransactionOutlined />,
      color: '#A63D40',
    },
  ];

  const columns = [
    { title: 'Hora', dataIndex: 'createdAt', key: 'createdAt', render: (d: string) => dayjs(d).format('DD/MM HH:mm') },
    ...(isAdmin ? [{ title: 'Vendedor', dataIndex: 'sellerName', key: 'sellerName' }] : []),
    { title: 'Prendas', dataIndex: 'units', key: 'units' },
    {
      title: 'Pago',
      dataIndex: 'methods',
      key: 'methods',
      render: (methods: string[]) => methods.map((m) => <Tag key={m}>{m}</Tag>),
    },
    { title: 'Total', dataIndex: 'total', key: 'total', render: (v: number) => <Text strong>{soles(v)}</Text> },
  ];

  return (
    <div className="dashboard-container" style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', gap: 16, flexWrap: 'wrap' }}>
        <div>
          <Title level={2} style={{ margin: 0, fontWeight: 700 }}>Resumen de hoy</Title>
          <Text type="secondary">
            {today.orders} venta{today.orders === 1 ? '' : 's'} · Efectivo {soles(today.byMethod.cash)} · Yape/Plin {soles(today.byMethod.yape)} · Tarjeta {soles(today.byMethod.card)}
          </Text>
        </div>
        <Button icon={<ReloadOutlined />} onClick={load} loading={loading}>Actualizar</Button>
      </div>

      <Row gutter={[24, 24]}>
        {stats.map((stat, idx) => (
          <Col xs={24} sm={12} lg={6} key={stat.title}>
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

      <Row gutter={[24, 24]} style={{ marginTop: '24px' }}>
        <Col xs={24} lg={16}>
          <Card
            title={<Title level={4} style={{ margin: 0 }}>Ventas recientes</Title>}
            extra={<Link to="/pos">Nueva venta</Link>}
            className="glass-card"
            variant="borderless"
          >
            <Table
              rowKey="id"
              columns={columns}
              dataSource={summary.recent}
              pagination={false}
              scroll={{ x: true }}
              locale={{ emptyText: 'Aún no hay ventas' }}
              style={{ background: 'transparent' }}
            />
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card
            title={<Title level={4} style={{ margin: 0 }}>Stock bajo</Title>}
            extra={<Link to="/inventory">Inventario</Link>}
            className="glass-card"
            variant="borderless"
          >
            <List
              size="small"
              dataSource={summary.lowStock}
              locale={{ emptyText: 'Todo con stock' }}
              renderItem={(v) => (
                <List.Item>
                  <Text>{v.productName} <Tag>Talla {v.size}</Tag></Text>
                  <Text strong type={v.stock === 0 ? 'danger' : 'warning'}>{v.stock === 0 ? 'Agotado' : `${v.stock} uds`}</Text>
                </List.Item>
              )}
            />
          </Card>
        </Col>
      </Row>
    </div>
  );
};
