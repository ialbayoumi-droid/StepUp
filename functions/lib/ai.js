const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { GoogleGenAI, Type } = require("@google/genai");
const admin = require("firebase-admin");

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
const db = admin.firestore();

// P1 Fix: Rate limit image generation
async function checkImageQuota(uid) {
    const today = new Date().toISOString().split('T')[0];
    const userRef = db.collection('users').doc(uid);
    const doc = await userRef.get();
    
    // Basic quota check
    if (doc.exists) {
        const data = doc.data();
        if (data.lastImageDate === today && data.imageCount >= 20) {
            throw new HttpsError('resource-exhausted', 'Daily image generation limit reached (20/day).');
        }
    }
}

async function incrementImageQuota(uid) {
    const today = new Date().toISOString().split('T')[0];
    const userRef = db.collection('users').doc(uid);
    await userRef.set({
        lastImageDate: today,
        imageCount: admin.firestore.FieldValue.increment(1)
    }, { merge: true });
}

exports.chat = onCall({ cors: true }, async (req) => {
    if (!req.auth) throw new HttpsError('unauthenticated', 'User must be logged in.');

    const { history, message, context } = req.data;
    const model = 'gemini-3-pro-preview';
    
    const systemInstruction = `You are the StepUp Flooring AI.
      You have access to real-time business data:
      ${context}
      
      Answer questions about stock, orders, and finance accurately. Be professional.`;

    try {
        const chatHistory = history.map(h => ({
            role: h.role,
            parts: [{ text: h.text }]
        }));

        const chat = ai.chats.create({
            model: model,
            history: chatHistory,
            config: { systemInstruction }
        });

        const result = await chat.sendMessage(message);
        return { text: result.text };
    } catch (e) {
        console.error("AI Chat Error", e);
        throw new HttpsError('internal', 'AI processing failed');
    }
});

exports.analyze = onCall({ cors: true }, async (req) => {
    if (!req.auth) throw new HttpsError('unauthenticated', 'Login required.');
    const { contextData, prompt } = req.data;
    
    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: `Data:\n${contextData}\n\nAnalysis Task: ${prompt}`,
            config: { temperature: 0.3 }
        });
        return { text: response.text };
    } catch (e) {
        throw new HttpsError('internal', 'Analysis failed');
    }
});

exports.generateImage = onCall({ cors: true }, async (req) => {
    if (!req.auth) throw new HttpsError('unauthenticated', 'Login required.');
    await checkImageQuota(req.auth.uid);

    const { prompt } = req.data;
    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash-image',
            contents: { parts: [{ text: prompt }] }
        });
        
        let imageUrl = null;
        if (response.candidates?.[0]?.content?.parts) {
            for (const part of response.candidates[0].content.parts) {
                if (part.inlineData && part.inlineData.data) {
                     imageUrl = `data:${part.inlineData.mimeType || 'image/png'};base64,${part.inlineData.data}`;
                }
            }
        }
        
        if (imageUrl) {
            await incrementImageQuota(req.auth.uid);
            return { imageUrl };
        }
        throw new Error("No image generated");
    } catch (e) {
        throw new HttpsError('internal', 'Image generation failed');
    }
});

exports.magicFill = onCall({ cors: true }, async (req) => {
    if (!req.auth) throw new HttpsError('unauthenticated', 'Login required.');
    
    const { prompt, taskType, context } = req.data; 
    let responseSchema;
    
    if (taskType === 'order') {
        responseSchema = {
            type: Type.OBJECT,
            properties: {
                supplier: { type: Type.STRING },
                items: {
                    type: Type.ARRAY,
                    items: {
                        type: Type.OBJECT,
                        properties: {
                            sku: { type: Type.STRING },
                            quantity: { type: Type.INTEGER },
                            unitPrice: { type: Type.NUMBER }
                        }
                    }
                }
            }
        };
    } else if (taskType === 'invoice') {
         responseSchema = {
            type: Type.OBJECT,
            properties: {
                customer: { type: Type.STRING },
                dueDate: { type: Type.STRING },
                items: {
                    type: Type.ARRAY,
                    items: {
                        type: Type.OBJECT,
                        properties: {
                            sku: { type: Type.STRING },
                            description: { type: Type.STRING },
                            quantity: { type: Type.INTEGER },
                            unitPrice: { type: Type.NUMBER }
                        }
                    }
                }
            }
        };
    } else if (taskType === 'category') {
        responseSchema = {
            type: Type.OBJECT,
            properties: {
                category: { type: Type.STRING, enum: ['Hardwood', 'Laminate', 'Vinyl', 'Tile', 'Carpet'] }
            }
        };
    } else if (taskType === 'filter') {
        responseSchema = {
            type: Type.OBJECT,
            properties: {
                matchedIds: { type: Type.ARRAY, items: { type: Type.STRING } }
            }
        };
    }
    
    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: `${prompt}\n\nContext: ${context || ''}`,
            config: {
                responseMimeType: "application/json",
                responseSchema: responseSchema
            }
        });
        return JSON.parse(response.text);
    } catch (e) {
         throw new HttpsError('internal', 'Magic fill failed');
    }
});

exports.enrichProduct = onCall({ cors: true }, async (req) => {
    if (!req.auth) throw new HttpsError('unauthenticated', 'Login required');
    const { name } = req.data;
    
    try {
         const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: `Analyze flooring product "${name}". Write 20-word description and assign category.`,
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        description: { type: Type.STRING },
                        category: { type: Type.STRING, enum: ["Hardwood", "Laminate", "Vinyl", "Tile", "Carpet"] }
                    }
                }
            }
        });
        return JSON.parse(response.text);
    } catch(e) {
        throw new HttpsError('internal', 'Enrichment failed');
    }
});

exports.generateSampleProducts = onCall({ cors: true }, async (req) => {
    if (!req.auth) throw new HttpsError('unauthenticated', 'Login required');
    const { count } = req.data;
    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: `Generate ${count} diverse flooring products.`,
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.ARRAY,
                    items: {
                        type: Type.OBJECT,
                        properties: {
                            sku: { type: Type.STRING },
                            name: { type: Type.STRING },
                            description: { type: Type.STRING },
                            category: { type: Type.STRING },
                            unit: { type: Type.STRING },
                            cost_price: { type: Type.NUMBER },
                            retail_price: { type: Type.NUMBER },
                            stock: { type: Type.INTEGER }
                        }
                    }
                }
            }
        });
        return JSON.parse(response.text);
    } catch(e) {
         throw new HttpsError('internal', 'Sample generation failed');
    }
});