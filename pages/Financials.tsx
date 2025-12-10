import React, { useState } from 'react';
import { Invoice, Product } from '../types';
import { DollarSign, AlertCircle, CheckCircle2, Download, Sparkles, Loader2, Mail, X, Send, Briefcase, Scissors, CheckCheck, Plus, Receipt } from 'lucide-react';
import { analyzeDataWithGemini, draftPaymentReminder, refineText, parseInvoiceRequest } from '../services/geminiService';
import ReactMarkdown from 'react-markdown';

interface FinancialsProps {
    invoices: Invoice[];
    setInvoices: React.Dispatch<React.SetStateAction<Invoice[]>>;
    products: Product[];
}

const Financials: React.FC<FinancialsProps> = ({ invoices, setInvoices, products }) => {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<string | null>(null);
  
  // Email Drafting State
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [emailDraft, setEmailDraft] = useState('');
  const [isDrafting, setIsDrafting] = useState(false);

  // Create Modal State
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [magicInput, setMagicInput] = useState('');
  const [isMagicFilling, setIsMagicFilling] = useState(false);

  // New Invoice Form
  const [newInvCustomer, setNewInvCustomer] = useState('');
  const [newInvDueDate, setNewInvDueDate] = useState('');
  const [newInvItems, setNewInvItems] = useState<{description: string, qty: number, price: number}[]>([]);


  const handleAudit = async () => {
    setIsAnalyzing(true);
    setAnalysisResult(null);
    try {
        const dataStr = JSON.stringify(invoices);
        const prompt = `Perform a brief financial audit on these invoices. 
        Calculate total outstanding amount. Identify any overdue payments that need immediate attention. 
        Format the output as a professional memo to the accounting department using Markdown.`;
        const result = await analyzeDataWithGemini(dataStr, prompt);
        setAnalysisResult(result);
    } catch (e) {
        setAnalysisResult("Analysis failed.");
    } finally {
        setIsAnalyzing(false);
    }
  }

  const handleDraftReminder = async (invoice: Invoice) => {
      setSelectedInvoice(invoice);
      setIsDrafting(true);
      setEmailDraft('');
      try {
          const draft = await draftPaymentReminder(invoice);
          setEmailDraft(draft);
      } catch (e) {
          setEmailDraft("Failed to draft reminder.");
      } finally {
          setIsDrafting(false);
      }
  };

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
    if (!selectedInvoice || !emailDraft) return;
    
    const subject = `Payment Reminder: Invoice #${selectedInvoice.id}`;
    const body = emailDraft;
    
    const mailtoLink = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    window.open(mailtoLink, '_blank');
    setSelectedInvoice(null);
  };

  const handleMagicFill = async () => {
      if(!magicInput) return;
      setIsMagicFilling(true);
      try {
          // Use live products for context
          const data = await parseInvoiceRequest(magicInput, products);
          if (data) {
              setNewInvCustomer(data.customer || '');
              setNewInvDueDate(data.dueDate || '');
              if (data.items && Array.isArray(data.items)) {
                  setNewInvItems(data.items.map((i: any) => ({
                      description: i.description || i.sku || 'Item',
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

  const handleCreateInvoice = () => {
      const total = newInvItems.reduce((acc, item) => acc + (item.qty * item.price), 0);
      const newInvoice: Invoice = {
          id: `INV-${Date.now()}`,
          date: new Date().toISOString().split('T')[0],
          customer: newInvCustomer || 'Guest Customer',
          status: 'Unpaid',
          amount: total,
          dueDate: newInvDueDate || new Date(Date.now() + 30*24*60*60*1000).toISOString().split('T')[0],
          items: newInvItems.map(i => ({ productId: 'MISC', description: i.description, quantity: i.qty, unitPrice: i.price, total: i.qty * i.price }))
      };
      setInvoices(prev => [newInvoice, ...prev]);
      setIsCreateModalOpen(false);
      setNewInvCustomer('');
      setNewInvItems([]);
      setNewInvDueDate('');
      setMagicInput('');
  };
  
  // Calculate summary stats
  const paid = invoices.filter(i => i.status === 'Paid').reduce((s, i) => s + i.amount, 0);
  const outstanding = invoices.filter(i => i.status === 'Unpaid').reduce((s, i) => s + i.amount, 0);
  const overdue = invoices.filter(i => i.status === 'Overdue').reduce((s, i) => s + i.amount, 0);

  return (
    <div className="space-y-8 max-w-7xl mx-auto relative">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Financial Overview</h2>
          <p className="text-slate-500">Invoices, payments, and accounting status.</p>
        </div>
        <div className="flex gap-2">
            <button 
                onClick={handleAudit}
                disabled={isAnalyzing || invoices.length === 0}
                className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-emerald-500 to-teal-600 text-white rounded-lg hover:from-emerald-600 hover:to-teal-700 transition-all shadow-sm disabled:opacity-50"
            >
                {isAnalyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                <span>Auto-Audit</span>
            </button>
            <button 
                onClick={() => setIsCreateModalOpen(true)}
                className="flex items-center gap-2 px-4 py-2 bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors"
            >
                <Plus className="w-4 h-4" />
                <span>Create Invoice</span>
            </button>
        </div>
      </div>

       {analysisResult && (
        <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-6 relative animate-in fade-in slide-in-from-top-4">
            <button onClick={() => setAnalysisResult(null)} className="absolute top-4 right-4 text-emerald-500 hover:text-emerald-700">
                <span className="text-sm font-medium">Dismiss</span>
            </button>
            <div className="flex items-start gap-3">
                <div className="p-2 bg-emerald-100 rounded-lg text-emerald-600 mt-1">
                    <Sparkles className="w-5 h-5" />
                </div>
                <div className="prose prose-sm prose-emerald max-w-none">
                    <h4 className="text-emerald-900 font-semibold m-0 mb-2">Gemini Audit Report</h4>
                    <ReactMarkdown>{analysisResult}</ReactMarkdown>
                </div>
            </div>
        </div>
      )}

      {/* Create Invoice Modal */}
       {isCreateModalOpen && (
           <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
               <div className="bg-white rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
                   <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
                        <h3 className="font-semibold text-slate-900 flex items-center gap-2">
                            <Receipt className="w-4 h-4 text-emerald-600" />
                            New Invoice
                        </h3>
                        <button onClick={() => setIsCreateModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                            <X className="w-5 h-5" />
                        </button>
                   </div>
                   
                   <div className="p-6 space-y-6">
                       {/* Magic Fill Section */}
                       <div className="bg-emerald-50 rounded-xl p-4 border border-emerald-100">
                           <label className="block text-xs font-bold text-emerald-700 uppercase mb-2 flex items-center gap-1">
                               <Sparkles className="w-3 h-3" />
                               Magic Fill
                           </label>
                           <div className="flex gap-2">
                               <input 
                                   type="text"
                                   value={magicInput}
                                   onChange={(e) => setMagicInput(e.target.value)}
                                   placeholder="e.g., 'Bill Acme Corp for 200 sqft of Vinyl at $3.50/ft due next week'"
                                   className="flex-1 border border-emerald-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                                   onKeyDown={(e) => e.key === 'Enter' && handleMagicFill()}
                               />
                               <button 
                                   onClick={handleMagicFill}
                                   disabled={isMagicFilling || !magicInput}
                                   className="bg-emerald-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-emerald-700 disabled:opacity-50 transition-colors"
                               >
                                   {isMagicFilling ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Fill'}
                               </button>
                           </div>
                       </div>

                       <div className="grid grid-cols-2 gap-4">
                           <div>
                               <label className="block text-sm font-medium text-slate-700 mb-1">Customer</label>
                               <input 
                                   type="text" 
                                   value={newInvCustomer}
                                   onChange={(e) => setNewInvCustomer(e.target.value)}
                                   className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                               />
                           </div>
                           <div>
                               <label className="block text-sm font-medium text-slate-700 mb-1">Due Date</label>
                               <input 
                                   type="date" 
                                   value={newInvDueDate}
                                   onChange={(e) => setNewInvDueDate(e.target.value)}
                                   className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                               />
                           </div>
                       </div>

                       <div>
                           <label className="block text-sm font-medium text-slate-700 mb-1">Items</label>
                           <div className="border border-slate-200 rounded-lg overflow-hidden">
                               <table className="w-full text-sm text-left">
                                   <thead className="bg-slate-50 text-slate-500 font-medium">
                                       <tr>
                                           <th className="px-4 py-2">Description</th>
                                           <th className="px-4 py-2 w-24">Qty</th>
                                           <th className="px-4 py-2 w-32">Price</th>
                                           <th className="px-4 py-2 w-10"></th>
                                       </tr>
                                   </thead>
                                   <tbody className="divide-y divide-slate-100">
                                       {newInvItems.map((item, idx) => (
                                           <tr key={idx}>
                                               <td className="px-4 py-2">
                                                   <input 
                                                       type="text" 
                                                       value={item.description}
                                                       onChange={(e) => {
                                                           const copy = [...newInvItems];
                                                           copy[idx].description = e.target.value;
                                                           setNewInvItems(copy);
                                                       }}
                                                       className="w-full bg-transparent border-none focus:ring-0 p-0"
                                                   />
                                               </td>
                                               <td className="px-4 py-2">
                                                   <input 
                                                       type="number" 
                                                       value={item.qty}
                                                       onChange={(e) => {
                                                           const copy = [...newInvItems];
                                                           copy[idx].qty = parseInt(e.target.value) || 0;
                                                           setNewInvItems(copy);
                                                       }}
                                                       className="w-full bg-transparent border-none focus:ring-0 p-0"
                                                   />
                                               </td>
                                               <td className="px-4 py-2">
                                                   <input 
                                                        type="number" 
                                                        value={item.price}
                                                        onChange={(e) => {
                                                            const copy = [...newInvItems];
                                                            copy[idx].price = parseFloat(e.target.value) || 0;
                                                            setNewInvItems(copy);
                                                        }}
                                                        className="w-full bg-transparent border-none focus:ring-0 p-0"
                                                    />
                                               </td>
                                               <td className="px-4 py-2 text-center">
                                                   <button 
                                                       onClick={() => setNewInvItems(prev => prev.filter((_, i) => i !== idx))}
                                                       className="text-red-400 hover:text-red-600"
                                                   >
                                                       <X className="w-4 h-4" />
                                                   </button>
                                               </td>
                                           </tr>
                                       ))}
                                       {newInvItems.length === 0 && (
                                           <tr>
                                               <td colSpan={4} className="px-4 py-8 text-center text-slate-400 italic">
                                                   No items. Use Magic Fill or add manually.
                                               </td>
                                           </tr>
                                       )}
                                   </tbody>
                               </table>
                               <div className="p-2 bg-slate-50 border-t border-slate-200">
                                   <button 
                                       onClick={() => setNewInvItems(prev => [...prev, { description: '', qty: 1, price: 0 }])}
                                       className="w-full py-1 text-xs text-emerald-600 font-medium hover:bg-emerald-50 rounded"
                                   >
                                       + Add Line Item
                                   </button>
                               </div>
                           </div>
                       </div>
                   </div>

                   <div className="p-4 border-t border-slate-100 flex justify-end gap-3 bg-slate-50">
                        <button onClick={() => setIsCreateModalOpen(false)} className="px-4 py-2 text-slate-600 font-medium hover:bg-slate-200 rounded-lg">Cancel</button>
                        <button 
                            onClick={handleCreateInvoice}
                            disabled={!newInvCustomer || newInvItems.length === 0}
                            className="px-4 py-2 bg-emerald-600 text-white font-medium rounded-lg hover:bg-emerald-700 disabled:opacity-50"
                        >
                            Create Invoice
                        </button>
                   </div>
               </div>
           </div>
       )}

      {/* Reminder Email Modal */}
      {selectedInvoice && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
                <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
                    <h3 className="font-semibold text-slate-900 flex items-center gap-2">
                        <Mail className="w-4 h-4 text-emerald-600" />
                        Draft Reminder: {selectedInvoice.customer}
                    </h3>
                    <button onClick={() => setSelectedInvoice(null)} className="text-slate-400 hover:text-slate-600">
                        <X className="w-5 h-5" />
                    </button>
                </div>
                <div className="p-6">
                    <div className="mb-4">
                         <div className="flex justify-between items-center mb-2">
                            <label className="block text-xs font-medium text-slate-500 uppercase tracking-wider">Message</label>
                            <div className="flex gap-1">
                                <button onClick={() => handleRefineEmail("Make it strict and urgent")} disabled={isDrafting} className="p-1.5 text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 rounded" title="Strict">
                                    <AlertCircle className="w-3.5 h-3.5" />
                                </button>
                                <button onClick={() => handleRefineEmail("Make it polite and gentle")} disabled={isDrafting} className="p-1.5 text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 rounded" title="Polite">
                                    <Briefcase className="w-3.5 h-3.5" />
                                </button>
                                <button onClick={() => handleRefineEmail("Shorten")} disabled={isDrafting} className="p-1.5 text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 rounded" title="Shorten">
                                    <Scissors className="w-3.5 h-3.5" />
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
                            onClick={() => setSelectedInvoice(null)}
                            className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg text-sm font-medium transition-colors"
                        >
                            Cancel
                        </button>
                        <button 
                            onClick={handleOpenInMail}
                            className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-medium hover:bg-emerald-700 transition-colors"
                        >
                            <Send className="w-4 h-4" />
                            Open in Mail
                        </button>
                    </div>
                </div>
            </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex items-center gap-4">
              <div className="p-4 bg-green-100 rounded-full text-green-600"><CheckCircle2 className="w-6 h-6"/></div>
              <div>
                  <p className="text-sm text-slate-500">Paid Invoices</p>
                  <h3 className="text-2xl font-bold text-slate-900">${paid.toLocaleString()}</h3>
              </div>
          </div>
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex items-center gap-4">
              <div className="p-4 bg-amber-100 rounded-full text-amber-600"><DollarSign className="w-6 h-6"/></div>
              <div>
                  <p className="text-sm text-slate-500">Outstanding</p>
                  <h3 className="text-2xl font-bold text-slate-900">${outstanding.toLocaleString()}</h3>
              </div>
          </div>
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex items-center gap-4">
              <div className="p-4 bg-red-100 rounded-full text-red-600"><AlertCircle className="w-6 h-6"/></div>
              <div>
                  <p className="text-sm text-slate-500">Overdue</p>
                  <h3 className="text-2xl font-bold text-slate-900">${overdue.toLocaleString()}</h3>
              </div>
          </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50/50">
            <h3 className="font-semibold text-slate-900">Recent Invoices</h3>
        </div>
        <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-600">
                <thead className="bg-slate-50 text-slate-900 font-medium">
                    <tr>
                        <th className="px-6 py-4">Invoice ID</th>
                        <th className="px-6 py-4">Customer</th>
                        <th className="px-6 py-4">Date</th>
                        <th className="px-6 py-4">Due Date</th>
                        <th className="px-6 py-4">Amount</th>
                        <th className="px-6 py-4">Status</th>
                        <th className="px-6 py-4 text-right">Actions</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                    {invoices.length === 0 ? (
                        <tr><td colSpan={7} className="px-6 py-8 text-center text-slate-400">No invoices on file. Create one to get started.</td></tr>
                    ) : (
                        invoices.map((inv) => (
                            <tr key={inv.id} className="hover:bg-slate-50 transition-colors">
                                <td className="px-6 py-4 font-mono text-indigo-600 hover:underline cursor-pointer">{inv.id}</td>
                                <td className="px-6 py-4 font-medium text-slate-900">{inv.customer}</td>
                                <td className="px-6 py-4">{inv.date}</td>
                                <td className="px-6 py-4">{inv.dueDate}</td>
                                <td className="px-6 py-4 font-medium">${inv.amount.toLocaleString()}</td>
                                <td className="px-6 py-4">
                                    <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                                        inv.status === 'Paid' ? 'bg-green-100 text-green-700' :
                                        inv.status === 'Unpaid' ? 'bg-amber-100 text-amber-700' :
                                        'bg-red-100 text-red-700'
                                    }`}>
                                        {inv.status}
                                    </span>
                                </td>
                                <td className="px-6 py-4 text-right">
                                    {inv.status === 'Overdue' && (
                                        <button 
                                            onClick={() => handleDraftReminder(inv)}
                                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                                            title="Draft Payment Reminder"
                                        >
                                            <Mail className="w-4 h-4" />
                                        </button>
                                    )}
                                </td>
                            </tr>
                        ))
                    )}
                </tbody>
            </table>
        </div>
      </div>
    </div>
  );
};

export default Financials;
