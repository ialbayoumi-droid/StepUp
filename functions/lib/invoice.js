const { db, round2, getTaxSettings, validateFirebaseIdToken } = require("./utils");
const { createInvoiceLedgerEntries } = require("./accounting");

async function createInvoiceHandler(req, res) {
  if (req.method !== "POST") return res.status(405).send("POST only");
  
  // SECURITY CHECK
  try {
    await validateFirebaseIdToken(req);
  } catch (error) {
    return res.status(403).json({ error: error.message });
  }

  try {
    const invoiceDoc = await createInvoiceFromPayload(req.body);
    return res.json({ status: "ok", invoice: invoiceDoc });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: err.message });
  }
}

async function createInvoiceCallable(data, context) {
  // onCall automatically handles auth via context.auth
  if (!context.auth) throw new Error("Authentication required");
  return await createInvoiceFromPayload(data);
}

async function createInvoiceFromPayload(payload) {
  const taxSettings = await getTaxSettings(payload.jurisdiction || "ON");
  const taxRate = taxSettings.tax_rate || 0;

  const items = payload.items.map(i => {
    const lineAmount = round2((i.qty || 0) * (i.unit_price || 0));
    const taxable = (i.taxable === undefined) ? true : !!i.taxable;
    const taxAmount = taxable ? round2(lineAmount * taxRate) : 0;
    return { ...i, line_amount: lineAmount, tax_amount: taxAmount, taxable };
  });

  const subtotal = round2(items.reduce((s,i)=> s + i.line_amount, 0));
  const tax_total = round2(items.reduce((s,i)=> s + i.tax_amount, 0));
  const total = round2(subtotal + tax_total);

  const invoiceId = `INV-${Date.now()}`;
  const invoiceDoc = {
    id: invoiceId,
    customer_id: payload.customer_id,
    created_by: payload.created_by,
    items,
    subtotal,
    tax_breakdown: [{ tax: taxSettings.tax_name, rate: taxRate, amount: tax_total }],
    total,
    invoice_date: new Date().toISOString(),
    payment_status: "unpaid"
  };

  await db.collection("invoices").doc(invoiceId).set(invoiceDoc);
  await createInvoiceLedgerEntries(invoiceDoc);
  return invoiceDoc;
}

module.exports = { createInvoiceHandler, createInvoiceCallable };