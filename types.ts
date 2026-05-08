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

export type HiringTrend = 'up' | 'stable' | 'down';

export interface AISignals {
  expansionProbability: number;
  relocationRisk: number;
  hiringTrend: HiringTrend;
  likelyNeeds: string[];
  confidence: number;
  lastAnalyzed: string;
}

export interface Company {
  id: string;
  name: string;
  territory: string;
  leadScore: number;
  lat: number;
  lng: number;
  propertyType: string;
  growthSignals: string[];
  aiSignals?: AISignals;
}

export interface Engagement {
  id: string;
  companyId: string;
  userId: string;
  type: 'call' | 'email' | 'meeting' | 'site_visit' | 'note';
  summary: string;
  nextStep?: string;
  createdAt: string;
}

export type View = 'dashboard' | 'inventory' | 'orders' | 'financials' | 'suppliers';