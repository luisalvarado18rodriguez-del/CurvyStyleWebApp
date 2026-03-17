import { useState } from 'react';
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
  message, 
  Popconfirm,
  Tooltip,
  Avatar
} from 'antd';
import { 
  PlusOutlined, 
  EditOutlined, 
  DeleteOutlined, 
  UserOutlined, 
  MailOutlined,
  SafetyCertificateOutlined,
  StopOutlined,
  CheckCircleOutlined
} from '@ant-design/icons';

import { User } from '../../../types';


const { Title, Text } = Typography;
export const UsersPage = () => {

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [form] = Form.useForm();

  // Mock data for initial view
  const [users, setUsers] = useState<User[]>([
    { id: 1, full_name: 'Administrador Principal', email: 'admin@curvystyle.com', role: 'admin', is_active: true, created_at: '2024-01-01' },
    { id: 2, full_name: 'Ana García', email: 'ana.vendedora@curvystyle.com', role: 'seller', is_active: true, created_at: '2024-03-10' },
    { id: 3, full_name: 'Carlos Ruiz', email: 'carlos.r@curvystyle.com', role: 'seller', is_active: false, created_at: '2024-02-15' },
  ]);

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

  const handleSave = () => {
    form.validateFields().then(values => {
      if (editingUser) {
        setUsers(users.map(u => u.id === editingUser.id ? { ...u, ...values } : u));
        message.success('Usuario actualizado correctamente');
      } else {
        const newUser: User = {
          id: users.length + 1,
          ...values,
          is_active: true,
          created_at: new Date().toISOString().split('T')[0]
        };
        setUsers([...users, newUser]);
        message.success('Nuevo empleado registrado');
      }
      setIsModalOpen(false);
    });
  };

  const handleDelete = (id: number) => {
    setUsers(users.map(u => u.id === id ? { ...u, is_active: false } : u));
    message.warning('Usuario desactivado (Eliminación lógica)');
  };

  const handleReactivate = (id: number) => {
    setUsers(users.map(u => u.id === id ? { ...u, is_active: true } : u));
    message.success('Usuario reactivado');
  };

  const columns = [
    {
      title: 'Empleado',
      dataIndex: 'full_name',
      key: 'full_name',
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
      dataIndex: 'is_active',
      key: 'is_active',
      render: (active: boolean) => (
        <Tag 
          icon={active ? <CheckCircleOutlined /> : <StopOutlined />} 
          color={active ? 'success' : 'error'}
          style={{ borderRadius: '6px' }}
        >
          {active ? 'ACTIVO' : 'INACTIVO'}
        </Tag>
      )
    },
    {
      title: 'Fecha Ingreso',
      dataIndex: 'created_at',
      key: 'created_at',
    },
    {
      title: 'Acciones',
      key: 'action',
      render: (_: any, record: User) => (
        <Space size="small">
          <Tooltip title="Editar Info">
            <Button type="text" icon={<EditOutlined />} onClick={() => handleOpenModal(record)} />
          </Tooltip>
          
          {record.is_active ? (
            <Popconfirm
              title="¿Desactivar empleado?"
              description="El usuario no podrá acceder al sistema."
              onConfirm={() => handleDelete(record.id)}
              okText="Sí, desactivar"
              cancelText="No"
              okButtonProps={{ danger: true }}
            >
              <Tooltip title="Eliminación Lógica">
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
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '32px' }}>
        <div>
          <Title level={2} style={{ margin: 0, fontWeight: 700 }}>Gestión de Empleados</Title>
          <Text type="secondary">Administra los accesos y roles de tu equipo de trabajo.</Text>
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => handleOpenModal()}>
          Nuevo Empleado
        </Button>
      </div>

      <Card className="glass-card" bordered={false}>
        <Table 
          columns={columns} 
          dataSource={users} 
          rowKey="id"
          pagination={{ pageSize: 8 }}
        />
      </Card>

      <Modal
        title={editingUser ? "Editar Empleado" : "Registrar Nuevo Empleado"}
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        footer={null}
        width={500}
      >
        <Form 
          form={form} 
          layout="vertical" 
          onFinish={handleSave}
          initialValues={{ role: 'seller' }}
        >
          <Form.Item 
            label="Nombre Completo" 
            name="full_name" 
            rules={[{ required: true, message: 'Ingresa el nombre del empleado' }]}
          >
            <Input prefix={<UserOutlined />} placeholder="Ej. Maria Delgado" />
          </Form.Item>

          <Form.Item 
            label="Correo Electrónico" 
            name="email" 
            rules={[
              { required: true, message: 'Ingresa un correo' },
              { type: 'email', message: 'Formato de correo inválido' }
            ]}
          >
            <Input prefix={<MailOutlined />} placeholder="empleado@curvystyle.com" />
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

          {!editingUser && (
            <Form.Item 
              label="Contraseña Temporal" 
              name="password" 
              rules={[{ required: true, message: 'Define una contraseña inicial' }]}
            >
              <Input.Password prefix={<SafetyCertificateOutlined />} placeholder="••••••••" />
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
