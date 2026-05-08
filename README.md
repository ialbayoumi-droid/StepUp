# StepUp Flooring Manager

**Version:** 1.0.0  
**Status:** Production  
**Access:** Internal Company Use Only

## 1. Project Overview
StepUp Flooring Manager is a comprehensive business management dashboard designed for flooring distribution companies. It integrates **Inventory Management**, **Purchase Orders**, **Financials**, and **Supplier Management** into a single interface.

**Key Differentiator:** The application is deeply integrated with **Google Gemini AI**, providing features like:
*   **"Magic Fill"**: Typing natural language to create complex orders and invoices.
*   **Context-Aware Chatbot**: An assistant that knows your real-time stock levels and financial status.
*   **Auto-Content Generation**: Creating SEO descriptions and images for products automatically.
*   **Smart Auditing**: AI analysis of financial trends and supplier risks.

---

## 2. Regional Intelligence Data Model (MVP)

This project now supports a lean intelligence schema centered around three collections:

| Collection | Purpose |
| :--- | :--- |
| `companies` | Denormalized commercial intelligence records for fast reads |
| `users` | Territory assignment and permission context |
| `engagements` | Lightweight CRM activity timeline by company/user |

The `companies` document can include a Firestore-friendly AI metadata object:

```typescript
aiSignals: {
  expansionProbability: number; // 0..1
  relocationRisk: number;       // 0..1
  hiringTrend: "up" | "stable" | "down";
  likelyNeeds: string[];
  confidence: number;           // 0..1
  lastAnalyzed: string;         // ISO timestamp
}
```

Use callable function `ai_analyzeCompanySignals` to generate and optionally persist this object on a company document.

---

## 3. Technical Stack

### Frontend
*   **Framework:** React 19 (ES Modules)
*   **Styling:** Tailwind CSS
*   **Icons:** Lucide React
*   **Charts:** Recharts
*   **AI SDK:** `@google/genai` (via secure backend proxy)

### Backend (Serverless)
*   **Platform:** Firebase (Functions, Firestore, Hosting, Auth)
*   **Runtime:** Node.js 18
*   **Database:** Cloud Firestore (NoSQL)
*   **AI SDK:** `@google/genai` (Server-side execution)

---

## 4. Installation & Setup

### Prerequisites
*   Node.js (v18+)
*   npm
*   Firebase CLI (`npm install -g firebase-tools`)
*   A Google Cloud Project with the **Gemini API** enabled.

### Local Development

1.  **Clone the Repository**
    ```bash
    git clone <repository-url>
    cd flooring-app
    ```

2.  **Install Backend Dependencies**
    ```bash
    cd functions
    npm install
    cd ..
    ```

3.  **Configure Environment Variables**
    You must configure the Gemini API key for the backend functions.
    
    *Create a `.env` file in the `functions/` directory:*
    ```
    API_KEY=your_google_ai_api_key_here
    ```

4.  **Start the Application**
    ```bash
    # Starts Firebase Emulators (Functions, Firestore) and Frontend
    npm run start
    ```

---

## 5. AI Features Guide

This application uses specific Gemini models optimized for cost and latency:

| Feature | Model | Description |
| :--- | :--- | :--- |
| **Chat Assistant** | `gemini-3-pro-preview` | "God Mode" assistant. Aware of full inventory and financial context. |
| **Magic Fill** | `gemini-2.5-flash` | Converts natural language ("Order 50 Oak...") into structured JSON for forms. |
| **Trend Analysis** | `gemini-2.5-flash` | Analyzes dashboard charts and financial tables. |
| **Product Enrichment** | `gemini-2.5-flash` | Auto-generates descriptions and categories during CSV imports. |
| **Image Generation** | `gemini-2.5-flash-image` | Creates photorealistic product images from descriptions. |

---

## 6. Security Architecture

*   **No Client-Side Keys:** All AI interactions are proxied through Firebase Callable Functions. The Gemini API Key is never exposed to the browser.
*   **RBAC (Role-Based Access Control):** Firestore rules enforce strict access policies.
    *   `admin`: Full access.
    *   `sales`: Can manage Invoices.
    *   `purchaser`: Can manage Orders and Inventory.
    *   `warehouse`: Can view Inventory and update stock.
*   **Idempotency:** The Purchase Order "Receive" function prevents double-counting stock if clicked multiple times.
*   **Rate Limiting:** Image generation is capped at 20 images/user/day.

---

## 7. Deployment

To deploy the application to production:

```bash
firebase deploy --only hosting,functions,firestore:rules --message "v1.0.0-prod"
```

This command deploys:
1.  **Hosting:** The built frontend assets (Single Page App).
2.  **Functions:** The Node.js backend handlers.
3.  **Firestore Rules:** The security policy.
