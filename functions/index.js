const functions = require("firebase-functions");
const admin = require("firebase-admin");
const { setGlobalOptions } = require("firebase-functions/v2");

admin.initializeApp();

// Set global options for v2 functions
setGlobalOptions({ maxInstances: 10 });

const importProducts = require("./lib/importProducts");
const poHandlers = require("./lib/po");
const invoiceHandlers = require("./lib/invoice");
const aiHandlers = require("./lib/ai");

// HTTP endpoints (v1)
exports.importProductsCSV = functions.runWith({memory: '512MB'}).https.onRequest(importProducts.handler);
exports.createPurchaseOrder = functions.https.onRequest(poHandlers.createPOHandler);
exports.receivePurchaseOrder = functions.https.onRequest(poHandlers.receivePOHandler);
exports.createInvoice = functions.https.onRequest(invoiceHandlers.createInvoiceHandler);
exports.createInvoiceCallable = functions.https.onCall(invoiceHandlers.createInvoiceCallable);

// AI Callable Functions (v2) - P0 Fix: Secure Server-Side Calls
exports.ai_chat = aiHandlers.chat;
exports.ai_analyze = aiHandlers.analyze;
exports.ai_generateImage = aiHandlers.generateImage;
exports.ai_magicFill = aiHandlers.magicFill;
exports.ai_enrichProduct = aiHandlers.enrichProduct;
exports.ai_analyzeCompanySignals = aiHandlers.analyzeCompanySignals;
exports.ai_generateSampleProducts = aiHandlers.generateSampleProducts;
