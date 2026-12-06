import { useEffect, useState } from 'react';
import { App, Button, Card, Form, Input, Modal, Select, Space, Table, Tag, Typography } from 'antd';
import { EditOutlined, InboxOutlined, MergeCellsOutlined, PlusOutlined, UndoOutlined } from '@ant-design/icons';
import { inventoryService, type CatalogEntry, type CatalogKind } from '../services/inventoryService';

const { Text } = Typography;

const TEXTS: Record<CatalogKind, { singular: string; plural: string; example: string }> = {
  categories: { singular: 'categoría', plural: 'Categorías', example: 'Ej. Vestidos' },
  origins: { singular: 'procedencia', plural: 'Procedencias', example: 'Ej. Gamarra' },
};

interface CatalogManagerProps {
  kind: CatalogKind;
  onChanged: () => void;
}

// Master data is never deleted: entries are renamed, archived (hidden from the
// product form, kept on existing products) or merged into another one.
export const CatalogManager = ({ kind, onChanged }: CatalogManagerProps) => {
  const { message, modal } = App.useApp();
  const text = TEXTS[kind];
  const [rows, setRows] = useState<CatalogEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [newName, setNewName] = useState('');
  const [renaming, setRenaming] = useState<CatalogEntry | null>(null);
  const [merging, setMerging] = useState<CatalogEntry | null>(null);
  const [renameForm] = Form.useForm();
  const [mergeForm] = Form.useForm();

  const load = async () => {
    setLoading(true);
    try {
      setRows(await inventoryService.getCatalog(kind, true));
    } catch (error: any) {
      message.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [kind]);

  const run = async (action: () => Promise<unknown>, success: string) => {
    try {
      await action();
      message.success(success);
      await load();
      onChanged();
      return true;
    } catch (error: any) {
      message.error(error.message);
      return false;
    }
  };

  const create = async () => {
    if (!newName.trim()) return;
    if (await run(() => inventoryService.createCatalogEntry(kind, newName), `${text.plural.slice(0, -1)} creada`))
      setNewName('');
  };

  const toggle = (row: CatalogEntry) => {
    if (!row.active) {
      void run(() => inventoryService.updateCatalogEntry(kind, row.id, { active: true }), `"${row.name}" reactivada`);
      return;
    }
    modal.confirm({
      title: `Archivar "${row.name}"`,
      content:
        row.products > 0
          ? `Sus ${row.products} producto(s) la conservan, pero ya no aparecerá al registrar productos nuevos. Puedes reactivarla cuando quieras.`
          : 'Ya no aparecerá al registrar productos. Puedes reactivarla cuando quieras.',
      okText: 'Archivar',
      cancelText: 'Cancelar',
      onOk: () => run(() => inventoryService.updateCatalogEntry(kind, row.id, { active: false }), `"${row.name}" archivada`),
    });
  };

  const rename = async (values: { name: string }) => {
    if (!renaming) return;
    if (await run(() => inventoryService.updateCatalogEntry(kind, renaming.id, { name: values.name }), 'Nombre actualizado en todos los productos'))
      setRenaming(null);
  };

  const merge = async (values: { targetId: number }) => {
    if (!merging) return;
    const ok = await run(async () => {
      const result = await inventoryService.mergeCatalogEntry(kind, merging.id, values.targetId);
      message.info(`${result.moved} producto(s) pasaron de "${result.source}" a "${result.target}"`);
    }, 'Fusionadas');
    if (ok) setMerging(null);
  };

  const columns = [
    {
      title: 'Nombre',
      dataIndex: 'name',
      key: 'name',
      render: (name: string, row: CatalogEntry) => <Text strong={row.active} type={row.active ? undefined : 'secondary'}>{name}</Text>,
    },
    { title: 'Productos', dataIndex: 'products', key: 'products', width: 110 },
    {
      title: 'Estado',
      dataIndex: 'active',
      key: 'active',
      width: 120,
      render: (active: boolean) => <Tag color={active ? 'success' : 'default'}>{active ? 'ACTIVA' : 'ARCHIVADA'}</Tag>,
    },
    {
      title: '',
      key: 'actions',
      width: 380,
      render: (_: unknown, row: CatalogEntry) => (
        <Space wrap={false}>
          <Button size="small" icon={<EditOutlined />} onClick={() => { setRenaming(row); renameForm.setFieldsValue({ name: row.name }); }}>
            Renombrar
          </Button>
          <Button size="small" icon={<MergeCellsOutlined />} disabled={rows.filter((r) => r.active && r.id !== row.id).length === 0} onClick={() => { setMerging(row); mergeForm.resetFields(); }}>
            Fusionar
          </Button>
          <Button size="small" icon={row.active ? <InboxOutlined /> : <UndoOutlined />} onClick={() => toggle(row)}>
            {row.active ? 'Archivar' : 'Reactivar'}
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <Card className="glass-card" variant="borderless">
      <Space.Compact style={{ width: '100%', maxWidth: 480, marginBottom: 16 }}>
        <Input
          size="large"
          placeholder={`Nueva ${text.singular} · ${text.example}`}
          value={newName}
          maxLength={60}
          onChange={(e) => setNewName(e.target.value)}
          onPressEnter={create}
        />
        <Button size="large" type="primary" icon={<PlusOutlined />} onClick={create} disabled={!newName.trim()}>
          Crear
        </Button>
      </Space.Compact>
      <Text type="secondary" style={{ display: 'block', marginBottom: 16 }}>
        No se eliminan: renombrar corrige el nombre en todos los productos, archivar la oculta del formulario sin perder
        el historial y fusionar une dos que son la misma.
      </Text>
      <Table rowKey="id" columns={columns} dataSource={rows} loading={loading} pagination={false} scroll={{ x: true }} />

      <Modal
        title={`Renombrar "${renaming?.name}"`}
        open={!!renaming}
        onCancel={() => setRenaming(null)}
        onOk={() => renameForm.submit()}
        okText="Guardar"
        cancelText="Cancelar"
        forceRender
      >
        <Form form={renameForm} layout="vertical" onFinish={rename}>
          <Form.Item name="name" label="Nuevo nombre" rules={[{ required: true, whitespace: true, message: 'Escribe el nombre' }]}>
            <Input maxLength={60} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={`Fusionar "${merging?.name}"`}
        open={!!merging}
        onCancel={() => setMerging(null)}
        onOk={() => mergeForm.submit()}
        okText="Fusionar"
        cancelText="Cancelar"
        forceRender
      >
        <Form form={mergeForm} layout="vertical" onFinish={merge}>
          <Text type="secondary" style={{ display: 'block', marginBottom: 12 }}>
            Sus {merging?.products ?? 0} producto(s) pasarán a la {text.singular} que elijas y "{merging?.name}" quedará archivada.
          </Text>
          <Form.Item name="targetId" label={`Mover a`} rules={[{ required: true, message: `Elige la ${text.singular}` }]}>
            <Select
              options={rows.filter((r) => r.active && r.id !== merging?.id).map((r) => ({ label: r.name, value: r.id }))}
              placeholder={`Elegir ${text.singular}...`}
            />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
};
