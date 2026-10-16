import { useState } from 'react';
import { 
  Card, 
  Typography, 
  Row, 
  Col, 
  Statistic, 
  Button, 
  Table, 
  Tag, 
  Space, 
  InputNumber, 
  Form,
  App,
  Divider
} from 'antd';
import { 
  HistoryOutlined, 
  LockOutlined, 
  UnlockOutlined,
  CheckCircleOutlined,
  WarningOutlined
} from '@ant-design/icons';


const { Title, Text } = Typography;

export const CashPage = () => {
  const { message } = App.useApp();
  const [isSessionOpen, setIsSessionOpen] = useState(true);
  const [actualBalance, setActualBalance] = useState<number | null>(null);

  // Mock data
  const sessionInfo = {
    openingTime: '2024-03-24 08:30 AM',
    openingBalance: 200.00,
    expectedSales: 1050.40,
    totalExpected: 1250.40
  };

  const history = [
    { key: '1', date: '2024-03-23', opening: 200, closing: 1450, expected: 1450, diff: 0, status: 'close' },
    { key: '2', date: '2024-03-22', opening: 200, closing: 1120, expected: 1125, diff: -5, status: 'close' },
  ];

  const handleCloseSession = () => {
    if (actualBalance === null) {
      message.warning('Por favor, ingresa el saldo real contado en caja.');
      return;
    }
    const diff = actualBalance - sessionInfo.totalExpected;
    if (Math.abs(diff) > 0) {
      message.info(`Sesión cerrada con una diferencia de S/ ${diff.toFixed(2)}`);
    } else {
      message.success('Sesión cerrada con éxito. Caja cuadrada.');
    }
    setIsSessionOpen(false);
  };

  const columns = [
    { title: 'Fecha', dataIndex: 'date', key: 'date' },
    { title: 'Apertura', dataIndex: 'opening', key: 'opening', render: (val: number) => `S/ ${val.toFixed(2)}` },
    { title: 'Cierre Real', dataIndex: 'closing', key: 'closing', render: (val: number) => `S/ ${val.toFixed(2)}` },
    { 
      title: 'Diferencia', 
      dataIndex: 'diff', 
      key: 'diff',
      render: (diff: number) => (
        <Text type={diff < 0 ? 'danger' : (diff > 0 ? 'warning' : 'success')}>
          {diff === 0 ? 'Cuadrado' : `S/ ${diff.toFixed(2)}`}
        </Text>
      )
    },
    { 
      title: 'Estado', 
      dataIndex: 'status', 
      key: 'status',
      render: () => <Tag color="default">CERRADO</Tag>
    },
  ];

  return (
    <div className="cash-container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '32px' }}>
        <div>
          <Title level={2} style={{ margin: 0, fontWeight: 700 }}>Arqueo de Caja</Title>
          <Text type="secondary">Control de ingresos y cierre de jornada.</Text>
        </div>
        {isSessionOpen ? (
          <Tag color="success" icon={<UnlockOutlined />}>SESIÓN ABIERTA</Tag>
        ) : (
          <Tag color="error" icon={<LockOutlined />}>SESIÓN CERRADA</Tag>
        )}
      </div>

      <Row gutter={[24, 24]}>
        <Col lg={16} xs={24}>
          <Card className="glass-card" variant="borderless" title="Resumen de Sesión Actual">
            <Row gutter={[16, 16]}>
              <Col span={8}>
                <Statistic title="Saldo Inicial" value={sessionInfo.openingBalance} precision={2} prefix="S/" />
              </Col>
              <Col span={8}>
                <Statistic title="Ventas Acumuladas" value={sessionInfo.expectedSales} precision={2} prefix="S/" />
              </Col>
              <Col span={8}>
                <Statistic 
                  title="Total Esperado" 
                  value={sessionInfo.totalExpected} 
                  precision={2} 
                  prefix="S/" 
                  styles={{ content: { color: '#6C4947', fontWeight: 700 } }}
                />
              </Col>
            </Row>
            
            <Divider />
            
            {isSessionOpen ? (
              <Form layout="vertical" style={{ marginTop: '24px' }}>
                <Title level={5}>Cierre de Caja</Title>
                <Text type="secondary" style={{ display: 'block', marginBottom: '16px' }}>
                  Cuenta el efectivo físico en caja e ingresa el monto total.
                </Text>
                <Row gutter={16} align="bottom">
                  <Col span={12}>
                    <Form.Item label="Monto Real Contado">
                      <InputNumber 
                        style={{ width: '100%' }} 
                        size="large" 
                        prefix="S/" 
                        onChange={(val) => setActualBalance(val as number)}
                      />
                    </Form.Item>
                  </Col>
                  <Col span={12}>
                    <Button 
                      type="primary" 
                      block 
                      size="large" 
                      onClick={handleCloseSession}
                      style={{ marginBottom: '24px' }}
                    >
                      Cerrar Sesión Hoy
                    </Button>
                  </Col>
                </Row>
                {actualBalance !== null && (
                  <div style={{ padding: '16px', background: 'rgba(108, 73, 71, 0.05)', borderRadius: '8px' }}>
                    <Space>
                      {actualBalance === sessionInfo.totalExpected ? (
                        <CheckCircleOutlined style={{ color: '#8B9467' }} />
                      ) : (
                        <WarningOutlined style={{ color: '#A63D40' }} />
                      )}
                      <Text strong>
                        Diferencia: S/ {(actualBalance - sessionInfo.totalExpected).toFixed(2)}
                      </Text>
                    </Space>
                  </div>
                )}
              </Form>
            ) : (
              <div style={{ padding: '40px', textAlign: 'center' }}>
                <CheckCircleOutlined style={{ fontSize: '48px', color: '#8B9467' }} />
                <Title level={4}>Día Finalizado</Title>
                <Button onClick={() => setIsSessionOpen(true)}>Abrir Nueva Sesión (Mañana)</Button>
              </div>
            )}
          </Card>
        </Col>

        <Col lg={8} xs={24}>
          <Card 
            className="glass-card" 
            variant="borderless" 
            title={<span><HistoryOutlined /> Historial Reciente</span>}
          >
            <Table 
              columns={columns} 
              dataSource={history} 
              pagination={false} 
              size="small"
              style={{ background: 'transparent' }}
            />
          </Card>
        </Col>
      </Row>
    </div>
  );
};
