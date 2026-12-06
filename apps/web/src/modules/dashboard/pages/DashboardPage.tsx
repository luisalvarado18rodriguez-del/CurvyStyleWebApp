import { useEffect, useState } from 'react';
import { App, Button, Empty, Spin, Typography } from 'antd';
import { ReloadOutlined, PlusOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { Link } from 'react-router-dom';
import { useAuth } from '../../../context/AuthContext';
import { useIsMobile } from '../../../hooks/useIsMobile';
import { PageHeader } from '../../../components/PageHeader';
import { dashboardService, type DashboardSummary } from '../services/dashboardService';

const { Text } = Typography;
const soles = (value: number) => `S/ ${Number(value).toFixed(2)}`;

export const DashboardPage = () => {
  const { message } = App.useApp();
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const isMobile = useIsMobile();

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
  const recentList = (
    <div>
      <span className="m-section-label" style={{ display: 'flex', justifyContent: 'space-between' }}>
        <span>Ventas recientes</span>
        <Link to="/sales" style={{ textTransform: 'none', letterSpacing: 0 }}>Ver todas</Link>
      </span>
      <div className="m-list">
        {summary.recent.length === 0 && <Text type="secondary" style={{ display: 'block', padding: 20, textAlign: 'center' }}>Aún no hay ventas</Text>}
        {summary.recent.map((sale) => (
          <div key={sale.id} className="m-row">
            <div className="m-row-main">
              <span className="m-row-title">{sale.total !== undefined ? soles(sale.total) : `Venta #${sale.id}`}</span>
              <span className="m-row-sub">
                {dayjs(sale.createdAt).format('hh:mm A')} · {sale.units} prenda{sale.units === 1 ? '' : 's'}
                {isAdmin && sale.sellerName ? ` · ${sale.sellerName}` : ''}
              </span>
            </div>
            <div className="m-row-end" style={{ display: 'flex', gap: 4, flexWrap: 'wrap', justifyContent: 'flex-end', maxWidth: isMobile ? 140 : undefined }}>
              {sale.methods.map((m: string) => <span key={m} className="m-pill">{m}</span>)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  const lowStockList = (
    <div>
      <span className="m-section-label" style={{ display: 'flex', justifyContent: 'space-between' }}>
        <span>Stock bajo</span>
        <Link to="/inventory" style={{ textTransform: 'none', letterSpacing: 0 }}>Inventario</Link>
      </span>
      <div className="m-list">
        {summary.lowStock.length === 0 && <Text type="secondary" style={{ display: 'block', padding: 20, textAlign: 'center' }}>Todo con stock</Text>}
        {summary.lowStock.map((v) => (
          <div key={v.variantId} className="m-row">
            <div className="m-row-main">
              <span className="m-row-title">{v.productName}</span>
              <span className="m-row-sub">Talla {v.size}</span>
            </div>
            <span className={`m-pill ${v.stock === 0 ? 'red' : 'amber'}`}>{v.stock === 0 ? 'Agotado' : `${v.stock} uds`}</span>
          </div>
        ))}
      </div>
    </div>
  );

  // Today's sales up front, then the two lists (side by side on desktop).
  return (
    <div className="dashboard-container page-transition">
      <PageHeader
        title="Resumen de hoy"
        subtitle={dayjs().format('dddd D [de] MMMM')}
        actions={<Button icon={<ReloadOutlined />} onClick={load} loading={loading} size="large" style={{ borderRadius: 14 }}>Actualizar</Button>}
      />

      <div className="dash-top">
        <div className="m-hero" style={{ marginBottom: 0 }}>
          <span className="m-hero-label">{isAdmin ? 'Ventas de hoy · tienda' : 'Mis ventas de hoy'}</span>
          {isAdmin && today.byMethod ? (
            <>
              <div className="m-hero-value">{soles(today.total ?? 0)}</div>
              <span className="m-hero-sub">
                {today.orders} venta{today.orders === 1 ? '' : 's'} · {today.units} prenda{today.units === 1 ? '' : 's'}
              </span>
              <div className="m-hero-split">
                <div><span>Efectivo</span><strong>{soles(today.byMethod.cash)}</strong></div>
                <div><span>Yape/Plin</span><strong>{soles(today.byMethod.yape)}</strong></div>
                <div><span>Tarjeta</span><strong>{soles(today.byMethod.card)}</strong></div>
              </div>
            </>
          ) : (
            <div className="mv-count">
              <span className="m-hero-value">{today.orders}</span>
              <span>venta{today.orders === 1 ? '' : 's'} · {today.units} prenda{today.units === 1 ? '' : 's'}</span>
            </div>
          )}
        </div>

        <div className="dash-side">
          <div className="m-tiles" style={{ marginBottom: 0 }}>
            <Link to="/cash" className="m-tile">
              <span>Mi caja</span>
              <strong>{summary.cashSession ? (isAdmin ? soles(summary.cashSession.expectedBalance ?? 0) : 'Abierta') : 'Cerrada'}</strong>
            </Link>
            <Link to="/inventory" className="m-tile">
              <span>Stock bajo</span>
              <strong style={{ color: summary.lowStock.length ? '#c0392b' : undefined }}>
                {summary.lowStock.length} talla{summary.lowStock.length === 1 ? '' : 's'}
              </strong>
            </Link>
          </div>
          <Link to="/pos">
            <Button type="primary" block icon={<PlusOutlined />} className="m-cta">Nueva venta</Button>
          </Link>
        </div>
      </div>

      <div className="dash-lists">
        {recentList}
        {lowStockList}
      </div>
    </div>
  );
};
