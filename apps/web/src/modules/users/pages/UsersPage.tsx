import { useState, useEffect } from 'react';
import {
  Typography,
  Button,
  Space,
  Drawer,
  Form,
  Input,
  Select,
  Avatar,
  Switch,
  App,
  Dropdown
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  UserOutlined,
  MailOutlined,
  
  StopOutlined,
  CheckCircleOutlined,
  SearchOutlined,
  UnlockOutlined,
  MoreOutlined
} from '@ant-design/icons';
import { useIsMobile } from '../../../hooks/useIsMobile';
import { Floating } from '../../../components/Floating';
import { PageHeader } from '../../../components/PageHeader';
import { activateOnKey } from '../../../lib/a11y';

import { User } from '../../../types';
import { userService } from '../services/userService';


const { Text } = Typography;
export const UsersPage = () => {

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(false);
  const [users, setUsers] = useState<User[]>([]);
  const [form] = Form.useForm();
  const { message, modal } = App.useApp();
  const isMobile = useIsMobile();
  const [search, setSearch] = useState('');

  const handleGeneratePassword = async () => {
    try {
      const pwd = await userService.generatePassword();
      form.setFieldsValue({ password: pwd });
      message.success('Contraseña autogenerada');
    } catch (e) {
      message.error('Error al generar contraseña');
    }
  };

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const data = await userService.getUsers();
      setUsers(data);
    } catch (error) {
      message.error('Error al cargar usuarios');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleOpenModal = (user?: User) => {
    if (user) {
      setEditingUser(user);
      form.setFieldsValue(user);
    } else {
      setEditingUser(null);
      form.resetFields();
    }
    setIsModalOpen(true);
  };

  const handleSubmit = async (values: any) => {
    setLoading(true);
    try {
      if (editingUser) {
        await userService.updateUser(editingUser.id, values);
        message.success('Usuario actualizado');
      } else {
        await userService.createUser(values);
        message.success('Usuario creado');
      }
      setIsModalOpen(false);
      fetchUsers();
    } catch (error: any) {
      message.error(error.message || 'Error al guardar usuario');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      // The API deactivates the account; its sales history stays intact.
      await userService.deleteUser(id);
      message.success('Empleado desactivado. Se cerraron sus sesiones.');
      fetchUsers();
    } catch (error: any) {
      message.error(error.message || 'Error al desactivar usuario');
    }
  };

  const handleReactivate = async (id: number) => {
    try {
      await userService.updateUser(id, { enable: true });
      message.success('Usuario reactivado');
      fetchUsers();
    } catch (error) {
      message.error('Error al reactivar usuario');
    }
  };


  const term = search.trim().toLowerCase();
  const visibleUsers = users.filter(
    (u) => !term || u.fullName?.toLowerCase().includes(term) || u.email?.toLowerCase().includes(term),
  );

  const confirmDeactivate = (record: User) =>
    modal.confirm({
      title: `¿Desactivar a ${record.fullName}?`,
      content: 'No podrá entrar al sistema; su historial de ventas se conserva.',
      okText: 'Sí, desactivar',
      okButtonProps: { danger: true },
      cancelText: 'No',
      onOk: () => handleDelete(record.id),
    });

  return (
    <div className="users-container">
      <>
          <PageHeader
            title="Personal"
            subtitle="Cuentas de la tienda: quién entra, con qué rol y si está activa."
            actions={
              <Button type="primary" size="large" icon={<PlusOutlined />} className="m-cta" style={{ paddingInline: 22 }} onClick={() => { setEditingUser(null); form.resetFields(); setIsModalOpen(true); }}>
                Nuevo empleado
              </Button>
            }
          />
          <div className="m-toolbar">
            <Input
              className="m-search"
              prefix={<SearchOutlined style={{ color: '#c9a9a2' }} />}
              placeholder="Buscar por nombre o correo…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              allowClear
            />
          </div>
          <div className="m-list">
            {visibleUsers.map((record) => (
              <div key={record.id} className="m-row" role="button" tabIndex={0} aria-label={`Editar a ${record.fullName}`} style={{ cursor: 'pointer' }} onClick={() => handleOpenModal(record)} onKeyDown={activateOnKey(() => handleOpenModal(record))}>
                <Avatar size={44} style={{ backgroundColor: record.role === 'admin' ? '#3b2726' : '#D9C5BD', flexShrink: 0 }} icon={<UserOutlined />} />
                <div className="m-row-main">
                  <span className="m-row-title">{record.fullName}</span>
                  <span className="m-row-sub">{record.email}</span>
                  <span style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                    <span className="m-pill">{record.role === 'admin' ? 'Administradora' : 'Vendedora'}</span>
                    <span className={`m-pill ${record.enable ? 'green' : 'red'}`}>{record.enable ? 'Activa' : 'Inactiva'}</span>
                  </span>
                </div>
                <Dropdown
                  trigger={['click']}
                  menu={{
                    items: [
                      { key: 'edit', icon: <EditOutlined />, label: 'Editar', onClick: ({ domEvent }) => { domEvent.stopPropagation(); handleOpenModal(record); } },
                      record.enable
                        ? { key: 'off', icon: <StopOutlined />, label: 'Desactivar', danger: true, onClick: ({ domEvent }) => { domEvent.stopPropagation(); confirmDeactivate(record); } }
                        : { key: 'on', icon: <CheckCircleOutlined />, label: 'Reactivar', onClick: ({ domEvent }) => { domEvent.stopPropagation(); handleReactivate(record.id); } },
                    ],
                  }}
                >
                  <Button type="text" icon={<MoreOutlined />} onClick={(e) => e.stopPropagation()} aria-label="Más acciones" />
                </Dropdown>
              </div>
            ))}
            {!loading && visibleUsers.length === 0 && (
              <Text type="secondary" style={{ display: 'block', textAlign: 'center', padding: 32 }}>Sin resultados</Text>
            )}
          </div>
          {isMobile && (
          <Floating>
          <Button
            type="primary"
            className="m-fab"
            icon={<PlusOutlined />}
            onClick={() => { setEditingUser(null); form.resetFields(); setIsModalOpen(true); }}
          >
            Nuevo
          </Button>
          </Floating>
          )}
      </>

      <Drawer
        title={editingUser ? "Editar Empleado" : "Registrar Empleado"}
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        size={isMobile ? '100%' : 450}
        styles={{ wrapper: { maxWidth: '100vw' } }}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
          initialValues={{ role: 'seller', enable: true }}
          style={{ marginTop: '20px' }}
        >
          <Form.Item
            label="Nombre Completo"
            name="fullName"
            rules={[{ required: true, message: 'Ingresa el nombre completo' }]}
          >
            <Input prefix={<UserOutlined />} placeholder="Ej. Juan Pérez" maxLength={100} showCount />
          </Form.Item>

          <Form.Item
            label="Correo Electrónico"
            name="email"
            rules={[
              { required: true, message: 'Ingresa un correo' },
              { type: 'email', message: 'Ingresa un correo válido' }
            ]}
          >
            <Input prefix={<MailOutlined />} placeholder="user@curvystyle.com" maxLength={100} showCount />
          </Form.Item>

          <Form.Item
            label="Rol de Usuario"
            name="role"
            rules={[{ required: true }]}
          >
            <Select>
              <Select.Option value="admin">Administrador (Acceso Total)</Select.Option>
              <Select.Option value="seller">Vendedor (Solo POS y Ventas)</Select.Option>
            </Select>
          </Form.Item>

          <Form.Item
            label="Acceso al Sistema"
            name="enable"
            valuePropName="checked"
          >
            <Switch checkedChildren="ACTIVO" unCheckedChildren="INACTIVO" />
          </Form.Item>

          {!editingUser && (
            <Form.Item
              label="Contraseña Temporal"
              required
            >
              <Space.Compact style={{ width: '100%' }}>
                <Form.Item
                  name="password"
                  noStyle
                  rules={[
                    { required: true, message: 'Asigna una contraseña inicial' },
                    { min: 8, message: 'Mínimo 8 caracteres' },
                  ]}
                >
                  <Input.Password
                    prefix={<UnlockOutlined />}
                    placeholder="Mínimo 8 caracteres"
                    style={{ flex: 1 }}
                    maxLength={50}
                    showCount
                  />
                </Form.Item>
                <Button onClick={handleGeneratePassword}>
                  Generar
                </Button>
              </Space.Compact>
            </Form.Item>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '32px' }}>
            <Space>
              <Button onClick={() => setIsModalOpen(false)}>Cancelar</Button>
              <Button type="primary" htmlType="submit" icon={<PlusOutlined />}>
                {editingUser ? "Actualizar Datos" : "Crear Usuario"}
              </Button>
            </Space>
          </div>
        </Form>
      </Drawer>
    </div>
  );
};
