const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const EXPENSES_FILE = path.join(DATA_DIR, 'expenses.json');
const SENTIMENT_FILE = path.join(DATA_DIR, 'sentiment.json');
const SAVINGS_FILE = path.join(DATA_DIR, 'savings.json');

const DEFAULT_BUDGETS = {
    Food: 30000,
    Utilities: 15000,
    Transport: 8000,
    Entertainment: 10000,
    Shopping: 20000,
    Miscellaneous: 10000
};

// Initialize database storage
function initDb() {
    if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    
    [USERS_FILE, EXPENSES_FILE, SENTIMENT_FILE, SAVINGS_FILE].forEach(file => {
        if (!fs.existsSync(file)) {
            fs.writeFileSync(file, JSON.stringify([], null, 2));
        }
    });
}

initDb();

// Generic helper methods
function readData(filePath) {
    try {
        const content = fs.readFileSync(filePath, 'utf8');
        return JSON.parse(content);
    } catch (e) {
        console.error(`Error reading database file: ${filePath}`, e);
        return [];
    }
}

function writeData(filePath, data) {
    try {
        fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
    } catch (e) {
        console.error(`Error writing database file: ${filePath}`, e);
    }
}

// User methods
const users = {
    getAll: () => readData(USERS_FILE),
    save: (data) => writeData(USERS_FILE, data),
    findByEmail: (email) => {
        const list = readData(USERS_FILE);
        return list.find(u => u.email.toLowerCase() === email.toLowerCase());
    },
    create: (user) => {
        const list = readData(USERS_FILE);
        const newUser = { 
            id: '_' + Math.random().toString(36).substr(2, 9), 
            ...user,
            budgets: { ...DEFAULT_BUDGETS },
            totalMonthlyBudget: 50000
        };
        list.push(newUser);
        writeData(USERS_FILE, list);
        
        // Seed initial mock data for user
        seedUserData(newUser.id);
        
        return newUser;
    }
};

// Budget methods
const budgets = {
    getByUser: (userId) => {
        const list = readData(USERS_FILE);
        const u = list.find(user => user.id === userId);
        return {
            categories: u ? (u.budgets || { ...DEFAULT_BUDGETS }) : { ...DEFAULT_BUDGETS },
            totalMonthlyBudget: u ? (u.totalMonthlyBudget || 50000) : 50000
        };
    },
    update: (userId, category, limit) => {
        const list = readData(USERS_FILE);
        const idx = list.findIndex(user => user.id === userId);
        if (idx !== -1) {
            if (!list[idx].budgets) list[idx].budgets = { ...DEFAULT_BUDGETS };
            list[idx].budgets[category] = limit;
            writeData(USERS_FILE, list);
            return list[idx].budgets;
        }
        return null;
    },
    updateTotalBudget: (userId, totalLimit) => {
        const list = readData(USERS_FILE);
        const idx = list.findIndex(user => user.id === userId);
        if (idx !== -1) {
            list[idx].totalMonthlyBudget = totalLimit;
            writeData(USERS_FILE, list);
            return totalLimit;
        }
        return null;
    }
};

// Expense methods
const expenses = {
    getAll: () => readData(EXPENSES_FILE),
    save: (data) => writeData(EXPENSES_FILE, data),
    getByUser: (userId) => {
        const list = readData(EXPENSES_FILE);
        return list.filter(e => e.userId === userId);
    },
    create: (expense) => {
        const list = readData(EXPENSES_FILE);
        const newExpense = { id: '_' + Math.random().toString(36).substr(2, 9), ...expense };
        list.push(newExpense);
        writeData(EXPENSES_FILE, list);
        return newExpense;
    },
    update: (id, userId, updatedFields) => {
        const list = readData(EXPENSES_FILE);
        const idx = list.findIndex(e => e.id === id && e.userId === userId);
        if (idx !== -1) {
            list[idx] = { ...list[idx], ...updatedFields };
            writeData(EXPENSES_FILE, list);
            return list[idx];
        }
        return null;
    },
    delete: (id, userId) => {
        const list = readData(EXPENSES_FILE);
        const filtered = list.filter(e => !(e.id === id && e.userId === userId));
        writeData(EXPENSES_FILE, filtered);
        return filtered.length !== list.length;
    }
};

// Sentiment / Mood methods
const sentiments = {
    getAll: () => readData(SENTIMENT_FILE),
    save: (data) => writeData(SENTIMENT_FILE, data),
    getByUser: (userId) => {
        const list = readData(SENTIMENT_FILE);
        return list.filter(s => s.userId === userId);
    },
    create: (sentiment) => {
        const list = readData(SENTIMENT_FILE);
        const newSentiment = { id: '_' + Math.random().toString(36).substr(2, 9), ...sentiment };
        list.push(newSentiment);
        writeData(SENTIMENT_FILE, list);
        return newSentiment;
    }
};

// Savings Goals methods
const savings = {
    getAll: () => readData(SAVINGS_FILE),
    save: (data) => writeData(SAVINGS_FILE, data),
    getByUser: (userId) => {
        const list = readData(SAVINGS_FILE);
        return list.filter(s => s.userId === userId);
    },
    create: (goal) => {
        const list = readData(SAVINGS_FILE);
        const newGoal = { id: '_' + Math.random().toString(36).substr(2, 9), ...goal };
        list.push(newGoal);
        writeData(SAVINGS_FILE, list);
        return newGoal;
    },
    updateCurrentAmount: (id, userId, newCurrent) => {
        const list = readData(SAVINGS_FILE);
        const goal = list.find(g => g.id === id && g.userId === userId);
        if (goal) {
            goal.current = newCurrent;
            writeData(SAVINGS_FILE, list);
            return goal;
        }
        return null;
    },
    delete: (id, userId) => {
        const list = readData(SAVINGS_FILE);
        const filtered = list.filter(g => !(g.id === id && g.userId === userId));
        writeData(SAVINGS_FILE, filtered);
        return filtered.length !== list.length;
    }
};

// Seed realistic data for newly registered user (₹ Rupee values according to diagram)
function seedUserData(userId) {
    const relativeDate = (daysAgo) => {
        const date = new Date();
        date.setDate(date.getDate() - daysAgo);
        return date.toISOString().split('T')[0];
    };

    // Clear out any previous savings and recreate them to match ₹ 8,760 exactly
    const allSavings = readData(SAVINGS_FILE).filter(s => s.userId !== userId);
    writeData(SAVINGS_FILE, allSavings);

    savings.create({
        userId,
        name: 'Emergency Fund',
        target: 50000,
        current: 8760,
        date: relativeDate(-180)
    });

    // Seed mood sentiments
    sentiments.create({
        userId,
        text: "Had an amazing day today, got a bonus!",
        sentiment: "Positive",
        score: 0.85,
        date: relativeDate(15)
    });

    sentiments.create({
        userId,
        text: "Feeling stressed out and tired after too much work.",
        sentiment: "Negative",
        score: -0.40,
        date: relativeDate(8)
    });

    sentiments.create({
        userId,
        text: "Just doing chores and catching up on movies.",
        sentiment: "Neutral",
        score: 0.10,
        date: relativeDate(2)
    });

    expenses.create({
        userId,
        description: 'Salary Credit',
        amount: 60000,
        category: 'Income',
        type: 'income',
        date: relativeDate(28),
        notes: 'Monthly salary deposit',
        moodSentiment: 'Neutral',
        moodScore: 0.0
    });

    expenses.create({
        userId,
        description: 'Monthly House Rent',
        amount: 12000,
        category: 'Utilities',
        type: 'expense',
        date: relativeDate(25),
        notes: 'Rent + maintenance bills',
        moodSentiment: 'Neutral',
        moodScore: 0.0
    });

    expenses.create({
        userId,
        description: 'Luxury Running Shoes',
        amount: 5500,
        category: 'Shopping',
        type: 'expense',
        date: relativeDate(8),
        notes: 'Impulse retail therapy',
        moodSentiment: 'Negative', // Stress shopping!
        moodScore: -0.40
    });

    expenses.create({
        userId,
        description: 'Gourmet Dinner with Friends',
        amount: 4500,
        category: 'Food',
        type: 'expense',
        date: relativeDate(15),
        notes: 'Celebratory food outing',
        moodSentiment: 'Positive', // Happy spending!
        moodScore: 0.85
    });

    expenses.create({
        userId,
        description: 'Weekly Fuel Refill',
        amount: 1500,
        category: 'Transport',
        type: 'expense',
        date: relativeDate(12),
        notes: 'Commuter car gas refill',
        moodSentiment: 'Neutral',
        moodScore: 0.0
    });

    expenses.create({
        userId,
        description: 'Cinema Tickets & Popcorn',
        amount: 850,
        category: 'Entertainment',
        type: 'expense',
        date: relativeDate(5),
        notes: 'Friday night movie',
        moodSentiment: 'Positive',
        moodScore: 0.60
    });
}

module.exports = {
    users,
    expenses,
    sentiments,
    savings,
    budgets
};
