const express = require('express');
const router = express.Router();
const db = require('../db');
const auth = require('../middleware/auth');
const sentimentService = require('../services/sentimentService');
const recommendationService = require('../services/recommendationService');

// Require auth middleware
router.use(auth);

// @route   POST api/sentiment/analyze
// @desc    Analyze text sentiment, save entry, and return score
router.post('/analyze', (req, res) => {
    const { text } = req.body;

    if (!text || text.trim() === '') {
        return res.status(400).json({ message: 'Sentiment text is required.' });
    }

    try {
        const result = sentimentService.analyze(text);
        
        // Save to database
        const savedEntry = db.sentiments.create({
            userId: req.user.id,
            text,
            sentiment: result.sentiment,
            score: result.score,
            date: new Date().toISOString().split('T')[0]
        });

        res.json(savedEntry);
    } catch (e) {
        console.error(e);
        res.status(500).json({ message: 'Error analyzing sentiment.' });
    }
});

// @route   GET api/sentiment/history
// @desc    Get user mood log history
router.get('/history', (req, res) => {
    try {
        const history = db.sentiments.getByUser(req.user.id);
        res.json(history);
    } catch (e) {
        console.error(e);
        res.status(500).json({ message: 'Error retrieving mood history.' });
    }
});

// @route   GET api/sentiment/recommendations
// @desc    Get AI recommendations and budget tips based on user expenses & moods
router.get('/recommendations', (req, res) => {
    try {
        const tips = recommendationService.getRecommendations(req.user.id);
        res.json(tips);
    } catch (e) {
        console.error(e);
        res.status(500).json({ message: 'Error generating recommendations.' });
    }
});

module.exports = router;
