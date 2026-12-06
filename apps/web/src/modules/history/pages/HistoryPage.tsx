import { useState, useEffect } from 'react';
import { App, Typography, Input, DatePicker, Button } from 'antd';
import {
  SearchOutlined,
  ArrowUpOutlined,
  ArrowDownOutlined,
  ShoppingOutlined,
  ToolOutlined,
  ReloadOutlined,
  CalendarOutlined,
} from '@ant-design/icons';
import { historyService } from '../services/historyService';
import dayjs, { type Dayjs } from 'dayjs';
import { useIsMobile } from '../../../hooks/useIsMobile';
import { PageHeader } from '../../../components/PageHeader';

const TYPE_LABEL: Record<string, { label: string; icon: JSX.Element; tone: string }> = {
  SALE: { label: 'Venta', icon: <ShoppingOutlined />, tone: '#3b2726' },
  ADJUSTMENT: { label: 'Ajuste', icon: <ToolOutlined />, tone: '#b7791f' },
  INITIAL: { label: 'Stock inicial', icon: <ArrowUpOutlined />, tone: '#2f7a45' },
  RETURN: { label: 'Devolución', icon: <ArrowDownOutlined />, tone: '#6c4947' },
};

const dayLabel = (date: Dayjs) =>
  date.isSame(dayjs(), 'day') ? 'Hoy' : date.isSame(dayjs().subtract(1, 'day'), 'day') ? 'Ayer' : date.format('dddd D [de] MMMM');

const { Text } = Typography;
const { RangePicker } = DatePicker;

export const HistoryPage = () => {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchText, setSearchText] = useState('');
  const [range, setRange] = useState<[Dayjs | null, Dayjs | null] | null>(null);
  const [showDates, setShowDates] = useState(false);
  const isMobile = useIsMobile();

  const { message } = App.useApp();
  const [from, to] = range ?? [null, null];
  const rangeKey = from && to ? `${from.format('YYYY-MM-DD')}|${to.format('YYYY-MM-DD')}` : '';

  // The date range is filtered by the API, so older days are not cut off.
  const fetchHistory = async () => {
    try {
      setLoading(true);
      setData(
        await historyService.getMovements(
          from && to ? { from: from.format('YYYY-MM-DD'), to: to.format('YYYY-MM-DD') } : undefined,
        ),
      );
    } catch (error: any) {
      message.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchHistory();
  }, [rangeKey]);


  const search = searchText.trim().toLowerCase();
  const filteredData = data.filter((item) => {
    const matchesText =
      !search ||
      item.productName?.toLowerCase().includes(search) ||
      item.userName?.toLowerCase().includes(search);
    return matchesText;
  });

  // Movements grouped by day, each one a row (phones and desktop).
  const groups: { label: string; items: any[] }[] = [];
  filteredData.forEach((item) => {
    const label = dayLabel(dayjs(item.createdAt));
    const last = groups[groups.length - 1];
    if (last?.label === label) last.items.push(item);
    else groups.push({ label, items: [item] });
  });

  return (
    <div className="history-container page-transition">
      <PageHeader title="Historial de movimientos" subtitle="Ventas, stock inicial y ajustes de inventario de toda la tienda." />
      <div className="m-toolbar">
        <Input
          className="m-search"
          prefix={<SearchOutlined style={{ color: '#c9a9a2' }} />}
          placeholder="Buscar prenda o persona…"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          allowClear
        />
        {isMobile ? (
          <Button
            className="m-icon-btn"
            type={range || showDates ? 'primary' : 'default'}
            icon={<CalendarOutlined />}
            onClick={() => setShowDates((v) => !v)}
            aria-label="Filtrar por fechas"
          />
        ) : (
          <RangePicker
            value={range}
            onChange={(value) => setRange(value)}
            placeholder={['Desde', 'Hasta']}
            format="DD/MM/YYYY"
            style={{ borderRadius: 14, height: 44, flexShrink: 0 }}
          />
        )}
        <Button className="m-icon-btn" icon={<ReloadOutlined />} onClick={fetchHistory} loading={loading} aria-label="Actualizar" />
      </div>
      {isMobile && showDates && (
        <RangePicker
          value={range}
          onChange={(value) => setRange(value)}
          placeholder={['Desde', 'Hasta']}
          format="DD/MM/YY"
          inputReadOnly
          style={{ width: '100%', borderRadius: 14, marginBottom: 12 }}
        />
      )}

      {!loading && groups.length === 0 && (
        <Text type="secondary" style={{ display: 'block', textAlign: 'center', padding: 40 }}>
          Sin movimientos para mostrar
        </Text>
      )}

      {groups.map((group) => (
        <div key={group.label}>
          <span className="m-section-label">{group.label}</span>
          <div className="m-list">
            {group.items.map((item) => {
              const type = TYPE_LABEL[item.type] ?? { label: item.type, icon: <ToolOutlined />, tone: '#6c4947' };
              const total = Math.abs(item.quantity * (item.price || 0));
              return (
                <div key={item.id} className="m-row">
                  <div className="m-thumb" style={{ width: 42, height: 42, borderRadius: 12, background: '#f4e9e5', color: type.tone, fontSize: 18 }}>
                    {type.icon}
                  </div>
                  <div className="m-row-main">
                    <span className="m-row-title">{item.productName} · {item.size}</span>
                    <span className="m-row-sub">
                      {type.label} · {dayjs(item.createdAt).format('hh:mm A')} · {item.userName || 'Sistema'}
                    </span>
                    {item.type === 'ADJUSTMENT' && item.notes && <span className="m-row-sub">{item.notes}</span>}
                  </div>
                  <div className="m-row-end">
                    <span className={`m-pill ${item.quantity > 0 ? 'green' : 'red'}`}>
                      {item.quantity > 0 ? `+${item.quantity}` : item.quantity}
                    </span>
                    {item.type === 'SALE' && (
                      <span className="m-row-sub" style={{ fontWeight: 700, color: '#3b2726', marginTop: 4 }}>S/ {total.toFixed(2)}</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
};
