import { Grid } from 'antd';

// Phones and small tablets get the app-style layout (bottom tabs, lists,
// sheets); from antd's `lg` breakpoint up, the desktop one.
export const useIsMobile = () => !Grid.useBreakpoint().lg;
