import type { ReactNode } from 'react';
import { Button, Drawer, Modal, Space } from 'antd';
import { useIsMobile } from '../hooks/useIsMobile';

interface SheetProps {
  open: boolean;
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
  // Primary action; leave it out for a sheet that only shows information.
  okText?: string;
  onOk?: () => void;
  okLoading?: boolean;
  cancelText?: string;
  width?: number;
  // Keep the content mounted while hidden (forms used before opening).
  forceRender?: boolean;
}

// A dialog that is a centred modal on desktop and a bottom sheet on phones,
// the way mobile apps present a task over the current screen.
export const Sheet = ({ open, title, onClose, children, okText, onOk, okLoading, cancelText = 'Cancelar', width = 520, forceRender }: SheetProps) => {
  const isMobile = useIsMobile();

  const actions = onOk ? (
    <Space style={{ width: '100%', justifyContent: 'flex-end' }}>
      <Button size="large" onClick={onClose} style={{ borderRadius: 14 }}>
        {cancelText}
      </Button>
      <Button size="large" type="primary" onClick={onOk} loading={okLoading} style={{ borderRadius: 14, fontWeight: 600 }}>
        {okText}
      </Button>
    </Space>
  ) : null;

  if (!isMobile)
    return (
      <Modal
        title={title}
        open={open}
        onCancel={onClose}
        footer={actions}
        width={width}
        centered
        forceRender={forceRender}
        styles={{ container: { borderRadius: '20px', padding: '28px' } }}
      >
        {children}
      </Modal>
    );

  return (
    <Drawer
      placement="bottom"
      open={open}
      onClose={onClose}
      title={title}
      forceRender={forceRender}
      size="auto"
      footer={actions}
      styles={{
        section: { borderRadius: '24px 24px 0 0', maxHeight: '90vh' },
        header: { borderBottom: 0, paddingBottom: 0 },
        body: { paddingTop: 12 },
        footer: { borderTop: 0, padding: '12px 16px calc(16px + env(safe-area-inset-bottom))' },
      }}
    >
      {children}
    </Drawer>
  );
};
