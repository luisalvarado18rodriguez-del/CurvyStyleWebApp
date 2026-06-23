import { useState } from 'react';
import { 
  Row, 
  Col, 
  Card, 
  Typography, 
  Input, 
  Button, 
  List, 
  Divider, 
  Space, 
  Badge,
  message
} from 'antd';

import { 
  SearchOutlined, 
  ShoppingCartOutlined, 
  DeleteOutlined, 
  PlusOutlined, 
  MinusOutlined,
  CheckCircleOutlined,
  CreditCardOutlined,
  WalletOutlined
} from '@ant-design/icons';

const { Title, Text } = Typography;

export const POSPage = () => {
  const [cart, setCart] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');

  // Mock data for products
  const products = [
    { id: 1, name: 'Vestido Gala Silk', size: 'XL', price: 120.00, stock: 5, color: '#f9f0ff' },
    { id: 2, name: 'Blusa Casual Flora', size: 'M', price: 65.00, stock: 12, color: '#fff7e6' },
    { id: 3, name: 'Jeans Premium Sky', size: '32', price: 95.00, stock: 8, color: '#e6f7ff' },
    { id: 4, name: 'Cardigan Soft Rose', size: 'L', price: 85.00, stock: 4, color: '#fff1f0' },
  ];

  const addToCart = (product: any) => {
    const existing = cart.find(item => item.id === product.id);
    if (existing) {
      setCart(cart.map(item => 
        item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
      ));
    } else {
      setCart([...cart, { ...product, quantity: 1 }]);
    }
    message.success(`${product.name} agregado`);
  };

  const removeFromCart = (id: number) => {
    setCart(cart.filter(item => item.id !== id));
  };

  const updateQuantity = (id: number, delta: number) => {
    setCart(cart.map(item => {
      if (item.id === id) {
        const newQty = Math.max(1, item.quantity + delta);
        return { ...item, quantity: newQty };
      }
      return item;
    }));
  };

  const total = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);

  return (
    <div className="pos-container" style={{ height: 'calc(100vh - 140px)' }}>
      <Row gutter={[24, 24]} style={{ height: '100%' }}>
        {/* Product Selection Area */}
        <Col span={16} style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
          <div style={{ marginBottom: '24px' }}>
            <Input 
              size="large"
              placeholder="Escanear código de barras o buscar producto..." 
              prefix={<SearchOutlined style={{ color: '#6C4947' }} />}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="glass-card"
              style={{ borderRadius: '12px' }}
            />
          </div>

          <div style={{ flex: 1, overflowY: 'auto', paddingRight: '8px' }}>
            <Row gutter={[16, 16]}>
              {products.map(product => (
                <Col span={8} key={product.id}>
                  <Card 
                    hoverable 
                    className="glass-card"
                    cover={
                      <div style={{ height: '120px', background: product.color, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <ShoppingCartOutlined style={{ fontSize: '48px', color: 'rgba(108, 73, 71, 0.2)' }} />
                      </div>
                    }
                    onClick={() => addToCart(product)}
                  >
                    <Card.Meta 
                      title={product.name} 
                      description={
                        <Space orientation="vertical" size={0}>
                          <Text type="secondary">Talla: {product.size}</Text>
                          <Text strong style={{ fontSize: '16px', color: '#6C4947' }}>S/ {product.price.toFixed(2)}</Text>
                        </Space>
                      } 
                    />
                  </Card>
                </Col>
              ))}
            </Row>
          </div>
        </Col>

        {/* Cart / Checkout Area */}
        <Col span={8} style={{ height: '100%' }}>
          <Card 
            className="glass-card" 
            style={{ height: '100%', display: 'flex', flexDirection: 'column' }}
            styles={{ body: { flex: 1, display: 'flex', flexDirection: 'column', padding: '24px' } }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <Title level={4} style={{ margin: 0 }}>Carrito de Venta</Title>
              <Badge count={cart.length} color="#6C4947">
                <ShoppingCartOutlined style={{ fontSize: '24px' }} />
              </Badge>
            </div>

            <Divider style={{ margin: '12px 0' }} />

            <div style={{ flex: 1, overflowY: 'auto', marginBottom: '20px' }}>
              <List
                itemLayout="horizontal"
                dataSource={cart}
                renderItem={item => (
                  <List.Item
                    actions={[
                      <Button 
                        size="small" 
                        type="text" 
                        icon={<DeleteOutlined />} 
                        danger 
                        onClick={() => removeFromCart(item.id)} 
                      />
                    ]}
                  >
                    <List.Item.Meta
                      title={<Text strong>{item.name}</Text>}
                      description={
                        <Space orientation="vertical" size={0}>
                          <Text type="secondary" style={{ fontSize: '12px' }}>Talla {item.size} • S/ {item.price.toFixed(2)}</Text>
                          <Space style={{ marginTop: '8px' }}>
                            <Button size="small" icon={<MinusOutlined />} onClick={() => updateQuantity(item.id, -1)} />
                            <Text strong style={{ width: '20px', textAlign: 'center' }}>{item.quantity}</Text>
                            <Button size="small" icon={<PlusOutlined />} onClick={() => updateQuantity(item.id, 1)} />
                          </Space>
                        </Space>
                      }
                    />
                    <div style={{ textAlign: 'right' }}>
                      <Text strong>S/ {(item.price * item.quantity).toFixed(2)}</Text>
                    </div>
                  </List.Item>
                )}
              />
            </div>

            <div style={{ padding: '20px', background: 'rgba(108, 73, 71, 0.03)', borderRadius: '12px' }}>
              <Divider dashed style={{ margin: '12px 0' }} />
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                <Text type="secondary">Subtotal</Text>
                <Text>S/ {(total / 1.18).toFixed(2)}</Text>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '16px' }}>
                <Text type="secondary">IGV (18%)</Text>
                <Text>S/ {(total - (total / 1.18)).toFixed(2)}</Text>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <Title level={3} style={{ margin: 0 }}>Total</Title>
                <Title level={3} style={{ margin: 0, color: '#6C4947' }}>S/ {total.toFixed(2)}</Title>
              </div>
            </div>

            <div style={{ marginTop: '24px' }}>
              <Text strong style={{ display: 'block', marginBottom: '12px' }}>Método de Pago</Text>
              <Row gutter={8}>
                <Col span={12}>
                  <Button block icon={<WalletOutlined />}>Efectivo</Button>
                </Col>
                <Col span={12}>
                  <Button block icon={<CreditCardOutlined />}>Tarjeta/Digital</Button>
                </Col>
              </Row>
              <Button 
                type="primary" 
                block 
                size="large" 
                style={{ marginTop: '16px', height: '54px' }}
                icon={<CheckCircleOutlined />}
                disabled={cart.length === 0}
              >
                Finalizar Venta
              </Button>
            </div>
          </Card>
        </Col>
      </Row>
    </div>
  );
};
