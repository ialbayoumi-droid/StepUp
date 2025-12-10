import React, { useState } from 'react';
import { Product } from '../types';
import { Search, Filter, Plus, FileText, Loader2, Sparkles, X, Edit2, Wand2, Scissors, Briefcase, CheckCheck, Image as ImageIcon, Package, Upload, FileSpreadsheet, Tags } from 'lucide-react';
import { analyzeDataWithGemini, generateProductDescription, filterProductsWithAI, refineText, generateProductImage, enrichProductEntry, generateSampleProducts, suggestProductCategory } from '../services/geminiService';
import ReactMarkdown from 'react-markdown';

interface InventoryProps {
    products: Product[];
    setProducts: React.Dispatch<React.SetStateAction<Product[]>>;
}

const Inventory: React.FC<InventoryProps> = ({ products, setProducts }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<string | null>(null);
  
  // State for AI Search
  const [isSmartSearching, setIsSmartSearching] = useState(false);
  const [smartSearchResults, setSmartSearchResults] = useState<string[] | null>(null);

  // State for Product Description Generation
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [generatedDesc, setGeneratedDesc] = useState<string>('');
  const [isGeneratingDesc, setIsGeneratingDesc] = useState(false);

  // State for Image Generation
  const [generatingImages, setGeneratingImages] = useState<Set<string>>(new Set());
  
  // State for Category Suggestion
  const [suggestingCategory, setSuggestingCategory] = useState<Set<string>>(new Set());

  // State for Import
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importStatus, setImportStatus] = useState<string>('');
  const [isImporting, setIsImporting] = useState(false);

  const filteredProducts = products.filter(p => {
    if (smartSearchResults) {
        return smartSearchResults.includes(p.id);
    }
    return p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
           p.category.toLowerCase().includes(searchTerm.toLowerCase());
  });

  const handleGeminiAnalysis = async () => {
    setIsAnalyzing(true);
    setAnalysisResult(null);
    try {
      const dataStr = JSON.stringify(filteredProducts.map(({ id, ...rest }) => rest));
      const prompt = "Analyze this flooring inventory data. Identify low stock items (stock < 500) and suggest reorder priorities based on stock levels and price value. Output as a concise Markdown summary.";
      const result = await analyzeDataWithGemini(dataStr, prompt);
      setAnalysisResult(result);
    } catch (e) {
      setAnalysisResult("Failed to analyze data.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSmartSearch = async () => {
      if (!searchTerm.trim()) {
          setSmartSearchResults(null);
          return;
      }
      setIsSmartSearching(true);
      try {
          const ids = await filterProductsWithAI(products, searchTerm);
          setSmartSearchResults(ids);
      } catch (e) {
          console.error(e);
      } finally {
          setIsSmartSearching(false);
      }
  };

  const handleGenerateDescription = async (product: Product) => {
    setSelectedProduct(product);
    setGeneratedDesc(product.description || '');
    setIsGeneratingDesc(true);
    
    // Auto-generate if empty
    if (!product.description) {
       try {
           const desc = await generateProductDescription(product);
           setGeneratedDesc(desc);
       } catch (e) {
           setGeneratedDesc("Failed to generate description.");
       }
    }
    setIsGeneratingDesc(false);
  };

  const handleRefineDescription = async (instruction: string) => {
      if (!generatedDesc) return;
      setIsGeneratingDesc(true);
      try {
          const refined = await refineText(generatedDesc, instruction);
          setGeneratedDesc(refined);
      } catch (e) {
          console.error(e);
      } finally {
          setIsGeneratingDesc(false);
      }
  };

  const handleRegenerateDescription = async () => {
      if (!selectedProduct) return;
      setIsGeneratingDesc(true);
      try {
           const desc = await generateProductDescription(selectedProduct);
           setGeneratedDesc(desc);
       } catch (e) {
           setGeneratedDesc("Failed to generate description.");
       } finally {
           setIsGeneratingDesc(false);
       }
  }

  const handleSaveDescription = () => {
      if (selectedProduct && generatedDesc) {
          setProducts(prev => prev.map(p => 
              p.id === selectedProduct.id ? { ...p, description: generatedDesc } : p
          ));
          setSelectedProduct(null);
      }
  };

  const handleGenerateImage = async (product: Product) => {
    setGeneratingImages(prev => new Set(prev).add(product.id));
    try {
        const imageUrl = await generateProductImage(product);
        if (imageUrl) {
            setProducts(prev => prev.map(p => p.id === product.id ? { ...p, imageUrl } : p));
        }
    } catch(e) {
        console.error(e);
    } finally {
        setGeneratingImages(prev => {
            const next = new Set(prev);
            next.delete(product.id);
            return next;
        });
    }
  };

  const handleSuggestCategory = async (product: Product) => {
      setSuggestingCategory(prev => new Set(prev).add(product.id));
      try {
          const category = await suggestProductCategory(product);
          if (category) {
              setProducts(prev => prev.map(p => 
                  p.id === product.id ? { ...p, category: category as any } : p
              ));
          }
      } catch (e) {
          console.error(e);
      } finally {
          setSuggestingCategory(prev => {
              const next = new Set(prev);
              next.delete(product.id);
              return next;
          });
      }
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = async (evt) => {
          const text = evt.target?.result as string;
          setIsImporting(true);
          setImportStatus('Parsing CSV...');
          
          try {
              const lines = text.split('\n').filter(l => l.trim().length > 0);
              // Assume simplified CSV format: name,sku,price,stock OR the full one from prompt
              // We'll just grab what we can map
              const newProducts: Product[] = [];
              
              for (let i = 1; i < lines.length; i++) { // Skip header
                  const cols = lines[i].split(',');
                  const name = cols[1]?.trim() || 'Imported Item';
                  const sku = cols[0]?.trim() || `IMP-${Date.now()}-${i}`;
                  
                  // Basic mapping based on user provided CSV structure
                  // sku,name,description,unit,cost,retail...
                  const rawProduct: Partial<Product> = {
                      id: sku,
                      sku: sku,
                      name: name,
                      description: cols[2]?.trim(),
                      stock: parseInt(cols[9]) || 0,
                      price: parseFloat(cols[5]) || 0,
                      supplier: cols[6] || 'Unknown',
                      category: 'Hardwood' // Default, will enrich
                  };

                  setImportStatus(`Enriching item ${i}/${lines.length - 1}: ${name}...`);
                  
                  // AI Enrichment
                  const enriched = await enrichProductEntry(rawProduct);
                  newProducts.push(enriched as Product);
              }

              setProducts(prev => [...prev, ...newProducts]);
              setIsImportModalOpen(false);
          } catch (err) {
              console.error(err);
              setImportStatus('Error importing file.');
          } finally {
              setIsImporting(false);
          }
      };
      reader.readAsText(file);
  };

  const handleGenerateSamples = async () => {
      setIsImporting(true);
      setImportStatus('Generating sample products with Gemini...');
      try {
          const samples = await generateSampleProducts(5);
          const mappedSamples = samples.map((s, i) => ({
              ...s,
              id: s.sku || `GEN-${Date.now()}-${i}`,
              supplier: 'GenAI Supplies'
          })) as Product[];
          
          setProducts(prev => [...prev, ...mappedSamples]);
          setIsImportModalOpen(false);
      } catch (e) {
          setImportStatus('Failed to generate samples.');
      } finally {
          setIsImporting(false);
      }
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto relative">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Inventory Management</h2>
          <p className="text-slate-500">Track stock levels across all flooring categories.</p>
        </div>
        <div className="flex gap-2">
            <button 
                onClick={handleGeminiAnalysis}
                disabled={isAnalyzing || products.length === 0}
                className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-lg hover:from-purple-700 hover:to-indigo-700 transition-all shadow-sm disabled:opacity-50"
            >
                {isAnalyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                <span>AI Insights</span>
            </button>
            <button 
                onClick={() => setIsImportModalOpen(true)}
                className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors"
            >
                <Upload className="w-4 h-4" />
                <span>Import</span>
            </button>
            <button className="flex items-center gap-2 px-4 py-2 bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors">
                <Plus className="w-4 h-4" />
                <span>Add Product</span>
            </button>
        </div>
      </div>

      {analysisResult && (
        <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-6 relative animate-in fade-in slide-in-from-top-4">
            <button onClick={() => setAnalysisResult(null)} className="absolute top-4 right-4 text-indigo-400 hover:text-indigo-600">
                <span className="text-sm font-medium">Close</span>
            </button>
            <div className="flex items-start gap-3">
                <div className="p-2 bg-indigo-100 rounded-lg text-indigo-600 mt-1">
                    <Sparkles className="w-5 h-5" />
                </div>
                <div className="prose prose-sm prose-indigo max-w-none">
                    <h4 className="text-indigo-900 font-semibold m-0 mb-2">Gemini Intelligence Analysis</h4>
                    <ReactMarkdown>{analysisResult}</ReactMarkdown>
                </div>
            </div>
        </div>
      )}

      {/* Import Modal */}
      {isImportModalOpen && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
             <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
                <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
                    <h3 className="font-semibold text-slate-900 flex items-center gap-2">
                        <Upload className="w-4 h-4 text-slate-600" />
                        Import Products
                    </h3>
                    <button onClick={() => setIsImportModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                        <X className="w-5 h-5" />
                    </button>
                </div>
                <div className="p-6 space-y-4">
                    <div className="p-4 border-2 border-dashed border-slate-300 rounded-xl hover:border-indigo-500 transition-colors bg-slate-50 text-center relative">
                        <input 
                            type="file" 
                            accept=".csv"
                            onChange={handleFileImport}
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                            disabled={isImporting}
                        />
                        <div className="flex flex-col items-center gap-2 text-slate-500">
                            {isImporting ? (
                                <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
                            ) : (
                                <FileSpreadsheet className="w-8 h-8 text-slate-400" />
                            )}
                            <span className="text-sm font-medium">
                                {isImporting ? importStatus : "Drop CSV file here or click to upload"}
                            </span>
                        </div>
                    </div>
                    
                    <div className="relative">
                        <div className="absolute inset-0 flex items-center">
                            <span className="w-full border-t border-slate-200" />
                        </div>
                        <div className="relative flex justify-center text-xs uppercase">
                            <span className="bg-white px-2 text-slate-500">Or generate data</span>
                        </div>
                    </div>

                    <button 
                        onClick={handleGenerateSamples}
                        disabled={isImporting}
                        className="w-full py-3 bg-gradient-to-r from-indigo-500 to-purple-600 text-white rounded-xl hover:from-indigo-600 hover:to-purple-700 transition-all font-medium flex items-center justify-center gap-2 shadow-lg shadow-indigo-100"
                    >
                       {isImporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                       Generate Sample Stock
                    </button>
                </div>
             </div>
          </div>
      )}

      {/* Description Generator Modal */}
      {selectedProduct && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
                <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
                    <h3 className="font-semibold text-slate-900 flex items-center gap-2">
                        <Wand2 className="w-4 h-4 text-purple-600" />
                        AI Marketing Copy: {selectedProduct.name}
                    </h3>
                    <button onClick={() => setSelectedProduct(null)} className="text-slate-400 hover:text-slate-600">
                        <X className="w-5 h-5" />
                    </button>
                </div>
                <div className="p-6">
                    <div className="mb-4">
                        <div className="flex justify-between items-center mb-2">
                             <label className="block text-xs font-medium text-slate-500 uppercase tracking-wider">Generated Description</label>
                             <div className="flex gap-1">
                                <button onClick={() => handleRefineDescription("Make it shorter")} disabled={isGeneratingDesc} className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded" title="Shorten">
                                    <Scissors className="w-3.5 h-3.5" />
                                </button>
                                <button onClick={() => handleRefineDescription("Make it more professional and corporate")} disabled={isGeneratingDesc} className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded" title="Professional Tone">
                                    <Briefcase className="w-3.5 h-3.5" />
                                </button>
                                <button onClick={() => handleRefineDescription("Fix grammar and improve flow")} disabled={isGeneratingDesc} className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded" title="Fix Grammar">
                                    <CheckCheck className="w-3.5 h-3.5" />
                                </button>
                             </div>
                        </div>
                        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 min-h-[120px] text-sm text-slate-700 leading-relaxed relative">
                            {isGeneratingDesc ? (
                                <div className="flex items-center justify-center h-full text-slate-400 gap-2 absolute inset-0 bg-slate-50/80">
                                    <Loader2 className="w-5 h-5 animate-spin" />
                                    <span className="animate-pulse">Gemini is working...</span>
                                </div>
                            ) : null}
                            <textarea 
                                value={generatedDesc} 
                                onChange={(e) => setGeneratedDesc(e.target.value)}
                                className="w-full h-full bg-transparent border-none focus:ring-0 p-0 text-sm text-slate-700 resize-none"
                                rows={5}
                            />
                        </div>
                    </div>
                    <div className="flex justify-end gap-3">
                        <button 
                            onClick={handleRegenerateDescription}
                            disabled={isGeneratingDesc}
                            className="px-4 py-2 text-indigo-600 hover:bg-indigo-50 rounded-lg text-sm font-medium transition-colors"
                        >
                            Regenerate
                        </button>
                        <button 
                            onClick={handleSaveDescription}
                            className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors"
                        >
                            Use This Copy
                        </button>
                    </div>
                </div>
            </div>
        </div>
      )}

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row gap-4 justify-between items-center">
          <div className="relative w-full sm:w-96">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
            <input 
              type="text" 
              placeholder={isSmartSearching ? "Filtering with AI..." : "Search or ask AI (e.g. 'cheap hardwood')..."}
              value={searchTerm}
              onChange={(e) => {
                  setSearchTerm(e.target.value);
                  if (e.target.value === '') setSmartSearchResults(null);
              }}
              onKeyDown={(e) => e.key === 'Enter' && handleSmartSearch()}
              className={`w-full pl-10 pr-10 py-2 bg-slate-50 border transition-all rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm ${isSmartSearching ? 'border-indigo-300' : 'border-slate-200'}`}
            />
            <button 
                onClick={handleSmartSearch}
                disabled={isSmartSearching || !searchTerm}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-md disabled:opacity-50 transition-colors"
                title="AI Smart Search"
            >
                {isSmartSearching ? <Loader2 className="w-4 h-4 animate-spin"/> : <Sparkles className="w-4 h-4"/>}
            </button>
          </div>
          <button className="flex items-center gap-2 px-4 py-2 text-slate-600 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 text-sm font-medium">
            <Filter className="w-4 h-4" />
            <span>Filter</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="bg-slate-50 text-slate-900 font-semibold border-b border-slate-200">
              <tr>
                <th className="px-6 py-4 w-20">Image</th>
                <th className="px-6 py-4">Product Name</th>
                <th className="px-6 py-4">SKU</th>
                <th className="px-6 py-4">Category</th>
                <th className="px-6 py-4">Stock</th>
                <th className="px-6 py-4">Price / sq.ft</th>
                <th className="px-6 py-4">Supplier</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredProducts.map((product) => (
                <tr key={product.id} className="hover:bg-slate-50 transition-colors group">
                  <td className="px-6 py-4">
                     <div className="w-12 h-12 bg-slate-100 rounded-lg flex items-center justify-center overflow-hidden border border-slate-200 relative">
                        {product.imageUrl ? (
                            <img src={product.imageUrl} alt={product.name} className="w-full h-full object-cover" />
                        ) : (
                            <Package className="w-6 h-6 text-slate-300" />
                        )}
                        {generatingImages.has(product.id) && (
                            <div className="absolute inset-0 bg-black/50 flex items-center justify-center z-10">
                                <Loader2 className="w-4 h-4 text-white animate-spin" />
                            </div>
                        )}
                     </div>
                  </td>
                  <td className="px-6 py-4">
                      <div className="font-medium text-slate-900">{product.name}</div>
                      {product.description && (
                          <div className="text-xs text-slate-400 truncate max-w-[200px]">{product.description}</div>
                      )}
                  </td>
                  <td className="px-6 py-4 font-mono text-xs">{product.sku}</td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                        <span className="px-2 py-1 bg-slate-100 text-slate-600 rounded-md text-xs font-medium">
                        {product.category}
                        </span>
                        <button
                            onClick={() => handleSuggestCategory(product)}
                            disabled={suggestingCategory.has(product.id)}
                            className="p-1 text-indigo-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-full transition-colors opacity-0 group-hover:opacity-100"
                            title="Auto-categorize with Gemini"
                        >
                            {suggestingCategory.has(product.id) ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                                <Tags className="w-3 h-3" />
                            )}
                        </button>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`${product.stock < 500 ? 'text-red-600 font-bold' : 'text-slate-600'}`}>
                        {product.stock}
                    </span>
                  </td>
                  <td className="px-6 py-4">${product.price.toFixed(2)}</td>
                  <td className="px-6 py-4">{product.supplier}</td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                         <button 
                            onClick={() => handleGenerateImage(product)}
                            className="p-2 text-pink-600 hover:bg-pink-50 rounded-lg transition-colors group-hover:opacity-100 opacity-0"
                            title="Generate Product Image (Gemini)"
                        >
                            <ImageIcon className="w-4 h-4" />
                        </button>
                        <button 
                            onClick={() => handleGenerateDescription(product)}
                            className="p-2 text-purple-600 hover:bg-purple-50 rounded-lg transition-colors group-hover:opacity-100 opacity-0"
                            title="Generate AI Description"
                        >
                            <Wand2 className="w-4 h-4" />
                        </button>
                        <button className="text-indigo-600 hover:text-indigo-800 font-medium p-2 hover:bg-indigo-50 rounded-lg">Edit</button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredProducts.length === 0 && (
                  <tr>
                      <td colSpan={8} className="px-6 py-8 text-center text-slate-400">
                          {products.length === 0 
                            ? "Inventory is empty. Import products or add one."
                            : smartSearchResults 
                                ? "No products found matching your AI search criteria." 
                                : `No products found matching "${searchTerm}"`
                          }
                      </td>
                  </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Inventory;
