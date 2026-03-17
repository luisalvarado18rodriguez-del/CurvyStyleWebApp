import { useState } from 'react';
import { 
  Table, 
  Typography, 
  Button, 
  Space, 
  Input, 
  Tag, 
  Modal,
  Form,
  Select,
  InputNumber,
  Row,
  Col,
  Empty,
  Badge
} from 'antd';

import { 
  PlusOutlined, 
  SearchOutlined, 
  EditOutlined, 
  DeleteOutlined,
  BarcodeOutlined,
  AppstoreAddOutlined,
  FilterOutlined
} from '@ant-design/icons';
import { Product, ProductVariant } from '../../../types';

const { Title, Text } = Typography;

interface InventoryItem extends Product {
  variants: ProductVariant[];
  totalStock: number;
}

export const InventoryPage = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loading] = useState(false);

  // Mock data using the new structure
  const [inventoryData] = useState<InventoryItem[]>([
    {
      id: 1,
      name: 'Vestido Gala Silk',
      origin: 'Lima',
      totalStock: 16,
      variants: [
        { id: 101, product_id: 1, sku: 'VGS-L-01', barcode: '7750123456781', size: 'L', price: 120.00, stock: 5 },
        { id: 102, product_id: 1, sku: 'VGS-XL-01', barcode: '7750123456782', size: 'XL', price: 125.00, stock: 8 },
        { id: 103, product_id: 1, sku: 'VGS-XXL-01', barcode: '7750123456783', size: 'XXL', price: 130.00, stock: 3 },
      ],
    },
  ]);

  const columns = [
    {
      title: 'Producto',
      dataIndex: 'name',
      key: 'name',
      render: (text: string) => <Text strong style={{ color: '#6C4947' }}>{text}</Text>,
    },
    {
      title: 'Procedencia',
      dataIndex: 'origin',
      key: 'origin',
      render: (origin: string) => (
        <Tag color="volcano" style={{ borderRadius: '4px' }}>{origin.toUpperCase()}</Tag>
      )
    },
    {
      title: 'Stock Total',
      dataIndex: 'totalStock',
      key: 'totalStock',
      sorter: (a: InventoryItem, b: InventoryItem) => a.totalStock - b.totalStock,
      render: (stock: number) => (
        <Tag color={stock < 10 ? 'warning' : 'success'} bordered={false} style={{ borderRadius: '12px', padding: '0 12px' }}>
          {stock} unidades
        </Tag>
      )
    },
    {
      title: 'Acciones',
      key: 'action',
      align: 'right' as const,
      render: () => (
        <Space size="small">
          <Button type="text" icon={<EditOutlined />} />
          <Button type="text" danger icon={<DeleteOutlined />} />
        </Space>
      ),
    },
  ];

  const expandedRowRender = (record: InventoryItem) => {
    const variantColumns = [
      { 
        title: 'SKU', 
        dataIndex: 'sku', 
        key: 'sku',
        render: (text: string) => <Text code>{text}</Text>
      },
      { title: 'Talla', dataIndex: 'size', key: 'size' },
      { 
        title: 'Código Barras', 
        dataIndex: 'barcode', 
        key: 'barcode',
        render: (text: string) => <Space><BarcodeOutlined /> {text}</Space>
      },
      { 
        title: 'Precio', 
        dataIndex: 'price', 
        key: 'price',
        render: (price: number) => <Text strong>S/ {price.toFixed(2)}</Text>
      },
      { 
        title: 'Stock', 
        dataIndex: 'stock', 
        key: 'stock',
        render: (stock: number) => (
          <Badge status={stock <= 5 ? 'error' : 'success'} text={stock} />
        )
      },
    ];

    return (
      <Table 
        columns={variantColumns} 
        dataSource={record.variants} 
        pagination={false} 
        size="small"
        rowKey="id"
        className="variant-table"
        style={{ margin: '8px 0', background: 'rgba(108, 73, 71, 0.02)', borderRadius: '8px', padding: '12px' }}
      />
    );
  };

  return (
    <div className="inventory-container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '40px' }}>
        <div>
          <Title level={2} style={{ margin: 0, fontWeight: 800 }}>Control de Inventario</Title>
          <Text type="secondary">Visualiza y gestiona el stock de productos por tallas y procedencia.</Text>
        </div>
        <Space size="middle">
          <Button icon={<FilterOutlined />}>Filtros Avanzados</Button>
          <Button type="primary" size="large" icon={<PlusOutlined />} onClick={() => setIsModalOpen(true)} style={{ height: '48px' }}>
            Nuevo Producto
          </Button>
        </Space>
      </div>

      <Row gutter={[24, 24]} style={{ marginBottom: '24px' }}>
        <Col span={24}>
          <div className="glass-card" style={{ padding: '24px', borderRadius: '16px' }}>
            <div style={{ marginBottom: '24px', display: 'flex', gap: '16px' }}>
              <Input 
                size="large"
                prefix={<SearchOutlined style={{ color: '#D9C5BD' }} />} 
                placeholder="Buscar por nombre, SKU o código de barras..." 
                style={{ borderRadius: '12px' }}
              />
            </div>
            
            <Table
              loading={loading}
              columns={columns}
              expandable={{ expandedRowRender, defaultExpandedRowKeys: [1] }}
              dataSource={inventoryData}
              rowKey="id"
              locale={{ emptyText: <Empty description="No hay productos registrados" /> }}
              pagination={{ pageSize: 10, position: ['bottomRight'] }}
            />
          </div>
        </Col>
      </Row>

      <Modal
        title={<Title level={4} style={{ margin: 0 }}>Gestionar Producto</Title>}
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        footer={null}
        width={700}
        centered
      >
        <Form layout="vertical" style={{ marginTop: '24px' }}>
          <Row gutter={24}>
            <Col span={16}>
              <Form.Item label="Nombre del Producto" name="name" rules={[{ required: true }]}>
                <Input size="large" placeholder="Ej. Pantalón Denim Premium" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item label="Procedencia" name="origin">
                <Select size="large">
                  <Select.Option value="Lima">Lima</Select.Option>
                  <Select.Option value="Temu">Temu</Select.Option>
                  <Select.Option value="AliExpress">AliExpress</Select.Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <div style={{ background: 'rgba(0,0,0,0.02)', padding: '24px', borderRadius: '12px', marginTop: '12px' }}>
            <Title level={5} style={{ marginBottom: '20px' }}><AppstoreAddOutlined /> Matriz de Variantes</Title>
            <Row gutter={12} align="bottom">
              <Col span={5}>
                <Form.Item label="Talla" style={{ marginBottom: 0 }}><Input placeholder="XL" /></Form.Item>
              </Col>
              <Col span={5}>
                <Form.Item label="Precio" style={{ marginBottom: 0 }}><InputNumber prefix="S/" style={{ width: '100%' }} /></Form.Item>
              </Col>
              <Col span={5}>
                <Form.Item label="Stock" style={{ marginBottom: 0 }}><InputNumber style={{ width: '100%' }} /></Form.Item>
              </Col>
              <Col span={9}>
                <Button block type="dashed" icon={<PlusOutlined />} style={{ height: '32px' }}>Agregar Variante</Button>
              </Col>
            </Row>
          </div>

          <Row gutter={12} justify="end" style={{ marginTop: '32px' }}>
            <Col>
              <Button size="large" onClick={() => setIsModalOpen(false)}>Cancelar</Button>
            </Col>
            <Col>
              <Button size="large" type="primary" htmlType="submit">Guardar Producto</Button>
            </Col>
          </Row>
        </Form>
      </Modal>
    </div>
  );
};

