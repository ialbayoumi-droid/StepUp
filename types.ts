export interface Product {
  id: string;
  name: string;
  sku: string;
  category: 'Hardwood' | 'Laminate' | 'Vinyl' | 'Tile' | 'Carpet';
  stock: number;
  price: number;
  supplier: string;
  description?: string;
  imageUrl?: string;
}

export interface PurchaseOrder {
  id: string;
  date: string;
  supplier: string;
  status: 'Pending' | 'Approved' | 'Shipped' | 'Received';
  total: number;
  items: { productId: string; quantity: number; unitPrice: number }[];
}

export interface Invoice {
  id: string;
  date: string;
  customer: string;
  status: 'Unpaid' | 'Paid' | 'Overdue';
  amount: number;
  dueDate: string;
  items: { productId: string; description: string; quantity: number; unitPrice: number; total: number }[];
}

export interface Supplier {
  id: string;
  name: string;
  contactName: string;
  email: string;
  phone: string;
  address: string;
  paymentTerms: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: Date;
}

export type View = 'dashboard' | 'inventory' | 'orders' | 'financials' | 'suppliers';