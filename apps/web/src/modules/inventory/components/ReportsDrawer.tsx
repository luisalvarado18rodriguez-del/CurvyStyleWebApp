import { useEffect, useState } from 'react';
import { App, Button, Drawer, Empty, Segmented, Space, Spin, Tag, Typography } from 'antd';
import { CheckOutlined, CloseOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { ListRow, RowList } from '../../../components/RowList';
import { inventoryService, type ReportStatus, type StockReport } from '../services/inventoryService';

const { Text } = Typography;

const STATUS: Record<ReportStatus, { color: string; label: string }> = {
  pending: { color: 'gold', label: 'PENDIENTE' },
  approved: { color: 'green', label: 'APROBADO' },
  rejected: { color: 'default', label: 'RECHAZADO' },
};

interface ReportsDrawerProps {
  open: boolean;
  isAdmin: boolean;
  onClose: () => void;
  onReviewed: () => void;
}

// Admins approve or reject the sellers' stock reports; sellers see their own.
export const ReportsDrawer = ({ open, isAdmin, onClose, onReviewed }: ReportsDrawerProps) => {
  const { message, modal } = App.useApp();
  const [status, setStatus] = useState<ReportStatus | 'all'>(isAdmin ? 'pending' : 'all');
  const [reports, setReports] = useState<StockReport[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      setReports(await inventoryService.getReports(status === 'all' ? undefined : status));
    } catch (error: any) {
      message.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) void load();
  }, [open, status]);

  const review = (report: StockReport, action: 'approve' | 'reject') => {
    const delta = report.countedStock - report.systemStock;
    modal.confirm({
      title: action === 'approve' ? 'Aprobar reporte' : 'Rechazar reporte',
      content:
        action === 'approve'
          ? `Se aplicará ${delta > 0 ? '+' : ''}${delta} al stock actual (${report.currentStock}) de ${report.productName} talla ${report.size}.`
          : 'El stock no cambiará.',
      okText: action === 'approve' ? 'Aprobar' : 'Rechazar',
      okButtonProps: { danger: action === 'reject' },
      cancelText: 'Cancelar',
      onOk: async () => {
        setBusyId(report.id);
        try {
          await inventoryService.reviewReport(report.id, action);
          message.success(action === 'approve' ? 'Reporte aprobado y stock ajustado' : 'Reporte rechazado');
          await load();
          onReviewed();
        } catch (error: any) {
          message.error(error.message);
        } finally {
          setBusyId(null);
        }
      },
    });
  };

  return (
    <Drawer
      title={isAdmin ? 'Reportes de diferencia' : 'Mis reportes'}
      open={open}
      onClose={onClose}
      size={480}
    >
      <Segmented
        block
        value={status}
        onChange={(value) => setStatus(value as ReportStatus | 'all')}
        options={[
          { label: 'Pendientes', value: 'pending' },
          { label: 'Aprobados', value: 'approved' },
          { label: 'Rechazados', value: 'rejected' },
          { label: 'Todos', value: 'all' },
        ]}
        style={{ marginBottom: 16 }}
      />
      {loading ? (
        <div style={{ textAlign: 'center', padding: 40 }}><Spin /></div>
      ) : (
        <RowList
          items={reports}
          rowKey="id"
          empty={<Empty description="Sin reportes" />}
          renderItem={(report) => {
            const delta = report.countedStock - report.systemStock;
            return (
              <ListRow
                  extra={
                    isAdmin && report.status === 'pending' ? (
                      <Space orientation="vertical" size={6}>
                        <Button type="primary" size="small" block icon={<CheckOutlined />} loading={busyId === report.id} onClick={() => review(report, 'approve')}>
                          Aprobar
                        </Button>
                        <Button size="small" block icon={<CloseOutlined />} disabled={busyId === report.id} onClick={() => review(report, 'reject')}>
                          Rechazar
                        </Button>
                      </Space>
                    ) : undefined
                  }
                  title={
                    <Space wrap>
                      <Text strong>{report.productName}</Text>
                      <Tag>Talla {report.size}</Tag>
                      <Tag color={STATUS[report.status].color}>{STATUS[report.status].label}</Tag>
                    </Space>
                  }
                  description={
                    <Space orientation="vertical" size={2}>
                      <Text>
                        Sistema {report.systemStock} → contado {report.countedStock}{' '}
                        <Text strong type={delta < 0 ? 'danger' : 'success'}>({delta > 0 ? '+' : ''}{delta})</Text>
                      </Text>
                      <Text type="secondary">
                        {report.reason}{report.note ? ` · ${report.note}` : ''}
                      </Text>
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        {report.reportedByName} · {dayjs(report.createdAt).format('DD/MM HH:mm')}
                        {report.reviewedByName && ` · revisó ${report.reviewedByName}`}
                      </Text>
                    </Space>
                  }
              />
            );
          }}
        />
      )}
    </Drawer>
  );
};
