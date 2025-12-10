const Busboy = require("busboy");
const { parse } = require("csv-parse/sync");
const admin = require("firebase-admin");
const { db, validateFirebaseIdToken } = require("./utils");
const { GoogleGenAI, Type } = require("@google/genai");

// Initialize Gemini
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).send("POST only");

  try {
    await validateFirebaseIdToken(req);
  } catch (error) {
    return res.status(403).json({ error: error.message });
  }

  const busboy = new Busboy({ headers: req.headers });
  let csvData = "";

  busboy.on("file", (fieldname, file) => {
    file.on("data", (data) => {
      csvData += data.toString();
    });
  });

  busboy.on("finish", async () => {
    try {
      if (!csvData) return res.status(400).json({ error: "No CSV file uploaded" });

      const records = parse(csvData, {
        columns: true,
        skip_empty_lines: true,
        trim: true
      });

      // P2 RISK MITIGATION: Prevent timeout on massive files
      const MAX_ROWS = 500;
      if (records.length > MAX_ROWS) {
          return res.status(400).json({ 
              error: `File too large. Please upload max ${MAX_ROWS} rows at a time to prevent timeout.` 
          });
      }

      const report = { created: 0, updated: 0, failed: [] };
      const batch = db.batch();
      
      for (const [i, row] of records.entries()) {
        try {
          const sku = row.sku || row.SKU;
          if (!sku) throw new Error("Missing SKU");

          let description = row.description || "";
          let category = row.category || "";
          const name = row.name || "";

          if ((!description || !category) && name) {
            try {
               const response = await ai.models.generateContent({
                  model: 'gemini-2.5-flash',
                  contents: `Analyze the flooring product "${name}". 
                  1. If description is missing, write a short (max 20 words) attractive marketing description. 
                  2. If category is missing, assign one from [Hardwood, Laminate, Vinyl, Tile, Carpet].
                  Provide result in JSON.`,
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
               
               const aiData = JSON.parse(response.text || "{}");
               if (!description && aiData.description) description = aiData.description;
               if (!category && aiData.category) category = aiData.category;
               
            } catch (aiErr) {
               console.warn(`AI generation failed for ${sku}:`, aiErr.message);
            }
          }

          const productRef = db.collection("products").doc(sku);
          const snap = await productRef.get();
          const docData = {
            sku,
            name: name,
            description: description,
            category: category || "Uncategorized",
            unit: row.unit || "each",
            cost_price: parseFloat(row.cost_price || 0) || 0,
            retail_price: parseFloat(row.retail_price || 0) || 0,
            supplier_ids: row.supplier_id ? [row.supplier_id] : [],
            supplier_skus: row.supplier_sku ? { [row.supplier_id || "unknown"]: row.supplier_sku } : {},
            reorder_point: parseInt(row.reorder_point || 0),
            stock_on_hand: parseFloat(row.stock_on_hand || 0),
            taxable: (row.taxable || "true").toLowerCase() === "true",
            barcode: row.barcode || ""
          };

          if (snap.exists) {
            batch.update(productRef, docData);
            report.updated++;
          } else {
            batch.set(productRef, docData);
            report.created++;
          }
        } catch (err) {
          report.failed.push({ row: i+1, reason: err.message });
        }
      }

      await batch.commit();
      return res.json({ status: "ok", report });
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: err.message });
    }
  });

  req.pipe(busboy);
}

module.exports = { handler };