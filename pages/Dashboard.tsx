import React, { useState, useMemo } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from 'recharts';
import { ArrowUpRight, ArrowDownRight, DollarSign, Package, Users, AlertCircle, Sparkles, Loader2 } from 'lucide-react';
import { analyzeDataWithGemini } from '../services/geminiService';
import ReactMarkdown from 'react-markdown';
import { Product, PurchaseOrder, Invoice } from '../types';

interface DashboardProps {
    products: Product[];
    orders: PurchaseOrder[];
    invoices: Invoice[];
}

const StatCard: React.FC<{ title: string; value: string; trend?: string; trendUp?: boolean; icon: React.ElementType }> = ({ title, value, trend, trendUp, icon: Icon }) => (
  <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex flex-col justify-between h-32 hover:shadow-md transition-shadow">
    <div className="flex justify-between items-start">
      <div>
        <p className="text-sm font-medium text-slate-500">{title}</p>
        <h3 className="text-2xl font-bold text-slate-900 mt-1">{value}</h3>
      </div>
      <div className="p-2 bg-indigo-50 rounded-lg text-indigo-600">
        <Icon className="w-5 h-5" />
      </div>
    </div>
    {trend && (
      <div className={`flex items-center gap-1 text-sm ${trendUp ? 'text-green-600' : 'text-red-600'}`}>
        {trendUp ? <ArrowUpRight className="w-4 h-4" /> : <ArrowDownRight className="w-4 h-4" />}
        <span className="font-medium">{trend}</span>
        <span className="text-slate-400 font-normal ml-1">vs last week</span>
      </div>
    )}
  </div>
);

const Dashboard: React.FC<DashboardProps> = ({ products, orders, invoices }) => {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<string | null>(null);

  // Calculate real stats
  const totalRevenue = useMemo(() => invoices.reduce((acc, inv) => acc + inv.amount, 0), [invoices]);
  const totalOrders = orders.length;
  // Unique customers from invoices
  const activeCustomers = useMemo(() => new Set(invoices.map(i => i.customer)).size, [invoices]);
  const lowStockItems = useMemo(() => products.filter(p => p.stock < 20).length, [products]);

  // Mock trend data (hard to generate real trend from snapshot data without history)
  const data = [
    { name: 'Mon', sales: 4000, orders: 24 },
    { name: 'Tue', sales: 3000, orders: 18 },
    { name: 'Wed', sales: 2000, orders: 12 },
    { name: 'Thu', sales: 2780, orders: 20 },
    { name: 'Fri', sales: 1890, orders: 15 },
    { name: 'Sat', sales: 2390, orders: 18 },
    { name: 'Sun', sales: 3490, orders: 22 },
  ];

  const handleAnalyzeTrends = async () => {
    setIsAnalyzing(true);
    setAnalysisResult(null);
    try {
      const dataStr = JSON.stringify(data);
      const prompt = "Analyze this weekly sales trend data (Sales vs Orders). Identify peak days, potential correlations, and suggest if the current trend is positive. Keep it concise.";
      const result = await analyzeDataWithGemini(dataStr, prompt);
      setAnalysisResult(result);
    } catch (e) {
      setAnalysisResult("Failed to analyze trends.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      <div className="flex justify-between items-center">
        <div>
            <h2 className="text-2xl font-bold text-slate-900">Dashboard Overview</h2>
            <p className="text-slate-500">Welcome back, here is what's happening with your store.</p>
        </div>
        <button 
            onClick={handleAnalyzeTrends}
            disabled={isAnalyzing}
            className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-lg hover:from-blue-700 hover:to-indigo-700 transition-all shadow-sm disabled:opacity-70"
        >
            {isAnalyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            <span>AI Trend Analysis</span>
        </button>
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
                    <h4 className="text-indigo-900 font-semibold m-0 mb-2">Gemini Insights</h4>
                    <ReactMarkdown>{analysisResult}</ReactMarkdown>
                </div>
            </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard title="Total Revenue" value={`$${totalRevenue.toLocaleString()}`} trend="+20.1%" trendUp={true} icon={DollarSign} />
        <StatCard title="Total Orders" value={totalOrders.toString()} trend="+12.5%" trendUp={true} icon={Package} />
        <StatCard title="Active Customers" value={activeCustomers.toString()} trend="+2.4%" trendUp={true} icon={Users} />
        <StatCard title="Low Stock Items" value={lowStockItems.toString()} trend="-4.5%" trendUp={false} icon={AlertCircle} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 min-w-0">
          <h3 className="text-lg font-semibold text-slate-900 mb-6">Revenue Analytics</h3>
          <div className="h-[300px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" debounce={50}>
              <LineChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 12}} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 12}} />
                <Tooltip 
                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                />
                <Line type="monotone" dataKey="sales" stroke="#0ea5e9" strokeWidth={3} dot={{r: 4, fill: '#0ea5e9', strokeWidth: 2, stroke: '#fff'}} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 min-w-0">
           <h3 className="text-lg font-semibold text-slate-900 mb-6">Recent Orders Trend</h3>
           <div className="h-[300px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" debounce={50}>
              <BarChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 12}} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 12}} />
                <Tooltip 
                    cursor={{fill: '#f1f5f9'}}
                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                />
                <Bar dataKey="orders" fill="#6366f1" radius={[4, 4, 0, 0]} barSize={40} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
