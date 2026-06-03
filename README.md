# 🪙 Smart Spending - Advanced Expense Tracker & Financial Planner

Welcome to the **Smart Spending Expense Tracker**! This is a state-of-the-art, full-stack, secure financial planning application built with a modern glassmorphic interface. It leverages real-time cryptographic visual cues, automatic database seeding, lexicon-based sentiment tracking, and HTML5 facial biometric scanner overlays.

---

## 🛠️ Technology Stack & Architecture

This project is built using a lightweight, highly responsive, and dependency-optimized architecture:

### 1. Frontend Core
*   **Structure**: Semantic HTML5 markup, structured for speed and accessibility.
*   **Styling**: Vanilla CSS3. Employs curated HSL color systems, dark/light theme triggers, responsive grid systems, and premium glassmorphic overlays (`backdrop-filter`).
*   **Icons**: [Lucide Icons](https://lucide.dev/) (loaded dynamically via CDN).
*   **Visualizations**: [Chart.js](https://www.chartjs.org/) (CDN integration) for rendering responsive category doughnut charts and historical trend charts.

### 2. Backend Server
*   **Runtime Environment**: [Node.js](https://nodejs.org/) (JavaScript runtime engine).
*   **Web Framework**: [Express.js](https://expressjs.com/) for routing, static assets serving, and API configurations.
*   **Cross-Origin Requests**: `cors` middleware for handling API headers.

### 3. Cryptography & Security Core
*   **JSON Web Tokens (JWT)**: `jsonwebtoken` is used for stateless authentication. Upon login or registration, the server issues a token signed with HS256, which the client stores in `localStorage` and appends as a `Bearer` token to all subsequent request headers.
*   **Bcrypt Hashing**: `bcryptjs` is used to encrypt user passwords with a secure salt factor of 10 before saving them to disk.
*   **JWT Middleware**: A centralized security gate ([middleware/auth.js](file:///c:/Users/vswam/Downloads/SMART%20SPENDING%20EXPENCE%20TRACKER/middleware/auth.js)) intercepts all financial and recommendation routes to check credentials.

### 4. Database Layer
*   **JSON Storage Engine**: A custom, lightweight file-based database engine ([db.js](file:///c:/Users/vswam/Downloads/SMART%20SPENDING%20EXPENCE%20TRACKER/db.js)).
*   **Data Models**: Manages collections for `users.json`, `expenses.json`, `savings.json`, and `sentiment.json` dynamically inside the local `data/` directory.

---

## 🌟 Core Features List

### 🔒 1. Cryptographic Security & Validations
*   **Live JWT Preview Box**: Directly on the login and register fields, a read-only input box generates a mock JWT session token in real-time as the user types their username, email, or password. As inputs are edited, the base64-encoded payload section updates instantly.
*   **Visual Password Completeness Flow**: The registration form features a 4-segment color-coded bar (Red -> Orange -> Blue -> Green) corresponding to character requirements. Once the password is secure (8+ characters, letters, numbers, and special symbols), the input border glows green, a green shield displays, and the register button pulses green to indicate visual readiness.
*   **Strict Database Password Uniqueness**: Upon registration, the server verifies that the password has not already been used by any other account via `bcrypt.compare`.

### 🧠 2. Sentiment & Biometric Emotion Tracker
*   **Lexicon Mood Analyzer**: Checks input strings for positive, negative, and neutral key phrases and computes a mood score ranging from `-1.0` to `1.0`.
*   **Biometric Webcam Face Tracker**: Launches a HTML5 canvas scanner overlay that tracks biometric face anchors on a live video stream, uses scanning animations, and assigns a corresponding mood state to the user.
*   **AI Recommendations**: Correlates transactions with your historical sentiment states (e.g. flagging emotional stress-shopping tendencies and suggesting savings options).

### 📊 3. Category Budgets & Savings
*   **Dynamic Rupee (₹) Metrics**: Standardizes all dashboards and charts using Indian Rupee formats.
*   **Total Monthly Budget Limits**: Allows configuring a global monthly expenditure ceiling. A color-coded progress bar turns yellow (at 80% capacity) and red (100% capacity) as limits are crossed.
*   **Individual Category Budgets**: Set spending caps on category widgets (Food, Utilities, Transport, Shopping, Miscellaneous) to control overruns.
*   **Savings Milestone tracker**: Creates savings targets, showing progress bars and allowing deposit and withdrawal operations.

---

## 📂 Directory Layout

```text
SMART SPENDING EXPENCE TRACKER/
│
├── data/                      # JSON Database tables
│   ├── users.json
│   ├── expenses.json
│   ├── savings.json
│   └── sentiment.json
│
├── middleware/
│   └── auth.js                # JWT validation Bearer token middleware
│
├── routes/
│   ├── auth.js                # Authentication, bcrypt encryption, & JWT generation
│   ├── expenses.js            # User transactions, category limits, & savings targets
│   └── sentiment.js           # Text analysis requests & mood correlations
│
├── services/
│   ├── sentimentService.js    # Text analyzer service
│   └── recommendationService.js # Mood/expense correlation logic
│
├── public/                    # Frontend client-side resources
│   ├── index.html             # UI Layout and overlay forms
│   ├── styles.css             # Glassmorphism, animations, & theme tokens
│   └── app.js                 # API requests, chart renderings, and input animations
│
├── db.js                      # JSON database methods & realistic mock seeder
├── server.js                  # Main server entrypoint (Express)
├── package.json               # Backend dependencies configurations
└── start.bat                  # Double-click project quick-starter script
```

---

## 🚀 Easy Installation & Setup

### Option A: Automatic Double-Click Start (Recommended)
1. Open the project folder `SMART SPENDING EXPENCE TRACKER/`.
2. Double-click **`start.bat`**.
3. The script will install missing node dependencies (`npm install`), start the local server in a separate cmd window, and automatically open your default browser to:
   **`http://localhost:3000`**

### Option B: Manual Command Line Start
1. Open a command prompt inside the project root folder.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the node server:
   ```bash
   npm start
   ```
4. Open your browser and navigate to **`http://localhost:3000`**.
