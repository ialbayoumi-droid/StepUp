import React, { useState, useRef, useEffect } from 'react';
import { MessageCircle, X, Send, Sparkles, Loader2, Mic } from 'lucide-react';
import { sendMessageToGemini } from '../services/geminiService';
import { ChatMessage, Product, PurchaseOrder, Invoice, Supplier } from '../types';
import ReactMarkdown from 'react-markdown';

interface ChatAssistantProps {
    products: Product[];
    orders: PurchaseOrder[];
    invoices: Invoice[];
    suppliers: Supplier[];
}

const ChatAssistant: React.FC<ChatAssistantProps> = ({ products, orders, invoices, suppliers }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'model',
      text: 'Hello! I\'m your StepUp AI assistant. I have access to your live Inventory, Orders, and Financial data. \n\nAsk me questions like:\n- *"Do we have enough Oak flooring?"*\n- *"Which invoices are overdue?"*\n- *"What is the status of PO-1002?"*',
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isOpen]);

  useEffect(() => {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
        const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
        recognitionRef.current = new SpeechRecognition();
        recognitionRef.current.continuous = false;
        recognitionRef.current.interimResults = false;
        recognitionRef.current.lang = 'en-US';

        recognitionRef.current.onresult = (event: any) => {
            const transcript = event.results[0][0].transcript;
            setInput(prev => prev ? `${prev} ${transcript}` : transcript);
            setIsListening(false);
        };
        recognitionRef.current.onend = () => setIsListening(false);
    }
  }, []);

  const toggleListening = () => {
      if (!recognitionRef.current) return;
      if (isListening) {
          recognitionRef.current.stop();
          setIsListening(false);
      } else {
          recognitionRef.current.start();
          setIsListening(true);
      }
  };

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      text: input,
      timestamp: new Date(),
    };

    const newHistory = [...messages, userMsg];
    setMessages(newHistory);
    setInput('');
    setIsLoading(true);

    try {
      // P0 Fix: Call secure backend function (non-streaming)
      const responseText = await sendMessageToGemini(newHistory, products, orders, invoices, suppliers);
      
      setMessages((prev) => [
        ...prev,
        { id: (Date.now() + 1).toString(), role: 'model', text: responseText, timestamp: new Date() },
      ]);
    } catch (error) {
        setMessages((prev) => [
            ...prev,
            { id: Date.now().toString(), role: 'model', text: "I'm having trouble connecting right now.", timestamp: new Date() },
        ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end">
      {isOpen && (
        <div className="mb-4 w-80 sm:w-96 h-[500px] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
          <div className="bg-indigo-600 p-4 flex justify-between items-center text-white">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5" />
              <span className="font-semibold">StepUp Assistant</span>
            </div>
            <button onClick={() => setIsOpen(false)} className="hover:bg-indigo-700 p-1 rounded">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 bg-slate-50 space-y-4">
            {messages.map((msg) => (
              <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%] rounded-2xl px-4 py-2 text-sm shadow-sm ${
                    msg.role === 'user' ? 'bg-indigo-600 text-white rounded-br-none' : 'bg-white text-slate-800 border border-slate-200 rounded-bl-none'
                  }`}>
                  <div className={`prose prose-sm max-w-none ${msg.role === 'user' ? 'prose-invert' : ''}`}>
                    <ReactMarkdown components={{
                        p: ({node, ...props}: any) => <p className={`m-0 ${msg.role === 'user' ? 'text-white' : 'text-slate-800'}`} {...props} />
                    }}>{msg.text}</ReactMarkdown>
                  </div>
                </div>
              </div>
            ))}
            {isLoading && (
               <div className="flex justify-start">
                 <div className="bg-white p-3 rounded-2xl rounded-bl-none border border-slate-200 shadow-sm">
                    <Loader2 className="w-4 h-4 animate-spin text-slate-400" />
                 </div>
               </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <div className="p-4 bg-white border-t border-slate-200 relative">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyPress}
              placeholder="Ask AI or use voice..."
              className="w-full pl-4 pr-20 py-3 bg-slate-100 border-none rounded-xl focus:ring-2 focus:ring-indigo-500 text-sm"
              disabled={isLoading}
            />
            <div className="absolute right-6 top-1/2 -translate-y-1/2 flex gap-1">
               {recognitionRef.current && (
                    <button onClick={toggleListening} className={`p-2 rounded-lg ${isListening ? 'text-red-500 animate-pulse' : 'text-slate-400'}`}>
                        <Mic className="w-4 h-4" />
                    </button>
                )}
                <button onClick={handleSend} disabled={isLoading || !input.trim()} className="p-2 text-indigo-600 hover:bg-indigo-50 rounded-lg">
                    <Send className="w-4 h-4" />
                </button>
            </div>
            <div className="text-[10px] text-center text-slate-400 mt-2">Secured by Gemini Serverless</div>
          </div>
        </div>
      )}

      <button onClick={() => setIsOpen(!isOpen)} className={`p-4 rounded-full shadow-lg transition-all ${isOpen ? 'bg-slate-200 text-slate-600' : 'bg-indigo-600 text-white hover:scale-110'}`}>
        {isOpen ? <X className="w-6 h-6" /> : <MessageCircle className="w-6 h-6" />}
      </button>
    </div>
  );
};

export default ChatAssistant;