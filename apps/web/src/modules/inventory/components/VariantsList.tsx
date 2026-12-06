import {
  Avatar,
  Button,
  Space,
  Typography,
  Form,
  InputNumber,
  Input,
  Select,
  App
} from 'antd';
import { StockOutlined, BarcodeOutlined, FlagOutlined } from '@ant-design/icons';
import { useState } from 'react';
import { Product, ProductVariant } from '../../../types';
import { useAuth } from '../../../context/AuthContext';
import { inventoryService } from '../services/inventoryService';
import { ListRow, RowList } from '../../../components/RowList';
import { Sheet } from '../../../components/Sheet';

const { Text } = Typography;

interface VariantsListProps {
  product: Product | null;
  onClose: () => void;
  onStockUpdated: () => void;
}

const REPORT_REASONS = ['No la encuentro', 'Está dañada', 'Hay de más', 'Otro'];

// Admins adjust stock directly; sellers report a difference that an admin
// approves before the stock changes.
export const VariantsList = ({ product, onClose, onStockUpdated }: VariantsListProps) => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [mode, setMode] = useState<'adjust' | 'report' | null>(null);
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [adjustForm] = Form.useForm();
  const [reportForm] = Form.useForm();
  const { message } = App.useApp();

  const close = () => {
    setMode(null);
    setSelectedVariant(null);
    adjustForm.resetFields();
    reportForm.resetFields();
  };

  const handleAdjustStock = async (values: { quantityChange: number; reason: string }) => {
    if (!selectedVariant) return;
    try {
      setSubmitting(true);
      await inventoryService.adjustStock({
        variantId: selectedVariant.id,
        quantityChange: values.quantityChange,
        reason: values.reason
      });
      message.success('Stock actualizado correctamente');
      close();
      onStockUpdated();
    } catch (error: any) {
      message.error(error.message || 'Error al ajustar stock');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReport = async (values: { countedStock: number; reason: string; note?: string }) => {
    if (!selectedVariant) return;
    try {
      setSubmitting(true);
      await inventoryService.createReport({
        variantId: selectedVariant.id,
        countedStock: values.countedStock,
        reason: values.reason,
        note: values.note?.trim() || undefined,
      });
      message.success('Reporte enviado. El stock cambiará cuando la administradora lo apruebe.');
      close();
    } catch (error: any) {
      message.error(error.message || 'Error al enviar el reporte');
    } finally {
      setSubmitting(false);
    }
  };

  // One dialog at a time: the size list closes and the adjust/report one opens.
  const open = (variant: ProductVariant) => {
    onClose();
    setSelectedVariant(variant);
    setMode(isAdmin ? 'adjust' : 'report');
    if (!isAdmin) reportForm.setFieldsValue({ countedStock: variant.stock });
  };

  const counted = Form.useWatch('countedStock', reportForm);
  const difference =
    selectedVariant && typeof counted === 'number' ? counted - selectedVariant.stock : 0;

  return (
    <>
      <Sheet title={product ? `Tallas — ${product.name}` : ''} open={!!product} onClose={onClose} width={680}>
        <RowList
          items={product?.variants ?? []}
          rowKey="id"
          empty={<Text type="secondary">Sin variantes registradas</Text>}
          renderItem={(variant) => (
            <ListRow
              avatar={
                <Avatar style={{ backgroundColor: '#6C4947', fontWeight: 700 }}>
                  {variant.size}
                </Avatar>
              }
              title={
                <Space size={8} wrap>
                  <Text strong>Talla {variant.size}</Text>
                  <Text type="secondary">S/ {Number(variant.price).toFixed(2)}</Text>
                </Space>
              }
              description={
                <>
                  <Text type={variant.stock === 0 ? 'danger' : undefined} style={{ fontSize: 13 }}>
                    {variant.stock === 0 ? 'Agotado' : `${variant.stock} en stock`}
                  </Text>
                  <Text type="secondary" style={{ display: 'block', fontSize: 12 }}>
                    <BarcodeOutlined /> {variant.barcode}{variant.sku ? ` · ${variant.sku}` : ''}
                  </Text>
                </>
              }
              extra={
                <Button
                  icon={isAdmin ? <StockOutlined /> : <FlagOutlined />}
                  size="small"
                  onClick={() => open(variant)}
                >
                  {isAdmin ? 'Ajustar' : 'Reportar diferencia'}
                </Button>
              }
            />
          )}
        />
      </Sheet>

      <Sheet
        title={`Ajustar stock — Talla ${selectedVariant?.size}`}
        open={mode === 'adjust'}
        onClose={close}
        onOk={() => adjustForm.submit()}
        okText="Confirmar ajuste"
        okLoading={submitting}
        forceRender
      >
        <Form form={adjustForm} layout="vertical" onFinish={handleAdjustStock} style={{ marginTop: '16px' }}>
          <Form.Item
            label="Cantidad a ajustar (+ sumar / - restar)"
            name="quantityChange"
            rules={[
              { required: true, message: 'Ingresa la cantidad' },
              { validator: (_, v) => (v === 0 ? Promise.reject(new Error('Debe ser distinta de 0')) : Promise.resolve()) },
            ]}
            extra={selectedVariant ? `Stock actual: ${selectedVariant.stock}. Se suma a lo que haya, aunque alguien venda mientras tanto.` : undefined}
          >
            <InputNumber
              style={{ width: '100%' }}
              placeholder="Ej: 5 para sumar, -2 para restar"
              size="large"
              precision={0}
              min={selectedVariant ? -selectedVariant.stock : undefined}
            />
          </Form.Item>
          <Form.Item
            label="Motivo del ajuste"
            name="reason"
            rules={[{ required: true, message: 'Selecciona un motivo' }]}
          >
            <Select size="large" placeholder="Seleccionar motivo...">
              <Select.Option value="Ingreso de mercadería">Ingreso de mercadería</Select.Option>
              <Select.Option value="Devolución">Devolución</Select.Option>
              <Select.Option value="Error de conteo">Error de conteo</Select.Option>
              <Select.Option value="Merma">Merma / Pérdida</Select.Option>
            </Select>
          </Form.Item>
        </Form>
      </Sheet>

      <Sheet
        title={`Reportar diferencia — Talla ${selectedVariant?.size}`}
        open={mode === 'report'}
        onClose={close}
        onOk={() => reportForm.submit()}
        okText="Enviar a la administradora"
        okLoading={submitting}
        forceRender
      >
        <Form form={reportForm} layout="vertical" onFinish={handleReport} style={{ marginTop: '16px' }}>
          <Text type="secondary" style={{ display: 'block', marginBottom: 12 }}>
            El sistema dice <Text strong>{selectedVariant?.stock ?? 0}</Text>.
            {difference !== 0 && (
              <> Diferencia: <Text strong type={difference < 0 ? 'danger' : 'success'}>{difference > 0 ? `+${difference}` : difference}</Text></>
            )}
          </Text>
          <Form.Item
            label="¿Cuántas hay en la tienda?"
            name="countedStock"
            rules={[
              { required: true, message: 'Ingresa lo que contaste' },
              {
                validator: (_, v) =>
                  v === selectedVariant?.stock
                    ? Promise.reject(new Error('Coincide con el sistema; no hay nada que reportar'))
                    : Promise.resolve(),
              },
            ]}
          >
            <InputNumber style={{ width: '100%' }} size="large" min={0} precision={0} />
          </Form.Item>
          <Form.Item label="¿Qué pasó?" name="reason" rules={[{ required: true, message: 'Selecciona un motivo' }]}>
            <Select size="large" placeholder="Seleccionar motivo..." options={REPORT_REASONS.map((r) => ({ label: r, value: r }))} />
          </Form.Item>
          <Form.Item label="Nota (opcional)" name="note">
            <Input.TextArea rows={2} maxLength={500} placeholder="Ej. Revisé el exhibidor y el almacén" />
          </Form.Item>
          <Text type="secondary" style={{ fontSize: 12 }}>El stock no cambia hasta que la administradora lo apruebe.</Text>
        </Form>
      </Sheet>
    </>
  );
};
