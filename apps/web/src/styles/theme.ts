import { ThemeConfig } from 'antd';

export const curvystyleTheme: ThemeConfig = {
  token: {
    colorPrimary: '#6C4947',
    colorTextBase: '#6C4947',
    colorBgLayout: '#FFF8F5',
    colorBgContainer: '#FFFFFF',
    fontFamily: "'Outfit', sans-serif",
    borderRadius: 12,
    // Secondary colors to maintain harmony
    colorInfo: '#6C4947',
    colorSuccess: '#8B9467',
    colorWarning: '#D4A373',
    colorError: '#A63D40',
    // Premium feel adjustments
    boxShadow: '0 4px 12px 0 rgba(108, 73, 71, 0.08), 0 1px 2px 0 rgba(108, 73, 71, 0.04)',
    boxShadowSecondary: '0 8px 32px 0 rgba(108, 73, 71, 0.1)',
  },
  components: {
    Button: {
      colorPrimary: '#6C4947',
      colorPrimaryHover: '#8B5E5C',
      borderRadius: 10,
      controlHeight: 44,
      fontWeight: 600,
      paddingContentHorizontal: 24,
      boxShadow: '0 4px 10px rgba(108, 73, 71, 0.2)',
    },
    Layout: {
      headerBg: 'rgba(255, 255, 255, 0.8)',
      headerHeight: 72,
      siderBg: '#FFFFFF',
    },
    Typography: {
      colorTextHeading: '#6C4947',
      fontWeightStrong: 700,
    },
    Card: {
      borderRadiusLG: 16,
      boxShadowTertiary: '0 2px 8px rgba(0, 0, 0, 0.04)',
    },
    Input: {
      borderRadius: 10,
      controlHeight: 40,
    },
    Select: {
      borderRadius: 10,
      controlHeight: 40,
    },
    Table: {
      headerBg: '#FFFFFF',
      headerBorderRadius: 12,
      padding: 16,
    },
    Menu: {
      itemBorderRadius: 10,
      itemSelectedBg: '#F5ECED',
      itemSelectedColor: '#6C4947',
      activeBarBorderWidth: 0,
    }
  },
};

