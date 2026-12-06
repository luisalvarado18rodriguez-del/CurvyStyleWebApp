import React, { useLayoutEffect, useRef, useState } from 'react';
import { Form, Input, Button, Typography } from 'antd';
import { MailOutlined, LockOutlined, ArrowRightOutlined, DownOutlined } from '@ant-design/icons';
import { useAuth } from '../../../context/AuthContext';
import { BrandLogo } from '../../../components/BrandLogo';
import './LoginPage.css';

const { Title, Text } = Typography;

// Bounds for the shrunk banner, as a share of the screen height.
const MIN_COLLAPSED = 0.2;
const MAX_COLLAPSED = 0.42;

const BrandPanel = ({ onContinue }: { onContinue: () => void }) => (
  <aside className="login-brand">
    <BrandLogo className="brand-logo" />

    <div className="brand-copy">
      <h2>
        Eres más que una talla.{' '}
        <br />
        Eres perfecta.
      </h2>
      <p>Caja, inventario y ventas de la tienda en un solo panel.</p>
    </div>

    {/* Phones only: the banner fills the first screen and this leads to the form. */}
    <button type="button" className="scroll-hint" onClick={onContinue}>
      Desliza para ingresar
      <DownOutlined />
    </button>
  </aside>
);

export const LoginPage: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const wrapperRef = useRef<HTMLDivElement>(null);

  const onFinish = async (values: { email: string; password: string }) => {
    setLoading(true);
    await login(values.email, values.password);
    setLoading(false);
  };

  // Phones: the banner shrinks from the full screen as the page scrolls, and
  // stops at whatever height leaves exactly the form below it, so at the end
  // banner and form share the screen.
  const sideRef = useRef<HTMLElement>(null);
  const collapseDistance = useRef(1);

  const onScroll = () => {
    const el = wrapperRef.current;
    if (!el) return;
    const progress = Math.min(1, el.scrollTop / collapseDistance.current);
    el.style.setProperty('--p', progress.toFixed(3));
  };

  useLayoutEffect(() => {
    const el = wrapperRef.current;
    const side = sideRef.current;
    if (!el || !side) return;
    const measure = () => {
      const vh = el.clientHeight;
      side.style.minHeight = '0';
      const formHeight = side.offsetHeight;
      side.style.minHeight = '';
      const collapsed = Math.min(vh * MAX_COLLAPSED, Math.max(vh * MIN_COLLAPSED, vh - formHeight));
      el.style.setProperty('--collapsed', `${collapsed}px`);
      collapseDistance.current = Math.max(1, vh - collapsed);
      onScroll();
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  return (
    <div className="login-wrapper" ref={wrapperRef} onScroll={onScroll}>
      <div className="brand-spacer">
        <BrandPanel
          onContinue={() => {
            const el = wrapperRef.current;
            el?.scrollTo({ top: collapseDistance.current, behavior: 'smooth' });
          }}
        />
      </div>

      <main className="login-side" ref={sideRef}>
        <div className="login-form-box">
          <Title level={2} className="login-title">
            Hola de nuevo
          </Title>
          <Text className="login-subtitle">Ingresa con tu cuenta de la tienda.</Text>

          <Form name="login_form" layout="vertical" onFinish={onFinish} requiredMark={false} size="large" className="login-form">
            <Form.Item
              label="Correo electrónico"
              name="email"
              rules={[
                { required: true, message: 'Ingresa tu correo' },
                { type: 'email', message: 'Ingresa un correo válido' },
              ]}
            >
              <Input prefix={<MailOutlined />} placeholder="tucorreo@curvystyle.com" className="premium-input" autoComplete="email" />
            </Form.Item>

            <Form.Item label="Contraseña" name="password" rules={[{ required: true, message: 'Ingresa tu contraseña' }]}>
              <Input.Password prefix={<LockOutlined />} placeholder="••••••••" className="premium-input" autoComplete="current-password" />
            </Form.Item>

            <Form.Item style={{ marginBottom: 0 }}>
              <Button type="primary" htmlType="submit" className="login-button" loading={loading} block>
                Iniciar sesión <ArrowRightOutlined />
              </Button>
            </Form.Item>
          </Form>

          <Text className="login-help">¿Olvidaste tu contraseña? Pídele a la administradora que la restablezca.</Text>
        </div>

        <Text className="login-footer">© 2026 CurvyStyle POS</Text>
      </main>
    </div>
  );
};
