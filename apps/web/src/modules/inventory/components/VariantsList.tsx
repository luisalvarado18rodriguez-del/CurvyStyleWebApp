import {
  List,
  Avatar,
  Button,
  Space,
  Typography,
  Form,
  Modal,
  InputNumber,
  Select,
  App
} from 'antd';
import { StockOutlined, BarcodeOutlined } from '@ant-design/icons';
import { useState } from 'react';
import { Product, ProductVariant } from '../../../types';
import { inventoryService } from '../services/inventoryService';

const { Text } = Typography;

interface VariantsListProps {
  product: Product | null;
  onClose: () => void;
  onStockUpdated: () => void;
}

export const VariantsList = ({ product, onClose, onStockUpdated }: VariantsListProps) => {
  const [isAdjustOpen, setIsAdjustOpen] = useState(false);
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(null);
  const [adjustForm] = Form.useForm();
  const { message } = App.useApp();

  const handleAdjustStock = async (values: { quantityChange: number; reason: string }) => {
    if (!selectedVariant) return;
    try {
      await inventoryService.adjustStock({
        variantId: selectedVariant.id,
        quantityChange: values.quantityChange,
        reason: values.reason
      });
      message.success('Stock actualizado correctamente');
      setIsAdjustOpen(false);
      adjustForm.resetFields();
      setSelectedVariant(null);
      onStockUpdated();
    } catch (error: any) {
      message.error(error.message || 'Error al ajustar stock');
    }
  };

  const openAdjust = (variant: ProductVariant) => {
    setSelectedVariant(variant);
    setIsAdjustOpen(true);
  };

  return (
    <>
      <Modal
        title={product ? `Variantes — ${product.name}` : ''}
        open={!!product}
        onCancel={onClose}
        footer={null}
        width={680}
        centered
        styles={{ container: { borderRadius: '20px', padding: '28px' } }}
      >
        <List
          dataSource={product?.variants ?? []}
          locale={{ emptyText: 'Sin variantes registradas' }}
          renderItem={(variant) => (
            <List.Item
              actions={[
                <Button
                  key="adjust"
                  icon={<StockOutlined />}
                  size="small"
                  onClick={() => openAdjust(variant)}
                >
                  Ajustar
                </Button>
              ]}
            >
              <List.Item.Meta
                avatar={
                  <Avatar style={{ backgroundColor: '#6C4947', fontWeight: 700 }}>
                    {variant.size}
                  </Avatar>
                }
                title={
                  <Space>
                    <Text strong>{variant.sku || '—'}</Text>
                    <Text type="secondary">
                      <BarcodeOutlined /> {variant.barcode}
                    </Text>
                  </Space>
                }
                description={`Stock: ${variant.stock} uds  ·  Precio: S/ ${Number(variant.price).toFixed(2)}`}
              />
            </List.Item>
          )}
        />
      </Modal>

      <Modal
        title={`Ajustar stock — Talla ${selectedVariant?.size}`}
        open={isAdjustOpen}
        onCancel={() => { setIsAdjustOpen(false); adjustForm.resetFields(); }}
        onOk={() => adjustForm.submit()}
        okText="Confirmar Ajuste"
        cancelText="Cancelar"
        centered
        styles={{ container: { borderRadius: '16px' } }}
      >
        <Form form={adjustForm} layout="vertical" onFinish={handleAdjustStock} style={{ marginTop: '16px' }}>
          <Form.Item
            label="Cantidad a ajustar (+ sumar / - restar)"
            name="quantityChange"
            rules={[{ required: true, message: 'Ingresa la cantidad' }]}
          >
            <InputNumber
              style={{ width: '100%' }}
              placeholder="Ej: 5 para sumar, -2 para restar"
              size="large"
            />
          </Form.Item>
          <Form.Item
            label="Motivo del ajuste"
            name="reason"
            rules={[{ required: true, message: 'Selecciona un motivo' }]}
          >
            <Select size="large" placeholder="Seleccionar motivo...">
              <Select.Option value="Ingreso manual">Ingreso manual</Select.Option>
              <Select.Option value="Devolución">Devolución</Select.Option>
              <Select.Option value="Error de conteo">Error de conteo</Select.Option>
              <Select.Option value="Venta manual">Venta manual</Select.Option>
              <Select.Option value="Merma">Merma / Pérdida</Select.Option>
            </Select>
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
};
