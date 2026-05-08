const admin = require("firebase-admin");
const { GoogleGenAI, Type } = require("@google/genai");
admin.initializeApp();
const db = admin.firestore();
const { round2 } = require("./utils");

// Initialize Gemini
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

async function seed() {
  console.log("Starting seed with AI enrichment...");

  // Suppliers
  const suppliers = [
    { id: "SUPP-001", name: "Anco Flooring", contact_name: "Ali", email: "ali@anco.com", payment_terms: "Net30" },
    { id: "SUPP-002", name: "Maple Mills", contact_name: "Sara", email: "sara@maplemills.com", payment_terms: "Net45" },
    { id: "SUPP-003", name: "TilePros", contact_name: "John", email: "john@tilepros.com", payment_terms: "Net30" }
  ];

  for (const s of suppliers) {
    await db.collection("suppliers").doc(s.id).set(s);
  }

  // Regional intelligence seed data (companies + engagements)
  const companies = [
    {
      id: "COMP-001",
      name: "Thames Valley Logistics",
      territory: "London",
      leadScore: 84,
      lat: 42.9849,
      lng: -81.2453,
      propertyType: "warehouse",
      growthSignals: ["new lease search", "distribution hiring"],
      aiSignals: {
        expansionProbability: 0.81,
        relocationRisk: 0.19,
        hiringTrend: "up",
        likelyNeeds: ["warehouse", "office"],
        confidence: 0.78,
        lastAnalyzed: new Date().toISOString()
      }
    },
    {
      id: "COMP-002",
      name: "St. Thomas Components",
      territory: "St. Thomas",
      leadScore: 91,
      lat: 42.7787,
      lng: -81.1829,
      propertyType: "industrial",
      growthSignals: ["battery corridor supplier", "capex approval"],
      aiSignals: {
        expansionProbability: 0.89,
        relocationRisk: 0.12,
        hiringTrend: "up",
        likelyNeeds: ["industrial land", "warehouse"],
        confidence: 0.84,
        lastAnalyzed: new Date().toISOString()
      }
    }
  ];

  for (const company of companies) {
    await db.collection("companies").doc(company.id).set(company);
  }

  const engagements = [
    {
      id: "ENG-001",
      companyId: "COMP-001",
      userId: "user_sales",
      type: "call",
      summary: "Discussed warehouse expansion timeline and preferred highway access.",
      nextStep: "Share shortlist of west London industrial listings.",
      createdAt: new Date().toISOString()
    },
    {
      id: "ENG-002",
      companyId: "COMP-002",
      userId: "user_sales",
      type: "meeting",
      summary: "Reviewed supplier migration opportunities tied to EV ecosystem growth.",
      nextStep: "Prepare incentive map and land absorption summary.",
      createdAt: new Date().toISOString()
    }
  ];

  for (const engagement of engagements) {
    await db.collection("engagements").doc(engagement.id).set(engagement);
  }

  // AI-Generated Products
  let products = [];
  try {
      console.log("Generating products with Gemini...");
      const response = await ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: "Generate 5 diverse flooring products (Hardwood, Tile, Vinyl). Include realistic pricing and stock.",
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
                          stock_on_hand: { type: Type.INTEGER },
                          reorder_point: { type: Type.INTEGER }
                      }
                  }
              }
          }
      });
      
      const generated = JSON.parse(response.text);
      if (Array.isArray(generated)) {
          products = generated.map(p => ({
              ...p,
              supplier_ids: ["SUPP-001"], // Assign generic supplier
              taxable: true
          }));
      }
  } catch (error) {
      console.error("AI generation failed, falling back to static data", error);
      products = [
        { sku: "FLR-001", name: "Oak Engineered 5in", category: "Hardwood", unit: "box", cost_price: 45.00, retail_price:85.00, supplier_ids:["SUPP-001"], stock_on_hand:160, reorder_point:10, taxable:true },
        { sku: "FLR-002", name: "Maple Solid 4in", category: "Hardwood", unit: "box", cost_price: 55.00, retail_price:99.00, supplier_ids:["SUPP-002"], stock_on_hand:50, reorder_point:5, taxable:true },
        { sku: "TILE-001", name: "Ceramic Tile 12x12", category: "Tile", unit: "box", cost_price: 20.00, retail_price:40.00, supplier_ids:["SUPP-003"], stock_on_hand:300, reorder_point:20, taxable:true }
      ];
  }

  for (const p of products) {
    await db.collection("products").doc(p.sku).set(p);
  }
  console.log(`Seeded ${products.length} products.`);

  // TaxSettings default (ON)
  await db.collection("taxSettings").doc("ON-2025-01-01").set({
    jurisdiction_code: "ON",
    tax_name: "HST",
    tax_rate: 0.13,
    components: [{name:"HST", rate:0.13}],
    effective_date: "2025-01-01"
  });

  // Sample PO (use first product)
  if (products.length > 0) {
      const p = products[0];
      const po = {
        id: "PO-1001",
        supplier_id: "SUPP-001",
        created_by: "user_admin",
        items: [{ sku: p.sku, qty: 50, unit_price: p.cost_price }],
        subtotal: round2(50 * p.cost_price),
        tax_breakdown: [{ tax: "HST", rate: 0.13, amount: round2(50 * p.cost_price * 0.13) }],
        total: round2(50 * p.cost_price * 1.13),
        status: "sent",
        created_at: new Date().toISOString()
      };
      await db.collection("purchaseOrders").doc(po.id).set(po);
      
      // Sample Invoice
      const inv = {
        id: "INV-2001",
        customer_id: "CUST-001",
        created_by: "user_sales",
        items: [{ sku: p.sku, qty: 5, unit_price: p.retail_price, line_amount: round2(5*p.retail_price), tax_amount: round2(5*p.retail_price * 0.13), taxable: true }],
        subtotal: round2(5*p.retail_price),
        tax_breakdown: [{ tax: "HST", rate: 0.13, amount: round2(5*p.retail_price * 0.13) }],
        total: round2(5*p.retail_price * 1.13),
        invoice_date: new Date().toISOString(),
        payment_status: "unpaid"
      };
      await db.collection("invoices").doc(inv.id).set(inv);
  }

  console.log("Seed complete");
}

seed().catch(console.error);