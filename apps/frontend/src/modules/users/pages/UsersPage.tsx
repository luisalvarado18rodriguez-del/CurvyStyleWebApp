import { useState, useEffect } from 'react';
import {
  Table,
  Card,
  Typography,
  Button,
  Space,
  Tag,
  Modal,
  Form,
  Input,
  Select,
  Popconfirm,
  Tooltip,
  Avatar,
  Switch,
  App
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  UserOutlined,
  MailOutlined,
  SafetyCertificateOutlined,
  StopOutlined,
  CheckCircleOutlined,
  SearchOutlined,
  UnlockOutlined
} from '@ant-design/icons';

import { User } from '../../../types';
import { userService } from '../services/userService';


const { Title, Text } = Typography;
export const UsersPage = () => {

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(false);
  const [users, setUsers] = useState<User[]>([]);
  const [form] = Form.useForm();
  const { message } = App.useApp();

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
    } catch (error) {
      message.error('Error al guardar usuario');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await userService.deleteUser(id);
      message.success('Empleado eliminado de la lista');
      fetchUsers();
    } catch (error) {
      message.error('Error al eliminar usuario');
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

  const columns = [
    {
      title: 'Empleado',
      dataIndex: 'fullName',
      key: 'fullName',
      render: (text: string, record: User) => (
        <Space size="middle">
          <Avatar
            style={{ backgroundColor: record.role === 'admin' ? '#6C4947' : '#D9C5BD' }}
            icon={<UserOutlined />}
          />
          <div>
            <Text strong>{text}</Text>
            <br />
            <Text type="secondary" style={{ fontSize: '12px' }}>{record.email}</Text>
          </div>
        </Space>
      ),
    },
    {
      title: 'Rol',
      dataIndex: 'role',
      key: 'role',
      render: (role: string) => (
        <Tag color={role === 'admin' ? 'gold' : 'blue'} style={{ borderRadius: '6px', textTransform: 'uppercase' }}>
          {role === 'admin' ? 'Administrador' : 'Vendedor'}
        </Tag>
      )
    },
    {
      title: 'Estado',
      dataIndex: 'enable',
      key: 'enable',
      render: (enable: boolean) => (
        <Tag
          icon={enable ? <CheckCircleOutlined /> : <StopOutlined />}
          color={enable ? 'success' : 'error'}
          style={{ borderRadius: '6px' }}
        >
          {enable ? 'ACTIVO' : 'INACTIVO'}
        </Tag>
      )
    },
    {
      title: 'Fecha Ingreso',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (date: string) => date ? new Date(date).toLocaleDateString() : '-'
    },
    {
      title: 'Acciones',
      key: 'action',
      render: (_: any, record: User) => (
        <Space size="small">
          <Tooltip >
            <Button type="text" icon={<EditOutlined />} onClick={() => handleOpenModal(record)} />
          </Tooltip>

          {record.enable ? (
            <Popconfirm
              title="¿Desactivar empleado?"
              description="El usuario no podrá acceder al sistema."
              onConfirm={() => handleDelete(record.id)}
              okText="Sí, desactivar"
              cancelText="No"
              okButtonProps={{ danger: true }}
            >
              <Tooltip >
                <Button type="text" danger icon={<DeleteOutlined />} />
              </Tooltip>
            </Popconfirm>
          ) : (
            <Tooltip title="Reactivar">
              <Button type="text" style={{ color: '#8B9467' }} icon={<CheckCircleOutlined />} onClick={() => handleReactivate(record.id)} />
            </Tooltip>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div className="users-container">
      <Card variant="borderless" className="glass-card table-card" style={{ borderRadius: '20px' }}>
        <div style={{ marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Title level={4} style={{ margin: 0, fontWeight: 800, color: '#6C4947' }}>
            Lista de Personal
          </Title>
          <div style={{ display: 'flex', gap: '12px' }}>
            <Input
              placeholder="Buscar por nombre o correo..."
              prefix={<SearchOutlined />}
              style={{ width: '250px', borderRadius: '10px' }}
            />
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => { setEditingUser(null); form.resetFields(); setIsModalOpen(true); }}
              style={{ borderRadius: '10px', height: '40px' }}
            >
              Nuevo Empleado
            </Button>
          </div>
        </div>

        <Table
          columns={columns}
          dataSource={users}
          loading={loading}
          rowKey="id"
          pagination={{ pageSize: 8, placement: 'bottomCenter' }}
          className="custom-table"
        />
      </Card>

      <Modal
        title={editingUser ? "Editar Empleado" : "Registrar Empleado"}
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        onOk={() => form.submit()}
        okText={editingUser ? "Guardar Cambios" : "Crear Usuario"}
        cancelText="Cancelar"
        footer={null}
        centered
        className="glass-card"
        styles={{ content: { borderRadius: '24px', padding: '32px' } }}
        width={450}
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
                  rules={[{ required: true, message: 'Asigna una contraseña inicial' }]}
                >
                  <Input.Password
                    prefix={<UnlockOutlined />}
                    placeholder="Mínimo 6 caracteres"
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
      </Modal>
    </div>
  );
};
