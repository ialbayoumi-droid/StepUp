import React, { useState } from 'react';
import { Supplier, Product, PurchaseOrder } from '../types';
import { Plus, Search, Edit2, X, Phone, Mail, MapPin, Truck, Package, DollarSign, Sparkles, Loader2, Send, Briefcase, Scissors, CheckCheck } from 'lucide-react';
import { analyzeDataWithGemini, draftSupplierCorrespondence, refineText } from '../services/geminiService';
import ReactMarkdown from 'react-markdown';

interface SuppliersProps {
    suppliers: Supplier[];
    setSuppliers: React.Dispatch<React.SetStateAction<Supplier[]>>;
    products: Product[];
    orders: PurchaseOrder[];
}

const Suppliers: React.FC<SuppliersProps> = ({ suppliers, setSuppliers, products, orders }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);

  // AI State
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<string | null>(null);

  // Email State
  const [selectedSupplier, setSelectedSupplier] = useState<Supplier | null>(null);
  const [emailDraft, setEmailDraft] = useState('');
  const [isDrafting, setIsDrafting] = useState(false);

  // Form State
  const [formData, setFormData] = useState<Partial<Supplier>>({});

  const filteredSuppliers = suppliers.filter(s =>
    s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.contactName.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getSupplierStats = (supplierName: string) => {
      const productCount = products.filter(p => p.supplier === supplierName).length;
      const totalSpend = orders
          .filter(po => po.supplier === supplierName)
          .reduce((acc, po) => acc + po.total, 0);
      return { productCount, totalSpend };
  };

  const handleOpenModal = (supplier?: Supplier) => {
    if (supplier) {
      setEditingSupplier(supplier);
      setFormData(supplier);
    } else {
      setEditingSupplier(null);
      setFormData({
          paymentTerms: 'Net 30' // Default
      });
    }
    setIsModalOpen(true);
  };

  const handleSave = () => {
    if (!formData.name || !formData.email) return;

    if (editingSupplier) {
      setSuppliers(prev => prev.map(s => 
        s.id === editingSupplier.id ? { ...s, ...formData } as Supplier : s
      ));
    } else {
      const newSupplier: Supplier = {
        id: `SUPP-${Date.now()}`,
        name: formData.name || '',
        contactName: formData.contactName || '',
        email: formData.email || '',
        phone: formData.phone || '',
        address: formData.address || '',
        paymentTerms: formData.paymentTerms || 'Net 30'
      };
      setSuppliers(prev => [...prev, newSupplier]);
    }
    setIsModalOpen(false);
  };

  const handleAnalyzeSuppliers = async () => {
      setIsAnalyzing(true);
      setAnalysisResult(null);
      try {
          const supplierData = suppliers.map(s => {
              const stats = getSupplierStats(s.name);
              return { ...s, ...stats };
          });
          
          const dataStr = JSON.stringify(supplierData);
          const prompt = `Analyze this supplier portfolio. 
          Identify potential risks (e.g. high spend dependency, payment term mismatches).
          Suggest opportunities for negotiation or consolidation.
          Format as a concise Markdown summary.`;
          
          const result = await analyzeDataWithGemini(dataStr, prompt);
          setAnalysisResult(result);
      } catch (e) {
          setAnalysisResult("Failed to analyze suppliers.");
      } finally {
          setIsAnalyzing(false);
      }
  };

  const handleDraftEmail = async (supplier: Supplier, topic: string) => {
      setSelectedSupplier(supplier);
      setIsDrafting(true);
      setEmailDraft('');
      try {
          const draft = await draftSupplierCorrespondence(supplier, topic);
          setEmailDraft(draft);
      } catch (e) {
          setEmailDraft("Failed to draft email.");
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
      if (!selectedSupplier || !emailDraft) return;
      
      const subject = `Inquiry: StepUp Flooring`;
      const body = emailDraft;
      
      const mailtoLink = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      window.open(mailtoLink, '_blank');
      setSelectedSupplier(null);
  };


  return (
    <div className="space-y-6 max-w-7xl mx-auto relative">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Supplier Management</h2>
          <p className="text-slate-500">Manage vendor relationships, contact details, and performance.</p>
        </div>
        <div className="flex gap-2">
            <button 
                onClick={handleAnalyzeSuppliers}
                disabled={isAnalyzing || suppliers.length === 0}
                className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-cyan-500 to-blue-600 text-white rounded-lg hover:from-cyan-600 hover:to-blue-700 transition-all shadow-sm disabled:opacity-50"
            >
                {isAnalyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                <span>AI Portfolio Analysis</span>
            </button>
            <button 
                onClick={() => handleOpenModal()}
                className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors shadow-sm"
            >
                <Plus className="w-4 h-4" />
                <span>Add Supplier</span>
            </button>
        </div>
      </div>

      {analysisResult && (
        <div className="bg-cyan-50 border border-cyan-100 rounded-xl p-6 relative animate-in fade-in slide-in-from-top-4">
            <button onClick={() => setAnalysisResult(null)} className="absolute top-4 right-4 text-cyan-500 hover:text-cyan-700">
                <span className="text-sm font-medium">Dismiss</span>
            </button>
            <div className="flex items-start gap-3">
                <div className="p-2 bg-cyan-100 rounded-lg text-cyan-600 mt-1">
                    <Sparkles className="w-5 h-5" />
                </div>
                <div className="prose prose-sm prose-cyan max-w-none">
                    <h4 className="text-cyan-900 font-semibold m-0 mb-2">Gemini Portfolio Report</h4>
                    <ReactMarkdown>{analysisResult}</ReactMarkdown>
                </div>
            </div>
        </div>
      )}

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center gap-4">
            <div className="relative w-full sm:w-96">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                <input 
                    type="text" 
                    placeholder="Search suppliers..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
                />
            </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="bg-slate-50 text-slate-900 font-semibold border-b border-slate-200">
              <tr>
                <th className="px-6 py-4">Company</th>
                <th className="px-6 py-4">Contact</th>
                <th className="px-6 py-4">Performance</th>
                <th className="px-6 py-4">Terms</th>
                <th className="px-6 py-4">Address</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredSuppliers.map((supplier) => {
                const stats = getSupplierStats(supplier.name);
                return (
                    <tr key={supplier.id} className="hover:bg-slate-50 transition-colors group">
                    <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-indigo-50 flex items-center justify-center text-indigo-600 font-bold border border-indigo-100 shadow-sm">
                                {supplier.name.charAt(0)}
                            </div>
                            <div>
                                <div className="font-medium text-slate-900">{supplier.name}</div>
                                <div className="text-xs text-slate-400">{supplier.id}</div>
                            </div>
                        </div>
                    </td>
                    <td className="px-6 py-4">
                        <div className="flex flex-col gap-1.5">
                            <div className="text-sm font-medium text-slate-900">{supplier.contactName}</div>
                            <div className="flex flex-col gap-1 text-xs text-slate-500">
                                <div className="flex items-center gap-1.5 hover:text-indigo-600 transition-colors cursor-pointer" title="Send Email">
                                    <Mail className="w-3 h-3 text-slate-400" />
                                    {supplier.email}
                                </div>
                                <div className="flex items-center gap-1.5">
                                    <Phone className="w-3 h-3 text-slate-400" />
                                    {supplier.phone}
                                </div>
                            </div>
                        </div>
                    </td>
                    <td className="px-6 py-4">
                        <div className="flex flex-col gap-2">
                            <div className="flex items-center gap-2 text-xs text-slate-600" title="Active Products in Inventory">
                                <div className="p-1 bg-blue-50 rounded text-blue-600">
                                    <Package className="w-3 h-3" />
                                </div>
                                <span className="font-medium">{stats.productCount} Products</span>
                            </div>
                            <div className="flex items-center gap-2 text-xs text-slate-600" title="Total Lifetime Spend">
                                <div className="p-1 bg-emerald-50 rounded text-emerald-600">
                                    <DollarSign className="w-3 h-3" />
                                </div>
                                <span className="font-medium">${stats.totalSpend.toLocaleString()}</span>
                            </div>
                        </div>
                    </td>
                    <td className="px-6 py-4">
                        <span className="px-2.5 py-1 bg-slate-100 rounded-md text-xs font-medium text-slate-600 border border-slate-200">
                            {supplier.paymentTerms}
                        </span>
                    </td>
                    <td className="px-6 py-4">
                        <div className="flex items-start gap-1.5 max-w-[200px]" title={supplier.address}>
                            <MapPin className="w-3 h-3 text-slate-400 flex-shrink-0 mt-0.5" />
                            <span className="text-xs leading-relaxed truncate">{supplier.address}</span>
                        </div>
                    </td>
                    <td className="px-6 py-4 text-right">
                        <div className="flex justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                             <button 
                                onClick={() => handleDraftEmail(supplier, "Negotiation")}
                                className="p-2 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                title="Draft Negotiation Email"
                            >
                                <Sparkles className="w-4 h-4" />
                            </button>
                            <button 
                                onClick={() => handleOpenModal(supplier)}
                                className="p-2 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                                title="Edit Supplier"
                            >
                                <Edit2 className="w-4 h-4" />
                            </button>
                        </div>
                    </td>
                    </tr>
                );
              })}
              {filteredSuppliers.length === 0 && (
                  <tr>
                      <td colSpan={6} className="px-6 py-12 text-center">
                          <div className="flex flex-col items-center gap-3 text-slate-400">
                              <Search className="w-8 h-8 opacity-50" />
                              <p>No suppliers found matching "{searchTerm}"</p>
                          </div>
                      </td>
                  </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Modal */}
      {isModalOpen && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
             <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
                <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
                    <h3 className="font-semibold text-slate-900 flex items-center gap-2">
                        <Truck className="w-4 h-4 text-indigo-600" />
                        {editingSupplier ? 'Edit Supplier' : 'Add New Supplier'}
                    </h3>
                    <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                        <X className="w-5 h-5" />
                    </button>
                </div>
                <div className="p-6 space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Company Name</label>
                        <input 
                            type="text"
                            value={formData.name || ''}
                            onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                            placeholder="e.g. Acme Supplies"
                        />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">Contact Name</label>
                            <input 
                                type="text"
                                value={formData.contactName || ''}
                                onChange={(e) => setFormData(prev => ({ ...prev, contactName: e.target.value }))}
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                                placeholder="e.g. John Doe"
                            />
                        </div>
                         <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">Payment Terms</label>
                            <select 
                                value={formData.paymentTerms || 'Net 30'}
                                onChange={(e) => setFormData(prev => ({ ...prev, paymentTerms: e.target.value }))}
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none bg-white"
                            >
                                <option value="Net 15">Net 15</option>
                                <option value="Net 30">Net 30</option>
                                <option value="Net 45">Net 45</option>
                                <option value="Net 60">Net 60</option>
                                <option value="COD">COD</option>
                            </select>
                        </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
                            <input 
                                type="email"
                                value={formData.email || ''}
                                onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                                placeholder="john@acme.com"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">Phone</label>
                            <input 
                                type="tel"
                                value={formData.phone || ''}
                                onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                                placeholder="555-0123"
                            />
                        </div>
                    </div>
                     <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Address</label>
                        <input 
                            type="text"
                            value={formData.address || ''}
                            onChange={(e) => setFormData(prev => ({ ...prev, address: e.target.value }))}
                            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                            placeholder="123 Business Rd, City, Country"
                        />
                    </div>
                </div>
                <div className="p-4 border-t border-slate-100 flex justify-end gap-3 bg-slate-50">
                    <button onClick={() => setIsModalOpen(false)} className="px-4 py-2 text-slate-600 font-medium hover:bg-slate-200 rounded-lg transition-colors">Cancel</button>
                    <button 
                        onClick={handleSave}
                        className="px-4 py-2 bg-indigo-600 text-white font-medium rounded-lg hover:bg-indigo-700 transition-colors"
                    >
                        Save Supplier
                    </button>
                </div>
             </div>
          </div>
      )}
    </div>
  );
};

export default Suppliers;
