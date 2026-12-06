import { DatePicker, Segmented } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';

export type Period = 'today' | 'yesterday' | 'week' | 'custom';
export interface PeriodValue {
  period: Period;
  custom: [Dayjs, Dayjs] | null;
}

// First and last day (inclusive) of the chosen period.
export const periodRange = ({ period, custom }: PeriodValue): [Dayjs, Dayjs] => {
  const today = dayjs();
  if (period === 'yesterday') return [today.subtract(1, 'day'), today.subtract(1, 'day')];
  if (period === 'week') return [today.subtract(6, 'day'), today];
  if (period === 'custom' && custom) return custom;
  return [today, today];
};

export const periodText = (value: PeriodValue) => {
  const [from, to] = periodRange(value);
  if (value.period === 'today') return 'hoy';
  if (value.period === 'yesterday') return 'ayer';
  return from.isSame(to, 'day') ? `del ${from.format('D MMM')}` : `del ${from.format('D MMM')} al ${to.format('D MMM')}`;
};

interface PeriodPickerProps {
  value: PeriodValue;
  onChange: (value: PeriodValue) => void;
}

// Hoy / Ayer / 7 días / Fechas, with a range picker for the last one.
export const PeriodPicker = ({ value, onChange }: PeriodPickerProps) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1, minWidth: 0 }}>
    <Segmented
      block
      value={value.period}
      onChange={(period) => onChange({ ...value, period: period as Period })}
      options={[
        { label: 'Hoy', value: 'today' },
        { label: 'Ayer', value: 'yesterday' },
        { label: '7 días', value: 'week' },
        { label: 'Fechas', value: 'custom' },
      ]}
    />
    {value.period === 'custom' && (
      <DatePicker.RangePicker
        value={value.custom}
        onChange={(range) => onChange({ ...value, custom: range && range[0] && range[1] ? [range[0], range[1]] : null })}
        format="DD/MM/YY"
        inputReadOnly
        allowClear={false}
        style={{ width: '100%', borderRadius: 14 }}
      />
    )}
  </div>
);
