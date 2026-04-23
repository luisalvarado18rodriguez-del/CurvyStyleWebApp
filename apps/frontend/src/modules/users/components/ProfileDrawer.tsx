import React from 'react';
import { 
  Drawer, 
  Typography, 
  Avatar, 
  Divider, 
  Form, 
  Input, 
  Button, 
  Space, 
  Tag, 
  App 
} from 'antd';
import { 
  UserOutlined, 
  MailOutlined, 
  SafetyCertificateOutlined, 
  SaveOutlined,
  UnlockOutlined
} from '@ant-design/icons';
import { useAuth } from '../../../context/AuthContext';
import { userService } from '../services/userService';

const { Title, Text } = Typography;

interface ProfileDrawerProps {
  open: boolean;
  onClose: () => void;
}

export const ProfileDrawer: React.FC<ProfileDrawerProps> = ({ open, onClose }) => {
  const { user } = useAuth();
  const [form] = Form.useForm();
  const { message } = App.useApp();

  const handleUpdatePassword = async (values: any) => {
    if (!user) return;
    try {
      await userService.updateUser(user.id, { password: values.password });
      message.success('Contraseña actualizada correctamente');
      form.resetFields();
      onClose();
    } catch (error: any) {
      message.error(error.message || 'Error al actualizar contraseña');
    }
  };

  const handleGeneratePassword = async () => {
    try {
      const pwd = await userService.generatePassword();
      form.setFieldsValue({ password: pwd });
      message.success('Contraseña autogenerada');
    } catch (e) {
      message.error('Error al generar contraseña');
    }
  };

  return (
    <Drawer
      title="Mi Perfil"
      placement="right"
      onClose={onClose}
      open={open}
      size={400}
      className="glass-card"
      styles={{ header: { borderBottom: '1px solid rgba(108, 73, 71, 0.08)' } }}
    >
      <div style={{ textAlign: 'center', marginBottom: '32px' }}>
        <Avatar 
          size={80} 
          icon={<UserOutlined />} 
          style={{ 
            backgroundColor: '#6C4947', 
            boxShadow: '0 8px 16px rgba(108, 73, 71, 0.2)',
            marginBottom: '16px'
          }} 
        />
        <Title level={4} style={{ margin: 0 }}>{user?.fullName}</Title>
        <Tag color="gold" style={{ marginTop: '8px', borderRadius: '6px', textTransform: 'uppercase' }}>
          {user?.role === 'admin' ? 'Administrador' : 'Vendedor'}
        </Tag>
      </div>

      <Divider titlePlacement="left" style={{ borderColor: 'rgba(108, 73, 71, 0.1)' }}>
        <Text type="secondary" style={{ fontSize: '12px' }}>INFORMACIÓN PERSONAL</Text>
      </Divider>

      <Space orientation="vertical" size="small" style={{ width: '100%', padding: '0 8px' }}>
        <Space>
          <MailOutlined style={{ color: 'rgba(108, 73, 71, 0.5)' }} />
          <Text>{user?.email}</Text>
        </Space>
      </Space>

      <Divider titlePlacement="left" style={{ borderColor: 'rgba(108, 73, 71, 0.1)', marginTop: '40px' }}>
        <Text type="secondary" style={{ fontSize: '12px' }}>SEGURIDAD</Text>
      </Divider>

      <Form 
        form={form} 
        layout="vertical" 
        onFinish={handleUpdatePassword} 
        style={{ padding: '0 8px' }}
      >
        <Form.Item
          label="Nueva Contraseña"
          required
        >
          <Space.Compact style={{ width: '100%' }}>
            <Form.Item
              name="password"
              noStyle
              rules={[{ required: true, message: 'Ingresa la nueva contraseña' }]}
            >
              <Input.Password 
                prefix={<UnlockOutlined />} 
                placeholder="••••••••"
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

        <Button 
          type="primary" 
          htmlType="submit" 
          block 
          icon={<SaveOutlined />}
          style={{ height: '44px', borderRadius: '12px', marginTop: '16px' }}
        >
          Actualizar Contraseña
        </Button>
      </Form>

    </Drawer>
  );
};
