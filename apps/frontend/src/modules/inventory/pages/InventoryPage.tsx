import { useState, useEffect } from 'react';
import { 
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
  Badge,
  Card,
  List,
  Tooltip,
  message,
  Divider,
  Avatar
} from 'antd';

import { 
  PlusOutlined, 
  SearchOutlined, 
  EditOutlined, 
  DeleteOutlined,
  BarcodeOutlined,
  AppstoreOutlined,
  GlobalOutlined,
  StockOutlined,
  HistoryOutlined,
  SkinOutlined,
  TagOutlined
} from '@ant-design/icons';
import { inventoryService } from '../services/inventoryService';

const { Title, Text } = Typography;

export const InventoryPage = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAdjustModalOpen, setIsAdjustModalOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<any>(null);
  const [selectedVariant, setSelectedVariant] = useState<any>(null);
  const [inventory, setInventory] = useState<any[]>([]);
  const [origins, setOrigins] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [form] = Form.useForm();
  const [adjustForm] = Form.useForm();

  const fetchInventory = async () => {
    setLoading(true);
    try {
      const data = await inventoryService.getInventory();
      setInventory(data);
    } catch (error) {
      message.error('Error al cargar el inventario');
    } finally {
      setLoading(false);
    }
  };

  const fetchOrigins = async () => {
    try {
      const data = await inventoryService.getOrigins();
      setOrigins(data);
    } catch (error) {
      console.error('Error al cargar orígenes');
    }
  };

  useEffect(() => {
    fetchInventory();
    fetchOrigins();
  }, []);

  const handleCreateProduct = async (values: any) => {
    try {
      await inventoryService.createProduct(values);
      message.success('Producto creado exitosamente');
      setIsModalOpen(false);
      form.resetFields();
      fetchInventory();
    } catch (error) {
      message.error('Error al crear el producto');
    }
  };

  const handleAdjustStock = async (values: any) => {
    try {
      await inventoryService.adjustStock({
        variantId: selectedVariant.id,
        quantityChange: values.quantityChange,
        reason: values.reason
      });
      message.success('Stock actualizado');
      setIsAdjustModalOpen(false);
      adjustForm.resetFields();
      fetchInventory();
    } catch (error) {
      message.error('Error al ajustar stock');
    }
  };

  const renderProductCard = (product: any) => (
    <Card 
      className="glass-card stagger-card"
      hoverable
      cover={
        <div style={{ 
          height: '240px', 
          background: 'rgba(108, 73, 71, 0.05)', 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'center',
          fontSize: '64px',
          color: '#D9C5BD',
          borderTopLeftRadius: '16px',
          borderTopRightRadius: '16px',
          overflow: 'hidden'
        }}>
          {product.imageUrl ? (
            <img src={product.imageUrl} alt={product.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          ) : (
            <SkinOutlined />
          )}
        </div>
      }
      actions={[
        <Tooltip title="Ver Variantes"><AppstoreOutlined key="variants" onClick={() => { setSelectedProduct(product); }} /></Tooltip>,
        <Tooltip title="Editar"><EditOutlined key="edit" /></Tooltip>,
        <Tooltip title="Historial"><HistoryOutlined key="history" /></Tooltip>
      ]}
      style={{ borderRadius: '16px', overflow: 'hidden' }}
    >
      <Card.Meta
        title={
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '18px', fontWeight: 700, color: '#6C4947' }}>{product.name}</span>
            <Tag color="#6C4947" variant="borderless" style={{ margin: 0, borderRadius: '4px' }}>
              {product.originName || 'Local'}
            </Tag>
          </div>
        }
        description={
          <div style={{ marginTop: '12px' }}>
            <Space orientation="vertical" size={2} style={{ width: '100%' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <Text type="secondary"><TagOutlined /> {product.category || 'Sin categoría'}</Text>
                <Badge count={`${product.totalStock} uds`} style={{ backgroundColor: product.totalStock < 5 ? '#f5222d' : '#52c41a' }} />
              </div>
            </Space>
          </div>
        }
      />
    </Card>
  );

  return (
    <div className="inventory-container page-transition">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '40px' }}>
        <div>
          <Title level={2} style={{ margin: 0, fontWeight: 800 }}>Módulo de Inventario</Title>
          <Text type="secondary">Gestiona tus existencias con una vista rápida y premium.</Text>
        </div>
        <Button 
          type="primary" 
          size="large" 
          icon={<PlusOutlined />} 
          onClick={() => setIsModalOpen(true)} 
          style={{ height: '48px', borderRadius: '12px' }}
        >
          Nuevo Producto
        </Button>
      </div>

      <div className="glass-card" style={{ padding: '16px', borderRadius: '16px', marginBottom: '32px' }}>
        <Input 
          size="large"
          prefix={<SearchOutlined style={{ color: '#D9C5BD' }} />} 
          placeholder="Buscar por nombre, SKU, código de barras o categoría..." 
          style={{ borderRadius: '12px', border: 'none', background: 'rgba(255,255,255,0.5)' }}
        />
      </div>

      <List
        grid={{ gutter: 24, xs: 1, sm: 2, md: 3, lg: 3, xl: 4, xxl: 4 }}
        dataSource={inventory}
        loading={loading}
        renderItem={(item) => (
          <List.Item>
            {renderProductCard(item)}
          </List.Item>
        )}
        locale={{ emptyText: <Empty description="No hay productos registrados" /> }}
      />

      {/* Modal: Nuevo Producto */}
      <Modal
        title={<Title level={4} style={{ margin: 0 }}>Registrar Nuevo Producto</Title>}
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        footer={null}
        width={800}
        centered
      >
        <Form form={form} layout="vertical" onFinish={handleCreateProduct} style={{ marginTop: '24px' }}>
          <Row gutter={24}>
            <Col span={12}>
              <Form.Item label="Nombre del Producto" name="name" rules={[{ required: true }]}>
                <Input size="large" placeholder="Ej. Vestido Gala Velvet" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="Categoría" name="category">
                <Select size="large" placeholder="Seleccionar o escribir..." mode="tags">
                  <Select.Option value="Vestidos">Vestidos</Select.Option>
                  <Select.Option value="Pantalones">Pantalones</Select.Option>
                  <Select.Option value="Gala">Gala</Select.Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={24}>
            <Col span={8}>
              <Form.Item label="Procedencia" name="originId">
                <Select size="large">
                  {origins.map(o => <Select.Option key={o.id} value={o.id}>{o.name}</Select.Option>)}
                </Select>
              </Form.Item>
            </Col>
            <Col span={16}>
              <Form.Item label="URL de Imagen" name="imageUrl">
                <Input size="large" placeholder="https://..." />
              </Form.Item>
            </Col>
          </Row>

          <Divider titlePlacement="left"><AppstoreOutlined /> Variantes y Tallas</Divider>

          <Form.List name="variants" initialValue={[{ size: 'M', price: 0, stock: 0, barcode: '' }]}>
            {(fields, { add, remove }) => (
              <>
                {fields.map(({ key, name, ...restField }) => (
                  <Space key={key} style={{ display: 'flex', marginBottom: 8 }} align="baseline">
                    <Form.Item {...restField} name={[name, 'size']} rules={[{ required: true }]}><Input placeholder="Talla" style={{ width: 80 }} /></Form.Item>
                    <Form.Item {...restField} name={[name, 'price']} rules={[{ required: true }]}><InputNumber placeholder="Precio" prefix="S/" /></Form.Item>
                    <Form.Item {...restField} name={[name, 'stock']} rules={[{ required: true }]}><InputNumber placeholder="Stock" /></Form.Item>
                    <Form.Item {...restField} name={[name, 'barcode']} rules={[{ required: true }]}><Input placeholder="Cód. Barras" /></Form.Item>
                    <Form.Item {...restField} name={[name, 'sku']}><Input placeholder="SKU (Opcional)" /></Form.Item>
                    {fields.length > 1 && <Button type="text" danger onClick={() => remove(name)} icon={<DeleteOutlined />} />}
                  </Space>
                ))}
                <Button type="dashed" onClick={() => add()} block icon={<PlusOutlined />} style={{ marginTop: '8px' }}>
                  Añadir Variante
                </Button>
              </>
            )}
          </Form.List>

          <div style={{ display: 'flex', justifyContent: 'end', gap: '12px', marginTop: '32px' }}>
            <Button size="large" onClick={() => setIsModalOpen(false)}>Cancelar</Button>
            <Button size="large" type="primary" htmlType="submit">Guardar Inventario</Button>
          </div>
        </Form>
      </Modal>

      {/* Modal: Detalle de Variantes y Ajuste */}
      <Modal
        title={selectedProduct ? `Variantes: ${selectedProduct.name}` : ''}
        open={!!selectedProduct}
        onCancel={() => setSelectedProduct(null)}
        footer={null}
        width={700}
      >
        <List
          dataSource={selectedProduct?.variants || []}
          renderItem={(variant: any) => (
            <List.Item 
              actions={[
                <Button 
                  icon={<StockOutlined />} 
                  onClick={() => { setSelectedVariant(variant); setIsAdjustModalOpen(true); }}
                >
                  Aj. Stock
                </Button>
              ]}
            >
              <List.Item.Meta
                avatar={<Avatar style={{ backgroundColor: '#6C4947' }}>{variant.size}</Avatar>}
                title={<Space><Text strong>{variant.sku}</Text> <Text type="secondary"><BarcodeOutlined /> {variant.barcode}</Text></Space>}
                description={`Stock actual: ${variant.stock} unidades | Precio: S/ ${variant.price}`}
              />
            </List.Item>
          )}
        />
      </Modal>

      {/* Modal: Ajuste de Stock */}
      <Modal
        title="Ajustar Existencias"
        open={isAdjustModalOpen}
        onCancel={() => setIsAdjustModalOpen(false)}
        onOk={() => adjustForm.submit()}
      >
        <Form form={adjustForm} layout="vertical" onFinish={handleAdjustStock}>
          <Form.Item label="Cantidad a ajustar (+ o -)" name="quantityChange" rules={[{ required: true }]}>
            <InputNumber style={{ width: '100%' }} placeholder="Ej: 5 para sumar, -2 para restar" />
          </Form.Item>
          <Form.Item label="Motivo" name="reason" rules={[{ required: true }]}>
            <Select>
              <Select.Option value="Ingreso manual">Ingreso manual</Select.Option>
              <Select.Option value="Devolución">Devolución</Select.Option>
              <Select.Option value="Error de conteo">Error de conteo</Select.Option>
              <Select.Option value="Venta manual">Venta manual</Select.Option>
            </Select>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};


