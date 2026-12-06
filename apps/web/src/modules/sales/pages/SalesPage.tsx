import { useState, useEffect, useRef, useMemo } from 'react';
import { 
  Typography, 
  Button, 
  Input, 
  Row, 
  Col, 
  Card, 
  Tag, 
  Space, 
  
  Spin, 
  Empty, 
  Modal, 
  
  Select, 
  
  InputNumber, 
  
  
  
  
  App,
  Avatar,
  Alert,
  
  
} from 'antd';
import {
  SearchOutlined,
  ShoppingCartOutlined,
  
  DeleteOutlined,
  PlusOutlined,
  MinusOutlined,
  
  
  
  SkinOutlined,
  
  
  
  
} from '@ant-design/icons';

import { inventoryService } from '../../inventory/services/inventoryService';
import { salesService } from '../services/salesService';
import { Link } from 'react-router-dom';
import { Product, ProductVariant } from '../../../types';
import { cashService, type CashSession } from '../../cash/services/cashService';
import { imageSrc } from '../../../lib/images';

const { Title, Text } = Typography;

interface CartItem extends ProductVariant {
  productName: string;
  imageUrl?: string;
  quantity: number;
}

export const SalesPage = () => {
  const { message: msg, modal } = App.useApp();
  // Sales need an open cash session of the seller (the API refuses otherwise).
  const [cashSession, setCashSession] = useState<CashSession | null | undefined>(undefined);
  
  // States
  const [inventory, setInventory] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchText, setSearchText] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<any[]>([]);
  
  // Modals
  const [isCheckoutModalOpen, setIsCheckoutModalOpen] = useState(false);
  const [sizeModalProduct, setSizeModalProduct] = useState<Product | null>(null);
  
  // Payment Form
  const [activePayments, setActivePayments] = useState<any[]>([]);
  const [currentPaymentAmount, setCurrentPaymentAmount] = useState<number>(0);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<number | null>(null);
  const [paymentReference, setPaymentReference] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const searchInputRef = useRef<any>(null);

  // Memos initialized first
  const cartTotal = useMemo(() => {
    return cart.reduce((acc, item) => acc + (item.price * item.quantity), 0);
  }, [cart]);

  // In cents, so 0.1 + 0.2 never leaves a stray fraction.
  const pendingAmount = useMemo(() => {
    const paidCents = activePayments.reduce((acc, p) => acc + Math.round(p.amount * 100), 0);
    return Math.max(0, Math.round(cartTotal * 100) - paidCents) / 100;
  }, [activePayments, cartTotal]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [inv, methods, session] = await Promise.all([
        inventoryService.getInventory(),
        salesService.getPaymentMethods(),
        cashService.getActiveSession(),
      ]);
      setInventory(inv);
      setCashSession(session);
      setPaymentMethods(methods);
      if (methods.length > 0) setSelectedPaymentMethod(methods[0].id);
    } catch (error) {
      msg.error('Error al cargar datos de venta');
    } finally {
      setLoading(false);
    }
  };

  // Categories for filter
  const categories = useMemo(() => {
    const cats = new Set(inventory.map(p => p.category).filter((c): c is string => !!c));
    return Array.from(cats);
  }, [inventory]);

  // Catalog filtering
  const filteredCatalog = useMemo(() => {
    return inventory.filter(p => {
      const matchesSearch = p.name.toLowerCase().includes(searchText.toLowerCase()) || 
                           p.variants?.some(v => v.barcode === searchText);
      const matchesCat = !selectedCategory || p.category === selectedCategory;
      return matchesSearch && matchesCat;
    });
  }, [inventory, searchText, selectedCategory]);

  const handleAddToCart = (variant: any, product: Product) => {
    if (variant.stock <= 0) {
      msg.warning('Sin stock disponible');
      return;
    }

    setCart(prev => {
      const existing = prev.find(i => i.id === variant.id);
      if (existing) {
        if (existing.quantity >= variant.stock) {
          msg.warning('Máximo stock alcanzado');
          return prev;
        }
        return prev.map(i => i.id === variant.id ? { ...i, quantity: i.quantity + 1 } : i);
      }
      return [...prev, { ...variant, productName: product.name, imageUrl: product.imageUrl, quantity: 1 }];
    });
    msg.success(`${product.name} (${variant.size}) añadido`);
    setSizeModalProduct(null);
  };

  const updateQuantity = (id: number, delta: number) => {
    setCart(prev => {
      return prev.map(item => {
        if (item.id === id) {
          const newQty = item.quantity + delta;
          if (newQty <= 0) return null;
          if (newQty > item.stock) return item;
          return { ...item, quantity: newQty };
        }
        return item;
      }).filter(Boolean) as CartItem[];
    });
  };

  useEffect(() => {
    fetchData();
    setTimeout(() => searchInputRef.current?.focus(), 500);
  }, []);

  useEffect(() => {
    if (isCheckoutModalOpen) {
      setCurrentPaymentAmount(pendingAmount > 0 ? pendingAmount : 0);
    }
  }, [isCheckoutModalOpen, activePayments, pendingAmount]);

  const handleAddPayment = () => {
    if (!selectedPaymentMethod) return;
    if (currentPaymentAmount <= 0) return msg.warning('Ingresa un monto válido');
    const amount = Math.round(currentPaymentAmount * 100) / 100;
    if (amount > pendingAmount) return msg.warning('El monto supera el total pendiente');

    const method = paymentMethods.find(m => m.id === selectedPaymentMethod);
    if (method.requiresReference && !paymentReference.trim())
      return msg.warning(`${method.name} requiere el número de operación`);
    setActivePayments(prev => [...prev, {
      methodId: method.id,
      methodName: method.name,
      amount,
      reference: paymentReference.trim() || undefined
    }]);

    setPaymentReference('');
    setSelectedPaymentMethod(paymentMethods[0]?.id || null);
  };

  const removePayment = (index: number) => {
    setActivePayments(prev => prev.filter((_, i) => i !== index));
  };

  const handleProcessSale = async () => {
    if (pendingAmount > 0) return msg.error('Aún falta cobrar S/ ' + pendingAmount.toFixed(2));
    
    try {
      setSubmitting(true);
      // Prices and totals are computed by the API from the database.
      const res = await salesService.processSale({
        items: cart.map(i => ({ variantId: i.id, quantity: i.quantity })),
        payments: activePayments.map(p => ({ methodId: p.methodId, amount: p.amount, reference: p.reference })),
      });
      modal.success({ title: '¡Venta Exitosa!', content: `Orden #${res.orderId} por S/ ${res.total.toFixed(2)} registrada.`, onOk: () => resetSale() });
    } catch (error: any) {
      msg.error(error.message);
    } finally {
      setSubmitting(false);
    }
  };

  const resetSale = () => {
    setCart([]);
    setActivePayments([]);
    setIsCheckoutModalOpen(false);
    setPaymentReference('');
    fetchData();
    setTimeout(() => searchInputRef.current?.focus(), 500);
  };

  // ... (render catalog and cart remain same)

  return (
    <div className="pos-container page-transition" style={{ height: 'calc(100vh - 120px)', display: 'flex', gap: '24px' }}>
      
      {/* ── IZQUIERDA: Catálogo Visual (Sigue igual) ── */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <div className="glass-card" style={{ padding: '16px', borderRadius: '20px', marginBottom: '20px' }}>
          <Input
            ref={searchInputRef}
            size="large"
            placeholder="Escanear o buscar producto..."
            prefix={<SearchOutlined style={{ color: '#D9C5BD' }} />}
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            style={{ borderRadius: '12px', background: 'rgba(255,255,255,0.5)', border: 'none' }}
          />
          <div style={{ marginTop: '12px', display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '4px' }}>
            <Tag.CheckableTag checked={!selectedCategory} onChange={() => setSelectedCategory(null)}>
              Todos
            </Tag.CheckableTag>
            {categories.map(cat => (
              <Tag.CheckableTag key={cat} checked={selectedCategory === cat} onChange={() => setSelectedCategory(cat)}>{cat}</Tag.CheckableTag>
            ))}
          </div>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', paddingRight: '4px' }}>
          {loading ? <div style={{ textAlign: 'center', padding: '50px' }}><Spin size="large" /></div> : (
            <Row gutter={[16, 16]}>
              {filteredCatalog.map(product => (
                <Col key={product.id} xs={12} sm={8} md={6} lg={6}>
                  <Card
                    hoverable className="glass-card catalog-card"
                    cover={<div style={{ height: '140px', background: '#fcf6f4', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                      {product.imageUrl ? <img src={imageSrc(product.imageUrl)} alt={product.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <SkinOutlined style={{ fontSize: '40px', color: '#D9C5BD' }} />}
                    </div>}
                    onClick={() => setSizeModalProduct(product)}
                    style={{ borderRadius: '16px', overflow: 'hidden', border: 'none' }}
                    styles={{ body: { padding: '12px' } }}
                  >
                    <Text strong style={{ display: 'block', fontSize: '13px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{product.name}</Text>
                    <Text type="secondary" style={{ fontSize: '11px' }}>{product.variants?.length} tallas</Text>
                  </Card>
                </Col>
              ))}
            </Row>
          )}
        </div>
      </div>

      {/* ── DERECHA: Carrito y Resumen ── */}
      <div style={{ width: '400px', display: 'flex', flexDirection: 'column' }}>
        <div className="glass-card" style={{ flex: 1, borderRadius: '24px', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          <div style={{ padding: '24px', background: 'rgba(108,73,71,0.05)', borderBottom: '1px solid rgba(0,0,0,0.05)' }}>
            <Title level={4} style={{ margin: 0 }}><ShoppingCartOutlined /> Carrito de Venta</Title>
          </div>
          
          <div style={{ flex: 1, overflowY: 'auto', padding: '12px' }}>
            {cart.length === 0 ? <Empty description="El carrito está vacío" style={{ marginTop: '50px' }} /> : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {cart.map(item => (
                  <div key={item.id} style={{ padding: '12px', background: '#fff', borderRadius: '12px', border: '1px solid #f0f0f0', display: 'flex', gap: '12px' }}>
                    <Avatar shape="square" size={48} src={imageSrc(item.imageUrl)} icon={<SkinOutlined />} />
                    <div style={{ flex: 1 }}>
                      <Text strong style={{ display: 'block', fontSize: '13px' }}>{item.productName}</Text>
                      <Tag color="gold" style={{ fontSize: '10px' }}>Talla {item.size}</Tag>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '4px' }}>
                        <Space className="quantity-control-small">
                          <Button size="small" type="text" icon={<MinusOutlined />} onClick={() => updateQuantity(item.id, -1)} />
                          <Text strong>{item.quantity}</Text>
                          <Button size="small" type="text" icon={<PlusOutlined />} onClick={() => updateQuantity(item.id, 1)} />
                        </Space>
                        <Text strong>S/ {(item.price * item.quantity).toFixed(2)}</Text>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div style={{ padding: '24px', background: '#fff', borderTop: '1px solid #f0f0f0' }}>
            {cashSession === null && (
              <Alert
                type="warning"
                showIcon
                style={{ marginBottom: '16px', borderRadius: '12px' }}
                title="Tu caja está cerrada"
                description={<>Abre tu caja para poder cobrar. <Link to="/cash">Ir a Caja</Link></>}
              />
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '20px' }}>
              <Title level={4} style={{ margin: 0 }}>Total</Title>
              <Title level={3} style={{ margin: 0, color: '#6C4947' }}>S/ {cartTotal.toFixed(2)}</Title>
            </div>
            <Button 
              type="primary" size="large" block disabled={cart.length === 0 || !cashSession}
              onClick={() => setIsCheckoutModalOpen(true)}
              style={{ height: '60px', borderRadius: '16px', fontWeight: 700, fontSize: '18px' }}
            >
              COBRAR AHORA
            </Button>
          </div>
        </div>
      </div>

      {/* ── MODAL: Seleccionar Talla ── */}
      <Modal title={`Seleccionar talla: ${sizeModalProduct?.name}`} open={!!sizeModalProduct} onCancel={() => setSizeModalProduct(null)} footer={null} width={400} centered>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginTop: '16px' }}>
          {sizeModalProduct?.variants?.map(v => (
            <Button key={v.id} size="large" disabled={v.stock <= 0} onClick={() => handleAddToCart(v, sizeModalProduct)} style={{ height: '60px', display: 'flex', flexDirection: 'column', justifyContent: 'center', borderRadius: '12px' }}>
              <Text strong>Talla {v.size}</Text>
              <Text type="secondary" style={{ fontSize: '11px' }}>S/ {Number(v.price).toFixed(2)} • {v.stock} uds</Text>
            </Button>
          ))}
        </div>
      </Modal>

      {/* ── MODAL: Checkout (Pagos Divididos) ── */}
      <Modal
        title={null} open={isCheckoutModalOpen} onCancel={() => setIsCheckoutModalOpen(false)} footer={null} width={550} centered
        styles={{ container: { borderRadius: '24px', padding: '32px' } }}
      >
        <div style={{ textAlign: 'center', marginBottom: '24px' }}>
          <Title level={2} style={{ color: '#6C4947', marginBottom: 0 }}>Total: S/ {cartTotal.toFixed(2)}</Title>
          <Text type="secondary" style={{ fontSize: '16px' }}>
            {pendingAmount > 0 ? (
              <>Pendiente: <Text strong style={{ color: '#f5222d' }}>S/ {pendingAmount.toFixed(2)}</Text></>
            ) : (
              <Text strong style={{ color: '#52c41a' }}>¡Pago completo!</Text>
            )}
          </Text>
        </div>

        {/* Lista de pagos ya agregados */}
        {activePayments.length > 0 && (
          <div style={{ background: '#fcf6f4', padding: '16px', borderRadius: '16px', marginBottom: '20px' }}>
            <Text type="secondary" style={{ fontSize: '12px', display: 'block', marginBottom: '8px' }}>PAGOS REGISTRADOS</Text>
            {activePayments.map((p, i) => (
              <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <Text><Tag color="brown">{p.methodName}</Tag> {p.reference && <Text type="secondary" style={{ fontSize: 12 }}>({p.reference})</Text>}</Text>
                <Space>
                  <Text strong>S/ {p.amount.toFixed(2)}</Text>
                  <Button type="text" danger icon={<DeleteOutlined />} size="small" onClick={() => removePayment(i)} />
                </Space>
              </div>
            ))}
          </div>
        )}

        {/* Formulario para agregar pago */}
        {pendingAmount > 0 && (
          <div className="glass-card" style={{ padding: '20px', borderRadius: '20px', border: '1px solid #f0f0f0' }}>
            <Text strong style={{ display: 'block', marginBottom: '12px' }}>Agregar método de pago</Text>
            <Space orientation="vertical" style={{ width: '100%' }} size={12}>
              <Select 
                size="large" style={{ width: '100%' }} 
                value={selectedPaymentMethod} 
                onChange={setSelectedPaymentMethod}
                options={paymentMethods.map(m => ({ label: m.name, value: m.id }))}
              />
              <Row gutter={12}>
                <Col span={14}>
                  <InputNumber 
                    size="large" style={{ width: '100%' }} prefix="S/" 
                    value={currentPaymentAmount} 
                    onChange={val => setCurrentPaymentAmount(val || 0)} 
                  />
                </Col>
                <Col span={10}>
                  <Button size="large" block type="dashed" onClick={handleAddPayment} icon={<PlusOutlined />}>Agregar</Button>
                </Col>
              </Row>
              {selectedPaymentMethod && paymentMethods.find(m => m.id === selectedPaymentMethod)?.requiresReference && (
                <Input placeholder="Referencia / Operación" size="large" value={paymentReference} onChange={e => setPaymentReference(e.target.value)} />
              )}
            </Space>
          </div>
        )}

        <Button 
          type="primary" size="large" block 
          disabled={pendingAmount > 0} 
          loading={submitting} 
          onClick={handleProcessSale}
          style={{ height: '64px', borderRadius: '18px', fontSize: '18px', fontWeight: 700, marginTop: '24px', boxShadow: '0 8px 20px rgba(108,73,71,0.2)' }}
        >
          FINALIZAR VENTA
        </Button>
      </Modal>

      <style dangerouslySetInnerHTML={{ __html: `
        .catalog-card:hover { transform: translateY(-4px); transition: all 0.3s; box-shadow: 0 8px 20px rgba(108,73,71,0.1) !important; }
        .quantity-control-small .ant-btn-text:hover { background: #eee; }
        .quantity-control .ant-btn-text:hover { background: rgba(108,73,71,0.1); color: #6C4947; }
        .hover-bg:hover { background: rgba(108,73,71,0.05); }
        .ant-table-wrapper .ant-table-thead > tr > th { background: transparent; color: #999; font-size: 11px; text-transform: uppercase; letter-spacing: 1px; border-bottom: 1px solid rgba(0,0,0,0.05); }
        .ant-table-wrapper .ant-table-tbody > tr > td { border-bottom: 1px solid rgba(0,0,0,0.05); padding: 16px 8px; }
      `}} />
    </div>
  );
};
