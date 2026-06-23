import React, { useState, useEffect } from 'react';
import { 
  Table, 
  Tag, 
  Typography, 
  Card, 
  Space, 
  Input, 
  DatePicker, 
  Row, 
  Col, 
  Badge,
  Tooltip,
  Button
} from 'antd';
import { 
  HistoryOutlined, 
  SearchOutlined, 
  UserOutlined, 
  ArrowUpOutlined, 
  ArrowDownOutlined,
  ShoppingOutlined,
  ToolOutlined
} from '@ant-design/icons';
import { historyService } from '../services/historyService';
import dayjs from 'dayjs';

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;

export const HistoryPage = () => {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchText, setSearchText] = useState('');

  useEffect(() => {
    fetchHistory();
  }, []);

  const fetchHistory = async () => {
    try {
      setLoading(true);
      const result = await historyService.getMovements();
      setData(result);
    } catch (error) {
      console.error('Error fetching history:', error);
    } finally {
      setLoading(false);
    }
  };

  const columns = [
    {
      title: 'Fecha y Hora',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (date: string) => (
        <Space direction="vertical" size={0}>
          <Text strong>{dayjs(date).format('DD/MM/YYYY')}</Text>
          <Text type="secondary" style={{ fontSize: '12px' }}>{dayjs(date).format('HH:mm A')}</Text>
        </Space>
      ),
    },
    {
      title: 'Producto',
      key: 'product',
      render: (record: any) => (
        <Space>
          <div style={{ background: '#fcf6f4', padding: '8px', borderRadius: '8px' }}>
            <ShoppingOutlined style={{ color: '#6C4947' }} />
          </div>
          <Space direction="vertical" size={0}>
            <Text strong>{record.productName}</Text>
            <Space size="small">
              <Tag color="orange" style={{ fontSize: '10px', margin: 0 }}>Talla {record.size}</Tag>
              {record.sku && <Text type="secondary" style={{ fontSize: '10px' }}>SKU: {record.sku}</Text>}
            </Space>
          </Space>
        </Space>
      ),
    },
    {
      title: 'Tipo',
      dataIndex: 'type',
      key: 'type',
      render: (type: string) => {
        const config: any = {
          'SALE': { color: 'blue', text: 'VENTA', icon: <ShoppingOutlined /> },
          'ADJUSTMENT': { color: 'orange', text: 'AJUSTE', icon: <ToolOutlined /> },
          'INITIAL': { color: 'green', text: 'INICIAL', icon: <ArrowUpOutlined /> },
          'RETURN': { color: 'purple', text: 'DEVOLUCIÓN', icon: <ArrowDownOutlined /> },
        };
        const item = config[type] || { color: 'default', text: type };
        return <Tag icon={item.icon} color={item.color} style={{ borderRadius: '6px', fontWeight: 600 }}>{item.text}</Tag>;
      },
    },
    {
      title: 'Cantidad',
      dataIndex: 'quantity',
      key: 'quantity',
      render: (qty: number) => (
        <Badge 
          count={qty > 0 ? `+${qty}` : qty} 
          style={{ 
            backgroundColor: qty > 0 ? '#52c41a' : '#f5222d',
            fontWeight: 700
          }} 
        />
      ),
    },
    {
      title: 'Precio Unit.',
      dataIndex: 'price',
      key: 'price',
      render: (price: number) => <Text>S/ {Number(price || 0).toFixed(2)}</Text>,
    },
    {
      title: 'Total',
      key: 'total',
      render: (record: any) => (
        <Text strong style={{ color: record.quantity > 0 ? '#52c41a' : '#6C4947' }}>
          S/ {Math.abs(record.quantity * (record.price || 0)).toFixed(2)}
        </Text>
      ),
    },
    {
      title: 'Pagos',
      key: 'payments',
      render: (record: any) => {
        if (!record.payments || record.payments.length === 0) return <Text type="secondary" style={{ fontSize: '12px' }}>-</Text>;
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
            {record.payments.map((p: any, i: number) => (
              <Text key={i} style={{ fontSize: '11px', color: '#666' }}>
                • {p.method}: S/ {Number(p.amount).toFixed(2)}
              </Text>
            ))}
          </div>
        );
      }
    },
    {
      title: 'Usuario',
      dataIndex: 'userName',
      key: 'userName',
      render: (name: string) => (
        <Space>
          <UserOutlined style={{ color: '#999' }} />
          <Text>{name || 'Sistema'}</Text>
        </Space>
      ),
    },
    {
      title: 'Notas',
      dataIndex: 'notes',
      key: 'notes',
      render: (notes: string) => (
        <Tooltip title={notes}>
          <Text type="secondary" ellipsis style={{ maxWidth: '150px' }}>{notes}</Text>
        </Tooltip>
      ),
    },
  ];

  const filteredData = data.filter(item => 
    item.productName?.toLowerCase().includes(searchText.toLowerCase()) ||
    item.userName?.toLowerCase().includes(searchText.toLowerCase())
  );

  return (
    <div className="history-container page-transition">
      <Card className="glass-card" style={{ borderRadius: '24px', border: 'none' }}>
        <Row justify="space-between" align="middle" style={{ marginBottom: '24px' }}>
          <Col>
            <Space align="center">
              <Title level={2} style={{ margin: 0, color: '#6C4947' }}>
                <HistoryOutlined /> Historial de Movimientos
              </Title>
              <Button 
                icon={<SearchOutlined />} 
                onClick={fetchHistory} 
                loading={loading}
                style={{ borderRadius: '8px' }}
              >
                Refrescar
              </Button>
            </Space>
            <Text type="secondary">Auditoría completa de cambios en inventario</Text>
          </Col>
          <Col>
            <Space size="middle">
              <Input
                placeholder="Buscar por producto o usuario..."
                prefix={<SearchOutlined style={{ color: '#D9C5BD' }} />}
                value={searchText}
                onChange={e => setSearchText(e.target.value)}
                style={{ width: '300px', borderRadius: '12px' }}
              />
              <RangePicker style={{ borderRadius: '12px' }} />
            </Space>
          </Col>
        </Row>

        <Table 
          columns={columns} 
          dataSource={filteredData} 
          loading={loading}
          rowKey="id"
          pagination={{ pageSize: 10, position: ['bottomCenter'] }}
          className="custom-table"
        />
      </Card>

      <style dangerouslySetInnerHTML={{ __html: `
        .custom-table .ant-table-thead > tr > th {
          background: #fcf6f4;
          color: #6C4947;
          font-weight: 700;
          text-transform: uppercase;
          font-size: 11px;
          letter-spacing: 0.5px;
        }
        .custom-table .ant-table-row:hover {
          background-color: rgba(108,73,71,0.02) !important;
        }
      `}} />
    </div>
  );
};
