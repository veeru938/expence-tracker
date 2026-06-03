const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../db');

const JWT_SECRET = process.env.JWT_SECRET || 'smartspend_secret_token_12345';

// @route   POST api/auth/register
// @desc    Register a new user
router.post('/register', async (req, res) => {
    const { username, email, password } = req.body;

    if (!username || !email || !password) {
        return res.status(400).json({ message: 'Please enter all fields.' });
    }

    // Password validation: must contain letters, numbers, and special characters, min length 8
    const passwordRegex = /^(?=.*[a-zA-Z])(?=.*\d)(?=.*[!@#$%^&*(),.?":{}|<>_#$@%^&*!]).{8,}$/;
    if (!passwordRegex.test(password)) {
        return res.status(400).json({ 
            message: 'Password must contain at least one letter, one number, and one special character, and be at least 8 characters long.' 
        });
    }

    try {
        // Check for existing email
        const existingUser = db.users.findByEmail(email);
        if (existingUser) {
            return res.status(400).json({ message: 'A user with this email already exists.' });
        }

        // Verify password is unique (no other user has the same password in database)
        const allUsers = db.users.getAll();
        for (const u of allUsers) {
            const isSamePassword = await bcrypt.compare(password, u.passwordHash);
            if (isSamePassword) {
                return res.status(400).json({ 
                    message: 'For security reasons, this password is already associated with another account. Please use a unique password.' 
                });
            }
        }

        // Hash password
        const salt = await bcrypt.genSalt(10);
        const passwordHash = await bcrypt.hash(password, salt);

        // Save new user
        const newUser = db.users.create({
            username: username.trim(),
            email: email.trim().toLowerCase(),
            passwordHash
        });

        // Create JWT Token
        const token = jwt.sign(
            { id: newUser.id, email: newUser.email, username: newUser.username },
            JWT_SECRET,
            { expiresIn: '7d' }
        );

        res.status(201).json({
            token,
            user: {
                id: newUser.id,
                username: newUser.username,
                email: newUser.email
            }
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error during registration.' });
    }
});

// @route   POST api/auth/login
// @desc    Authenticate user and get token
router.post('/login', async (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({ message: 'Please enter all fields.' });
    }

    try {
        // Find user
        const user = db.users.findByEmail(email);
        if (!user) {
            return res.status(400).json({ message: 'Invalid credentials. User does not exist.' });
        }

        // Validate password
        const isMatch = await bcrypt.compare(password, user.passwordHash);
        if (!isMatch) {
            return res.status(400).json({ message: 'Invalid credentials. Incorrect password.' });
        }

        // Create JWT Token
        const token = jwt.sign(
            { id: user.id, email: user.email, username: user.username },
            JWT_SECRET,
            { expiresIn: '7d' }
        );

        res.json({
            token,
            user: {
                id: user.id,
                username: user.username,
                email: user.email
            }
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error during login.' });
    }
});

module.exports = router;
