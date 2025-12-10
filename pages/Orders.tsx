import React, { useState } from 'react';
import { PurchaseOrder, Product } from '../types';
import { FileText, Truck, CheckCircle, Clock, Mail, X, Loader2, Send, Scissors, Briefcase, Wand2, CheckCheck, Plus, PackageOpen, Sparkles } from 'lucide-react';
import { draftSupplierEmail, refineText, parseOrderRequest } from '../services/geminiService';

interface OrdersProps {
    orders: PurchaseOrder[];
    setOrders: React.Dispatch<React.SetStateAction<PurchaseOrder[]>>;
    products: Product[];
}

const Orders: React.FC<OrdersProps> = ({ orders, setOrders, products }) => {
  const [selectedOrder, setSelectedOrder] = useState<PurchaseOrder | null>(null);
  
  // Email State
  const [emailDraft, setEmailDraft] = useState('');
  const [isDrafting, setIsDrafting] = useState(false);

  // Create Modal State
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [magicInput, setMagicInput] = useState('');
  const [isMagicFilling, setIsMagicFilling] = useState(false);
  
  // New Order Form State
  const [newOrderSupplier, setNewOrderSupplier] = useState('');
  const [newOrderItems, setNewOrderItems] = useState<{sku: string, qty: number, price: number}[]>([]);

  const getStatusColor = (status: string) => {
    switch(status) {
      case 'Received': return 'bg-green-100 text-green-700';
      case 'Shipped': return 'bg-blue-100 text-blue-700';
      case 'Pending': return 'bg-amber-100 text-amber-700';
      default: return 'bg-slate-100 text-slate-700';
    }
  };

  const getStatusIcon = (status: string) => {
      switch(status) {
        case 'Received': return CheckCircle;
        case 'Shipped': return Truck;
        case 'Pending': return Clock;
        default: return FileText;
      }
  }

  const handleDraftEmail = async (e: React.MouseEvent, order: PurchaseOrder) => {
      e.stopPropagation();
      setSelectedOrder(order);
      setIsDrafting(true);
      setEmailDraft('');
      
      try {
          const draft = await draftSupplierEmail(order);
          setEmailDraft(draft);
      } catch (err) {
          setEmailDraft("Failed to draft email.");
      } finally {
          setIsDrafting(false);
      }
  }

  const handleRefineEmail = async (instruction: string) => {
    if (!emailDraft) return;
    setIsDrafting(true);
    try {
        const refined = await refineText(emailDraft, instruction);
        setEmailDraft(refined);
    } catch (e) {
        console.error(e);
    } finally {
        setIsDrafting(false);
    }
  };

  const handleOpenInMail = () => {
      if (!selectedOrder || !emailDraft) return;
      
      const subject = `Purchase Order #${selectedOrder.id} - ${selectedOrder.supplier}`;
      const body = emailDraft;
      
      const mailtoLink = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      window.open(mailtoLink, '_blank');
      setSelectedOrder(null);
  };

  const handleMagicFill = async () => {
      if(!magicInput) return;
      setIsMagicFilling(true);
      try {
          // Pass live products for context
          const data = await parseOrderRequest(magicInput, products);
          if (data) {
              setNewOrderSupplier(data.supplier || '');
              if (data.items && Array.isArray(data.items)) {
                  setNewOrderItems(data.items.map((i: any) => ({
                      sku: i.sku || 'UNKNOWN',
                      qty: i.quantity || 1,
                      price: i.unitPrice || 0
                  })));
              }
          }
      } catch (e) {
          console.error(e);
      } finally {
          setIsMagicFilling(false);
      }
  };

  const handleCreateOrder = () => {
      const total = newOrderItems.reduce((acc, item) => acc + (item.qty * item.price), 0);
      const newOrder: PurchaseOrder = {
          id: `PO-${Date.now()}`,
          date: new Date().toISOString().split('T')[0],
          supplier: newOrderSupplier || 'Unknown Supplier',
          status: 'Pending',
          total: total,
          items: newOrderItems.map(i => ({ productId: i.sku, quantity: i.qty, unitPrice: i.price }))
      };
      setOrders(prev => [newOrder, ...prev]);
      setIsCreateModalOpen(false);
      // Reset form
      setNewOrderSupplier('');
      setNewOrderItems([]);
      setMagicInput('');
  };

  const handleReceiveOrder = (e: React.MouseEvent, orderId: string) => {
      e.stopPropagation();
      setOrders(prev => prev.map(o => 
          o.id === orderId ? { ...o, status: 'Received' } : o
      ));
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto relative">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Purchase Orders</h2>
          <p className="text-slate-500">Manage orders from suppliers.</p>
        </div>
        <button 
            onClick={() => setIsCreateModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors font-medium"
        >
            <Plus className="w-4 h-4" />
            Create New Order
        </button>
      </div>

       {/* Create Order Modal */}
       {isCreateModalOpen && (
           <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
               <div className="bg-white rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
                   <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
                        <h3 className="font-semibold text-slate-900 flex items-center gap-2">
                            <FileText className="w-4 h-4 text-indigo-600" />
                            New Purchase Order
                        </h3>
                        <button onClick={() => setIsCreateModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                            <X className="w-5 h-5" />
                        </button>
                   </div>
                   
                   <div className="p-6 space-y-6">
                       {/* Magic Fill Section */}
                       <div className="bg-indigo-50 rounded-xl p-4 border border-indigo-100">
                           <label className="block text-xs font-bold text-indigo-700 uppercase mb-2 flex items-center gap-1">
                               <Sparkles className="w-3 h-3" />
                               Magic Fill
                           </label>
                           <div className="flex gap-2">
                               <input 
                                   type="text"
                                   value={magicInput}
                                   onChange={(e) => setMagicInput(e.target.value)}
                                   placeholder="e.g., 'Order 50 boxes of Oak Flooring from Anco at $40 each'"
                                   className="flex-1 border border-indigo-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                                   onKeyDown={(e) => e.key === 'Enter' && handleMagicFill()}
                               />
                               <button 
                                   onClick={handleMagicFill}
                                   disabled={isMagicFilling || !magicInput}
                                   className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 transition-colors"
                               >
                                   {isMagicFilling ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Fill'}
                               </button>
                           </div>
                       </div>

                       <div className="space-y-4">
                           <div>
                               <label className="block text-sm font-medium text-slate-700 mb-1">Supplier</label>
                               <input 
                                   type="text" 
                                   value={newOrderSupplier}
                                   onChange={(e) => setNewOrderSupplier(e.target.value)}
                                   className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                               />
                           </div>

                           <div>
                               <label className="block text-sm font-medium text-slate-700 mb-1">Items</label>
                               <div className="border border-slate-200 rounded-lg overflow-hidden">
                                   <table className="w-full text-sm text-left">
                                       <thead className="bg-slate-50 text-slate-500 font-medium">
                                           <tr>
                                               <th className="px-4 py-2">SKU / Product</th>
                                               <th className="px-4 py-2 w-24">Qty</th>
                                               <th className="px-4 py-2 w-32">Price</th>
                                               <th className="px-4 py-2 w-10"></th>
                                           </tr>
                                       </thead>
                                       <tbody className="divide-y divide-slate-100">
                                           {newOrderItems.map((item, idx) => (
                                               <tr key={idx}>
                                                   <td className="px-4 py-2">
                                                       <input 
                                                           type="text" 
                                                           value={item.sku}
                                                           onChange={(e) => {
                                                               const copy = [...newOrderItems];
                                                               copy[idx].sku = e.target.value;
                                                               setNewOrderItems(copy);
                                                           }}
                                                           className="w-full bg-transparent border-none focus:ring-0 p-0"
                                                       />
                                                   </td>
                                                   <td className="px-4 py-2">
                                                       <input 
                                                           type="number" 
                                                           value={item.qty}
                                                           onChange={(e) => {
                                                               const copy = [...newOrderItems];
                                                               copy[idx].qty = parseInt(e.target.value) || 0;
                                                               setNewOrderItems(copy);
                                                           }}
                                                           className="w-full bg-transparent border-none focus:ring-0 p-0"
                                                       />
                                                   </td>
                                                   <td className="px-4 py-2">
                                                       <input 
                                                            type="number" 
                                                            value={item.price}
                                                            onChange={(e) => {
                                                                const copy = [...newOrderItems];
                                                                copy[idx].price = parseFloat(e.target.value) || 0;
                                                                setNewOrderItems(copy);
                                                            }}
                                                            className="w-full bg-transparent border-none focus:ring-0 p-0"
                                                        />
                                                   </td>
                                                   <td className="px-4 py-2 text-center">
                                                       <button 
                                                           onClick={() => setNewOrderItems(prev => prev.filter((_, i) => i !== idx))}
                                                           className="text-red-400 hover:text-red-600"
                                                       >
                                                           <X className="w-4 h-4" />
                                                       </button>
                                                   </td>
                                               </tr>
                                           ))}
                                           {newOrderItems.length === 0 && (
                                               <tr>
                                                   <td colSpan={4} className="px-4 py-8 text-center text-slate-400 italic">
                                                       No items added. Use Magic Fill or add manually.
                                                   </td>
                                               </tr>
                                           )}
                                       </tbody>
                                   </table>
                                   <div className="p-2 bg-slate-50 border-t border-slate-200">
                                       <button 
                                           onClick={() => setNewOrderItems(prev => [...prev, { sku: '', qty: 1, price: 0 }])}
                                           className="w-full py-1 text-xs text-indigo-600 font-medium hover:bg-indigo-50 rounded"
                                       >
                                           + Add Line Item
                                       </button>
                                   </div>
                               </div>
                           </div>
                       </div>
                   </div>

                   <div className="p-4 border-t border-slate-100 flex justify-end gap-3 bg-slate-50">
                        <button onClick={() => setIsCreateModalOpen(false)} className="px-4 py-2 text-slate-600 font-medium hover:bg-slate-200 rounded-lg">Cancel</button>
                        <button 
                            onClick={handleCreateOrder}
                            disabled={!newOrderSupplier || newOrderItems.length === 0}
                            className="px-4 py-2 bg-indigo-600 text-white font-medium rounded-lg hover:bg-indigo-700 disabled:opacity-50"
                        >
                            Create Order
                        </button>
                   </div>
               </div>
           </div>
       )}

       {/* Email Draft Modal */}
       {selectedOrder && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
                <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
                    <h3 className="font-semibold text-slate-900 flex items-center gap-2">
                        <Mail className="w-4 h-4 text-indigo-600" />
                        Draft Email: {selectedOrder.supplier}
                    </h3>
                    <button onClick={() => setSelectedOrder(null)} className="text-slate-400 hover:text-slate-600">
                        <X className="w-5 h-5" />
                    </button>
                </div>
                <div className="p-6">
                    <div className="mb-4">
                        <div className="flex justify-between items-center mb-2">
                            <label className="block text-xs font-medium text-slate-500 uppercase tracking-wider">Subject: Re: PO #{selectedOrder.id}</label>
                            <div className="flex gap-1">
                                <button onClick={() => handleRefineEmail("Make it more formal")} disabled={isDrafting} className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded" title="Formal Tone">
                                    <Briefcase className="w-3.5 h-3.5" />
                                </button>
                                <button onClick={() => handleRefineEmail("Make it concise and urgent")} disabled={isDrafting} className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded" title="Urgent">
                                    <Clock className="w-3.5 h-3.5" />
                                </button>
                                <button onClick={() => handleRefineEmail("Fix grammar and improve flow")} disabled={isDrafting} className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded" title="Fix Grammar">
                                    <CheckCheck className="w-3.5 h-3.5" />
                                </button>
                             </div>
                        </div>
                        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 min-h-[200px] text-sm text-slate-700 leading-relaxed font-mono whitespace-pre-wrap relative">
                            {isDrafting && (
                                <div className="absolute inset-0 bg-slate-50/80 flex items-center justify-center text-slate-500 gap-2 z-10">
                                    <Loader2 className="w-5 h-5 animate-spin" />
                                    AI is writing...
                                </div>
                            )}
                            <textarea 
                                value={emailDraft}
                                onChange={(e) => setEmailDraft(e.target.value)}
                                className="w-full h-full bg-transparent border-none focus:ring-0 p-0 text-sm text-slate-700 resize-none font-mono"
                                rows={8}
                            />
                        </div>
                    </div>
                    <div className="flex justify-end gap-3">
                        <button 
                            onClick={() => setSelectedOrder(null)}
                            className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg text-sm font-medium transition-colors"
                        >
                            Cancel
                        </button>
                        <button 
                            onClick={handleOpenInMail}
                            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors"
                        >
                            <Send className="w-4 h-4" />
                            Open in Mail
                        </button>
                    </div>
                </div>
            </div>
        </div>
      )}

      {orders.length === 0 ? (
          <div className="text-center py-20 bg-slate-50 rounded-xl border border-dashed border-slate-300">
              <div className="text-slate-400 mb-2">No purchase orders found.</div>
              <button onClick={() => setIsCreateModalOpen(true)} className="text-indigo-600 font-medium hover:underline">
                  Create your first order
              </button>
          </div>
      ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {orders.map((po) => {
                const Icon = getStatusIcon(po.status);
                return (
                    <div key={po.id} className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 hover:border-indigo-300 transition-all cursor-pointer group relative">
                        <div className="flex justify-between items-start mb-4">
                            <div className="p-3 bg-slate-50 rounded-lg group-hover:bg-indigo-50 transition-colors">
                                <Icon className="w-6 h-6 text-slate-500 group-hover:text-indigo-600 transition-colors" />
                            </div>
                            <span className={`px-3 py-1 rounded-full text-xs font-semibold ${getStatusColor(po.status)}`}>
                                {po.status}
                            </span>
                        </div>
                        
                        <h3 className="text-lg font-bold text-slate-900 mb-1">{po.supplier}</h3>
                        <p className="text-sm text-slate-500 mb-4">Order #{po.id}</p>
                        
                        <div className="flex justify-between items-center pt-4 border-t border-slate-100">
                            <div className="flex flex-col">
                                <span className="text-xs text-slate-400">Date</span>
                                <span className="text-sm font-medium text-slate-700">{po.date}</span>
                            </div>
                            <div className="flex flex-col items-end">
                                <span className="text-xs text-slate-400">Total</span>
                                <span className="text-lg font-bold text-slate-900">${po.total.toLocaleString()}</span>
                            </div>
                        </div>

                        {/* Quick Actions Overlay on Hover */}
                        <div className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity flex gap-2">
                            {po.status === 'Shipped' && (
                                <button
                                    onClick={(e) => handleReceiveOrder(e, po.id)}
                                    className="p-2 bg-white shadow-md border border-slate-200 rounded-full text-green-600 hover:text-green-800 hover:bg-green-50 transition-colors"
                                    title="Mark as Received"
                                >
                                    <PackageOpen className="w-4 h-4" />
                                </button>
                            )}
                            <button 
                                onClick={(e) => handleDraftEmail(e, po)}
                                className="p-2 bg-white shadow-md border border-slate-200 rounded-full text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 transition-colors"
                                title="Draft Email to Supplier"
                            >
                                <Mail className="w-4 h-4" />
                            </button>
                        </div>
                    </div>
                );
            })}
          </div>
      )}
    </div>
  );
};

export default Orders;
