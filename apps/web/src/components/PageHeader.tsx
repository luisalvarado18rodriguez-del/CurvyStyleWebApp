import type { ReactNode } from 'react';
import { Typography } from 'antd';
import { useIsMobile } from '../hooks/useIsMobile';

const { Title, Text } = Typography;

interface PageHeaderProps {
  title: ReactNode;
  subtitle?: ReactNode;
  // Buttons on the right (desktop only; phones use the app bar and the FAB).
  actions?: ReactNode;
}

// Desktop title row shared by every screen. Phones already show the screen
// name in the app bar, so nothing is rendered there.
export const PageHeader = ({ title, subtitle, actions }: PageHeaderProps) => {
  if (useIsMobile()) return null;
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, marginBottom: subtitle ? 0 : 16 }}>
      <div style={{ minWidth: 0 }}>
        <Title level={2} className="page-title">{title}</Title>
        {subtitle && <Text className="page-subtitle">{subtitle}</Text>}
      </div>
      {actions && <div style={{ display: 'flex', gap: 10, flexShrink: 0 }}>{actions}</div>}
    </div>
  );
};
