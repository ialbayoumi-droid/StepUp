import React, { useState, useEffect } from 'react';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Inventory from './pages/Inventory';
import Orders from './pages/Orders';
import Financials from './pages/Financials';
import Suppliers from './pages/Suppliers';
import ChatAssistant from './components/ChatAssistant';
import { View, Product, PurchaseOrder, Invoice, Supplier } from './types';
import { db } from './services/firebase';
import { collection, onSnapshot, query, limit, orderBy } from 'firebase/firestore';

const App: React.FC = () => {
  const [currentView, setCurrentView] = useState<View>('dashboard');
  
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // P1 Risk Mitigation: Limit initial loads to prevent browser hangs.
    const qProducts = query(collection(db, "products"), limit(100));
    const unsubProducts = onSnapshot(qProducts, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Product));
      setProducts(data);
    });

    const qOrders = query(collection(db, "purchaseOrders"), orderBy("created_at", "desc"), limit(100));
    const unsubOrders = onSnapshot(qOrders, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as PurchaseOrder));
      setOrders(data);
    });

    const qInvoices = query(collection(db, "invoices"), orderBy("invoice_date", "desc"), limit(100));
    const unsubInvoices = onSnapshot(qInvoices, (snapshot) => {
      const data = snapshot.docs.map(doc => {
          const d = doc.data();
          return {
              id: doc.id,
              date: d.invoice_date?.split('T')[0] || '',
              customer: d.customer_id || 'Unknown',
              status: d.payment_status === 'unpaid' ? 'Unpaid' : 'Paid',
              amount: d.total || 0,
              dueDate: d.due_date || '',
              items: d.items || []
          } as Invoice;
      });
      setInvoices(data);
    });

    const qSuppliers = query(collection(db, "suppliers"), limit(100));
    const unsubSuppliers = onSnapshot(qSuppliers, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ 
          id: doc.id, 
          name: doc.data().name,
          contactName: doc.data().contact_name,
          email: doc.data().email,
          phone: doc.data().phone || '',
          address: doc.data().address || '',
          paymentTerms: doc.data().payment_terms || ''
      } as Supplier));
      setSuppliers(data);
      setIsLoading(false);
    });

    return () => {
      unsubProducts();
      unsubOrders();
      unsubInvoices();
      unsubSuppliers();
    };
  }, []);

  const renderView = () => {
    switch (currentView) {
      case 'dashboard':
        return <Dashboard products={products} orders={orders} invoices={invoices} />;
      case 'inventory':
        return <Inventory products={products} setProducts={setProducts} />;
      case 'orders':
        return <Orders orders={orders} setOrders={setOrders} products={products} />;
      case 'financials':
        return <Financials invoices={invoices} setInvoices={setInvoices} products={products} />;
      case 'suppliers':
        return <Suppliers suppliers={suppliers} setSuppliers={setSuppliers} products={products} orders={orders} />;
      default:
        return <Dashboard products={products} orders={orders} invoices={invoices} />;
    }
  };

  return (
    <>
      <Layout currentView={currentView} onNavigate={setCurrentView}>
        {renderView()}
      </Layout>
      <ChatAssistant 
        products={products}
        orders={orders}
        invoices={invoices}
        suppliers={suppliers}
      />
    </>
  );
};

export default App;