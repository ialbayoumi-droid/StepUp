const { db, round2 } = require("./utils");

async function createInvoiceLedgerEntries(invoiceDoc) {
  const batch = db.batch();
  const now = new Date().toISOString();
  
  // P1 Fix: Store ledger entries in a subcollection of the invoice to distribute write load
  const ledgerRef = db.collection("invoices").doc(invoiceDoc.id).collection("ledger").doc();
  
  const taxAmount = invoiceDoc.tax_breakdown.reduce((s,t) => s + (t.amount||0), 0);
  const revenue = invoiceDoc.subtotal;
  const total = invoiceDoc.total;

  const lines = [
    { account: "Accounts Receivable", debit: round2(total), credit: 0, reference: invoiceDoc.id },
    { account: "Sales Revenue", debit: 0, credit: round2(revenue), reference: invoiceDoc.id },
    { account: "HST Payable", debit: 0, credit: round2(taxAmount), reference: invoiceDoc.id }
  ];

  batch.set(ledgerRef, {
    date: now,
    type: "invoice",
    reference: invoiceDoc.id,
    total_debit: round2(total),
    total_credit: round2(revenue + taxAmount),
    lines,
    created_by: invoiceDoc.created_by
  });

  await batch.commit();
  return ledgerRef.id;
}

async function createBillLedgerEntries(billDoc) {
  const batch = db.batch();
  
  // P1 Fix: Store ledger entries in a subcollection of the bill
  const ledgerRef = db.collection("supplierBills").doc(billDoc.id).collection("ledger").doc();
  
  const taxAmount = billDoc.tax_breakdown.reduce((s,t) => s + (t.amount||0), 0);
  const expense = billDoc.subtotal;
  const total = billDoc.total;

  const lines = [
    { account: "Inventory/Expense", debit: round2(expense), credit: 0, reference: billDoc.id },
    { account: "Input Tax Credit", debit: round2(taxAmount), credit: 0, reference: billDoc.id },
    { account: "Accounts Payable", debit: 0, credit: round2(total), reference: billDoc.id }
  ];

  batch.set(ledgerRef, {
    date: new Date().toISOString(),
    type: "bill",
    reference: billDoc.id,
    total_debit: round2(expense + taxAmount),
    total_credit: round2(total),
    lines,
    created_by: billDoc.created_by
  });

  await batch.commit();
  return ledgerRef.id;
}

module.exports = { createInvoiceLedgerEntries, createBillLedgerEntries };