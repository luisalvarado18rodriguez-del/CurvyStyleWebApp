import type { Key, ReactNode } from 'react';
import { Empty, Listy } from 'antd';

// antd deprecated `List` (it goes away in the next major) in favour of
// `Listy`, which only renders rows. These two pieces give back what the app
// used from `List`: an empty state and the avatar / title / actions row.

interface RowListProps<T> {
  items: T[];
  rowKey: keyof T | ((item: T) => Key);
  renderItem: (item: T, index: number) => ReactNode;
  empty?: ReactNode;
  // Long lists can opt into virtual scrolling with a fixed height.
  height?: number;
}

export function RowList<T extends object>({ items, rowKey, renderItem, empty, height }: RowListProps<T>) {
  if (!items.length)
    return <div style={{ padding: '16px 0' }}>{empty ?? <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} />}</div>;
  return (
    <Listy
      items={items}
      rowKey={rowKey as never}
      itemRender={renderItem}
      virtual={height !== undefined}
      height={height}
    />
  );
}

interface ListRowProps {
  avatar?: ReactNode;
  title?: ReactNode;
  description?: ReactNode;
  // Shown on the right, e.g. an amount or buttons.
  extra?: ReactNode;
  compact?: boolean;
}

export const ListRow = ({ avatar, title, description, extra, compact }: ListRowProps) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'center',
      gap: 16,
      padding: compact ? '8px 0' : '12px 0',
      borderBottom: '1px solid rgba(5, 5, 5, 0.06)',
    }}
  >
    {avatar}
    <div style={{ flex: 1, minWidth: 0 }}>
      {title && <div style={{ fontWeight: 500 }}>{title}</div>}
      {description && <div style={{ color: 'rgba(0, 0, 0, 0.45)', marginTop: title ? 4 : 0 }}>{description}</div>}
    </div>
    {extra && <div style={{ flexShrink: 0 }}>{extra}</div>}
  </div>
);
