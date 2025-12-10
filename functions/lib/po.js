const { db, round2, getTaxSettings, validateFirebaseIdToken } = require("./utils");
const { createBillLedgerEntries } = require("./accounting");

async function createPOHandler(req, res) {
  if (req.method !== "POST") return res.status(405).send("POST only");
  
  // SECURITY CHECK
  try {
    await validateFirebaseIdToken(req);
  } catch (error) {
    return res.status(403).json({ error: error.message });
  }

  try {
    const payload = req.body;
    const id = `PO-${Date.now()}`;
    const now = new Date().toISOString();
    const items = payload.items || [];
    const subtotal = items.reduce((s,i) => s + (i.qty * i.unit_price), 0);
    const taxSettings = await getTaxSettings(payload.jurisdiction || "ON");
    const taxRate = taxSettings.tax_rate || 0;
    const tax_amount = round2(subtotal * taxRate);
    const total = round2(subtotal + tax_amount);
    
    const poDoc = {
      id,
      supplier_id: payload.supplier_id,
      created_by: payload.created_by,
      items,
      subtotal: round2(subtotal),
      tax_breakdown: [{ tax: taxSettings.tax_name, rate: taxRate, amount: tax_amount }],
      total,
      status: "sent",
      created_at: now
    };

    await db.collection("purchaseOrders").doc(id).set(poDoc);
    return res.json({ status: "ok", po: poDoc });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: err.message });
  }
}

async function receivePOHandler(req, res) {
  if (req.method !== "POST") return res.status(405).send("POST only");
  
  // SECURITY CHECK
  try {
    await validateFirebaseIdToken(req);
  } catch (error) {
    return res.status(403).json({ error: error.message });
  }

  try {
    const { poId, received_items, received_by, bill_reference } = req.body;
    const poRef = db.collection("purchaseOrders").doc(poId);
    
    // Run inside transaction for safety, or at least check status first
    // P1 IDEMPOTENCY FIX: Check if already received
    const snap = await poRef.get();
    if (!snap.exists) return res.status(404).json({ error: "PO not found" });
    const po = snap.data();

    if (po.status === 'received') {
      console.warn(`Idempotency check: PO ${poId} already received.`);
      return res.status(409).json({ error: "PO already processed/received." });
    }

    const batch = db.batch();
    const now = new Date().toISOString();
    for (const r of received_items) {
      const prodRef = db.collection("products").doc(r.sku);
      const prodSnap = await prodRef.get();
      if (!prodSnap.exists) continue;
      
      const product = prodSnap.data();
      const newStock = (product.stock_on_hand || 0) + (r.qty_received || 0);
      batch.update(prodRef, { stock_on_hand: newStock });
    }

    const updated = {
      status: "received",
      received_at: now,
      received_items,
      received_by
    };
    batch.update(poRef, updated);

    const billDoc = {
      id: bill_reference || `BILL-${Date.now()}`,
      po_id: poId,
      supplier_id: po.supplier_id,
      created_by: received_by,
      items: po.items,
      subtotal: po.subtotal,
      tax_breakdown: po.tax_breakdown,
      total: po.total,
      created_at: now
    };

    const billRef = db.collection("supplierBills").doc(billDoc.id);
    batch.set(billRef, billDoc);

    await batch.commit();
    await createBillLedgerEntries(billDoc);

    return res.json({ status: "ok", received: true, bill: billDoc });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: err.message });
  }
}

module.exports = { createPOHandler, receivePOHandler };