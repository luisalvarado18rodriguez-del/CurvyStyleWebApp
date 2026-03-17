import { ThemeConfig } from 'antd';

export const curvystyleTheme: ThemeConfig = {
  token: {
    colorPrimary: '#6C4947',
    colorTextBase: '#6C4947',
    colorBgLayout: '#FFF8F5',
    colorBgContainer: '#FFFFFF',
    fontFamily: "'Outfit', sans-serif",
    borderRadius: 8,
    // Secondary colors to maintain harmony
    colorInfo: '#6C4947',
    colorSuccess: '#8B9467',
    colorWarning: '#D4A373',
    colorError: '#A63D40',
  },
  components: {
    Button: {
      colorPrimary: '#6C4947',
      colorPrimaryHover: '#8B5E5C',
      borderRadius: 4,
      controlHeight: 40,
      fontWeight: 500,
    },
    Layout: {
      headerBg: '#FFFFFF',
      headerHeight: 70,
    },
    Typography: {
      colorTextHeading: '#6C4947',
    },
    Card: {
      borderRadiusLG: 12,
    }
  },
};
