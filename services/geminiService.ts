import { Product, PurchaseOrder, Invoice, Supplier, ChatMessage } from "../types";
import { functions } from "./firebase";
import { httpsCallable } from "firebase/functions";

// SECURE PROXY: All calls route to Firebase Functions to protect API Keys.
const chatFn = httpsCallable(functions, 'ai_chat');
const analyzeFn = httpsCallable(functions, 'ai_analyze');
const imageFn = httpsCallable(functions, 'ai_generateImage');
const magicFillFn = httpsCallable(functions, 'ai_magicFill');
const enrichFn = httpsCallable(functions, 'ai_enrichProduct');
const sampleFn = httpsCallable(functions, 'ai_generateSampleProducts');

export const sendMessageToGemini = async (messages: ChatMessage[], products: Product[], orders: PurchaseOrder[], invoices: Invoice[], suppliers: Supplier[]): Promise<string> => {
    // We construct the context client-side to ensure it reflects the user's current view/filter of the data.
    const inventoryContext = products.slice(0, 50).map(p => `- ${p.name} (SKU: ${p.sku}): ${p.stock} units`).join('\n');
    const ordersContext = orders.slice(0, 10).map(o => `- PO #${o.id} from ${o.supplier}: ${o.status}`).join('\n');
    
    const context = `
    INVENTORY SNAPSHOT (Top 50):
    ${inventoryContext}
    
    RECENT ORDERS:
    ${ordersContext}
    `;

    // Map internal ChatMessage to simplified history for backend
    const history = messages.filter(m => m.id !== 'welcome').map(m => ({
        role: m.role,
        text: m.text
    }));

    const lastMessage = history.pop(); // Remove last user message to send as current
    if (!lastMessage) return "Error processing message.";

    try {
        const result = await chatFn({
            history: history,
            message: lastMessage.text,
            context: context
        });
        return (result.data as any).text;
    } catch (e) {
        console.error("Chat Error", e);
        return "I'm having trouble connecting to the StepUp server right now. Please try again.";
    }
};

export const analyzeDataWithGemini = async (dataContext: string, prompt: string): Promise<string> => {
    try {
        const result = await analyzeFn({ contextData: dataContext, prompt });
        return (result.data as any).text;
    } catch (error) {
        console.error("Analysis Error:", error);
        return "Analysis currently unavailable.";
    }
};

export const generateProductDescription = async (product: Product): Promise<string> => {
    try {
        const result = await enrichFn({ name: product.name });
        return (result.data as any).description || "No description generated.";
    } catch (error) {
        return "Description unavailable.";
    }
};

export const suggestProductCategory = async (product: Product): Promise<string | null> => {
    try {
        const result = await magicFillFn({ 
            taskType: 'category',
            prompt: `Categorize: ${product.name} ${product.description}`
        });
        return (result.data as any).category || null;
    } catch (error) {
        return null;
    }
};

export const generateProductImage = async (product: Product): Promise<string | null> => {
    try {
        const result = await imageFn({ 
            prompt: `High-quality architectural flooring photography: ${product.name}. ${product.description}` 
        });
        return (result.data as any).imageUrl || null;
    } catch (error) {
        console.error("Image Gen Error:", error);
        return null;
    }
};

export const refineText = async (text: string, instruction: string): Promise<string> => {
    try {
        const result = await analyzeFn({ 
            contextData: text, 
            prompt: `Refine the text above. Instruction: ${instruction}. Return only refined text.` 
        });
        return (result.data as any).text;
    } catch (error) {
        return text;
    }
};

export const draftSupplierEmail = async (order: PurchaseOrder): Promise<string> => {
    try {
        const result = await analyzeFn({ 
            contextData: JSON.stringify(order), 
            prompt: "Draft a supplier email for this order. Status context: Pending=Confirm, Shipped=Track, Received=Thank." 
        });
        return (result.data as any).text;
    } catch (error) {
        return "Error drafting email.";
    }
};

export const draftPaymentReminder = async (invoice: Invoice): Promise<string> => {
    try {
         const result = await analyzeFn({ 
            contextData: JSON.stringify(invoice), 
            prompt: "Draft a polite payment reminder for this invoice." 
        });
        return (result.data as any).text;
    } catch (error) {
        return "Error drafting email.";
    }
};

export const draftSupplierCorrespondence = async (supplier: Supplier, topic: string): Promise<string> => {
    try {
         const result = await analyzeFn({ 
            contextData: JSON.stringify(supplier), 
            prompt: `Draft a professional email about ${topic}.` 
        });
        return (result.data as any).text;
    } catch (error) {
        return "Error drafting email.";
    }
};

export const filterProductsWithAI = async (products: Product[], query: string): Promise<string[]> => {
    try {
        const simplified = products.map(p => ({ id: p.id, name: p.name, category: p.category }));
        const result = await magicFillFn({ 
            taskType: 'filter',
            prompt: `Filter products for query: "${query}"`,
            context: JSON.stringify(simplified)
        });
        return (result.data as any).matchedIds || [];
    } catch (error) {
        return [];
    }
};

export const enrichProductEntry = async (rawProduct: Partial<Product>): Promise<Partial<Product>> => {
    try {
        const result = await enrichFn({ name: rawProduct.name || 'Unknown' });
        const data = result.data as any;
        return { ...rawProduct, description: data.description, category: data.category };
    } catch (error) {
        return rawProduct;
    }
};

export const generateSampleProducts = async (count: number): Promise<Partial<Product>[]> => {
    try {
        const result = await sampleFn({ count });
        return (result.data as any).map((p: any) => ({
            ...p,
            price: p.retail_price || 10,
            stock: p.stock || 100
        }));
    } catch (error) {
        return [];
    }
};

export const parseOrderRequest = async (request: string, products: Product[]): Promise<any> => {
    try {
        const context = products.map(p => `${p.name} (SKU: ${p.sku})`).join(', ');
        const result = await magicFillFn({
            taskType: 'order',
            prompt: request,
            context
        });
        return result.data;
    } catch (error) {
        return null;
    }
};

export const parseInvoiceRequest = async (request: string, products: Product[]): Promise<any> => {
    try {
        const context = products.map(p => `${p.name} (SKU: ${p.sku})`).join(', ');
        const result = await magicFillFn({
            taskType: 'invoice',
            prompt: request,
            context
        });
        return result.data;
    } catch (error) {
        return null;
    }
};