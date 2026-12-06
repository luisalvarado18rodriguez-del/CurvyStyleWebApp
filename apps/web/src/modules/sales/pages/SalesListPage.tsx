import { useEffect, useMemo, useState } from 'react';
import { App, Button, Select, Spin, Typography } from 'antd';
import {
  RightOutlined,
  CheckOutlined,
  LockOutlined,
  PlusOutlined,
  WalletOutlined,
  MobileOutlined,
  CreditCardOutlined,
} from '@ant-design/icons';
import { Link } from 'react-router-dom';
import dayjs, { type Dayjs } from 'dayjs';
import { useAuth } from '../../../context/AuthContext';
import { useIsMobile } from '../../../hooks/useIsMobile';
import { Sheet } from '../../../components/Sheet';
import { PageHeader } from '../../../components/PageHeader';
import { userService } from '../../users/services/userService';
import { salesService, type SaleOrder } from '../services/salesService';
import { cashService, type CashSession } from '../../cash/services/cashService';
import { PeriodPicker, periodRange, periodText as describePeriod, type PeriodValue } from '../../../components/PeriodPicker';

const { Text, Title } = Typography;
const money = (value: number) => `S/ ${value.toFixed(2)}`;
const CARD_SURCHARGE_PERCENT = 5;

const dayLabel = (date: Dayjs) =>
  date.isSame(dayjs(), 'day') ? 'Hoy' : date.isSame(dayjs().subtract(1, 'day'), 'day') ? 'Ayer' : date.format('dddd D [de] MMMM');

// Admin: the store's sales by day, with totals and a seller filter.
// Seller: only the sales of her open cash session, without amounts, just to
// confirm each one was registered; the list empties when she closes the cash.
export const SalesListPage = () => {
  const { message } = App.useApp();
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const isMobile = useIsMobile();
  const [period, setPeriod] = useState<PeriodValue>({ period: 'today', custom: null });
  const [sellerId, setSellerId] = useState<number | undefined>();
  const [sellers, setSellers] = useState<{ id: number; fullName: string }[]>([]);
  const [orders, setOrders] = useState<SaleOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<SaleOrder | null>(null);
  const [session, setSession] = useState<CashSession | null | undefined>(undefined);

  useEffect(() => {
    if (isAdmin) return;
    cashService.getActiveSession().then(setSession).catch(() => setSession(null));
  }, [isAdmin]);

  const [from, to] = periodRange(period);

  useEffect(() => {
    if (!isAdmin) return;
    userService
      .getUsers()
      .then((users: { id: number; fullName: string }[]) => setSellers(users))
      .catch(() => setSellers([]));
  }, [isAdmin]);

  useEffect(() => {
    setLoading(true);
    salesService
      .listOrders({ from: from.format('YYYY-MM-DD'), to: to.format('YYYY-MM-DD'), userId: sellerId })
      .then(setOrders)
      .catch((error: Error) => message.error(error.message))
      .finally(() => setLoading(false));
  }, [from.format('YYYY-MM-DD'), to.format('YYYY-MM-DD'), sellerId]);

  const totals = useMemo(() => {
    const byKind: Record<string, number> = { cash: 0, yape: 0, card: 0, other: 0 };
    let units = 0;
    let total = 0;
    orders.forEach((order) => {
      total += order.total ?? 0;
      order.items.forEach((item) => (units += item.quantity));
      order.payments.forEach((p) => (byKind[p.kind] = (byKind[p.kind] ?? 0) + (p.amount ?? 0)));
    });
    return { total, units, byKind };
  }, [orders]);

  const groups = useMemo(() => {
    const result: { label: string; total: number; items: SaleOrder[] }[] = [];
    orders.forEach((order) => {
      const label = dayLabel(dayjs(order.createdAt));
      const last = result[result.length - 1];
      if (last?.label === label) {
        last.items.push(order);
        last.total += order.total ?? 0;
      } else result.push({ label, total: order.total ?? 0, items: [order] });
    });
    return result;
  }, [orders]);

  const periodText = describePeriod(period);

  const detailSheet = (
      <Sheet open={!!selected} onClose={() => setSelected(null)} title={selected ? `Venta #${selected.id}` : ''}>
        {selected && (
          <>
            <Text type="secondary">
              {dayjs(selected.createdAt).format('dddd D [de] MMMM, hh:mm A')}
              {selected.sellerName ? ` · ${selected.sellerName}` : ''}
            </Text>
            <span className="m-section-label">Prendas</span>
            <div className="m-list">
              {selected.items.map((item, index) => (
                <div key={index} className="m-row">
                  <div className="m-row-main">
                    <span className="m-row-title">{item.productName}</span>
                    <span className="m-row-sub">Talla {item.size} · {item.quantity} {item.quantity === 1 ? 'unidad' : 'unidades'}{item.unitPrice !== undefined ? ` × ${money(item.unitPrice)}` : ''}</span>
                  </div>
                  {item.unitPrice !== undefined && <Text strong>{money(item.quantity * item.unitPrice)}</Text>}
                </div>
              ))}
            </div>
            <span className="m-section-label">Pagos</span>
            <div className="m-list">
              {selected.payments.map((p, index) => (
                <div key={index} className="m-row">
                  <div className="m-row-main">
                    <span className="m-row-title">{p.method}</span>
                    {p.reference && <span className="m-row-sub">Op. {p.reference}</span>}
                    {p.kind === 'card' && p.amount !== undefined && (
                      <span className="m-row-sub">
                        Pasado en POS {money(Math.round(p.amount * (100 + CARD_SURCHARGE_PERCENT)) / 100)} (incl. {CARD_SURCHARGE_PERCENT}%)
                      </span>
                    )}
                  </div>
                  {p.amount !== undefined && <Text strong>{money(p.amount)}</Text>}
                </div>
              ))}
            </div>
            {selected.total !== undefined ? (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f4e9e5', borderRadius: 16, padding: '12px 16px', marginTop: 12 }}>
                <Text strong>Total</Text>
                <Text strong style={{ fontSize: 20 }}>{money(selected.total)}</Text>
              </div>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#e7f4ea', color: '#2f7a45', borderRadius: 16, padding: '12px 16px', marginTop: 12, fontWeight: 600 }}>
                <CheckOutlined /> Venta registrada en el sistema
              </div>
            )}
          </>
        )}
      </Sheet>
  );

  if (!isAdmin) {
    const icon = (kind: string) => (kind === 'card' ? <CreditCardOutlined /> : kind === 'yape' ? <MobileOutlined /> : <WalletOutlined />);
    return (
      <div className="page-transition">
        <PageHeader title="Mis ventas" subtitle="Las ventas que registraste en tu caja abierta." />

        {session === undefined ? (
          <div style={{ textAlign: 'center', padding: 40 }}><Spin /></div>
        ) : !session ? (
          <div className="mv-empty">
            <div className="mv-empty-icon"><LockOutlined /></div>
            <Title level={4} style={{ margin: '14px 0 4px', color: '#3b2726' }}>Tu caja está cerrada</Title>
            <Text type="secondary" style={{ display: 'block', maxWidth: 280, margin: '0 auto' }}>Ábrela para vender; aquí irán apareciendo las ventas que registres.</Text>
            <div><Link to="/cash"><Button type="primary" className="m-cta" style={{ marginTop: 20, paddingInline: 28 }}>Ir a Caja</Button></Link></div>
          </div>
        ) : (
          <>
            <div className="m-hero mv-hero">
              <span className="m-hero-label"><span className="mv-live" /> Caja abierta · desde {dayjs(session.openedAt).format('hh:mm A')}</span>
              <div className="mv-count">
                <span className="m-hero-value">{orders.length}</span>
                <span>venta{orders.length === 1 ? '' : 's'} registrada{orders.length === 1 ? '' : 's'}</span>
              </div>
              <span className="m-hero-sub">Al cerrar la caja esta lista se reinicia.</span>
            </div>

            {loading ? (
              <div style={{ textAlign: 'center', padding: 40 }}><Spin /></div>
            ) : orders.length === 0 ? (
              <div className="mv-empty">
                <Text type="secondary">Aún no registras ventas en esta caja.</Text>
                <div><Link to="/pos"><Button type="primary" icon={<PlusOutlined />} className="m-cta" style={{ marginTop: 16, paddingInline: 24 }}>Nueva venta</Button></Link></div>
              </div>
            ) : (
              <div className="mv-list">
                {orders.map((order) => (
                  <button key={order.id} type="button" className="mv-card" onClick={() => setSelected(order)}>
                    <div className="mv-card-top">
                      <span className="mv-ok"><CheckOutlined /></span>
                      <div className="m-row-main">
                        <span className="m-row-title">
                          {order.items.map((i) => `${i.productName} · ${i.size}${i.quantity > 1 ? ` ×${i.quantity}` : ''}`).join(', ')}
                        </span>
                        <span className="m-row-sub">{dayjs(order.createdAt).format('hh:mm A')} · Orden #{order.id}</span>
                      </div>
                    </div>
                    <div className="mv-methods">
                      {order.payments.map((p) => (
                        <span key={p.method} className="mv-method">{icon(p.kind)} {p.method}</span>
                      ))}
                      <span className="mv-registered">Registrada</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </>
        )}
        {detailSheet}
      </div>
    );
  }

  return (
    <div className="page-transition">
      <PageHeader title="Ventas" subtitle="Ventas de la tienda por día, con su detalle y forma de pago." />

      {isAdmin && (
        <>

      {/* Filters side by side on desktop, stacked on phones. */}
      <div style={{ display: 'flex', flexDirection: isMobile ? 'column' : 'row', gap: 10, alignItems: isMobile ? 'stretch' : 'flex-start', marginBottom: 12 }}>
        <PeriodPicker value={period} onChange={setPeriod} />
        <Select
          allowClear
          placeholder="Todas las vendedoras"
          value={sellerId}
          onChange={setSellerId}
          options={sellers.map((s) => ({ label: s.fullName, value: s.id }))}
          style={{ width: isMobile ? '100%' : 300 }}
        />
      </div>

      <div className="m-hero">
        <span className="m-hero-label">
          {isAdmin && !sellerId ? 'Ventas de la tienda' : isAdmin ? sellers.find((s) => s.id === sellerId)?.fullName : 'Mis ventas'} · {periodText}
        </span>
        <div className="m-hero-value">{money(totals.total)}</div>
        <span className="m-hero-sub">
          {orders.length} venta{orders.length === 1 ? '' : 's'} · {totals.units} prenda{totals.units === 1 ? '' : 's'}
        </span>
        <div className="m-hero-split">
          <div><span>Efectivo</span><strong>{money(totals.byKind.cash)}</strong></div>
          <div><span>Yape/Plin</span><strong>{money(totals.byKind.yape)}</strong></div>
          <div><span>Tarjeta</span><strong>{money(totals.byKind.card)}</strong></div>
        </div>
      </div>
        </>
      )}

      {loading ? (
        <div style={{ textAlign: 'center', padding: 40 }}><Spin /></div>
      ) : groups.length === 0 ? (
        <Text type="secondary" style={{ display: 'block', textAlign: 'center', padding: 40 }}>
          {isAdmin ? `No hay ventas ${periodText}` : session ? 'Aún no registras ventas en esta caja' : ''}
        </Text>
      ) : (
        groups.map((group) => (
          <div key={group.label}>
            <span className="m-section-label" style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>{group.label}</span>
              {isAdmin && <span>{money(group.total)}</span>}
            </span>
            <div className="m-list">
              {group.items.map((order) => (
                <button key={order.id} type="button" className="m-row" onClick={() => setSelected(order)}>
                  <div className="m-row-main">
                    <span className="m-row-title">{money(order.total ?? 0)}</span>
                    <span className="m-row-sub">
                      {order.items.map((i) => `${i.productName} ${i.size}${i.quantity > 1 ? ` ×${i.quantity}` : ''}`).join(', ')}
                    </span>
                    <span className="m-row-sub">
                      {dayjs(order.createdAt).format('hh:mm A')}
                      {isAdmin && order.sellerName ? ` · ${order.sellerName}` : ''} · #{order.id}
                    </span>
                  </div>
                  <div className="m-row-end" style={{ display: 'flex', gap: 4, flexWrap: 'wrap', justifyContent: 'flex-end', maxWidth: isMobile ? 120 : undefined }}>
                    {order.payments.map((p) => (
                      <span key={p.method} className="m-pill">{p.method}</span>
                    ))}
                  </div>
                  <RightOutlined style={{ fontSize: 11, color: '#c9a9a2' }} />
                </button>
              ))}
            </div>
          </div>
        ))
      )}

      {detailSheet}
    </div>
  );
};
