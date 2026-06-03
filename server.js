const express = require('express');
const path = require('path');
const cors = require('cors');

const authRoutes = require('./routes/auth');
const expenseRoutes = require('./routes/expenses');
const sentimentRoutes = require('./routes/sentiment');

const app = express();
const PORT = process.env.PORT || 3000;

// Enable CORS
app.use(cors());

// Body Parsers
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// Mount API Endpoints
app.use('/api/auth', authRoutes);
app.use('/api/expenses', expenseRoutes);
app.use('/api/sentiment', sentimentRoutes);

// Serve Frontend Static Site
app.use(express.static(path.join(__dirname, 'public')));

// Catch-all route to serve dashboard index.html for unknown files (SPA style)
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start Server
app.listen(PORT, () => {
    console.log(`========================================================`);
    console.log(`🚀 Smart Spending Expense Tracker Server Running!`);
    console.log(`   Localhost: http://localhost:${PORT}`);
    console.log(`========================================================`);
});
