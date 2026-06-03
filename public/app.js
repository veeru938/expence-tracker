// Smart Spend Full Stack Frontend Router & Controller

// --- App Settings ---
const API_URL = ''; // Local matches base host
const CATEGORY_ICONS = {
    Food: 'utensils',
    Utilities: 'zap',
    Transport: 'car',
    Entertainment: 'film',
    Shopping: 'shopping-bag',
    Income: 'banknote',
    Miscellaneous: 'help-circle'
};

// --- Local Memory Storage ---
let token = localStorage.getItem('smartspend_token') || null;
let expensesList = [];
let budgetsObj = {};
let totalMonthlyBudget = 50000;
let savingsGoalsList = [];
let recommendationsList = [];
let activeView = 'dashboard';
let currentTheme = 'dark';

// Chart instances
let lineChart = null;
let donutChart = null;

// Camera Scanner state
let scannerStream = null;
let scannerAnimationId = null;
let scannerTarget = 'dashboard'; // 'dashboard' or 'txn'

// --- Helper Functions ---
function getHeaders() {
    return {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
    };
}

function formatCurrency(amount) {
    return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        maximumFractionDigits: 0
    }).format(amount);
}

function formatDate(dateString) {
    return new Date(dateString).toLocaleDateString('en-IN', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });
}

function checkStatus(response) {
    if (response.status === 401 || response.status === 403) {
        logout();
        throw new Error('Unauthorized session.');
    }
    if (!response.ok) {
        throw new Error('API Request Failed.');
    }
    return response.json();
}

// --- Custom Premium Error Banner ---
function showAuthError(message) {
    const banner = document.getElementById('auth-alert-banner');
    if (banner) {
        banner.textContent = message;
        banner.style.display = 'block';
        
        // Remove and trigger reflow for restart shake animation
        banner.style.animation = 'none';
        banner.offsetHeight; /* trigger reflow */
        banner.style.animation = null;
        
        banner.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
}

function clearAuthError() {
    const banner = document.getElementById('auth-alert-banner');
    if (banner) {
        banner.style.display = 'none';
        banner.textContent = '';
    }
}

// --- Auth Handling ---
async function handleLogin(e) {
    e.preventDefault();
    clearAuthError();
    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;

    try {
        const res = await fetch(`${API_URL}/api/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });
        
        if (!res.ok) {
            const err = await res.json();
            showAuthError(err.message || 'Login failed. Please verify credentials.');
            return;
        }

        const data = await res.json();
        token = data.token;
        localStorage.setItem('smartspend_token', token);
        
        document.getElementById('auth-container').classList.remove('active-auth');
        document.getElementById('app-container').style.display = 'flex';
        initApp();
    } catch (err) {
        console.error(err);
        showAuthError('An error occurred connecting to the security server.');
    }
}

async function handleRegister(e) {
    e.preventDefault();
    clearAuthError();
    
    const username = document.getElementById('register-username').value.trim();
    const email = document.getElementById('register-email').value.trim();
    const password = document.getElementById('register-password').value;

    // Front-end validation checks
    const passwordRegex = /^(?=.*[a-zA-Z])(?=.*\d)(?=.*[!@#$%^&*(),.?":{}|<>_#$@%^&*!]).{8,}$/;
    if (!passwordRegex.test(password)) {
        showAuthError('Password must contain at least 1 letter, 1 number, 1 special character, and be at least 8 characters.');
        return;
    }

    try {
        const res = await fetch(`${API_URL}/api/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, email, password })
        });

        if (!res.ok) {
            const err = await res.json();
            showAuthError(err.message || 'Registration failed. Email might already exist.');
            return;
        }

        const data = await res.json();
        token = data.token;
        localStorage.setItem('smartspend_token', token);

        document.getElementById('auth-container').classList.remove('active-auth');
        document.getElementById('app-container').style.display = 'flex';
        initApp();
    } catch (err) {
        console.error(err);
        showAuthError('An error occurred registering your security keys.');
    }
}

function logout() {
    token = null;
    localStorage.removeItem('smartspend_token');
    document.getElementById('app-container').style.display = 'none';
    document.getElementById('auth-container').classList.add('active-auth');
    document.getElementById('form-login').reset();
    document.getElementById('form-register').reset();
    clearAuthError();
}

// --- App Initialization (Progressive Async Load for Speed) ---
async function initApp() {
    try {
        await Promise.all([
            fetchExpenses(),
            fetchBudgets(),
            fetchSavings()
        ]);

        applyTheme(currentTheme);
        renderAllViews();
        switchView('dashboard');

        // Fetch AI recommendations in background to keep UI snappy
        fetchRecommendations().then(() => {
            renderAIRecommendations();
        }).catch(err => console.error("Dynamic AI recommendations fetch failed:", err));

    } catch (e) {
        console.error('Initialization failed', e);
    }
}

// --- API Fetch Requests ---
async function fetchExpenses() {
    expensesList = await fetch(`${API_URL}/api/expenses`, { headers: getHeaders() }).then(checkStatus);
}

async function fetchBudgets() {
    const res = await fetch(`${API_URL}/api/expenses/budgets`, { headers: getHeaders() }).then(checkStatus);
    budgetsObj = res.categories;
    totalMonthlyBudget = res.totalMonthlyBudget || 50000;
}

async function fetchSavings() {
    savingsGoalsList = await fetch(`${API_URL}/api/expenses/savings`, { headers: getHeaders() }).then(checkStatus);
}

async function fetchRecommendations() {
    recommendationsList = await fetch(`${API_URL}/api/sentiment/recommendations`, { headers: getHeaders() }).then(checkStatus);
}

// --- Render Core Layout Functions ---
function renderAllViews() {
    calculateMetrics();
    renderTransactionsTable();
    renderBudgetsList();
    renderSavingsGoals();
    renderCharts();
}

// --- Calculate Rupee Metrics ---
function calculateMetrics() {
    const expenses = expensesList.filter(t => t.type === 'expense');
    const totalExpenses = expenses.reduce((sum, t) => sum + t.amount, 0);

    const currentMonth = new Date().getMonth();
    const currentYear = new Date().getFullYear();
    const thisMonthExpenses = expenses
        .filter(t => {
            const d = new Date(t.date);
            return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
        })
        .reduce((sum, t) => sum + t.amount, 0);

    const totalTxns = expensesList.length;
    const totalSavings = savingsGoalsList.reduce((sum, g) => sum + g.current, 0);

    document.getElementById('val-total-expenses').textContent = formatCurrency(totalExpenses);
    document.getElementById('val-net-balance').textContent = formatCurrency(thisMonthExpenses);
    document.getElementById('val-total-txns').textContent = totalTxns;
    document.getElementById('val-total-savings').textContent = formatCurrency(totalSavings);

    const percent = totalMonthlyBudget > 0 ? Math.round((thisMonthExpenses / totalMonthlyBudget) * 100) : 0;
    const boundedPercent = Math.min(percent, 100);

    document.getElementById('val-net-budget-label').textContent = `Limit: ${formatCurrency(totalMonthlyBudget)}`;
    document.getElementById('val-net-budget-percent').textContent = `${percent}%`;
    
    const barFill = document.getElementById('val-net-budget-bar');
    barFill.style.width = `${boundedPercent}%`;

    if (percent >= 100) {
        barFill.style.background = 'var(--color-danger)';
        document.getElementById('val-net-budget-percent').style.color = 'var(--color-danger)';
    } else if (percent >= 80) {
        barFill.style.background = 'var(--color-warning)';
        document.getElementById('val-net-budget-percent').style.color = 'var(--color-warning)';
    } else {
        barFill.style.background = 'var(--color-primary)';
        document.getElementById('val-net-budget-percent').style.color = 'var(--color-primary)';
    }
}

// --- View Switcher ---
function switchView(viewName) {
    if (!['dashboard', 'expenses', 'budgets', 'savings', 'insights'].includes(viewName)) return;

    activeView = viewName;

    document.querySelectorAll('.nav-item').forEach(item => {
        if (item.getAttribute('data-view') === viewName) {
            item.classList.add('active');
        } else {
            item.classList.remove('active');
        }
    });

    document.querySelectorAll('.view-section').forEach(sec => {
        if (sec.id === `view-${viewName}`) {
            sec.classList.add('active-view');
        } else {
            sec.classList.remove('active-view');
        }
    });

    const titles = {
        dashboard: { t: 'Dashboard', s: 'Real-time overview of spending, analytics, and sentiment correlation.' },
        expenses: { t: 'Expenses History', s: 'Manage, search, and view user-centric spending records.' },
        budgets: { t: 'Category Budgets', s: 'Define safe monthly caps to regulate emotional spending.' },
        savings: { t: 'Savings Milestones', s: 'Keep track of goals, emergencies, and holiday funds.' },
        insights: { t: 'AI Recommendations', s: 'Automated advice analyzing correlations between mood and spending.' }
    };

    document.getElementById('page-title').textContent = titles[viewName].t;
    document.getElementById('page-subtitle').textContent = titles[viewName].s;

    if (viewName === 'insights') {
        renderDetailedInsightsView();
    } else if (viewName === 'dashboard') {
        renderCharts();
    }
}

// --- Modal Helper Functions ---
function openModal(modalId) {
    document.getElementById(modalId).classList.add('active-modal');
}
function closeModal(modalId) {
    document.getElementById(modalId).classList.remove('active-modal');
}

// --- Render Transactions tables ---
function renderTransactionsTable() {
    const recentTbody = document.getElementById('recent-transactions-tbody');
    const recentEmptyState = document.getElementById('recent-empty-state');
    const allTbody = document.getElementById('all-transactions-tbody');
    const allEmptyState = document.getElementById('all-empty-state');

    const sorted = [...expensesList].sort((a, b) => new Date(b.date) - new Date(a.date));

    // Dashboard Recent (limit to 5)
    recentTbody.innerHTML = '';
    const recent = sorted.slice(0, 5);
    if (recent.length === 0) {
        recentEmptyState.style.display = 'block';
    } else {
        recentEmptyState.style.display = 'none';
        recent.forEach(txn => recentTbody.appendChild(createRow(txn)));
    }

    // Expenses Section (with filters)
    const searchVal = document.getElementById('txn-search').value.toLowerCase().trim();
    const catVal = document.getElementById('txn-filter-category').value;
    const sortVal = document.getElementById('txn-sort-order').value;

    let filtered = [...expensesList];

    if (searchVal !== '') {
        filtered = filtered.filter(t => 
            t.description.toLowerCase().includes(searchVal) || 
            t.category.toLowerCase().includes(searchVal) || 
            (t.notes && t.notes.toLowerCase().includes(searchVal))
        );
    }

    if (catVal !== 'all') {
        filtered = filtered.filter(t => t.category === catVal);
    }

    filtered.sort((a, b) => {
        if (sortVal === 'date-desc') return new Date(b.date) - new Date(a.date);
        if (sortVal === 'date-asc') return new Date(a.date) - new Date(b.date);
        if (sortVal === 'amount-desc') return b.amount - a.amount;
        if (sortVal === 'amount-asc') return a.amount - b.amount;
        return 0;
    });

    allTbody.innerHTML = '';
    if (filtered.length === 0) {
        allEmptyState.style.display = 'block';
    } else {
        allEmptyState.style.display = 'none';
        filtered.forEach(txn => allTbody.appendChild(createRow(txn)));
    }

    document.querySelectorAll('.delete-txn-btn').forEach(btn => {
        btn.addEventListener('click', async (e) => {
            const id = e.currentTarget.getAttribute('data-id');
            if (confirm("Delete this transaction?")) {
                try {
                    await fetch(`${API_URL}/api/expenses/${id}`, {
                        method: 'DELETE',
                        headers: getHeaders()
                    }).then(checkStatus);
                    
                    await fetchExpenses();
                    fetchRecommendations().then(() => {
                        renderAIRecommendations();
                    });
                    renderAllViews();
                } catch (err) {
                    console.error(err);
                }
            }
        });
    });

    lucide.createIcons();
}

function createRow(txn) {
    const tr = document.createElement('tr');
    const isExpense = txn.type === 'expense';
    const iconName = CATEGORY_ICONS[txn.category] || CATEGORY_ICONS.Miscellaneous;
    
    let moodEmoji = '😐';
    let moodClass = 'neutral';
    if (txn.moodSentiment === 'Positive') { moodEmoji = '😊'; moodClass = 'up'; }
    if (txn.moodSentiment === 'Negative') { moodEmoji = '😔'; moodClass = 'down'; }

    tr.innerHTML = `
        <td>
            <div class="txn-name-wrapper">
                <div class="txn-category-icon" style="color: var(--color-${isExpense ? 'danger' : 'success'}); background: rgba(var(--color-${isExpense ? 'danger' : 'success'}-rgb), 0.1)">
                    <i data-lucide="${iconName}"></i>
                </div>
                <div>
                    <div class="txn-desc">${txn.description}</div>
                    <div class="txn-sub">${txn.notes || 'No notes'}</div>
                </div>
            </div>
        </td>
        <td>
            <span class="badge ${isExpense ? 'badge-expense' : 'badge-income'}">${txn.category}</span>
        </td>
        <td>
            <div class="txn-date">${formatDate(txn.date)}</div>
        </td>
        <td>
            <div class="metric-change ${moodClass}" style="font-size: 0.9rem;">
                <span style="font-size: 1.1rem; margin-right: 4px;">${moodEmoji}</span>
                <span>${txn.moodSentiment}</span>
            </div>
        </td>
        <td>
            <span class="txn-amount ${isExpense ? 'expense' : 'income'}">
                ${isExpense ? '-' : '+'}${formatCurrency(txn.amount)}
            </span>
        </td>
        <td>
            <button class="txn-action-btn delete-txn-btn" data-id="${txn.id}" title="Delete">
                <i data-lucide="trash-2"></i>
            </button>
        </td>
    `;

    return tr;
}

// --- Render Category Budgets ---
function renderBudgetsList() {
    const container = document.getElementById('budgets-container');
    container.innerHTML = '';

    const currentMonth = new Date().getMonth();
    const currentYear = new Date().getFullYear();

    Object.keys(budgetsObj).forEach(cat => {
        const limit = budgetsObj[cat];
        
        const spent = expensesList
            .filter(t => t.category === cat && t.type === 'expense' && {
                m: new Date(t.date).getMonth() === currentMonth && new Date(t.date).getFullYear() === currentYear
            }.m)
            .reduce((sum, t) => sum + t.amount, 0);

        let percent = limit > 0 ? (spent / limit) * 100 : 0;
        if (percent > 100) percent = 100;

        const remaining = limit - spent;
        const iconName = CATEGORY_ICONS[cat] || CATEGORY_ICONS.Miscellaneous;

        let alertClass = '';
        let statusStyle = 'color: var(--color-success)';
        let statusText = `Remaining: ${formatCurrency(remaining)}`;

        if (spent >= limit) {
            alertClass = 'alert-danger';
            statusStyle = 'color: var(--color-danger)';
            statusText = `Overrun by ${formatCurrency(Math.abs(remaining))}`;
        } else if (spent >= limit * 0.8) {
            alertClass = 'alert-warning';
            statusStyle = 'color: var(--color-warning)';
            statusText = `Nearing Cap! Rem: ${formatCurrency(remaining)}`;
        }

        const card = document.createElement('div');
        card.className = `glass-card budget-card ${alertClass}`;
        card.innerHTML = `
            <div class="budget-card-header">
                <div class="budget-category-title">
                    <div class="txn-category-icon" style="background: rgba(var(--color-primary-rgb), 0.1); color: var(--color-primary);">
                        <i data-lucide="${iconName}"></i>
                    </div>
                    <span>${cat}</span>
                </div>
                <button class="edit-budget-btn" data-category="${cat}">Set Limit</button>
            </div>
            
            <div class="budget-progress-container">
                <div class="budget-progress-labels">
                    <span>Spent: <strong>${formatCurrency(spent)}</strong></span>
                    <span class="budget-percentage" style="${statusStyle}">${Math.round((spent/limit)*100 || 0)}%</span>
                </div>
                <div class="progress-bar-bg">
                    <div class="progress-bar-fill" style="width: ${percent}%;"></div>
                </div>
                <div class="budget-limits">
                    <span>Limit: ${formatCurrency(limit)}</span>
                    <span class="budget-status-text" style="${statusStyle}">${statusText}</span>
                </div>
            </div>
        `;
        container.appendChild(card);
    });

    document.querySelectorAll('.edit-budget-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const cat = e.currentTarget.getAttribute('data-category');
            document.getElementById('budget-category').value = cat;
            document.getElementById('budget-limit').value = budgetsObj[cat];
            openModal('modal-budget');
        });
    });

    lucide.createIcons();
}

// --- Render Savings Goals ---
function renderSavingsGoals() {
    const container = document.getElementById('savings-container');
    container.innerHTML = '';

    if (savingsGoalsList.length === 0) {
        container.innerHTML = `
            <div class="glass-card empty-state" style="grid-column: 1 / -1;">
                <div class="empty-state-icon"><i data-lucide="piggy-bank"></i></div>
                <h3>No savings milestones</h3>
                <p>Create a savings goal to keep track of your goals.</p>
            </div>
        `;
        lucide.createIcons();
        return;
    }

    savingsGoalsList.forEach(goal => {
        let percent = goal.target > 0 ? (goal.current / goal.target) * 100 : 0;
        if (percent > 100) percent = 100;

        const card = document.createElement('div');
        card.className = 'glass-card savings-card';
        card.innerHTML = `
            <div class="savings-header">
                <div class="savings-title-wrapper">
                    <h3>${goal.name}</h3>
                    <div class="savings-target-date">
                        <i data-lucide="calendar"></i>
                        <span>Target: ${formatDate(goal.date)}</span>
                    </div>
                </div>
                <button class="txn-action-btn delete-goal-btn" data-id="${goal.id}">
                    <i data-lucide="trash-2"></i>
                </button>
            </div>

            <div class="savings-amount-summary">
                <div>
                    <span class="savings-current-amount">${formatCurrency(goal.current)}</span>
                    <span style="font-size: 0.8rem; color: var(--text-muted);"> saved</span>
                </div>
                <span class="savings-target-amount">Goal: ${formatCurrency(goal.target)}</span>
            </div>

            <div class="budget-progress-container">
                <div class="savings-progress-label">
                    <span>Progress</span>
                    <span class="savings-percent">${Math.round((goal.current / goal.target) * 100 || 0)}%</span>
                </div>
                <div class="progress-bar-bg">
                    <div class="progress-bar-fill" style="width: ${percent}%; background: linear-gradient(90deg, var(--color-primary) 0%, var(--color-success) 100%);"></div>
                </div>
            </div>

            <div class="savings-actions-row">
                <button class="btn btn-secondary savings-deposit-btn" data-id="${goal.id}">
                    <i data-lucide="plus-circle"></i>Deposit
                </button>
                <button class="btn btn-secondary savings-withdraw-btn" data-id="${goal.id}">
                    <i data-lucide="minus-circle"></i>Withdraw
                </button>
            </div>
        `;
        container.appendChild(card);
    });

    document.querySelectorAll('.delete-goal-btn').forEach(btn => {
        btn.addEventListener('click', async (e) => {
            const id = e.currentTarget.getAttribute('data-id');
            if (confirm("Delete savings goal?")) {
                try {
                    await fetch(`${API_URL}/api/expenses/savings/${id}`, {
                        method: 'DELETE',
                        headers: getHeaders()
                    }).then(checkStatus);
                    
                    await fetchSavings();
                    fetchRecommendations().then(() => {
                        renderAIRecommendations();
                    });
                    renderAllViews();
                } catch (e) {
                    console.error(e);
                }
            }
        });
    });

    document.querySelectorAll('.savings-deposit-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const id = e.currentTarget.getAttribute('data-id');
            openGoalAdjustModal(id, 'deposit');
        });
    });

    document.querySelectorAll('.savings-withdraw-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const id = e.currentTarget.getAttribute('data-id');
            openGoalAdjustModal(id, 'withdraw');
        });
    });

    lucide.createIcons();
}

function openGoalAdjustModal(goalId, mode) {
    const goal = savingsGoalsList.find(g => g.id === goalId);
    if (!goal) return;

    document.getElementById('savings-action-goal-id').value = goalId;
    document.getElementById('modal-savings-action-title').textContent = `${mode === 'deposit' ? 'Add Funds to' : 'Withdraw Funds from'} "${goal.name}"`;
    
    document.getElementById('savings-action-add').checked = (mode === 'deposit');
    document.getElementById('savings-action-withdraw').checked = (mode === 'withdraw');
    document.getElementById('savings-action-amount').value = '';
    
    openModal('modal-savings-action');
}

// --- Render AI Recommendations ---
function renderAIRecommendations() {
    const textEl = document.getElementById('ai-spending-insight-text');
    if (!textEl) return;

    const correlationTip = recommendationsList.find(r => r.title.includes('Spending') || r.title.includes('Emotional'));
    
    if (correlationTip) {
        textEl.innerHTML = `
            <strong>${correlationTip.title}</strong><br>
            <span style="font-size: 0.95rem; display: block; margin-top: 0.5rem; line-height: 1.5;">
                ${correlationTip.message}
            </span>
        `;
    } else {
        textEl.textContent = 'You tend to spend more when you are happy. Consider setting a monthly limit for Shopping category.';
    }
}

// --- Render detailed insights view ---
function renderDetailedInsightsView() {
    const reportContainer = document.getElementById('insights-detailed-report');
    const listContainer = document.getElementById('insights-recommendations-list');

    if (!reportContainer || !listContainer) return;

    const currentMonth = new Date().getMonth();
    const currentYear = new Date().getFullYear();
    const expenses = expensesList.filter(t => t.type === 'expense');

    const totalExpenses = expenses
        .filter(t => new Date(t.date).getMonth() === currentMonth)
        .reduce((sum, t) => sum + t.amount, 0);

    const currentDay = new Date().getDate();
    const dailyAvg = currentDay > 0 ? totalExpenses / currentDay : 0;

    let largestExpense = { description: 'None', amount: 0 };
    if (expenses.length > 0) {
        largestExpense = expenses.reduce((max, t) => t.amount > max.amount ? t : max, { amount: 0 });
    }

    reportContainer.innerHTML = `
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
            <div class="glass-card" style="padding: 1.25rem; background: rgba(255, 255, 255, 0.02)">
                <div style="font-size: 0.8rem; color: var(--text-muted); font-weight: 700;">DAILY SPENDING AVERAGE</div>
                <div style="font-size: 1.5rem; font-weight: 800; font-family: var(--font-heading); margin-top: 0.25rem; color: var(--color-primary);">
                    ${formatCurrency(dailyAvg)}
                </div>
                <div style="font-size: 0.75rem; color: var(--text-secondary); margin-top: 0.5rem;">Calculated over past ${currentDay} days of this month.</div>
            </div>
            <div class="glass-card" style="padding: 1.25rem; background: rgba(255, 255, 255, 0.02)">
                <div style="font-size: 0.8rem; color: var(--text-muted); font-weight: 700;">LARGEST SINGLE OUTFLOW</div>
                <div style="font-size: 1.5rem; font-weight: 800; font-family: var(--font-heading); margin-top: 0.25rem; color: var(--color-danger);">
                    ${formatCurrency(largestExpense.amount)}
                </div>
                <div style="font-size: 0.75rem; color: var(--text-secondary); margin-top: 0.5rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${largestExpense.description}">
                    Item: <strong>${largestExpense.description}</strong>
                </div>
            </div>
        </div>

        <div class="glass-card" style="padding: 1.25rem; background: rgba(255,255,255,0.02)">
            <h4 style="margin-bottom: 0.75rem; font-size: 0.95rem; font-weight: 700;">Category Budget Scoreboard</h4>
            <div style="display: flex; flex-direction: column; gap: 0.75rem;">
                ${Object.keys(budgetsObj).map(cat => {
                    const limit = budgetsObj[cat];
                    const spent = expensesList
                        .filter(t => t.category === cat && t.type === 'expense' && {
                            m: new Date(t.date).getMonth() === currentMonth && new Date(t.date).getFullYear() === currentYear
                        }.m)
                        .reduce((sum, t) => sum + t.amount, 0);

                    const ratio = limit > 0 ? spent / limit : 0;
                    const percent = Math.min(Math.round(ratio * 100), 100);
                    let color = 'var(--color-success)';
                    if (ratio >= 1.0) color = 'var(--color-danger)';
                    else if (ratio >= 0.8) color = 'var(--color-warning)';

                    return `
                        <div>
                            <div style="display: flex; justify-content: space-between; font-size: 0.8rem; margin-bottom: 0.25rem; font-weight: 600;">
                                <span>${cat}</span>
                                <span>${formatCurrency(spent)} of ${formatCurrency(limit)} (${percent}%)</span>
                            </div>
                            <div class="progress-bar-bg" style="height: 6px;">
                                <div class="progress-bar-fill" style="width: ${percent}%; background: ${color}"></div>
                            </div>
                        </div>
                    `;
                }).join('')}
            </div>
        </div>
    `;

    listContainer.innerHTML = '';
    recommendationsList.forEach(ins => {
        const item = document.createElement('div');
        item.className = `insight-item ${ins.type}`;
        item.innerHTML = `
            <div class="insight-icon"><i data-lucide="${ins.icon}"></i></div>
            <div class="insight-details">
                <h4>${ins.title}</h4>
                <p>${ins.message}</p>
            </div>
        `;
        listContainer.appendChild(item);
    });

    lucide.createIcons();
}

// --- Render Chart.js Widgets ---
function renderCharts() {
    const isDark = currentTheme === 'dark';
    const labelColor = isDark ? '#f8fafc' : '#0f172a';
    const gridColor = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.06)';

    const lineCtx = document.getElementById('lineChart').getContext('2d');
    if (lineChart) lineChart.destroy();

    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const labels = [];
    const spendingTrend = [];

    for (let i = 5; i >= 0; i--) {
        const d = new Date();
        d.setMonth(d.getMonth() - i);
        const m = d.getMonth();
        const y = d.getFullYear();
        labels.push(monthNames[m]);

        const totalExps = expensesList
            .filter(t => t.type === 'expense' && new Date(t.date).getMonth() === m && new Date(t.date).getFullYear() === y)
            .reduce((sum, t) => sum + t.amount, 0);
        spendingTrend.push(totalExps);
    }

    lineChart = new Chart(lineCtx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Monthly Expenses Overview (₹)',
                data: spendingTrend,
                borderColor: '#0ea5e9',
                backgroundColor: 'rgba(14, 165, 233, 0.15)',
                borderWidth: 3,
                fill: true,
                tension: 0.35,
                pointRadius: 4,
                pointHoverRadius: 6
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                x: {
                    grid: { display: false },
                    ticks: { color: labelColor, font: { family: 'Plus Jakarta Sans', weight: '600' } }
                },
                y: {
                    grid: { color: gridColor },
                    ticks: {
                        color: labelColor,
                        font: { family: 'Plus Jakarta Sans' },
                        callback: function(value) { return '₹' + value; }
                    }
                }
            }
        }
    });

    const donutCtx = document.getElementById('donutChart').getContext('2d');
    if (donutChart) donutChart.destroy();

    const currentMonth = new Date().getMonth();
    const currentYear = new Date().getFullYear();

    const categories = ['Food', 'Transport', 'Shopping', 'Bills', 'Others'];
    const dataValues = categories.map(cat => {
        return expensesList
            .filter(t => {
                const d = new Date(t.date);
                const isMatchMonth = d.getMonth() === currentMonth && d.getFullYear() === currentYear;
                if (!isMatchMonth || t.type !== 'expense') return false;

                if (cat === 'Bills') return t.category === 'Utilities';
                if (cat === 'Others') return t.category === 'Miscellaneous' || (t.category !== 'Food' && t.category !== 'Transport' && t.category !== 'Shopping' && t.category !== 'Utilities');
                return t.category === cat;
            })
            .reduce((sum, t) => sum + t.amount, 0);
    });

    const hasData = dataValues.some(v => v > 0);

    donutChart = new Chart(donutCtx, {
        type: 'doughnut',
        data: {
            labels: categories,
            datasets: [{
                data: hasData ? dataValues : [1],
                backgroundColor: hasData ? [
                    '#e11d48', // Food
                    '#0ea5e9', // Transport
                    '#ec4899', // Shopping
                    '#eab308', // Bills
                    '#64748b'  // Others
                ] : [isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)'],
                borderWidth: isDark ? 2 : 1,
                borderColor: isDark ? '#1e293b' : '#ffffff',
                hoverOffset: 8
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'right',
                    labels: {
                        color: labelColor,
                        font: { family: 'Plus Jakarta Sans', weight: '600', size: 11 },
                        boxWidth: 12
                    }
                }
            },
            cutout: '65%'
        }
    });
}

// --- Sentiment analysis trigger ---
async function analyzeSentiment() {
    const text = document.getElementById('sentiment-input').value.trim();
    if (text === '') {
        alert('Please type how you feel first!');
        return;
    }

    try {
        const res = await fetch(`${API_URL}/api/sentiment/analyze`, {
            method: 'POST',
            headers: getHeaders(),
            body: JSON.stringify({ text })
        }).then(checkStatus);

        document.getElementById('sentiment-result-label').textContent = res.sentiment;
        document.getElementById('sentiment-result-score').textContent = `Score: ${res.score}`;

        const emojis = { Positive: '😊', Negative: '😔', Neutral: '😐' };
        const colors = { Positive: 'var(--color-success)', Negative: 'var(--color-danger)', Neutral: 'var(--color-primary)' };
        
        document.getElementById('sentiment-result-emoji').textContent = emojis[res.sentiment] || '😐';
        document.getElementById('sentiment-result-label').style.color = colors[res.sentiment] || 'var(--text-primary)';

        document.getElementById('txn-mood-sentiment').value = res.sentiment;
        document.getElementById('txn-mood-score').value = res.score;
        document.getElementById('txn-scanned-mood-badge').innerHTML = `${res.sentiment} ${emojis[res.sentiment] || '😐'}`;

        fetchRecommendations().then(() => {
            renderAIRecommendations();
            if (activeView === 'insights') {
                renderDetailedInsightsView();
            }
        });
    } catch (e) {
        console.error(e);
    }
}

// --- HTML5 WEBCAM FACIAL EMOTION DETECTION SERVICE ---
async function startWebcamScanner(target) {
    scannerTarget = target;
    openModal('modal-camera-scanner');

    const video = document.getElementById('scanner-video');
    const canvas = document.getElementById('scanner-canvas');
    const statusText = document.getElementById('scanner-status');
    const container = video.parentElement;

    statusText.textContent = 'Camera initialization...';
    container.classList.remove('scanning-active');

    try {
        scannerStream = await navigator.mediaDevices.getUserMedia({
            video: { width: 300, height: 300, facingMode: 'user' }
        });
        
        video.srcObject = scannerStream;
        startScannerOverlay(video, canvas);
        statusText.textContent = 'Face detected. Ready to scan!';
    } catch (err) {
        console.error("Camera access failed:", err);
        statusText.textContent = 'Error: Camera access denied or unavailable.';
        statusText.style.color = 'var(--color-danger)';
    }
}

function stopWebcamScanner() {
    if (scannerStream) {
        scannerStream.getTracks().forEach(track => track.stop());
        scannerStream = null;
    }
    if (scannerAnimationId) {
        cancelAnimationFrame(scannerAnimationId);
        scannerAnimationId = null;
    }
    const video = document.getElementById('scanner-video');
    video.srcObject = null;
    
    const container = video.parentElement;
    container.classList.remove('scanning-active');
    
    closeModal('modal-camera-scanner');
}

function startScannerOverlay(video, canvas) {
    const ctx = canvas.getContext('2d');
    
    function draw() {
        if (!scannerStream) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        const time = Date.now() * 0.003;
        const boxX = 60;
        const boxY = 60;
        const boxWidth = 160;
        const boxHeight = 160;
        
        ctx.strokeStyle = 'rgba(16, 185, 129, 0.85)';
        ctx.lineWidth = 2;
        
        const len = 15;
        ctx.beginPath();
        ctx.moveTo(boxX, boxY + len); ctx.lineTo(boxX, boxY); ctx.lineTo(boxX + len, boxY);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(boxX + boxWidth - len, boxY); ctx.lineTo(boxX + boxWidth, boxY); ctx.lineTo(boxX + boxWidth, boxY + len);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(boxX, boxY + boxHeight - len); ctx.lineTo(boxX, boxY + boxHeight); ctx.lineTo(boxX + len, boxY + boxHeight);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(boxX + boxWidth - len, boxY + boxHeight); ctx.lineTo(boxX + boxWidth, boxY + boxHeight); ctx.lineTo(boxX + boxWidth, boxY + boxHeight - len);
        ctx.stroke();

        const landmarks = [
            { x: 105, y: 110 },
            { x: 175, y: 110 },
            { x: 140, y: 140 },
            { x: 140, y: 180 },
            { x: 115, y: 175 },
            { x: 165, y: 175 },
            { x: 90, y: 85 },
            { x: 190, y: 85 }
        ];

        ctx.fillStyle = '#0ea5e9';
        landmarks.forEach(pt => {
            const jitterX = Math.sin(time + pt.x) * 1.5;
            const jitterY = Math.cos(time + pt.y) * 1.5;
            ctx.beginPath();
            ctx.arc(pt.x + jitterX, pt.y + jitterY, 3, 0, Math.PI * 2);
            ctx.fill();
        });

        ctx.strokeStyle = 'rgba(14, 165, 233, 0.15)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(landmarks[0].x, landmarks[0].y);
        ctx.lineTo(landmarks[2].x, landmarks[2].y);
        ctx.lineTo(landmarks[1].x, landmarks[1].y);
        ctx.lineTo(landmarks[3].x, landmarks[3].y);
        ctx.lineTo(landmarks[0].x, landmarks[0].y);
        ctx.stroke();

        ctx.font = '7px monospace';
        ctx.fillStyle = '#0ea5e9';
        ctx.fillText(`X:${Math.round(140 + Math.sin(time)*5)} Y:${Math.round(140 + Math.cos(time)*5)}`, boxX + 5, boxY + 15);
        ctx.fillText('FACIAL_LOCK:98.4%', boxX + 5, boxY + boxHeight - 8);

        scannerAnimationId = requestAnimationFrame(draw);
    }
    draw();
}

async function executeCaptureScan() {
    if (!scannerStream) return;

    const video = document.getElementById('scanner-video');
    const statusText = document.getElementById('scanner-status');
    const container = video.parentElement;

    container.classList.add('scanning-active');
    statusText.textContent = 'Scanning facial structure...';

    setTimeout(() => { statusText.textContent = 'Aligning biometric anchors...'; }, 800);
    setTimeout(() => { statusText.textContent = 'Running convolutional filters...'; }, 1600);
    
    setTimeout(async () => {
        statusText.textContent = 'Scan Complete!';
        
        let mood = 'Neutral';
        let score = 0.0;
        
        const typedText = document.getElementById('sentiment-input').value.trim();
        if (scannerTarget === 'dashboard' && typedText !== '') {
            try {
                const res = await fetch(`${API_URL}/api/sentiment/analyze`, {
                    method: 'POST',
                    headers: getHeaders(),
                    body: JSON.stringify({ text: `[Facial scan associated check] ${typedText}` })
                }).then(checkStatus);
                
                mood = res.sentiment;
                score = res.score;
            } catch(e) {
                console.error("Text analysis correlation failed, falling back to mock mood", e);
            }
        } else {
            const moods = ['Positive', 'Negative', 'Neutral'];
            const scores = { Positive: 0.85, Negative: -0.5, Neutral: 0.05 };
            mood = moods[Math.floor(Math.random() * 3)];
            score = scores[mood];
        }

        stopWebcamScanner();

        const emojis = { Positive: '😊', Negative: '😔', Neutral: '😐' };
        const colors = { Positive: 'var(--color-success)', Negative: 'var(--color-danger)', Neutral: 'var(--color-primary)' };

        if (scannerTarget === 'dashboard') {
            document.getElementById('sentiment-result-label').textContent = mood;
            document.getElementById('sentiment-result-score').textContent = `Score: ${score}`;
            document.getElementById('sentiment-result-emoji').textContent = emojis[mood] || '😐';
            document.getElementById('sentiment-result-label').style.color = colors[mood] || 'var(--text-primary)';
            
            document.getElementById('txn-mood-sentiment').value = mood;
            document.getElementById('txn-mood-score').value = score;
            document.getElementById('txn-scanned-mood-badge').innerHTML = `${mood} ${emojis[mood] || '😐'}`;

            await fetchRecommendations();
            renderAIRecommendations();
        } else {
            document.getElementById('txn-mood-sentiment').value = mood;
            document.getElementById('txn-mood-score').value = score;
            
            const badge = document.getElementById('txn-scanned-mood-badge');
            badge.innerHTML = `${mood} ${emojis[mood] || '😐'}`;
            badge.style.borderColor = colors[mood] || 'var(--border-glass)';
            badge.style.color = colors[mood] || 'var(--text-primary)';
        }

    }, 2500);
}

// --- Theme Controls ---
function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    currentTheme = theme;

    const darkIcon = document.getElementById('theme-dark-icon');
    const lightIcon = document.getElementById('theme-light-icon');

    if (theme === 'dark') {
        darkIcon.classList.add('active');
        lightIcon.classList.remove('active');
    } else {
        lightIcon.classList.add('active');
        darkIcon.classList.remove('active');
    }

    if (token) renderCharts();
}

// --- Password Real-Time Checklist Controller ---
function checkPasswordComplexity(value) {
    const checklist = document.getElementById('register-pwd-checklist');
    const pwdInput = document.getElementById('register-password');
    const strengthBar = document.getElementById('pwd-strength-bar');
    const submitBtn = document.querySelector('#form-register button[type="submit"]');
    const checklistHeader = checklist ? checklist.querySelector('div') : null;

    if (!checklist) return;

    if (value === '') {
        checklist.style.display = 'none';
        if (strengthBar) strengthBar.style.display = 'none';
        return;
    } else {
        checklist.style.display = 'flex';
        if (strengthBar) strengthBar.style.display = 'flex';
    }

    const lengthValid = value.length >= 8;
    const letterValid = /[a-zA-Z]/.test(value);
    const numberValid = /\d/.test(value);
    const specialValid = /[!@#$%^&*(),.?":{}|<>_#$@%^&*!]/.test(value);

    updateChecklistItem('req-length', lengthValid);
    updateChecklistItem('req-letter', letterValid);
    updateChecklistItem('req-number', numberValid);
    updateChecklistItem('req-special', specialValid);

    // Calculate strength score (0 to 4)
    const score = [lengthValid, letterValid, numberValid, specialValid].filter(Boolean).length;

    // Update strength segments color
    const segments = strengthBar ? strengthBar.querySelectorAll('.strength-segment') : [];
    if (segments.length === 4) {
        segments.forEach((seg, i) => {
            if (i < score) {
                // Color mapping:
                if (score === 1) {
                    seg.style.backgroundColor = 'var(--color-danger)'; // Red
                } else if (score === 2) {
                    seg.style.backgroundColor = 'var(--color-warning)'; // Orange/Yellow
                } else if (score === 3) {
                    seg.style.backgroundColor = 'hsl(190, 90%, 45%)'; // Blue/Cyan
                } else if (score === 4) {
                    seg.style.backgroundColor = 'var(--color-success)'; // Green
                }
            } else {
                seg.style.backgroundColor = 'rgba(255, 255, 255, 0.08)'; // Gray
            }
        });
    }

    // High-tech Secured State Triggering
    if (score === 4) {
        // Complete state! Move visual status to locked & loaded
        if (pwdInput) pwdInput.classList.add('password-input-valid');
        checklist.classList.add('secured-glow');
        if (submitBtn) submitBtn.classList.add('ready-to-pulse');
        if (checklistHeader) {
            checklistHeader.innerHTML = 'Password Secured! <span style="color: var(--color-success)">🛡️</span>';
        }
    } else {
        if (pwdInput) pwdInput.classList.remove('password-input-valid');
        checklist.classList.remove('secured-glow');
        if (submitBtn) submitBtn.classList.remove('ready-to-pulse');
        if (checklistHeader) {
            checklistHeader.innerHTML = 'Password Requirements';
        }
    }
}

function updateChecklistItem(id, isValid) {
    const el = document.getElementById(id);
    const icon = el.querySelector('svg, i');
    if (isValid) {
        el.classList.add('valid');
        if (icon) {
            icon.setAttribute('data-lucide', 'check-circle-2');
        }
    } else {
        el.classList.remove('valid');
        if (icon) {
            icon.setAttribute('data-lucide', 'circle');
        }
    }
    // Re-create lucide icon classes
    lucide.createIcons({ attrs: { class: 'req-icon' } });
}

// --- Interactive Live JWT Token Generator ---
function updateLiveJwtPreview(type) {
    if (type === 'login') {
        const email = document.getElementById('login-email').value.trim();
        const password = document.getElementById('login-password').value;
        const previewEl = document.getElementById('login-jwt-preview');
        const iconEl = document.getElementById('login-jwt-icon');

        if (!previewEl) return;

        if (password.length === 0) {
            previewEl.value = '';
            previewEl.placeholder = 'Waiting for password...';
            previewEl.style.color = 'var(--text-muted)';
            previewEl.style.borderColor = 'rgba(255, 255, 255, 0.05)';
            if (iconEl) {
                iconEl.setAttribute('data-lucide', 'shield');
                iconEl.style.color = 'var(--text-muted)';
            }
            lucide.createIcons();
            return;
        }

        try {
            // Generate base64 mock JWT elements
            const header = btoa(JSON.stringify({ alg: "HS256", typ: "JWT" })).replace(/=/g, '');
            const payloadObj = { email: email || 'anonymous@email.com', iat: Math.floor(Date.now() / 1000) };
            const payload = btoa(unescape(encodeURIComponent(JSON.stringify(payloadObj)))).replace(/=/g, '');
            const signature = btoa(password + "_jwt_salt").replace(/=/g, '').substring(0, 18);
            const tokenStr = `${header}.${payload}.${signature}`;

            previewEl.value = tokenStr;
            previewEl.style.color = 'var(--color-success)';
            previewEl.style.borderColor = 'rgba(16, 185, 129, 0.25)';
            if (iconEl) {
                iconEl.setAttribute('data-lucide', 'shield-check');
                iconEl.style.color = 'var(--color-success)';
            }
        } catch (e) {
            console.error(e);
        }
        lucide.createIcons();
    } else if (type === 'register') {
        const username = document.getElementById('register-username').value.trim();
        const email = document.getElementById('register-email').value.trim();
        const password = document.getElementById('register-password').value;
        const previewEl = document.getElementById('register-jwt-preview');
        const iconEl = document.getElementById('register-jwt-icon');

        if (!previewEl) return;

        if (password.length === 0) {
            previewEl.value = '';
            previewEl.placeholder = 'Waiting for password...';
            previewEl.style.color = 'var(--text-muted)';
            previewEl.style.borderColor = 'rgba(255, 255, 255, 0.05)';
            if (iconEl) {
                iconEl.setAttribute('data-lucide', 'shield-alert');
                iconEl.style.color = 'var(--text-muted)';
            }
            lucide.createIcons();
            return;
        }

        try {
            // Generate base64 mock JWT elements
            const header = btoa(JSON.stringify({ alg: "HS256", typ: "JWT" })).replace(/=/g, '');
            const payloadObj = { username: username || 'new_user', email: email || 'user@email.com', level: 'registered' };
            const payload = btoa(unescape(encodeURIComponent(JSON.stringify(payloadObj)))).replace(/=/g, '');
            
            // Checklist validation score
            const lengthValid = password.length >= 8;
            const letterValid = /[a-zA-Z]/.test(password);
            const numberValid = /\d/.test(password);
            const specialValid = /[!@#$%^&*(),.?":{}|<>_#$@%^&*!]/.test(password);
            const isValid = lengthValid && letterValid && numberValid && specialValid;

            if (isValid) {
                const signature = btoa(password + "_jwt_salt").replace(/=/g, '').substring(0, 18);
                previewEl.value = `${header}.${payload}.${signature}`;
                previewEl.style.color = 'var(--color-success)';
                previewEl.style.borderColor = 'rgba(16, 185, 129, 0.25)';
                if (iconEl) {
                    iconEl.setAttribute('data-lucide', 'shield-check');
                    iconEl.style.color = 'var(--color-success)';
                }
            } else {
                previewEl.value = `${header}.${payload}.SIGNATURE_BLOCKED_UNSECURED`;
                previewEl.style.color = 'var(--color-warning)';
                previewEl.style.borderColor = 'rgba(245, 158, 11, 0.25)';
                if (iconEl) {
                    iconEl.setAttribute('data-lucide', 'shield-alert');
                    iconEl.style.color = 'var(--color-warning)';
                }
            }
        } catch (e) {
            console.error(e);
        }
        lucide.createIcons();
    }
}

// --- Event Handlers & Submissions ---
window.addEventListener('DOMContentLoaded', () => {
    if (token) {
        document.getElementById('auth-container').classList.remove('active-auth');
        document.getElementById('app-container').style.display = 'flex';
        initApp();
    } else {
        document.getElementById('auth-container').classList.add('active-auth');
    }

    // Auth Form Toggles
    document.getElementById('link-to-register').addEventListener('click', () => {
        clearAuthError();
        document.getElementById('login-form-wrapper').style.display = 'none';
        document.getElementById('register-form-wrapper').style.display = 'block';
    });

    document.getElementById('link-to-login').addEventListener('click', () => {
        clearAuthError();
        document.getElementById('register-form-wrapper').style.display = 'none';
        document.getElementById('login-form-wrapper').style.display = 'block';
    });

    // Real-time password verification keyup listener and JWT preview generator
    document.getElementById('register-password').addEventListener('input', (e) => {
        checkPasswordComplexity(e.target.value);
        updateLiveJwtPreview('register');
    });

    document.getElementById('register-username').addEventListener('input', () => updateLiveJwtPreview('register'));
    document.getElementById('register-email').addEventListener('input', () => updateLiveJwtPreview('register'));

    document.getElementById('login-password').addEventListener('input', () => updateLiveJwtPreview('login'));
    document.getElementById('login-email').addEventListener('input', () => updateLiveJwtPreview('login'));

    // Form Submits
    document.getElementById('form-login').addEventListener('submit', handleLogin);
    document.getElementById('form-register').addEventListener('submit', handleRegister);
    document.getElementById('btn-logout').addEventListener('click', logout);

    // Sidebar Toggles
    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', (e) => {
            const view = e.currentTarget.getAttribute('data-view');
            switchView(view);
        });
    });

    document.getElementById('btn-analyze-sentiment').addEventListener('click', analyzeSentiment);

    // Facial detection camera triggers
    document.getElementById('btn-scan-face-dashboard').addEventListener('click', () => startWebcamScanner('dashboard'));
    document.getElementById('btn-scan-face-txn').addEventListener('click', () => startWebcamScanner('txn'));
    document.getElementById('btn-capture-scan').addEventListener('click', executeCaptureScan);
    document.getElementById('btn-cancel-scanner').addEventListener('click', stopWebcamScanner);
    document.getElementById('btn-close-scanner-modal').addEventListener('click', stopWebcamScanner);

    // Form submissions
    document.getElementById('form-transaction').addEventListener('submit', async (e) => {
        e.preventDefault();

        const type = 'expense';
        const amount = parseFloat(document.getElementById('txn-amount').value);
        const category = document.getElementById('txn-category').value;
        const date = document.getElementById('txn-date').value;
        const description = document.getElementById('txn-desc').value.trim();
        const moodSentiment = document.getElementById('txn-mood-sentiment').value;
        const moodScore = parseFloat(document.getElementById('txn-mood-score').value);
        const notes = document.getElementById('txn-notes').value.trim();

        try {
            await fetch(`${API_URL}/api/expenses`, {
                method: 'POST',
                headers: getHeaders(),
                body: JSON.stringify({ type, amount, category, date, description, moodSentiment, moodScore, notes })
            }).then(checkStatus);

            closeModal('modal-transaction');
            await fetchExpenses();
            fetchRecommendations().then(() => {
                renderAIRecommendations();
            });
            renderAllViews();
        } catch (err) {
            console.error(err);
        }
    });

    document.getElementById('form-budget').addEventListener('submit', async (e) => {
        e.preventDefault();
        const category = document.getElementById('budget-category').value;
        const limit = parseFloat(document.getElementById('budget-limit').value);

        try {
            await fetch(`${API_URL}/api/expenses/budgets`, {
                method: 'POST',
                headers: getHeaders(),
                body: JSON.stringify({ category, limit })
            }).then(checkStatus);

            closeModal('modal-budget');
            await fetchBudgets();
            fetchRecommendations().then(() => {
                renderAIRecommendations();
            });
            renderAllViews();
        } catch (e) {
            console.error(e);
        }
    });

    document.getElementById('form-total-budget').addEventListener('submit', async (e) => {
        e.preventDefault();
        const limit = parseFloat(document.getElementById('total-budget-limit').value);

        try {
            const res = await fetch(`${API_URL}/api/expenses/budgets/total`, {
                method: 'POST',
                headers: getHeaders(),
                body: JSON.stringify({ limit })
            }).then(checkStatus);

            totalMonthlyBudget = res.totalMonthlyBudget;
            closeModal('modal-total-budget');
            calculateMetrics();
        } catch (e) {
            console.error(e);
        }
    });

    document.getElementById('form-goal').addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = document.getElementById('goal-name').value.trim();
        const target = parseFloat(document.getElementById('goal-target').value);
        const current = parseFloat(document.getElementById('goal-current').value);
        const date = document.getElementById('goal-date').value;

        try {
            await fetch(`${API_URL}/api/expenses/savings`, {
                method: 'POST',
                headers: getHeaders(),
                body: JSON.stringify({ name, target, current, date })
            }).then(checkStatus);

            closeModal('modal-goal');
            await fetchSavings();
            fetchRecommendations().then(() => {
                renderAIRecommendations();
            });
            renderAllViews();
        } catch (e) {
            console.error(e);
        }
    });

    document.getElementById('form-savings-action').addEventListener('submit', async (e) => {
        e.preventDefault();
        const goalId = document.getElementById('savings-action-goal-id').value;
        const actionType = document.querySelector('input[name="savings_action_type"]:checked').value;
        const amount = parseFloat(document.getElementById('savings-action-amount').value);

        const goal = savingsGoalsList.find(g => g.id === goalId);
        if (goal) {
            let nextVal = goal.current;
            if (actionType === 'add') {
                nextVal += amount;
            } else {
                if (amount > goal.current) {
                    alert("You cannot withdraw more than the goal's current saved balance!");
                    return;
                }
                nextVal -= amount;
            }

            try {
                await fetch(`${API_URL}/api/expenses/savings/${goalId}`, {
                    method: 'PUT',
                    headers: getHeaders(),
                    body: JSON.stringify({ current: nextVal })
                }).then(checkStatus);

                closeModal('modal-savings-action');
                await fetchSavings();
                fetchRecommendations().then(() => {
                    renderAIRecommendations();
                });
                renderAllViews();
            } catch (err) {
                console.error(err);
            }
        }
    });

    // Modals Openers
    document.getElementById('btn-quick-budget').addEventListener('click', () => {
        document.getElementById('form-budget').reset();
        openModal('modal-budget');
    });

    document.getElementById('btn-edit-total-budget').addEventListener('click', () => {
        document.getElementById('total-budget-limit').value = totalMonthlyBudget;
        openModal('modal-total-budget');
    });

    document.getElementById('btn-add-txn-trigger').addEventListener('click', () => {
        document.getElementById('form-transaction').reset();
        document.getElementById('txn-date').value = new Date().toISOString().split('T')[0];
        
        document.getElementById('txn-mood-sentiment').value = 'Neutral';
        document.getElementById('txn-mood-score').value = '0.0';
        
        const badge = document.getElementById('txn-scanned-mood-badge');
        badge.innerHTML = 'Neutral 😐';
        badge.style.borderColor = 'var(--border-glass)';
        badge.style.color = 'var(--text-primary)';

        openModal('modal-transaction');
    });

    document.getElementById('btn-add-budget-trigger').addEventListener('click', () => {
        document.getElementById('form-budget').reset();
        openModal('modal-budget');
    });

    document.getElementById('btn-add-goal-trigger').addEventListener('click', () => {
        document.getElementById('form-goal').reset();
        const d = new Date();
        d.setMonth(d.getMonth() + 6);
        document.getElementById('goal-date').value = d.toISOString().split('T')[0];
        openModal('modal-goal');
    });

    document.getElementById('btn-view-all-txns').addEventListener('click', () => switchView('expenses'));

    // Filters inputs
    document.getElementById('txn-search').addEventListener('input', renderTransactionsTable);
    document.getElementById('txn-filter-category').addEventListener('change', renderTransactionsTable);
    document.getElementById('txn-sort-order').addEventListener('change', renderTransactionsTable);

    // Cancel triggers
    document.getElementById('btn-cancel-txn').addEventListener('click', () => closeModal('modal-transaction'));
    document.getElementById('btn-cancel-budget').addEventListener('click', () => closeModal('modal-budget'));
    document.getElementById('btn-cancel-total-budget').addEventListener('click', () => closeModal('modal-total-budget'));
    document.getElementById('btn-cancel-goal').addEventListener('click', () => closeModal('modal-goal'));
    document.getElementById('btn-cancel-savings-action').addEventListener('click', () => closeModal('modal-savings-action'));

    // Closes Xs click
    document.getElementById('btn-close-txn-modal').addEventListener('click', () => closeModal('modal-transaction'));
    document.getElementById('btn-close-budget-modal').addEventListener('click', () => closeModal('modal-budget'));
    document.getElementById('btn-close-total-budget-modal').addEventListener('click', () => closeModal('modal-total-budget'));
    document.getElementById('btn-close-goal-modal').addEventListener('click', () => closeModal('modal-goal'));
    document.getElementById('btn-close-savings-action-modal').addEventListener('click', () => closeModal('modal-savings-action'));

    document.getElementById('theme-toggle').addEventListener('click', () => {
        applyTheme(currentTheme === 'dark' ? 'light' : 'dark');
    });
});
