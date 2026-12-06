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
  
  
  InputNumber, 
  
  
  
  
  App,
  Avatar,
  Alert,
  Drawer,
  Grid,
  
  
} from 'antd';
import {
  SearchOutlined,
  ShoppingCartOutlined,
  WalletOutlined,
  MobileOutlined,
  CreditCardOutlined,
  CheckOutlined,
  
  PlusOutlined,
  MinusOutlined,
  
  
  
  SkinOutlined,
  
  
  
  
} from '@ant-design/icons';

import { inventoryService } from '../../inventory/services/inventoryService';
import { salesService } from '../services/salesService';
import { Link } from 'react-router-dom';
import { useAuth } from '../../../context/AuthContext';
import { Floating } from '../../../components/Floating';
import { Product, ProductVariant } from '../../../types';
import { cashService, type CashSession } from '../../cash/services/cashService';
import { imageSrc } from '../../../lib/images';

const { Title, Text } = Typography;

const CART_KEY_PREFIX = 'curvystyle.cart.';

// Card payments carry a 5% surcharge that the POS terminal keeps: the customer
// pays it on top, so the store still receives the full amount of the sale.
const CARD_SURCHARGE_PERCENT = 5;
const cardSurcharge = (amount: number) => Math.round(amount * CARD_SURCHARGE_PERCENT) / 100;
const money = (amount: number) => `S/ ${amount.toFixed(2)}`;

interface SaleReceipt {
  orderId: number;
  total: number;
  payments: { methodName: string; kind: string; amount: number; reference?: string }[];
  change: number;
  items: number;
}

const METHOD_ICON: Record<string, JSX.Element> = {
  cash: <WalletOutlined />,
  yape: <MobileOutlined />,
  card: <CreditCardOutlined />,
};

interface CartItem extends ProductVariant {
  productName: string;
  imageUrl?: string;
  quantity: number;
}

export const SalesPage = () => {
  const { message: msg } = App.useApp();
  // Sales need an open cash session of the seller (the API refuses otherwise).
  const [cashSession, setCashSession] = useState<CashSession | null | undefined>(undefined);
  
  // States
  const [inventory, setInventory] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchText, setSearchText] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  // The cart is kept in this browser tab (per user) so it survives moving to
  // another page and back, or a reload; it is cleared on logout and after a sale.
  const { user } = useAuth();
  const cartKey = `${CART_KEY_PREFIX}${user?.id ?? 'anon'}`;
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      return JSON.parse(sessionStorage.getItem(cartKey) ?? '[]') as CartItem[];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      sessionStorage.setItem(cartKey, JSON.stringify(cart));
    } catch {
      // Storage unavailable (private mode): the cart just won't persist.
    }
  }, [cart, cartKey]);
  // Phones and tablets show the cart as a bottom bar that opens a sheet;
  // from lg up it is a column beside the catalog.
  const screens = Grid.useBreakpoint();
  const isDesktop = !!screens.lg;
  const [cartOpen, setCartOpen] = useState(false);
  const [paymentMethods, setPaymentMethods] = useState<any[]>([]);
  
  // Modals
  const [isCheckoutModalOpen, setIsCheckoutModalOpen] = useState(false);
  const [sizeModalProduct, setSizeModalProduct] = useState<Product | null>(null);
  
  // Payment Form
  // One amount (and operation number) per method, so a sale can be split
  // across several methods at once: e.g. part cash, part Yape, part card.
  const [amounts, setAmounts] = useState<Record<number, number | null>>({});
  const [references, setReferences] = useState<Record<number, string>>({});
  const [submitting, setSubmitting] = useState(false);
  // Set once the API confirms the sale: the checkout shows the receipt.
  const [saleResult, setSaleResult] = useState<SaleReceipt | null>(null);

  const searchInputRef = useRef<any>(null);

  // Memos initialized first
  const cartTotal = useMemo(() => {
    return cart.reduce((acc, item) => acc + (item.price * item.quantity), 0);
  }, [cart]);

  const cartCount = useMemo(() => cart.reduce((acc, item) => acc + item.quantity, 0), [cart]);

  const enteredCents = useMemo(
    () => Object.values(amounts).reduce<number>((acc, a) => acc + Math.round((a ?? 0) * 100), 0),
    [amounts],
  );
  const totalCents = Math.round(cartTotal * 100);
  const cashMethod = paymentMethods.find((m) => m.kind === 'cash');
  const cashCents = cashMethod ? Math.round((amounts[cashMethod.id] ?? 0) * 100) : 0;
  // Paying more than the total is only fine in cash: the difference is change.
  const overCents = Math.max(0, enteredCents - totalCents);
  const changeCents = overCents > 0 && overCents <= cashCents ? overCents : 0;

  const activePayments = useMemo(
    () =>
      paymentMethods
        .filter((m) => (amounts[m.id] ?? 0) > 0)
        .map((m) => {
          const cents = Math.round((amounts[m.id] ?? 0) * 100) - (m.kind === 'cash' ? changeCents : 0);
          return { methodId: m.id, methodName: m.name, kind: m.kind, requiresReference: m.requiresReference, amount: cents / 100, reference: references[m.id]?.trim() || undefined };
        })
        .filter((p) => p.amount > 0),
    [paymentMethods, amounts, references, changeCents],
  );

  const surchargeTotal = useMemo(
    () => activePayments.reduce((acc, p) => acc + (p.kind === 'card' ? cardSurcharge(p.amount) : 0), 0),
    [activePayments],
  );

  // In cents, so 0.1 + 0.2 never leaves a stray fraction.
  const pendingAmount = useMemo(() => {
    return Math.max(0, totalCents - enteredCents) / 100;
  }, [enteredCents, totalCents]);

  // Fills one method with whatever is still missing.
  const fillRest = (methodId: number) =>
    setAmounts((prev) => ({ ...prev, [methodId]: ((Math.round((prev[methodId] ?? 0) * 100) + Math.max(0, totalCents - enteredCents)) / 100) || null }));

  // A saved cart may be out of date: refresh price and stock from the
  // inventory, drop sizes that no longer exist and cap quantities.
  const reconcileCart = (inv: Product[]) => {
    const variants = new Map<number, ProductVariant>();
    inv.forEach((product) => product.variants?.forEach((variant) => variants.set(variant.id, variant)));
    let changed = false;
    setCart((prev) =>
      prev.flatMap((item) => {
        const current = variants.get(item.id);
        if (!current || current.stock <= 0) {
          changed = true;
          return [];
        }
        const quantity = Math.min(item.quantity, current.stock);
        if (quantity !== item.quantity || Number(current.price) !== Number(item.price)) changed = true;
        return [{ ...item, price: current.price, stock: current.stock, quantity }];
      }),
    );
    if (changed) msg.info('Actualizamos tu carrito con el stock y los precios actuales');
  };

  const fetchData = async () => {
    try {
      setLoading(true);
      const [inv, methods, session] = await Promise.all([
        inventoryService.getInventory(),
        salesService.getPaymentMethods(),
        cashService.getActiveSession(),
      ]);
      setInventory(inv);
      reconcileCart(inv);
      setCashSession(session);
      setPaymentMethods(methods);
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

  // Units of a size already in the cart, to know how many are still free.
  const inCart = (variantId: number) => cart.find((i) => i.id === variantId)?.quantity ?? 0;

  const handleAddToCart = (variant: any, product: Product) => {
    // Decide from the cart as it is now; the message must match what happens.
    if (variant.stock <= 0) {
      msg.warning(`Sin stock: ${product.name} (${variant.size}) está agotado`);
      return;
    }
    if (inCart(variant.id) >= variant.stock) {
      msg.warning(`Sin stock: ya tienes en el carrito las ${variant.stock} unidades de ${product.name} (${variant.size})`);
      return;
    }

    setCart((prev) =>
      prev.some((i) => i.id === variant.id)
        ? prev.map((i) => (i.id === variant.id ? { ...i, quantity: i.quantity + 1 } : i))
        : [...prev, { ...variant, productName: product.name, imageUrl: product.imageUrl, quantity: 1 }],
    );
    msg.success(`${product.name} (${variant.size}) añadido`);
    setSizeModalProduct(null);
  };

  const updateQuantity = (id: number, delta: number) => {
    const item = cart.find((i) => i.id === id);
    if (!item) return;
    const newQty = item.quantity + delta;
    if (newQty > item.stock) {
      msg.warning(`Solo hay ${item.stock} ${item.stock === 1 ? 'unidad' : 'unidades'} de ${item.productName} (${item.size})`);
      return;
    }
    setCart((prev) =>
      newQty <= 0 ? prev.filter((i) => i.id !== id) : prev.map((i) => (i.id === id ? { ...i, quantity: newQty } : i)),
    );
  };

  useEffect(() => {
    fetchData();
    setTimeout(() => searchInputRef.current?.focus(), 500);
  }, []);

  const handleProcessSale = async () => {
    if (pendingAmount > 0) return msg.error('Aún falta cobrar S/ ' + pendingAmount.toFixed(2));
    if (overCents > changeCents) return msg.error(`Los pagos superan el total por ${money(overCents / 100)}`);
    const missingRef = activePayments.find((p) => p.requiresReference && !p.reference);
    if (missingRef) return msg.warning(`${missingRef.methodName} requiere el número de operación`);
    
    try {
      setSubmitting(true);
      // Prices and totals are computed by the API from the database.
      const res = await salesService.processSale({
        items: cart.map(i => ({ variantId: i.id, quantity: i.quantity })),
        payments: activePayments.map(p => ({ methodId: p.methodId, amount: p.amount, reference: p.reference })),
      });
      setSaleResult({
        orderId: res.orderId,
        total: res.total,
        payments: activePayments.map(({ methodName, kind, amount, reference }) => ({ methodName, kind, amount, reference })),
        change: changeCents / 100,
        items: cartCount,
      });
    } catch (error: any) {
      msg.error(error.message);
    } finally {
      setSubmitting(false);
    }
  };

  const resetSale = () => {
    setSaleResult(null);
    setCart([]);
    setAmounts({});
    setReferences({});
    setIsCheckoutModalOpen(false);
    fetchData();
    setTimeout(() => searchInputRef.current?.focus(), 500);
  };

  // ... (render catalog and cart remain same)

  const cartPanel = (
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
          onClick={() => { setCartOpen(false); setIsCheckoutModalOpen(true); }}
          style={{ height: '60px', borderRadius: '16px', fontWeight: 700, fontSize: '18px' }}
        >
          COBRAR AHORA
        </Button>
      </div>
    </div>
  );

  return (
    <div
      className="pos-container page-transition"
      style={isDesktop ? { height: 'calc(100vh - 120px)', display: 'flex', gap: '24px' } : { paddingBottom: '88px' }}
    >
      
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

        <div style={isDesktop ? { flex: 1, overflowY: 'auto', paddingRight: '4px' } : undefined}>
          {loading ? <div style={{ textAlign: 'center', padding: '50px' }}><Spin size="large" /></div> : (
            <Row gutter={[16, 16]}>
              {filteredCatalog.map(product => (
                <Col key={product.id} xs={12} sm={8} md={6} lg={8} xl={6}>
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
      {isDesktop ? (
        <div style={{ width: '400px', display: 'flex', flexDirection: 'column' }}>{cartPanel}</div>
      ) : (
        <>
          <Floating>
          <button type="button" className="pos-cart-bar" onClick={() => setCartOpen(true)}>
            <span className="pos-cart-bar-count">
              <ShoppingCartOutlined /> {cartCount} {cartCount === 1 ? 'prenda' : 'prendas'}
            </span>
            <span className="pos-cart-bar-total">
              S/ {cartTotal.toFixed(2)} <span className="pos-cart-bar-cta">Ver carrito</span>
            </span>
          </button>
          </Floating>
          <Drawer
            placement="bottom"
            open={cartOpen}
            onClose={() => setCartOpen(false)}
            size="88%"
            closable={false}
            styles={{ body: { padding: 0, display: 'flex', flexDirection: 'column' }, section: { borderRadius: '24px 24px 0 0' } }}
          >
            {cartPanel}
          </Drawer>
        </>
      )}

      {/* ── MODAL: Seleccionar Talla ── */}
      <Modal title={`Seleccionar talla: ${sizeModalProduct?.name}`} open={!!sizeModalProduct} onCancel={() => setSizeModalProduct(null)} footer={null} width={400} centered>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginTop: '16px' }}>
          {sizeModalProduct?.variants?.map(v => (
            <Button key={v.id} size="large" onClick={() => handleAddToCart(v, sizeModalProduct)} style={{ height: '60px', display: 'flex', flexDirection: 'column', justifyContent: 'center', borderRadius: '12px', opacity: v.stock - inCart(v.id) <= 0 ? 0.5 : 1 }}>
              <Text strong>Talla {v.size}</Text>
              <Text type="secondary" style={{ fontSize: '11px' }}>
                S/ {Number(v.price).toFixed(2)} • {v.stock - inCart(v.id) <= 0 ? (v.stock <= 0 ? 'Agotado' : 'Todo en el carrito') : `${v.stock - inCart(v.id)} disp.`}
              </Text>
            </Button>
          ))}
        </div>
      </Modal>

      {/* ── MODAL: Checkout (pagos combinados) y comprobante ── */}
      <Modal
        title={null}
        open={isCheckoutModalOpen}
        onCancel={() => (saleResult ? resetSale() : setIsCheckoutModalOpen(false))}
        footer={null}
        width={520}
        centered
        closable={!saleResult}
        mask={{ closable: !saleResult }}
        styles={{ container: { borderRadius: '28px', padding: 0, overflow: 'hidden' } }}
      >
        {saleResult ? (
          <div className="sale-done">
            <div className="sale-done-check">
              <CheckOutlined />
            </div>
            <Title level={3} style={{ margin: '18px 0 2px', color: '#3b2726' }}>Venta registrada</Title>
            <Text type="secondary">
              Orden #{saleResult.orderId} · {saleResult.items} {saleResult.items === 1 ? 'prenda' : 'prendas'}
            </Text>

            <div className="sale-done-total">{money(saleResult.total)}</div>

            <div className="sale-done-list">
              {saleResult.payments.map((p) => (
                <div key={p.methodName} className="sale-done-row">
                  <span className="pay-icon">{METHOD_ICON[p.kind] ?? <WalletOutlined />}</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <Text strong>{p.methodName}</Text>
                    {p.reference && <Text type="secondary" style={{ display: 'block', fontSize: 12 }}>Op. {p.reference}</Text>}
                    {p.kind === 'card' && (
                      <Text style={{ display: 'block', fontSize: 12, color: '#8a5a12' }}>
                        Pasado en POS {money(p.amount + cardSurcharge(p.amount))} (incl. {CARD_SURCHARGE_PERCENT}%)
                      </Text>
                    )}
                  </div>
                  <Text strong>{money(p.amount)}</Text>
                </div>
              ))}
              {saleResult.change > 0 && (
                <div className="sale-done-row change">
                  <span className="pay-icon"><WalletOutlined /></span>
                  <Text strong style={{ flex: 1 }}>Vuelto entregado</Text>
                  <Text strong>{money(saleResult.change)}</Text>
                </div>
              )}
            </div>

            <Button type="primary" size="large" block onClick={resetSale} className="checkout-primary">
              Nueva venta
            </Button>
          </div>
        ) : (
          <div className="checkout">
            <div className="checkout-head">
              <Text className="checkout-label">Total a cobrar</Text>
              <div className="checkout-total">{money(cartTotal)}</div>
              {pendingAmount > 0 ? (
                <span className="checkout-pill pending">Falta {money(pendingAmount)}</span>
              ) : (
                <span className="checkout-pill done"><CheckOutlined /> Monto completo</span>
              )}
              {surchargeTotal > 0 && (
                <Text className="checkout-note">
                  La clienta paga {money(cartTotal + surchargeTotal)} (incluye {money(surchargeTotal)} de recargo por tarjeta)
                </Text>
              )}
            </div>

            <div className="checkout-body">
              <Text className="checkout-label" style={{ display: 'block', marginBottom: 10 }}>
                ¿Cómo paga? Puedes combinar métodos
              </Text>

              {/* Each method has its own amount: fill one or several. */}
              <div className="pay-list">
                {paymentMethods.map((m) => {
                  const amount = amounts[m.id] ?? 0;
                  return (
                    <div key={m.id} className={`pay-row${amount > 0 ? ' active' : ''}`}>
                      <div className="pay-row-main">
                        <span className="pay-icon">{METHOD_ICON[m.kind] ?? <WalletOutlined />}</span>
                        <div className="pay-row-text">
                          <Text strong>{m.name}</Text>
                          {pendingAmount > 0 && (
                            <button type="button" className="pay-fill" onClick={() => fillRest(m.id)}>
                              {amount > 0 ? 'Completar aquí' : 'Pagar todo aquí'}
                            </button>
                          )}
                        </div>
                        <InputNumber
                          className="pay-amount"
                          variant="borderless"
                          prefix="S/"
                          min={0}
                          precision={2}
                          controls={false}
                          placeholder="0.00"
                          inputMode="decimal"
                          value={amounts[m.id] ?? null}
                          onChange={(v) => setAmounts((prev) => ({ ...prev, [m.id]: v }))}
                        />
                      </div>

                      {amount > 0 && m.requiresReference && (
                        <Input
                          className="pay-ref"
                          variant="filled"
                          placeholder={`N.º de operación de ${m.name}`}
                          value={references[m.id] ?? ''}
                          onChange={(e) => setReferences((prev) => ({ ...prev, [m.id]: e.target.value }))}
                        />
                      )}

                      {amount > 0 && m.kind === 'card' && (
                        <div className="card-surcharge">
                          <div>
                            <Text style={{ fontSize: 12, color: '#8a5a12', display: 'block', fontWeight: 600 }}>Pasa en la máquina POS</Text>
                            <Text style={{ fontSize: 12, color: '#8a5a12' }}>
                              {money(amount)} + {CARD_SURCHARGE_PERCENT}% ({money(cardSurcharge(amount))}), que se queda la máquina
                            </Text>
                          </div>
                          <div className="card-surcharge-amount">{money(amount + cardSurcharge(amount))}</div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {changeCents > 0 && (
                <div className="pay-change">
                  <Text style={{ color: '#2f7a45' }}>Vuelto en efectivo</Text>
                  <Text strong style={{ fontSize: 22, color: '#2f7a45' }}>{money(changeCents / 100)}</Text>
                </div>
              )}
              {overCents > changeCents && (
                <Alert
                  type="error"
                  showIcon
                  style={{ marginTop: 12, borderRadius: 12 }}
                  title={`Los pagos superan el total por ${money(overCents / 100)}`}
                />
              )}

              <Button
                type="primary"
                size="large"
                block
                disabled={pendingAmount > 0 || overCents > changeCents}
                loading={submitting}
                onClick={handleProcessSale}
                className="checkout-primary"
              >
                Finalizar venta
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <style dangerouslySetInnerHTML={{ __html: `

        .checkout-head { background: #3b2726; color: #fffaf8; padding: 28px 28px 22px; text-align: center; }
        .checkout-head .checkout-label { color: rgba(255, 250, 248, 0.7); }
        .checkout-label { font-size: 13px; font-weight: 600; letter-spacing: 0.2px; color: #9a7f79; }
        .checkout-total { font-size: 42px; font-weight: 800; letter-spacing: -1px; line-height: 1.1; margin: 4px 0 12px; }
        .checkout-pill { display: inline-flex; align-items: center; gap: 6px; padding: 5px 12px; border-radius: 999px; font-size: 13px; font-weight: 600; }
        .checkout-pill.pending { background: rgba(255, 250, 248, 0.14); color: #fffaf8; }
        .checkout-pill.done { background: #e7f4ea; color: #2f7a45; }
        .checkout-note.ant-typography { display: block; margin-top: 10px; font-size: 12px; color: rgba(255, 250, 248, 0.7); }
        .checkout-body { padding: 22px 22px 24px; }
        .pay-list { border: 1px solid #efe4e0; border-radius: 20px; overflow: hidden; background: #fff; }
        .pay-row { padding: 12px 14px; transition: background 0.2s; }
        .pay-row + .pay-row { border-top: 1px solid #f3ebe8; }
        .pay-row.active { background: #fcf6f4; }
        .pay-row-main { display: flex; align-items: center; gap: 12px; }
        .pay-icon { width: 38px; height: 38px; flex-shrink: 0; border-radius: 12px; display: grid; place-items: center; background: #f4e9e5; color: #6c4947; font-size: 17px; }
        .pay-row.active .pay-icon { background: #3b2726; color: #fffaf8; }
        .pay-row-text { flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: flex-start; }
        .pay-fill { border: 0; background: none; padding: 0; margin-top: 2px; font: inherit; font-size: 12px; color: #9a6b5f; cursor: pointer; text-decoration: underline; text-underline-offset: 2px; text-align: left; }
        .pay-amount { width: 130px; flex-shrink: 0; border-radius: 12px !important; background: #fff !important; box-shadow: inset 0 0 0 1px #efe4e0; }
        .pay-row.active .pay-amount { box-shadow: inset 0 0 0 1.5px #c9a9a2; }
        .pay-amount input { text-align: right !important; font-size: 20px !important; font-weight: 700 !important; color: #3b2726 !important; padding-block: 6px !important; }
        .pay-amount .ant-input-number-prefix { color: #b39a93; font-size: 14px; }
        .pay-ref { margin-top: 10px; border-radius: 12px !important; }
        .card-surcharge { margin-top: 10px; display: flex; align-items: center; justify-content: space-between; gap: 12px; background: #fff4e0; border: 1px solid #f3cf8f; border-radius: 14px; padding: 10px 12px; }
        .card-surcharge-amount { font-size: 22px; font-weight: 800; color: #5a3a08; white-space: nowrap; }
        .pay-change { margin-top: 12px; display: flex; justify-content: space-between; align-items: center; background: #e9f6ec; border-radius: 16px; padding: 12px 16px; }
        .checkout-primary { height: 56px !important; border-radius: 16px !important; font-size: 17px !important; font-weight: 700 !important; margin-top: 18px; background: #3b2726 !important; border-color: #3b2726 !important; }
        .checkout-primary:disabled { background: #e9e0dd !important; border-color: #e9e0dd !important; color: #b39a93 !important; }
        .sale-done { padding: 36px 26px 26px; text-align: center; }
        .sale-done-check { width: 76px; height: 76px; margin: 0 auto; border-radius: 50%; display: grid; place-items: center; background: #2f7a45; color: #fff; font-size: 34px; box-shadow: 0 0 0 10px #e7f4ea; animation: done-pop 0.5s cubic-bezier(0.2, 1.4, 0.4, 1) both; }
        .sale-done-check .anticon { animation: done-tick 0.35s 0.25s ease-out both; }
        .sale-done-total { font-size: 40px; font-weight: 800; letter-spacing: -1px; color: #3b2726; margin: 14px 0 18px; animation: done-rise 0.5s 0.2s ease-out both; }
        .sale-done-list { text-align: left; border: 1px solid #efe4e0; border-radius: 18px; overflow: hidden; animation: done-rise 0.5s 0.3s ease-out both; }
        .sale-done-row { display: flex; align-items: center; gap: 12px; padding: 12px 14px; }
        .sale-done-row + .sale-done-row { border-top: 1px solid #f3ebe8; }
        .sale-done-row.change { background: #e9f6ec; }
        @keyframes done-pop { from { transform: scale(0.4); opacity: 0; } }
        @keyframes done-tick { from { transform: scale(0); } }
        @keyframes done-rise { from { transform: translateY(10px); opacity: 0; } }
        @media (prefers-reduced-motion: reduce) { .sale-done-check, .sale-done-check .anticon, .sale-done-total, .sale-done-list { animation: none; } }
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
