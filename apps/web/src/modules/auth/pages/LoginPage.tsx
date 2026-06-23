import React, { useState } from 'react';
import { Form, Input, Button, Card, Typography, Space, Divider } from 'antd';
import { UserOutlined, LockOutlined, LoginOutlined } from '@ant-design/icons';
import { useAuth } from '../../../context/AuthContext';
import './LoginPage.css';

const { Title, Text, Paragraph } = Typography;

export const LoginPage: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();

  const onFinish = async (values: any) => {
    setLoading(true);
    const success = await login(values.email, values.password);
    setLoading(false);
  };

  return (
    <div className="login-wrapper">
      <div className="login-background">
        <div className="blob blob-1"></div>
        <div className="blob blob-2"></div>
        <div className="blob blob-3"></div>
      </div>
      
      <Card className="login-card glass-card" variant="borderless">
        <div className="login-header">
          <div className="logo-placeholder">CS</div>
          <Title level={2} style={{ margin: 0, fontWeight: 800, color: '#6C4947' }}>
            CurvyStyle
          </Title>
          <Paragraph type="secondary" style={{ marginTop: '8px' }}>
            Panel de Administración POS
          </Paragraph>
        </div>

        <Divider />

        <Form
          name="login_form"
          layout="vertical"
          onFinish={onFinish}
          requiredMark={false}
          size="large"
        >
          <Form.Item
            label="Correo Electrónico"
            name="email"
            rules={[
              { required: true, message: 'Por favor ingresa tu correo' },
              { type: 'email', message: 'Ingresa un correo válido' }
            ]}
          >
            <Input 
              prefix={<UserOutlined className="site-form-item-icon" />} 
              placeholder="admin@curvystyle.com" 
              className="premium-input"
            />
          </Form.Item>

          <Form.Item
            label="Contraseña"
            name="password"
            rules={[{ required: true, message: 'Por favor ingresa tu contraseña' }]}
          >
            <Input.Password
              prefix={<LockOutlined className="site-form-item-icon" />}
              placeholder="••••••••"
              className="premium-input"
            />
          </Form.Item>

          <Form.Item>
            <Button 
              type="primary" 
              htmlType="submit" 
              className="login-button" 
              loading={loading}
              icon={<LoginOutlined />}
              block
            >
              Iniciar Sesión
            </Button>
          </Form.Item>
        </Form>
        
        <div className="login-footer">
          <Text type="secondary" style={{ fontSize: '12px' }}>
            © 2026 CurvyStyle POS. Todos los derechos reservados.
          </Text>
        </div>
      </Card>
    </div>
  );
};
