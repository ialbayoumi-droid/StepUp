const admin = require("firebase-admin");

// Ensure app is initialized (if accessed outside index.js context)
if (admin.apps.length === 0) {
  admin.initializeApp();
}

const db = admin.firestore();

async function getTaxSettings(jurisdictionCode="ON") {
  // Fetch latest tax settings by jurisdiction. Fall back to default object.
  const q = await db.collection("taxSettings")
    .where("jurisdiction_code", "==", jurisdictionCode)
    .orderBy("effective_date", "desc")
    .limit(1)
    .get();
  if (!q.empty) return q.docs[0].data();
  // Default fallback
  return { jurisdiction_code: "ON", tax_name: "HST", tax_rate: 0.13, components: [{name:"HST", rate:0.13}], effective_date: new Date().toISOString() };
}

function round2(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/**
 * Validates the Firebase ID token in the Authorization header.
 * Returns the decoded token if valid, or throws an error.
 */
async function validateFirebaseIdToken(req) {
  if (!req.headers.authorization || !req.headers.authorization.startsWith('Bearer ')) {
    throw new Error('Unauthorized: No Bearer token found');
  }
  const idToken = req.headers.authorization.split('Bearer ')[1];
  try {
    const decodedToken = await admin.auth().verifyIdToken(idToken);
    return decodedToken;
  } catch (error) {
    throw new Error('Unauthorized: Invalid token');
  }
}

module.exports = { db, getTaxSettings, round2, validateFirebaseIdToken };