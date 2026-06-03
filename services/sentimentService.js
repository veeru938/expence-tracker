// Lexicon-based Sentiment Analysis Service (JS alternative to NLTK)

const POSITIVE_WORDS = new Set([
    'happy', 'joy', 'excited', 'good', 'great', 'awesome', 'love', 'fantastic',
    'amazing', 'wonderful', 'bonus', 'pleasure', 'glad', 'cheerful', 'satisfied',
    'blessed', 'content', 'optimistic', 'thrilled', 'delighted', 'proud', 'excellent',
    'superb', 'positive', 'nice', 'fun', 'enjoyed', 'celebrated', 'celebrating', 'win',
    'victory', 'peaceful', 'relaxed', 'refreshing'
]);

const NEGATIVE_WORDS = new Set([
    'sad', 'stressed', 'angry', 'bad', 'terrible', 'worst', 'unhappy', 'tired',
    'depressed', 'anxious', 'hate', 'frustrated', 'lonely', 'worry', 'down', 'sick',
    'pain', 'sorry', 'disappointed', 'gloomy', 'scared', 'afraid', 'mad', 'annoyed',
    'bored', 'fatigued', 'weary', 'broken', 'shattered', 'miserable', 'grief',
    'deficit', 'loss', 'broke'
]);

function analyze(text) {
    if (!text || typeof text !== 'string') {
        return { sentiment: 'Neutral', score: 0.0 };
    }

    // Tokenize text into lowercased alphanumeric words
    const tokens = text.toLowerCase()
        .replace(/[^a-z0-9\s]/g, '')
        .split(/\s+/)
        .filter(t => t.length > 0);

    if (tokens.length === 0) {
        return { sentiment: 'Neutral', score: 0.0 };
    }

    let positiveCount = 0;
    let negativeCount = 0;

    tokens.forEach(token => {
        if (POSITIVE_WORDS.has(token)) {
            positiveCount++;
        } else if (NEGATIVE_WORDS.has(token)) {
            negativeCount++;
        }
    });

    const totalMatches = positiveCount + negativeCount;
    if (totalMatches === 0) {
        return { sentiment: 'Neutral', score: 0.0 };
    }

    // Calculate score between -1.0 and 1.0
    const rawScore = (positiveCount - negativeCount) / totalMatches;
    
    // Scale slightly relative to token count to make short positive/negative sentences weighted correctly
    const intensityModifier = Math.min(totalMatches / 3, 1.0);
    const score = parseFloat((rawScore * intensityModifier).toFixed(2));

    let sentiment = 'Neutral';
    if (score > 0.15) {
        sentiment = 'Positive';
    } else if (score < -0.15) {
        sentiment = 'Negative';
    }

    return {
        sentiment,
        score
    };
}

module.exports = {
    analyze
};
