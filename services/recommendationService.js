const db = require('../db');

function getRecommendations(userId) {
    const expensesList = db.expenses.getByUser(userId).filter(e => e.type === 'expense');
    const budgets = db.budgets.getByUser(userId);
    
    const recommendations = [];

    // 1. Mood-Spending Correlation Analysis
    const moodGroups = {
        Positive: { count: 0, total: 0, categories: {} },
        Negative: { count: 0, total: 0, categories: {} },
        Neutral: { count: 0, total: 0, categories: {} }
    };

    expensesList.forEach(exp => {
        const mood = exp.moodSentiment || 'Neutral';
        if (moodGroups[mood]) {
            moodGroups[mood].count++;
            moodGroups[mood].total += exp.amount;
            
            if (!moodGroups[mood].categories[exp.category]) {
                moodGroups[mood].categories[exp.category] = 0;
            }
            moodGroups[mood].categories[exp.category] += exp.amount;
        }
    });

    const avgPositive = moodGroups.Positive.count > 0 ? moodGroups.Positive.total / moodGroups.Positive.count : 0;
    const avgNegative = moodGroups.Negative.count > 0 ? moodGroups.Negative.total / moodGroups.Negative.count : 0;
    const avgNeutral = moodGroups.Neutral.count > 0 ? moodGroups.Neutral.total / moodGroups.Neutral.count : 0;

    // Spot trends
    if (avgPositive > 0 && avgPositive > avgNeutral * 1.25) {
        // Find top category for positive mood
        const topCat = getTopCategory(moodGroups.Positive.categories);
        recommendations.push({
            type: 'warning',
            icon: 'sparkles',
            title: 'Happy Spending Pattern Detected',
            message: `Your average transaction is higher when you are in a Positive mood (₹${Math.round(avgPositive)} vs ₹${Math.round(avgNeutral)}). You spend most on "${topCat || 'Shopping'}" during these times.`
        });
    }

    if (avgNegative > 0 && avgNegative > avgNeutral * 1.2) {
        const topCat = getTopCategory(moodGroups.Negative.categories);
        recommendations.push({
            type: 'danger',
            icon: 'heart-off',
            title: 'Emotional Spending Warning',
            message: `We noticed you tend to make larger purchases (average ₹${Math.round(avgNegative)}) when you feel Negative (stressed, sad, or tired). Retail therapy in "${topCat || 'Shopping'}" might be straining your wallet.`
        });
    }

    // 2. Budget Alert Recommendations
    const currentMonth = new Date().getMonth();
    const currentYear = new Date().getFullYear();

    Object.keys(budgets).forEach(cat => {
        const limit = budgets[cat];
        const spent = expensesList
            .filter(e => e.category === cat && new Date(e.date).getMonth() === currentMonth && new Date(e.date).getFullYear() === currentYear)
            .reduce((sum, e) => sum + e.amount, 0);

        if (limit > 0) {
            const ratio = spent / limit;
            if (ratio >= 1.0) {
                recommendations.push({
                    type: 'danger',
                    icon: 'alert-triangle',
                    title: `${cat} Overrun`,
                    message: `You've exceeded your ₹${limit} budget for ${cat}. We recommend capping further non-essential spending here.`
                });
            } else if (ratio >= 0.8) {
                recommendations.push({
                    type: 'warning',
                    icon: 'alert-circle',
                    title: `Nearing ${cat} Limit`,
                    message: `You have consumed ${Math.round(ratio * 100)}% of your ${cat} budget. Avoid dining out or buying extras till next month.`
                });
            }
        }
    });

    // 3. Fallbacks / Standard Smart Financial Tips if list is short
    if (recommendations.length < 3) {
        recommendations.push({
            type: 'info',
            icon: 'trending-up',
            title: 'Savings Accelerator Rule',
            message: 'Set up an automatic 10% transfers to your "Emergency Fund" right after receiving your monthly salary credit.'
        });
        recommendations.push({
            type: 'success',
            icon: 'lightbulb',
            title: 'Track Daily Moods',
            message: 'Correlating emotions with spending behaviors allows you to identify impulse triggers. Keep logging your mood daily!'
        });
    }

    return recommendations;
}

function getTopCategory(categoriesObj) {
    let topCat = null;
    let maxAmt = 0;
    Object.keys(categoriesObj).forEach(cat => {
        if (categoriesObj[cat] > maxAmt) {
            maxAmt = categoriesObj[cat];
            topCat = cat;
        }
    });
    return topCat;
}

module.exports = {
    getRecommendations
};
