export interface ProductVariant {
  id: number;
  product_id: number;
  sku: string;
  barcode: string;
  size: string;
  color?: string;
  price: number;
  stock: number;
}

export interface Product {
  id: number;
  name: string;
  description?: string;
  originId?: number;
  originName?: string;
  categoryId?: number | null;
  category?: string;
  imageUrl?: string;
  totalStock: number;
  variants: ProductVariant[];
}

export interface User {
  id: number;
  fullName: string;
  email: string;
  role: 'admin' | 'seller';
  enable: boolean;
  createdAt: string;
}

export interface Sale {
  id: number;
  user_id: number;
  total_amount: number;
  status: 'completed' | 'cancelled';
  created_at: string;
}
