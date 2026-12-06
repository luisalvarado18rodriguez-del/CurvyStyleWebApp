import { useEffect, useState } from 'react';
import {
  Alert,
  App,
  Button,
  Card,
  Col,
  Empty,
  Form,
  Input,
  InputNumber,
  List,
  Row,
  Segmented,
  Space,
  Spin,
  Statistic,
  Table,
  Tag,
  Typography,
} from 'antd';
import {
  ArrowDownOutlined,
  ArrowUpOutlined,
  CheckCircleOutlined,
  HistoryOutlined,
  LockOutlined,
  UnlockOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { useAuth } from '../../../context/AuthContext';
import {
  cashService,
  type CashSession,
  type CountResult,
  type SessionDetail,
} from '../services/cashService';

const { Title, Text } = Typography;
const soles = (value: number | null | undefined) => `S/ ${Number(value ?? 0).toFixed(2)}`;

const DifferenceText = ({ value }: { value: number }) =>
  value === 0 ? (
    <Text type="success"><CheckCircleOutlined /> Cuadrado</Text>
  ) : (
    <Text type={value < 0 ? 'danger' : 'warning'}>
      <WarningOutlined /> {value > 0 ? '+' : ''}{soles(value)}
    </Text>
  );

export const CashPage = () => {
  const { message, modal } = App.useApp();
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<SessionDetail | null>(null);
  const [history, setHistory] = useState<CashSession[]>([]);
  const [busy, setBusy] = useState(false);
  const [countResult, setCountResult] = useState<CountResult | null>(null);
  const [openForm] = Form.useForm();
  const [movementForm] = Form.useForm();
  const [countForm] = Form.useForm();

  const load = async () => {
    setLoading(true);
    try {
      const [active, sessions] = await Promise.all([
        cashService.getActiveSession(),
        cashService.getSessions(),
      ]);
      setDetail(active ? await cashService.getSessionDetail(active.id) : null);
      setHistory(sessions);
    } catch (error: any) {
      message.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const run = async (action: () => Promise<unknown>, success: string) => {
    setBusy(true);
    try {
      await action();
      message.success(success);
      await load();
      return true;
    } catch (error: any) {
      message.error(error.message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const openSession = (values: { openingBalance: number }) =>
    run(() => cashService.openSession(values.openingBalance), 'Caja abierta');

  const addMovement = async (values: { type: 'ingreso' | 'egreso'; amount: number; reason: string }) => {
    if (!detail) return;
    if (await run(() => cashService.addTransaction(detail.session.id, values), 'Movimiento registrado'))
      movementForm.resetFields();
  };

  const count = async () => {
    if (!detail) return;
    const values = await countForm.validateFields();
    setBusy(true);
    try {
      setCountResult(
        await cashService.count({ sessionId: detail.session.id, ...values }),
      );
    } catch (error: any) {
      message.error(error.message);
    } finally {
      setBusy(false);
    }
  };

  const close = async () => {
    if (!detail) return;
    const { countedCash, observation } = await countForm.validateFields();
    const difference = Math.round((countedCash - detail.session.expectedBalance) * 100) / 100;
    modal.confirm({
      title: 'Cerrar caja',
      content: (
        <>
          Efectivo esperado {soles(detail.session.expectedBalance)}, contado {soles(countedCash)}.{' '}
          <DifferenceText value={difference} />
          <br />Después de cerrar no podrás vender hasta abrir otra caja.
        </>
      ),
      okText: 'Cerrar caja',
      cancelText: 'Cancelar',
      onOk: async () => {
        if (await run(() => cashService.closeSession(detail.session.id, countedCash, observation), 'Caja cerrada')) {
          countForm.resetFields();
          setCountResult(null);
        }
      },
    });
  };

  const historyColumns = [
    ...(isAdmin ? [{ title: 'Vendedor', dataIndex: 'userName', key: 'userName' }] : []),
    { title: 'Apertura', dataIndex: 'openedAt', key: 'openedAt', render: (d: string) => dayjs(d).format('DD/MM HH:mm') },
    { title: 'Esperado', dataIndex: 'expectedBalance', key: 'expected', render: soles },
    { title: 'Contado', dataIndex: 'actualBalance', key: 'actual', render: (v: number | null) => (v === null ? '—' : soles(v)) },
    {
      title: 'Diferencia',
      dataIndex: 'difference',
      key: 'difference',
      render: (v: number | null, row: CashSession) => (row.status === 'open' || v === null ? '—' : <DifferenceText value={v} />),
    },
    {
      title: 'Estado',
      dataIndex: 'status',
      key: 'status',
      render: (s: string) => <Tag color={s === 'open' ? 'success' : 'default'}>{s === 'open' ? 'ABIERTA' : 'CERRADA'}</Tag>,
    },
  ];

  if (loading)
    return <div style={{ textAlign: 'center', padding: 60 }}><Spin size="large" /></div>;

  const session = detail?.session;
  const movementsIn = detail?.transactions.filter((t) => t.type === 'ingreso').reduce((s, t) => s + t.amount, 0) ?? 0;
  const movementsOut = detail?.transactions.filter((t) => t.type === 'egreso').reduce((s, t) => s + t.amount, 0) ?? 0;

  return (
    <div className="cash-container page-transition">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '32px', gap: 16, flexWrap: 'wrap' }}>
        <div>
          <Title level={2} style={{ margin: 0, fontWeight: 700 }}>Caja</Title>
          <Text type="secondary">Apertura, movimientos, arqueo y cierre de tu caja.</Text>
        </div>
        {session ? (
          <Tag color="success" icon={<UnlockOutlined />}>ABIERTA DESDE {dayjs(session.openedAt).format('HH:mm')}</Tag>
        ) : (
          <Tag color="default" icon={<LockOutlined />}>CERRADA</Tag>
        )}
      </div>

      <Row gutter={[24, 24]}>
        <Col lg={16} xs={24}>
          {!session || !detail ? (
            <Card className="glass-card" variant="borderless" title="Abrir caja">
              <Text type="secondary" style={{ display: 'block', marginBottom: 16 }}>
                Cuenta el efectivo con el que empiezas (el sencillo) y ábrela para poder vender.
              </Text>
              <Form form={openForm} layout="inline" onFinish={openSession} initialValues={{ openingBalance: 0 }}>
                <Form.Item name="openingBalance" rules={[{ required: true, message: 'Ingresa el monto' }]}>
                  <InputNumber size="large" prefix="S/" min={0} precision={2} style={{ width: 200 }} />
                </Form.Item>
                <Button type="primary" size="large" htmlType="submit" loading={busy}>Abrir caja</Button>
              </Form>
            </Card>
          ) : (
            <Space orientation="vertical" size={24} style={{ width: '100%' }}>
              <Card className="glass-card" variant="borderless" title="Resumen">
                <Row gutter={[16, 16]}>
                  <Col xs={12} md={6}><Statistic title="Saldo inicial" value={session.openingBalance} precision={2} prefix="S/" /></Col>
                  <Col xs={12} md={6}><Statistic title="Ventas en efectivo" value={detail.totals.cash} precision={2} prefix="S/" /></Col>
                  <Col xs={12} md={6}><Statistic title="Ingresos − egresos" value={movementsIn - movementsOut} precision={2} prefix="S/" /></Col>
                  <Col xs={12} md={6}>
                    <Statistic title="Efectivo esperado" value={session.expectedBalance} precision={2} prefix="S/" styles={{ content: { color: '#6C4947', fontWeight: 700 } }} />
                  </Col>
                </Row>
                <Text type="secondary" style={{ display: 'block', marginTop: 16 }}>
                  {detail.sales.count} venta{detail.sales.count === 1 ? '' : 's'} por {soles(detail.sales.total)} · Yape/Plin {soles(detail.totals.yape)} · Tarjeta {soles(detail.totals.card)}
                </Text>
              </Card>

              <Card className="glass-card" variant="borderless" title="Ingreso o egreso de efectivo">
                <Form form={movementForm} layout="vertical" onFinish={addMovement} initialValues={{ type: 'egreso' }}>
                  <Row gutter={12}>
                    <Col xs={24} md={7}>
                      <Form.Item name="type" label="Tipo">
                        <Segmented block options={[{ label: 'Egreso', value: 'egreso' }, { label: 'Ingreso', value: 'ingreso' }]} />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={6}>
                      <Form.Item name="amount" label="Monto" rules={[{ required: true, message: 'Monto' }]}>
                        <InputNumber prefix="S/" min={0.01} precision={2} style={{ width: '100%' }} />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={8}>
                      <Form.Item name="reason" label="Motivo" rules={[{ required: true, message: 'Motivo' }]}>
                        <Input maxLength={200} placeholder="Ej. Pago de movilidad" />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={3} style={{ display: 'flex', alignItems: 'end' }}>
                      <Form.Item style={{ width: '100%' }}>
                        <Button htmlType="submit" block loading={busy}>Registrar</Button>
                      </Form.Item>
                    </Col>
                  </Row>
                </Form>
                <List
                  size="small"
                  dataSource={detail.transactions}
                  locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Sin movimientos" /> }}
                  renderItem={(t) => (
                    <List.Item>
                      <Space>
                        {t.type === 'ingreso' ? <ArrowUpOutlined style={{ color: '#52c41a' }} /> : <ArrowDownOutlined style={{ color: '#f5222d' }} />}
                        <Text>{t.reason}</Text>
                        <Text type="secondary" style={{ fontSize: 12 }}>{dayjs(t.createdAt).format('HH:mm')}</Text>
                      </Space>
                      <Text strong>{t.type === 'egreso' ? '−' : '+'}{soles(t.amount)}</Text>
                    </List.Item>
                  )}
                />
              </Card>

              <Card className="glass-card" variant="borderless" title="Arqueo y cierre">
                <Text type="secondary" style={{ display: 'block', marginBottom: 16 }}>
                  Cuenta el efectivo del cajón y revisa lo cobrado por Yape/Plin y tarjeta.
                </Text>
                <Form form={countForm} layout="vertical" initialValues={{ countedYape: detail.totals.yape, countedCard: detail.totals.card }}>
                  <Row gutter={12}>
                    <Col xs={24} md={8}>
                      <Form.Item name="countedCash" label="Efectivo contado" rules={[{ required: true, message: 'Ingresa el efectivo' }]}>
                        <InputNumber prefix="S/" min={0} precision={2} size="large" style={{ width: '100%' }} />
                      </Form.Item>
                    </Col>
                    <Col xs={12} md={8}>
                      <Form.Item name="countedYape" label="Yape/Plin" rules={[{ required: true }]}>
                        <InputNumber prefix="S/" min={0} precision={2} size="large" style={{ width: '100%' }} />
                      </Form.Item>
                    </Col>
                    <Col xs={12} md={8}>
                      <Form.Item name="countedCard" label="Tarjeta" rules={[{ required: true }]}>
                        <InputNumber prefix="S/" min={0} precision={2} size="large" style={{ width: '100%' }} />
                      </Form.Item>
                    </Col>
                  </Row>
                  <Form.Item name="observation" label="Observación (opcional)">
                    <Input maxLength={500} />
                  </Form.Item>
                </Form>
                {countResult && (
                  <Alert
                    type={Object.values(countResult.difference).every((d) => d === 0) ? 'success' : 'warning'}
                    showIcon
                    style={{ marginBottom: 16, borderRadius: 12 }}
                    title="Resultado del arqueo"
                    description={
                      <Space orientation="vertical" size={2}>
                        <span>Efectivo: sistema {soles(countResult.system.cash)} · <DifferenceText value={countResult.difference.cash} /></span>
                        <span>Yape/Plin: sistema {soles(countResult.system.yape)} · <DifferenceText value={countResult.difference.yape} /></span>
                        <span>Tarjeta: sistema {soles(countResult.system.card)} · <DifferenceText value={countResult.difference.card} /></span>
                      </Space>
                    }
                  />
                )}
                <Space wrap>
                  <Button size="large" onClick={count} loading={busy}>Registrar arqueo</Button>
                  <Button type="primary" size="large" danger onClick={close} loading={busy}>Cerrar caja</Button>
                </Space>
              </Card>
            </Space>
          )}
        </Col>

        <Col lg={8} xs={24}>
          <Card
            className="glass-card"
            variant="borderless"
            title={<span><HistoryOutlined /> {isAdmin ? 'Cajas de la tienda' : 'Mis cajas'}</span>}
          >
            <Table
              rowKey="id"
              columns={historyColumns}
              dataSource={history}
              pagination={{ pageSize: 8 }}
              size="small"
              scroll={{ x: true }}
              style={{ background: 'transparent' }}
            />
          </Card>
        </Col>
      </Row>
    </div>
  );
};
