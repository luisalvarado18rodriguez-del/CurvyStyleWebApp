import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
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
  Tooltip,
  Divider,
  App,
  Spin,
  Upload,
  Image,
  Popconfirm,
  Tabs,
  Dropdown
} from 'antd';

import {
  PlusOutlined,
  SearchOutlined,
  MoreOutlined,
  FlagOutlined as FlagIcon,
  DeleteOutlined as DeleteIcon,
  EditOutlined,
  AppstoreOutlined,
  GlobalOutlined,
  HistoryOutlined,
  SkinOutlined,
  TagOutlined,
  ShoppingOutlined,
  InboxOutlined,
  CloseCircleFilled,
  ThunderboltOutlined,
  QrcodeOutlined,
  DeleteOutlined,
  FlagOutlined
} from '@ant-design/icons';

import { useAuth } from '../../../context/AuthContext';
import { inventoryService } from '../services/inventoryService';
import { useIsMobile } from '../../../hooks/useIsMobile';
import { Floating } from '../../../components/Floating';
import { PageHeader } from '../../../components/PageHeader';
import { activateOnKey } from '../../../lib/a11y';
import { VariantsList } from '../components/VariantsList';
import { ReportsDrawer } from '../components/ReportsDrawer';
import { CatalogManager } from '../components/CatalogManager';
import type { CatalogEntry, CatalogKind } from '../services/inventoryService';
import { Product } from '../../../types';
import { imageSrc } from '../../../lib/images';

const { Title, Text } = Typography;

// Only standard sizes, so nobody types "xl " or "Xl" and splits the stock.
const SIZE_OPTIONS = [
  { label: 'Letras', options: ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL', '6XL'].map((v) => ({ label: v, value: v })) },
  { label: 'Números', options: ['26', '28', '30', '32', '34', '36', '38', '40', '42', '44', '46', '48', '50'].map((v) => ({ label: v, value: v })) },
  { label: 'Otras', options: [{ label: 'Talla única', value: 'Única' }] },
];

// Shown when the list has no match: new entries are created by an admin in
// the management tab, never typed into a product.
const CatalogHint = ({ label, onOpen }: { label: string; onOpen: () => void }) => (
  <div style={{ padding: '8px 4px', textAlign: 'center' }}>
    <Text type="secondary" style={{ display: 'block', marginBottom: 4 }}>No está en la lista.</Text>
    <Button type="link" size="small" onClick={onOpen}>Gestionar {label === 'categoría' ? 'categorías' : 'procedencias'}</Button>
  </div>
);

export const InventoryPage = () => {
  const { message, modal } = App.useApp();
  const isMobile = useIsMobile();

  const { user } = useAuth();
  // Only admins change the catalogue or the stock; sellers report differences.
  const isAdmin = user?.role === 'admin';
  const [reportsOpen, setReportsOpen] = useState(false);
  const [pendingReports, setPendingReports] = useState(0);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [inventory, setInventory] = useState<Product[]>([]);
  const [origins, setOrigins] = useState<CatalogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [searchText, setSearchText] = useState('');
  // Stored value (R2 key, or a data: URL on older products) and its preview.
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [categories, setCategories] = useState<CatalogEntry[]>([]);
  const [tab, setTab] = useState('products');
  const [form] = Form.useForm();
  const [formInitial, setFormInitial] = useState<Record<string, unknown> | null>(null);

  const fetchInventory = async () => {
    setLoading(true);
    try {
      const data = await inventoryService.getInventory();
      setInventory(Array.isArray(data) ? data : []);
    } catch (error: any) {
      message.error(error.message || 'Error al cargar el inventario');
    } finally {
      setLoading(false);
    }
  };

  // Master data: the form only picks from these lists (with archived ones, so
  // a product that already has one still shows its name).
  const fetchCatalogs = async () => {
    try {
      const [cats, origs] = await Promise.all([
        inventoryService.getCatalog('categories', true),
        inventoryService.getCatalog('origins', true),
      ]);
      setCategories(cats);
      setOrigins(origs);
    } catch {
      console.error('Error al cargar categorías y procedencias');
    }
  };

  const pickerOptions = (rows: CatalogEntry[], currentId?: number | null) =>
    rows
      .filter((r) => r.active || r.id === currentId)
      .map((r) => ({ label: r.active ? r.name : `${r.name} (archivada)`, value: r.id }));

  const openCatalogTab = (key: CatalogKind) => {
    setIsModalOpen(false);
    setTab(key);
  };

  const fetchPendingReports = async () => {
    if (!isAdmin) return;
    try {
      setPendingReports((await inventoryService.getReports('pending')).length);
    } catch {
      setPendingReports(0);
    }
  };

  useEffect(() => {
    fetchInventory();
    fetchCatalogs();
    fetchPendingReports();
  }, []);

  // Búsqueda reactiva por nombre o categoría
  const filteredInventory = useMemo(() => {
    if (!searchText.trim()) return inventory;
    const term = searchText.toLowerCase();
    return inventory.filter(
      (p) =>
        p.name.toLowerCase().includes(term) ||
        (p.category?.toLowerCase().includes(term) ?? false) ||
        (p.originName?.toLowerCase().includes(term) ?? false)
    );
  }, [inventory, searchText]);

  // The modal's Form only exists while it is open, so its values are loaded
  // once it has mounted rather than before opening it.
  useEffect(() => {
    if (!isModalOpen || !formInitial) return;
    form.resetFields();
    form.setFieldsValue(formInitial);
    setFormInitial(null);
  }, [isModalOpen, formInitial]);

  const openCreateModal = () => {
    setEditingProduct(null);
    setImageBase64(null);
    setFormInitial({ variants: [{ size: 'M', price: 0, stock: 0, barcode: '', sku: '' }] });
    setIsModalOpen(true);
  };

  const openEditModal = (product: Product) => {
    setEditingProduct(product);
    // Restore existing image so the preview shows
    setImageBase64(product.imageUrl ?? null);
    setFormInitial({
      name: product.name,
      categoryId: product.categoryId ?? undefined,
      originId: product.originId,
      description: product.description,
      variants: product.variants || []
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (values: any) => {
    try {
      setSubmitting(true);
      
      // Existing variants keep their id; their stock is changed with "Ajustar",
      // so it is only sent for new ones.
      const payload = {
        name: values.name,
        description: values.description || null,
        originId: values.originId ?? null,
        categoryId: values.categoryId ?? null,
        imageUrl: imageBase64 || null,
        variants: (values.variants ?? []).map((v: any) => ({
          ...(v.id ? { id: v.id } : { stock: Number(v.stock ?? 0) }),
          size: String(v.size).trim(),
          barcode: String(v.barcode).trim(),
          sku: v.sku ? String(v.sku).trim() : null,
          color: v.color || null,
          price: Number(v.price),
          ...(v.cost !== undefined && v.cost !== null ? { cost: Number(v.cost) } : {}),
        }))
      };

      if (editingProduct) {
        await inventoryService.updateProduct(editingProduct.id, payload);
        message.success('Producto actualizado con éxito');
      } else {
        await inventoryService.createProduct(payload);
        message.success('Producto creado con éxito');
      }
      
      setIsModalOpen(false);
      form.resetFields();
      setImageBase64(null);
      fetchInventory();
    } catch (error: any) {
      message.error(error.message || 'Error al guardar el producto');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGenerateSKU = (index: number) => {
    const values = form.getFieldsValue();
    const name = (values.name || '').substring(0, 3).toUpperCase();
    const categoryName = categories.find((c) => c.id === values.categoryId)?.name;
    const cat = categoryName ? categoryName.substring(0, 3).toUpperCase() : 'GEN';
    const variant = values.variants[index];
    const size = (variant?.size || 'U').toUpperCase();
    
    // Agregamos un sufijo aleatorio de 3 caracteres para evitar colisiones
    const suffix = Math.random().toString(36).substring(2, 5).toUpperCase();
    
    const newSku = `${name}-${cat}-${size}-${suffix}`.replace(/[^A-Z0-9-]/g, '');
    const variants = [...values.variants];
    variants[index] = { ...variants[index], sku: newSku };
    form.setFieldsValue({ variants });
  };

  const handleGenerateBarcode = (index: number) => {
    // Generates a random 12-digit string (EAN-13 style without check digit for simplicity)
    const randomBarcode = Math.floor(Math.random() * 900000000000 + 100000000000).toString();
    const values = form.getFieldsValue();
    const variants = [...values.variants];
    variants[index] = { ...variants[index], barcode: randomBarcode };
    form.setFieldsValue({ variants });
  };

  const handleDelete = async (id: number) => {
    try {
      await inventoryService.deleteProduct(id);
      message.success('Producto eliminado correctamente');
      fetchInventory();
    } catch (error: any) {
      message.error(error.message || 'Error al eliminar el producto');
    }
  };

  const confirmDelete = (product: Product) =>
    modal.confirm({
      title: `Eliminar "${product.name}"`,
      content: 'Los códigos de barras y SKUs quedarán disponibles.',
      okText: 'Sí, eliminar',
      okButtonProps: { danger: true },
      cancelText: 'No',
      onOk: () => handleDelete(product.id),
    });

  // Phones: a compact row; tapping it opens the sizes.
  const renderProductRow = (product: Product) => {
    const stock = product.totalStock ?? 0;
    return (
      <div key={product.id} className="m-row" role="button" tabIndex={0} aria-label={`Ver tallas de ${product.name}`} onClick={() => setSelectedProduct(product)} onKeyDown={activateOnKey(() => setSelectedProduct(product))} style={{ cursor: 'pointer' }}>
        <div className="m-thumb">
          {product.imageUrl ? <img src={imageSrc(product.imageUrl)} alt="" /> : <SkinOutlined />}
        </div>
        <div className="m-row-main">
          <span className="m-row-title">{product.name}</span>
          <span className="m-row-sub">
            {[product.category || 'Sin categoría', product.originName].filter(Boolean).join(' · ')}
          </span>
          <span className="m-row-sub">
            {product.variants?.length ?? 0} talla{(product.variants?.length ?? 0) !== 1 ? 's' : ''}
          </span>
        </div>
        <div className="m-row-end">
          <span className={`m-pill ${stock < 5 ? 'red' : 'green'}`}>{stock} uds</span>
        </div>
        {isAdmin && (
          <Dropdown
            trigger={['click']}
            menu={{
              items: [
                { key: 'edit', icon: <EditOutlined />, label: 'Editar producto', onClick: ({ domEvent }) => { domEvent.stopPropagation(); openEditModal(product); } },
                { key: 'delete', icon: <DeleteIcon />, label: 'Eliminar', danger: true, onClick: ({ domEvent }) => { domEvent.stopPropagation(); confirmDelete(product); } },
              ],
            }}
          >
            <Button type="text" icon={<MoreOutlined />} onClick={(e) => e.stopPropagation()} aria-label="Más acciones" />
          </Dropdown>
        )}
      </div>
    );
  };

  const renderProductCard = (product: Product) => (
    <Card
      className="glass-card stagger-card"
      hoverable
      cover={
        <div
          style={{
            height: '220px',
            background: 'linear-gradient(135deg, rgba(108,73,71,0.08) 0%, rgba(217,197,189,0.15) 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '72px',
            color: '#D9C5BD',
            position: 'relative'
          }}
        >
          {product.imageUrl ? (
            <img src={imageSrc(product.imageUrl)} alt={product.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          ) : (
            <SkinOutlined />
          )}
          {(product as any).totalStock < 5 && (
            <div
              style={{
                position: 'absolute',
                top: 12,
                right: 12,
                background: '#f5222d',
                color: '#fff',
                borderRadius: '8px',
                padding: '2px 10px',
                fontSize: '11px',
                fontWeight: 700,
                letterSpacing: '0.5px',
              }}
            >
              STOCK BAJO
            </div>
          )}
        </div>
      }
      actions={isAdmin ? [
        <Tooltip title="Ver variantes y ajustar stock" key="variants">
          <AppstoreOutlined onClick={() => setSelectedProduct(product)} />
        </Tooltip>,
        <Tooltip title="Editar producto" key="edit">
          <EditOutlined onClick={() => openEditModal(product)} />
        </Tooltip>,
        <Tooltip title="Historial de ajustes" key="history">
          <Link to="/history"><HistoryOutlined /></Link>
        </Tooltip>,
        <Popconfirm
          key="delete"
          title="Eliminar producto"
          description="¿Estás seguro de eliminar este producto? Los códigos de barras y SKUs quedarán disponibles."
          onConfirm={() => handleDelete(product.id)}
          okText="Sí, eliminar"
          cancelText="No"
          okButtonProps={{ danger: true }}
        >
          <Tooltip title="Eliminar producto">
            <DeleteOutlined style={{ color: '#ff4d4f' }} />
          </Tooltip>
        </Popconfirm>,
      ] : [
        <Tooltip title="Ver tallas o reportar una diferencia" key="variants">
          <Space size={6} onClick={() => setSelectedProduct(product)}>
            <AppstoreOutlined /> Tallas
          </Space>
        </Tooltip>,
      ]}
      style={{ borderRadius: '16px', overflow: 'hidden' }}
    >
      <Card.Meta
        title={
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '16px', fontWeight: 700, color: '#6C4947', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {product.name}
            </span>
            {product.originName && (
              <Tag color="#6C4947" style={{ margin: 0, borderRadius: '4px', flexShrink: 0, fontSize: '11px' }}>
                <GlobalOutlined /> {product.originName}
              </Tag>
            )}
          </div>
        }
        description={
          <div style={{ marginTop: '8px' }}>
            <Space orientation="vertical" size={4} style={{ width: '100%' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text type="secondary" style={{ fontSize: '13px' }}>
                  <TagOutlined /> {product.category || 'Sin categoría'}
                </Text>
                <Badge
                  count={`${product.totalStock ?? 0} uds`}
                  style={{
                    backgroundColor: (product.totalStock ?? 0) < 5 ? '#f5222d' : '#52c41a',
                    fontSize: '11px',
                  }}
                />
              </div>
              <Text type="secondary" style={{ fontSize: '12px' }}>
                <ShoppingOutlined /> {product.variants?.length ?? 0} variante{(product.variants?.length ?? 0) !== 1 ? 's' : ''}
              </Text>
            </Space>
          </div>
        }
      />
    </Card>
  );

  return (
    <div className="inventory-container page-transition">
      <PageHeader
        title="Inventario"
        subtitle="Prendas, tallas y stock de la tienda."
        actions={
          <>
            <Badge count={isAdmin ? pendingReports : 0}>
              <Button size="large" icon={<FlagOutlined />} onClick={() => setReportsOpen(true)} style={{ borderRadius: 14 }}>
                {isAdmin ? 'Reportes' : 'Mis reportes'}
              </Button>
            </Badge>
            {isAdmin && (
              <Button type="primary" size="large" icon={<PlusOutlined />} onClick={openCreateModal} className="m-cta" style={{ paddingInline: 22 }}>
                Nuevo producto
              </Button>
            )}
          </>
        }
      />

      {/* Products for everyone; categories and origins are managed by admins. */}
      <Tabs
        activeKey={tab}
        onChange={setTab}
        items={[
          {
            key: 'products',
            label: 'Productos',
            children: (
              <>
            {isMobile ? (
              <div className="m-toolbar">
                <Input
                  className="m-search"
                  prefix={<SearchOutlined style={{ color: '#c9a9a2' }} />}
                  placeholder="Buscar prenda, categoría…"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  allowClear
                />
                <Badge count={isAdmin ? pendingReports : 0} size="small">
                  <Button className="m-icon-btn" icon={<FlagIcon />} onClick={() => setReportsOpen(true)} aria-label="Reportes" />
                </Badge>
              </div>
            ) : (
              <div className="m-toolbar" style={{ marginBottom: 20 }}>
                <Input
                  className="m-search"
                  prefix={<SearchOutlined style={{ color: '#c9a9a2' }} />}
                  placeholder="Buscar por nombre, categoría o procedencia…"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  allowClear
                />
              </div>
            )}

            {loading ? (
              <div style={{ display: 'flex', justifyContent: 'center', padding: '60px 0' }}>
                <Spin size="large" />
              </div>
            ) : (
              // Same breakpoints the old List grid used: 1 to 4 cards per row.
              filteredInventory.length === 0 ? (
                <Empty description={searchText ? 'Sin resultados para tu búsqueda' : 'No hay productos registrados'} />
              ) : (
                isMobile ? (
                  <div className="m-list">{filteredInventory.map(renderProductRow)}</div>
                ) : (
                <Row gutter={[24, 24]}>
                  {filteredInventory.map((item) => (
                    <Col key={item.id} xs={24} sm={12} md={8} xl={6}>
                      {renderProductCard(item)}
                    </Col>
                  ))}
                </Row>
                )
              )
            )}
              </>
            ),
          },
          ...(isAdmin
            ? [
                { key: 'categories', label: 'Categorías', children: <CatalogManager kind="categories" onChanged={() => { fetchCatalogs(); fetchInventory(); }} /> },
                { key: 'origins', label: 'Procedencias', children: <CatalogManager kind="origins" onChanged={() => { fetchCatalogs(); fetchInventory(); }} /> },
              ]
            : []),
        ]}
      />

      <Modal
        title={
          <Title level={4} style={{ margin: 0 }}>
            {editingProduct ? `Editar: ${editingProduct.name}` : 'Registrar Nuevo Producto'}
          </Title>
        }
        open={isModalOpen}
        onCancel={() => { setIsModalOpen(false); form.resetFields(); setImageBase64(null); }}
        footer={null}
        // Phones: a full screen, like a "new item" page in an app.
        width={isMobile ? '100%' : 900}
        centered={!isMobile}
        style={isMobile ? { top: 0, maxWidth: '100vw', margin: 0, paddingBottom: 0 } : undefined}
        styles={{ container: isMobile ? { borderRadius: 0, padding: '20px 16px 32px', minHeight: '100vh' } : { borderRadius: '20px', padding: '32px' } }}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" onFinish={handleSubmit} style={{ marginTop: '16px' }}>
          <Row gutter={28}>
            <Col span={14}>
              <Form.Item
                label="Nombre del Producto"
                name="name"
                rules={[{ required: true, message: 'El nombre es obligatorio' }]}
              >
                <Input size="large" placeholder="Ej. Vestido Gala Velvet" maxLength={120} showCount />
              </Form.Item>

              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item label="Categoría" name="categoryId">
                    <Select
                      size="large"
                      placeholder="Seleccionar..."
                      allowClear
                      showSearch
                      optionFilterProp="label"
                      options={pickerOptions(categories, editingProduct?.categoryId)}
                      notFoundContent={<CatalogHint label="categoría" onOpen={() => openCatalogTab('categories')} />}
                    />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item label="Procedencia" name="originId" extra="De dónde viene la prenda: Nacional, Importado, Gamarra...">
                    <Select
                      size="large"
                      placeholder="Seleccionar..."
                      allowClear
                      showSearch
                      optionFilterProp="label"
                      options={pickerOptions(origins, editingProduct?.originId)}
                      notFoundContent={<CatalogHint label="procedencia" onOpen={() => openCatalogTab('origins')} />}
                    />
                  </Form.Item>
                </Col>
              </Row>
            </Col>

            <Col span={10}>
              <Form.Item label="Imagen del Producto">
                {imageBase64 ? (
                  <div style={{ position: 'relative', display: 'inline-block' }}>
                    <Image
                      src={imageSrc(imageBase64)}
                      alt="preview"
                      width={174}
                      height={174}
                      style={{
                        objectFit: 'cover',
                        borderRadius: '12px',
                        border: '2px solid #f0e6e4',
                        display: 'block',
                      }}
                      preview={false}
                    />
                    <Button
                      type="text"
                      danger
                      icon={<CloseCircleFilled />}
                      size="small"
                      onClick={() => setImageBase64(null)}
                      style={{
                        position: 'absolute',
                        top: 8,
                        right: 8,
                        background: 'rgba(255,255,255,0.92)',
                        borderRadius: '50%',
                        padding: '2px 6px',
                        lineHeight: 1,
                        boxShadow: '0 1px 4px rgba(0,0,0,0.15)',
                      }}
                    />
                  </div>
                ) : (
                  <Spin spinning={uploading}>
                  <Upload.Dragger
                    accept="image/jpeg,image/png,image/webp"
                    maxCount={1}
                    showUploadList={false}
                    disabled={uploading}
                    beforeUpload={(file) => {
                      if (file.size > 2 * 1024 * 1024) {
                        message.error('La imagen no debe superar 2 MB');
                        return Upload.LIST_IGNORE;
                      }
                      // Uploaded to storage; the product keeps only its key.
                      setUploading(true);
                      inventoryService
                        .uploadImage(file)
                        .then((key) => setImageBase64(key))
                        .catch((error: Error) => message.error(error.message))
                        .finally(() => setUploading(false));
                      return false;
                    }}
                    style={{
                      background: 'rgba(108,73,71,0.03)',
                      borderColor: '#D9C5BD',
                      borderRadius: '12px',
                      height: '174px',
                    }}
                  >
                    <div style={{ paddingTop: '20px' }}>
                      <InboxOutlined style={{ fontSize: 32, color: '#D9C5BD' }} />
                      <p style={{ fontSize: 13, color: '#999', margin: '8px 0 4px' }}>
                        Arrastra o haz clic para subir
                      </p>
                      <p style={{ fontSize: 11, color: '#bbb', margin: 0 }}>
                        JPG · PNG · WEBP · Máx. 2 MB
                      </p>
                    </div>
                  </Upload.Dragger>
                  </Spin>
                )}
              </Form.Item>
            </Col>
          </Row>

          {/* ── Sección de variantes ── */}
          <>
              <Divider titlePlacement="start" style={{ marginTop: '4px' }}>
                <AppstoreOutlined /> Variantes y Tallas
              </Divider>

              <Row gutter={10} style={{ marginBottom: '6px', paddingLeft: '4px' }}>
                <Col flex="100px">
                  <Text type="secondary" style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                    Talla
                  </Text>
                </Col>
                <Col flex="120px">
                  <Text type="secondary" style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                    Precio S/
                  </Text>
                </Col>
                <Col flex="90px">
                  <Text type="secondary" style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                    Stock
                  </Text>
                </Col>
                <Col flex="auto">
                  <Space size={4}>
                    <Text type="secondary" style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                      Cód. Barras
                    </Text>
                    <Tooltip title="Código impreso en el producto (EAN-13). El POS lo escanea para identificar la variante y descontar stock automáticamente.">
                      <span style={{ color: '#D9C5BD', cursor: 'help', fontSize: 12 }}>ⓘ</span>
                    </Tooltip>
                  </Space>
                </Col>
                <Col flex="190px">
                  <Space size={4}>
                    <Text type="secondary" style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                      SKU
                    </Text>
                    <Tooltip title="Código interno tuyo (opcional). Útil para organización y reportes.">
                      <span style={{ color: '#D9C5BD', cursor: 'help', fontSize: 12 }}>ⓘ</span>
                    </Tooltip>
                  </Space>
                </Col>
                <Col flex="36px" />
              </Row>

              <Form.List name="variants">
                {(fields, { add, remove }) => (
                  <>
                    {fields.map(({ key, name, ...restField }) => (
                      <Row key={key} gutter={10} align="middle" style={{ marginBottom: '10px' }}>
                        {/* Hidden field for ID to ensure updates work */}
                        <Form.Item name={[name, 'id']} hidden><input /></Form.Item>
                        <Col flex="100px">
                          <Form.Item
                            {...restField}
                            name={[name, 'size']}
                            rules={[
                              { required: true, message: ' ' },
                              ({ getFieldValue }) => ({
                                validator: (_, value) =>
                                  value && (getFieldValue('variants') ?? []).filter((v: any) => v?.size === value).length > 1
                                    ? Promise.reject(new Error('Talla repetida'))
                                    : Promise.resolve(),
                              }),
                            ]}
                            style={{ marginBottom: 0 }}
                          >
                            <Select placeholder="Talla" options={SIZE_OPTIONS} showSearch popupMatchSelectWidth={false} />
                          </Form.Item>
                        </Col>
                        <Col flex="120px">
                          <Form.Item {...restField} name={[name, 'price']} rules={[{ required: true, message: ' ' }]} style={{ marginBottom: 0 }}>
                            <InputNumber prefix="S/" style={{ width: '100%' }} min={0} precision={2} placeholder="0.00" controls={false} />
                          </Form.Item>
                        </Col>
                        <Col flex="90px">
                          {/* Tooltip needs a DOM child: Form.Item cannot hold a ref. */}
                          <Tooltip title={form.getFieldValue(['variants', name, 'id']) ? 'El stock de una talla existente se cambia con "Ajustar"' : undefined}>
                            <div>
                            <Form.Item {...restField} name={[name, 'stock']} rules={[{ required: true, message: ' ' }]} style={{ marginBottom: 0 }}>
                              <InputNumber style={{ width: '100%' }} min={0} precision={0} placeholder="0" controls={false} disabled={!!form.getFieldValue(['variants', name, 'id'])} />
                            </Form.Item>
                            </div>
                          </Tooltip>
                        </Col>
                        <Col flex="auto">
                          <Form.Item
                            {...restField}
                            name={[name, 'barcode']}
                            rules={[{ required: true, message: 'Requerido' }]}
                            style={{ marginBottom: 0 }}
                          >
                            <Input 
                              allowClear
                              placeholder="Escanear o generar" 
                              suffix={
                                <Tooltip title="Generar código aleatorio">
                                  <QrcodeOutlined 
                                    style={{ color: '#D9C5BD', cursor: 'pointer' }} 
                                    onClick={() => handleGenerateBarcode(name)} 
                                  />
                                </Tooltip>
                              }
                            />
                          </Form.Item>
                        </Col>
                        <Col flex="190px">
                          <Form.Item {...restField} name={[name, 'sku']} style={{ marginBottom: 0 }}>
                            <Input 
                              allowClear
                              placeholder="SKU Interno" 
                              suffix={
                                <Tooltip title="Generar SKU automático">
                                  <ThunderboltOutlined 
                                    style={{ color: '#D9C5BD', cursor: 'pointer' }} 
                                    onClick={() => handleGenerateSKU(name)} 
                                  />
                                </Tooltip>
                              }
                            />
                          </Form.Item>
                        </Col>
                        <Col flex="36px" style={{ textAlign: 'center' }}>
                          {fields.length > 1 && (
                            <Button
                              type="text"
                              danger
                              size="small"
                              icon={<CloseCircleFilled style={{ fontSize: 16 }} />}
                              onClick={() => remove(name)}
                              style={{ padding: 0, display: 'flex', alignItems: 'center' }}
                            />
                          )}
                        </Col>
                      </Row>
                    ))}
                    <Button
                      type="dashed"
                      onClick={() => add({ size: undefined, price: 0, stock: 0, barcode: '', sku: '' })}
                      block
                      icon={<PlusOutlined />}
                      style={{ marginTop: '4px', borderColor: '#D9C5BD', color: '#6C4947' }}
                    >
                      Añadir Variante
                    </Button>
                  </>
                )}
              </Form.List>
            </>


          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '28px' }}>
            <Button size="large" onClick={() => { setIsModalOpen(false); form.resetFields(); setImageBase64(null); }}>
              Cancelar
            </Button>
            <Button size="large" type="primary" htmlType="submit" loading={submitting}>
              {editingProduct ? 'Guardar Cambios' : 'Crear Producto'}
            </Button>
          </div>
        </Form>
      </Modal>

      {isMobile && isAdmin && tab === 'products' && (
        <Floating>
          <Button type="primary" className="m-fab" icon={<PlusOutlined />} onClick={openCreateModal}>
            Nuevo
          </Button>
        </Floating>
      )}

      <VariantsList
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
        onStockUpdated={async () => {
          await fetchInventory();
          setSelectedProduct(null);
        }}
      />

      <ReportsDrawer
        open={reportsOpen}
        isAdmin={isAdmin}
        onClose={() => setReportsOpen(false)}
        onReviewed={() => {
          fetchInventory();
          fetchPendingReports();
        }}
      />
    </div>
  );
};
