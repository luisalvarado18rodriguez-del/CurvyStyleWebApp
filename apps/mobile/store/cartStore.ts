import { create } from 'zustand';

export interface CartItem {
  variantId: number;
  productName: string;
  size: string;
  color?: string;
  barcode: string;
  unitPrice: number;
  quantity: number;
  totalPrice: number;
}

interface CartState {
  items: CartItem[];
  discount: number;

  addItem: (item: Omit<CartItem, 'quantity' | 'totalPrice'>) => void;
  removeItem: (variantId: number) => void;
  updateQuantity: (variantId: number, quantity: number) => void;
  setDiscount: (amount: number) => void;
  clearCart: () => void;

  // Computed
  subtotal: () => number;
  total: () => number;
  itemCount: () => number;
}

export const useCartStore = create<CartState>((set, get) => ({
  items: [],
  discount: 0,

  addItem: (incoming) => {
    const existing = get().items.find((i) => i.variantId === incoming.variantId);
    if (existing) {
      // Increase quantity if already in cart
      set((s) => ({
        items: s.items.map((i) =>
          i.variantId === incoming.variantId
            ? { ...i, quantity: i.quantity + 1, totalPrice: (i.quantity + 1) * i.unitPrice }
            : i
        ),
      }));
    } else {
      set((s) => ({
        items: [
          ...s.items,
          { ...incoming, quantity: 1, totalPrice: incoming.unitPrice },
        ],
      }));
    }
  },

  removeItem: (variantId) =>
    set((s) => ({ items: s.items.filter((i) => i.variantId !== variantId) })),

  updateQuantity: (variantId, quantity) => {
    if (quantity <= 0) {
      get().removeItem(variantId);
      return;
    }
    set((s) => ({
      items: s.items.map((i) =>
        i.variantId === variantId
          ? { ...i, quantity, totalPrice: quantity * i.unitPrice }
          : i
      ),
    }));
  },

  setDiscount: (amount) => set({ discount: amount }),

  clearCart: () => set({ items: [], discount: 0 }),

  subtotal: () => get().items.reduce((sum, i) => sum + i.totalPrice, 0),
  total: () => Math.max(0, get().subtotal() - get().discount),
  itemCount: () => get().items.reduce((sum, i) => sum + i.quantity, 0),
}));
