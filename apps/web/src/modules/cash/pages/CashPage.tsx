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
  Row,
  Segmented,
  Select,
  Space,
  Spin,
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
import { ListRow, RowList } from '../../../components/RowList';
import { useAuth } from '../../../context/AuthContext';
import { useIsMobile } from '../../../hooks/useIsMobile';
import { PeriodPicker, periodRange, periodText, type PeriodValue } from '../../../components/PeriodPicker';
import { userService } from '../../users/services/userService';
import { PageHeader } from '../../../components/PageHeader';
import {
  cashService,
  type CashSession,
  type CountResult,
  type SessionDetail,
} from '../services/cashService';

const { Text } = Typography;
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
  const isMobile = useIsMobile();
  const [detail, setDetail] = useState<SessionDetail | null>(null);
  const [history, setHistory] = useState<CashSession[]>([]);
  // Admin filters for "Cajas de la tienda": the day they were opened and who.
  const [histPeriod, setHistPeriod] = useState<PeriodValue>({ period: 'today', custom: null });
  const [histSeller, setHistSeller] = useState<number | undefined>();
  const [sellers, setSellers] = useState<{ id: number; fullName: string }[]>([]);
  const [histFrom, histTo] = periodRange(histPeriod);

  const loadHistory = async () => {
    try {
      setHistory(
        await cashService.getSessions(
          isAdmin
            ? { from: histFrom.format('YYYY-MM-DD'), to: histTo.format('YYYY-MM-DD'), userId: histSeller }
            : {},
        ),
      );
    } catch (error: any) {
      message.error(error.message);
    }
  };
  const [busy, setBusy] = useState(false);
  const [countResult, setCountResult] = useState<CountResult | null>(null);
  const [openForm] = Form.useForm();
  const [movementForm] = Form.useForm();
  const [countForm] = Form.useForm();

  const load = async () => {
    setLoading(true);
    try {
      const active = await cashService.getActiveSession();
      setDetail(active ? await cashService.getSessionDetail(active.id) : null);
      await loadHistory();
    } catch (error: any) {
      message.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    if (!isAdmin) return;
    void loadHistory();
  }, [histFrom.format('YYYY-MM-DD'), histTo.format('YYYY-MM-DD'), histSeller]);

  useEffect(() => {
    if (!isAdmin) return;
    userService
      .getUsers()
      .then((users: { id: number; fullName: string }[]) => setSellers(users))
      .catch(() => setSellers([]));
  }, [isAdmin]);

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
    const expected = detail.session.expectedBalance;
    modal.confirm({
      title: 'Cerrar caja',
      content:
        isAdmin && expected !== undefined ? (
          <>
            Efectivo esperado {soles(expected)}, contado {soles(countedCash)}.{' '}
            <DifferenceText value={Math.round((countedCash - expected) * 100) / 100} />
            <br />Después de cerrar no podrás vender hasta abrir otra caja.
          </>
        ) : (
          <>
            Vas a cerrar tu caja con {soles(countedCash)} de efectivo contado. La administradora revisará el cuadre.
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
    ...(isAdmin ? [{ title: 'Vendedora', dataIndex: 'userName', key: 'userName', render: (name: string) => <Text strong>{name}</Text> }] : []),
    { title: 'Apertura', dataIndex: 'openedAt', key: 'openedAt', render: (d: string) => dayjs(d).format('DD/MM HH:mm') },
    ...(isAdmin ? [
    { title: 'Cierre', dataIndex: 'closedAt', key: 'closedAt', render: (d: string | null) => (d ? dayjs(d).format('DD/MM HH:mm') : '—') },
    { title: 'Inicial', dataIndex: 'openingBalance', key: 'opening', render: soles },
    { title: 'Esperado', dataIndex: 'expectedBalance', key: 'expected', render: soles },
    { title: 'Contado', dataIndex: 'actualBalance', key: 'actual', render: (v: number | null) => (v === null ? '—' : soles(v)) },
    {
      title: 'Diferencia',
      dataIndex: 'difference',
      key: 'difference',
      render: (v: number | null, row: CashSession) => (row.status === 'open' || v === null ? '—' : <DifferenceText value={v} />),
    },
    ] : []),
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
      <PageHeader title="Caja" subtitle="Apertura, movimientos, arqueo y cierre de tu caja." />
      {(
        // The state of the till first, as a card.
        <div className="m-hero">
          <span className="m-hero-label">{session ? <><UnlockOutlined /> Caja abierta desde {dayjs(session.openedAt).format('HH:mm')}</> : <><LockOutlined /> Caja cerrada</>}</span>
          {session ? (
            <>
              {isAdmin && session.expectedBalance !== undefined ? (
                <>
                  <div className="m-hero-value">{soles(session.expectedBalance)}</div>
                  <span className="m-hero-sub">Efectivo que debería haber en el cajón</span>
                </>
              ) : (
                <>
                  <div className="m-hero-value">{detail?.sales.count ?? 0}</div>
                  <span className="m-hero-sub">venta{detail?.sales.count === 1 ? '' : 's'} registrada{detail?.sales.count === 1 ? '' : 's'} en esta caja</span>
                </>
              )}
            </>
          ) : (
            <span className="m-hero-sub" style={{ marginTop: 8 }}>Ábrela con el sencillo que tienes para poder vender.</span>
          )}
        </div>
      )}

      <Row gutter={[24, 24]}>
        <Col lg={isAdmin ? 24 : 16} xs={24}>
          {!session || !detail ? (
            <Card className="glass-card" variant="borderless" title="Abrir caja">
              <Text type="secondary" style={{ display: 'block', marginBottom: 16 }}>
                Cuenta el efectivo con el que empiezas (el sencillo) y ábrela para poder vender.
              </Text>
              <Form form={openForm} layout={isMobile ? 'vertical' : 'inline'} onFinish={openSession} initialValues={{ openingBalance: 0 }}>
                <Form.Item name="openingBalance" rules={[{ required: true, message: 'Ingresa el monto' }]} style={isMobile ? { marginBottom: 12 } : undefined}>
                  <InputNumber size="large" prefix="S/" min={0} precision={2} style={{ width: isMobile ? '100%' : 200 }} />
                </Form.Item>
                <Button type="primary" size="large" htmlType="submit" loading={busy} block={isMobile} style={isMobile ? { height: 52, borderRadius: 14 } : undefined}>
                  Abrir caja
                </Button>
              </Form>
            </Card>
          ) : (
            <Space orientation="vertical" size={24} style={{ width: '100%' }}>
              {isAdmin && detail.totals && session.expectedBalance !== undefined && (
              <Card className="glass-card" variant="borderless" title="Resumen de esta caja">
                {/* Everything sold, by method; only the cash part ends up in the drawer. */}
                <Text type="secondary" style={{ fontSize: 13 }}>Ventas ({detail.sales.count})</Text>
                <div style={{ fontSize: 30, fontWeight: 800, color: '#3b2726', letterSpacing: -0.5 }}>{soles(detail.sales.total ?? 0)}</div>
                <div className="cash-split">
                  <div><span>Efectivo</span><strong>{soles(detail.totals.cash)}</strong></div>
                  <div><span>Yape/Plin</span><strong>{soles(detail.totals.yape)}</strong></div>
                  <div><span>Tarjeta</span><strong>{soles(detail.totals.card)}</strong></div>
                </div>

                <Text type="secondary" style={{ display: 'block', fontSize: 13, margin: '18px 0 6px' }}>Efectivo en el cajón</Text>
                <div className="cash-calc">
                  <div><span>Saldo inicial</span><span>{soles(session.openingBalance)}</span></div>
                  <div><span>+ Ventas en efectivo</span><span>{soles(detail.totals.cash)}</span></div>
                  <div><span>+ Ingresos − egresos</span><span>{soles(movementsIn - movementsOut)}</span></div>
                  <div className="total"><span>Debería haber</span><span>{soles(session.expectedBalance)}</span></div>
                </div>
                <Text type="secondary" style={{ display: 'block', fontSize: 12, marginTop: 8 }}>
                  Yape/Plin y tarjeta no entran al cajón: llegan a la cuenta, por eso no suman aquí.
                </Text>
              </Card>
              )}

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
                <RowList
                  items={detail.transactions}
                  rowKey="id"
                  empty={<Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Sin movimientos" />}
                  renderItem={(t) => (
                    <ListRow
                      compact
                      avatar={t.type === 'ingreso' ? <ArrowUpOutlined style={{ color: '#52c41a' }} /> : <ArrowDownOutlined style={{ color: '#f5222d' }} />}
                      title={<Space><Text>{t.reason}</Text><Text type="secondary" style={{ fontSize: 12 }}>{dayjs(t.createdAt).format('HH:mm')}</Text></Space>}
                      extra={<Text strong>{t.type === 'egreso' ? '−' : '+'}{soles(t.amount)}</Text>}
                    />
                  )}
                />
              </Card>

              <Card className="glass-card" variant="borderless" title="Arqueo y cierre">
                <Text type="secondary" style={{ display: 'block', marginBottom: 16 }}>
                  Cuenta el efectivo del cajón y suma lo recibido por Yape/Plin (en tu app) y por tarjeta (en los vouchers del POS).
                  {isAdmin ? ' Al registrar verás si hay diferencias.' : ' La administradora revisará si cuadra.'}
                </Text>
                {/* A blind count: nothing here shows what the system expects; the
                    differences appear only after registering it. */}
                <Form form={countForm} layout="vertical">
                  <Row gutter={12}>
                    <Col xs={24} md={8}>
                      <Form.Item
                        name="countedCash"
                        label="Efectivo contado"
                        rules={[{ required: true, message: 'Ingresa el efectivo' }]}
                      >
                        <InputNumber prefix="S/" min={0} precision={2} size="large" style={{ width: '100%' }} />
                      </Form.Item>
                    </Col>
                    <Col xs={12} md={8}>
                      <Form.Item name="countedYape" label="Recibido por Yape/Plin" rules={[{ required: true, message: "Ingresa lo recibido (0 si nada)" }]}>
                        <InputNumber prefix="S/" min={0} precision={2} size="large" style={{ width: '100%' }} />
                      </Form.Item>
                    </Col>
                    <Col xs={12} md={8}>
                      <Form.Item name="countedCard" label="Recibido por tarjeta" rules={[{ required: true, message: "Ingresa lo recibido (0 si nada)" }]}>
                        <InputNumber prefix="S/" min={0} precision={2} size="large" style={{ width: '100%' }} />
                      </Form.Item>
                    </Col>
                  </Row>
                  <Form.Item name="observation" label="Observación (opcional)">
                    <Input maxLength={500} />
                  </Form.Item>
                </Form>
                {countResult && !countResult.difference && (
                  <Alert
                    type="success"
                    showIcon
                    style={{ marginBottom: 16, borderRadius: 12 }}
                    title="Arqueo registrado"
                    description="La administradora revisará el resultado. Ya puedes cerrar la caja."
                  />
                )}
                {countResult?.difference && countResult.system && (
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

        <Col lg={isAdmin ? 24 : 8} xs={24}>
          <Card
            className="glass-card"
            variant="borderless"
            title={<span><HistoryOutlined /> {isAdmin ? 'Cajas de la tienda' : 'Mis cajas'}</span>}
          >
            {isAdmin && (
              <>
                <div style={{ display: 'flex', flexDirection: isMobile ? 'column' : 'row', gap: 10, marginBottom: 12 }}>
                  <PeriodPicker value={histPeriod} onChange={setHistPeriod} />
                  <Select
                    allowClear
                    placeholder="Todas las vendedoras"
                    value={histSeller}
                    onChange={setHistSeller}
                    options={sellers.map((u) => ({ label: u.fullName, value: u.id }))}
                    style={{ width: isMobile ? '100%' : 280 }}
                  />
                </div>
                {/* What needs attention first: still open, and with differences. */}
                <div className="cash-split" style={{ marginBottom: 14 }}>
                  <div><span>Cajas {periodText(histPeriod)}</span><strong>{history.length}</strong></div>
                  <div><span>Abiertas</span><strong>{history.filter((h) => h.status === 'open').length}</strong></div>
                  <div>
                    <span>Con diferencia</span>
                    <strong style={{ color: history.some((h) => h.status === 'closed' && h.difference) ? '#c0392b' : undefined }}>
                      {history.filter((h) => h.status === 'closed' && h.difference).length}
                    </strong>
                  </div>
                </div>
              </>
            )}
            {isMobile ? (
              <div className="m-list" style={{ border: 0 }}>
                {history.map((row) => (
                  <div key={row.id} className="m-row" style={{ paddingInline: 0 }}>
                    <div className="m-row-main">
                      <span className="m-row-title">{isAdmin && row.userName ? row.userName : dayjs(row.openedAt).format('ddd D MMM')}</span>
                      <span className="m-row-sub">
                        {dayjs(row.openedAt).format('DD/MM HH:mm')}
                        {row.closedAt ? ` → ${dayjs(row.closedAt).format('HH:mm')}` : ''}
                        {isAdmin && row.expectedBalance !== undefined ? ` · esperado ${soles(row.expectedBalance)}` : ''}
                        {isAdmin && row.actualBalance != null ? ` · contado ${soles(row.actualBalance)}` : ''}
                      </span>
                    </div>
                    <div className="m-row-end">
                      <span className={`m-pill ${row.status === 'open' ? 'green' : ''}`}>{row.status === 'open' ? 'Abierta' : 'Cerrada'}</span>
                      {isAdmin && row.status === 'closed' && row.difference != null && (
                        <span className="m-row-sub" style={{ marginTop: 4 }}><DifferenceText value={row.difference} /></span>
                      )}
                    </div>
                  </div>
                ))}
                {history.length === 0 && <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Sin cajas" />}
              </div>
            ) : (
            <Table
              rowKey="id"
              columns={historyColumns}
              dataSource={history}
              pagination={{ pageSize: isAdmin ? 10 : 8, hideOnSinglePage: true }}
              size={isAdmin ? 'middle' : 'small'}
              scroll={{ x: true }}
              locale={{ emptyText: isAdmin ? `No se abrieron cajas ${periodText(histPeriod)}` : 'Sin cajas' }}
              style={{ background: 'transparent' }}
            />
            )}
          </Card>
        </Col>
      </Row>
    </div>
  );
};
