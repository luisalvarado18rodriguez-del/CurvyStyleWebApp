import { create } from 'zustand';
import BluetoothEscposPrinter from 'react-native-bluetooth-escpos-printer';

export interface BluetoothDevice {
  name: string;
  address: string;
}

type PrinterStatus = 'disconnected' | 'scanning' | 'connecting' | 'connected' | 'error';

interface BluetoothState {
  status: PrinterStatus;
  connectedDevice: BluetoothDevice | null;
  availableDevices: BluetoothDevice[];
  savedAddress: string | null;    // persisted printer address

  scan: () => Promise<void>;
  connect: (device: BluetoothDevice) => Promise<void>;
  disconnect: () => Promise<void>;
  setSavedAddress: (address: string | null) => void;
}

export const useBluetoothStore = create<BluetoothState>((set, get) => ({
  status: 'disconnected',
  connectedDevice: null,
  availableDevices: [],
  savedAddress: null,

  scan: async () => {
    set({ status: 'scanning', availableDevices: [] });
    try {
      const paired: BluetoothDevice[] = await BluetoothEscposPrinter.getDeviceList();
      set({ availableDevices: paired, status: 'disconnected' });
    } catch (err) {
      console.error('[BT] scan failed:', err);
      set({ status: 'error' });
    }
  },

  connect: async (device) => {
    set({ status: 'connecting' });
    try {
      await BluetoothEscposPrinter.connect(device.address);
      set({ status: 'connected', connectedDevice: device, savedAddress: device.address });
    } catch (err) {
      console.error('[BT] connect failed:', err);
      set({ status: 'error' });
      throw err;
    }
  },

  disconnect: async () => {
    try {
      await BluetoothEscposPrinter.disconnect();
    } catch (_) {}
    set({ status: 'disconnected', connectedDevice: null });
  },

  setSavedAddress: (address) => set({ savedAddress: address }),
}));
