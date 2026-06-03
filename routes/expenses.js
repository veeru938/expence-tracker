const express = require('express');
const router = express.Router();
const db = require('../db');
const auth = require('../middleware/auth');

// Apply auth middleware to all routes in this file
router.use(auth);

// --- EXPENSES CRUD ---

// @route   GET api/expenses
// @desc    Get all expenses for current user
router.get('/', (req, res) => {
    try {
        const list = db.expenses.getByUser(req.user.id);
        res.json(list);
    } catch (e) {
        console.error(e);
        res.status(500).json({ message: 'Error retrieving expenses.' });
    }
});

// @route   POST api/expenses
// @desc    Create a new expense / income
router.post('/', (req, res) => {
    const { description, amount, category, type, date, notes, moodSentiment, moodScore } = req.body;

    if (!description || !amount || !category || !type || !date) {
        return res.status(400).json({ message: 'Missing required transaction fields.' });
    }

    try {
        const newExpense = db.expenses.create({
            userId: req.user.id,
            description,
            amount: parseFloat(amount),
            category,
            type,
            date,
            notes: notes || '',
            moodSentiment: moodSentiment || 'Neutral',
            moodScore: moodScore !== undefined ? parseFloat(moodScore) : 0.0
        });
        res.status(201).json(newExpense);
    } catch (e) {
        console.error(e);
        res.status(500).json({ message: 'Error saving transaction.' });
    }
});

// @route   DELETE api/expenses/:id
// @desc    Delete a transaction
router.delete('/:id', (req, res) => {
    try {
        const success = db.expenses.delete(req.params.id, req.user.id);
        if (success) {
            res.json({ message: 'Transaction deleted successfully.' });
        } else {
            res.status(404).json({ message: 'Transaction not found or unauthorized.' });
        }
    } catch (e) {
        console.error(e);
        res.status(500).json({ message: 'Error deleting transaction.' });
    }
});


// --- SAVINGS GOALS CRUD ---

// @route   GET api/expenses/savings
// @desc    Get all savings goals for current user
router.get('/savings', (req, res) => {
    try {
        const list = db.savings.getByUser(req.user.id);
        res.json(list);
    } catch (e) {
        console.error(e);
        res.status(500).json({ message: 'Error retrieving savings goals.' });
    }
});

// @route   POST api/expenses/savings
// @desc    Create a new savings goal
router.post('/savings', (req, res) => {
    const { name, target, current, date } = req.body;

    if (!name || !target || !date) {
        return res.status(400).json({ message: 'Missing savings goal details.' });
    }

    try {
        const newGoal = db.savings.create({
            userId: req.user.id,
            name,
            target: parseFloat(target),
            current: current ? parseFloat(current) : 0.0,
            date
        });
        res.status(201).json(newGoal);
    } catch (e) {
        console.error(e);
        res.status(500).json({ message: 'Error saving goal.' });
    }
});

// @route   PUT api/expenses/savings/:id
// @desc    Update current savings amount for a goal
router.put('/savings/:id', (req, res) => {
    const { current } = req.body;

    if (current === undefined) {
        return res.status(400).json({ message: 'Missing updated amount.' });
    }

    try {
        const updated = db.savings.updateCurrentAmount(req.params.id, req.user.id, parseFloat(current));
        if (updated) {
            res.json(updated);
        } else {
            res.status(404).json({ message: 'Savings goal not found or unauthorized.' });
        }
    } catch (e) {
        console.error(e);
        res.status(500).json({ message: 'Error updating savings goal.' });
    }
});

// @route   DELETE api/expenses/savings/:id
// @desc    Delete a savings goal
router.delete('/savings/:id', (req, res) => {
    try {
        const success = db.savings.delete(req.params.id, req.user.id);
        if (success) {
            res.json({ message: 'Savings goal deleted successfully.' });
        } else {
            res.status(404).json({ message: 'Savings goal not found or unauthorized.' });
        }
    } catch (e) {
        console.error(e);
        res.status(500).json({ message: 'Error deleting savings goal.' });
    }
});


// --- BUDGETS CRUD ---

// @route   GET api/expenses/budgets
// @desc    Get user category budgets and totalMonthlyBudget
router.get('/budgets', (req, res) => {
    try {
        const result = db.budgets.getByUser(req.user.id);
        res.json(result);
    } catch (e) {
        console.error(e);
        res.status(500).json({ message: 'Error retrieving budgets.' });
    }
});

// @route   POST api/expenses/budgets
// @desc    Set/Adjust category budget limit
router.post('/budgets', (req, res) => {
    const { category, limit } = req.body;

    if (!category || limit === undefined) {
        return res.status(400).json({ message: 'Missing category or limit.' });
    }

    try {
        const updatedBudgets = db.budgets.update(req.user.id, category, parseFloat(limit));
        if (updatedBudgets) {
            res.json(updatedBudgets);
        } else {
            res.status(404).json({ message: 'User not found.' });
        }
    } catch (e) {
        console.error(e);
        res.status(500).json({ message: 'Error updating budget.' });
    }
});

// @route   POST api/expenses/budgets/total
// @desc    Set/Adjust global total monthly budget limit
router.post('/budgets/total', (req, res) => {
    const { limit } = req.body;

    if (limit === undefined) {
        return res.status(400).json({ message: 'Missing total budget limit.' });
    }

    try {
        const updatedTotal = db.budgets.updateTotalBudget(req.user.id, parseFloat(limit));
        if (updatedTotal !== null) {
            res.json({ totalMonthlyBudget: updatedTotal });
        } else {
            res.status(404).json({ message: 'User not found.' });
        }
    } catch (e) {
        console.error(e);
        res.status(500).json({ message: 'Error updating total budget.' });
    }
});

module.exports = router;
