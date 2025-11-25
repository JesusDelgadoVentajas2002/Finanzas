const searchBtn = document.getElementById('searchBtn');
const tickerInput = document.getElementById('tickerInput');
const dashboard = document.getElementById('dashboard');
const loading = document.getElementById('loading');
const errorDiv = document.getElementById('error');
const errorMessage = document.getElementById('errorMessage');
const autocompleteDropdown = document.getElementById('autocompleteDropdown');

let stockChart = null;
let debounceTimer;

searchBtn.addEventListener('click', handleSearch);
tickerInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        autocompleteDropdown.classList.add('hidden');
        handleSearch();
    }
});

// Autocomplete
tickerInput.addEventListener('input', (e) => {
    clearTimeout(debounceTimer);
    const query = e.target.value.trim();

    if (query.length < 1) {
        autocompleteDropdown.classList.add('hidden');
        return;
    }

    debounceTimer = setTimeout(async () => {
        try {
            const res = await fetch(`/api/autocomplete?q=${query}`);
            const matches = await res.json();

            if (matches.length === 0) {
                autocompleteDropdown.classList.add('hidden');
                return;
            }

            autocompleteDropdown.innerHTML = matches.map(m => `
                <div class="autocomplete-item" data-symbol="${m.symbol}">
                    <span class="autocomplete-symbol">${m.symbol}</span>
                    <span class="autocomplete-name">${m.name}</span>
                </div>
            `).join('');

            autocompleteDropdown.classList.remove('hidden');

            autocompleteDropdown.querySelectorAll('.autocomplete-item').forEach(item => {
                item.addEventListener('click', () => {
                    tickerInput.value = item.dataset.symbol;
                    autocompleteDropdown.classList.add('hidden');
                    handleSearch();
                });
            });
        } catch (err) {
            console.error('Autocomplete error:', err);
        }
    }, 300);
});

// Close autocomplete when clicking outside
document.addEventListener('click', (e) => {
    if (!e.target.closest('.search-wrapper')) {
        autocompleteDropdown.classList.add('hidden');
    }
});

async function handleSearch() {
    const ticker = tickerInput.value.trim();
    if (!ticker) return;

    // UI State
    dashboard.classList.add('hidden');
    errorDiv.classList.add('hidden');
    loading.classList.remove('hidden');

    try {
        const response = await fetch(`/api/analyze/${ticker}`);
        if (!response.ok) {
            throw new Error(await response.text() || 'Failed to fetch data');
        }
        const data = await response.json();
        renderDashboard(data);
    } catch (err) {
        showError(err.message);
    } finally {
        loading.classList.add('hidden');
    }
}

function renderDashboard(data) {
    dashboard.classList.remove('hidden');

    // Header
    document.getElementById('stockName').textContent = data.name;
    document.getElementById('stockPrice').textContent = `$${data.current_price.toFixed(2)}`;
    document.getElementById('stockCurrency').textContent = data.currency;
    document.getElementById('stockSector').textContent = data.profile.sector;
    document.getElementById('stockIndustry').textContent = data.profile.industry;

    // Profile
    document.getElementById('stockSummary').textContent = data.profile.summary;

    // Recommendation
    const badge = document.getElementById('recommendationBadge');
    badge.textContent = data.analysis.recommendation;
    badge.className = 'recommendation-badge';

    const rec = data.analysis.recommendation;
    if (rec.includes('BUY')) badge.classList.add('rec-buy');
    else if (rec.includes('SELL')) badge.classList.add('rec-sell');
    else badge.classList.add('rec-hold');

    // Helper for formatting
    const fmtNum = (num) => {
        if (!num && num !== 0) return 'N/A';
        if (num > 1e9) return (num / 1e9).toFixed(2) + 'B';
        if (num > 1e6) return (num / 1e6).toFixed(2) + 'M';
        return num.toLocaleString();
    };
    const fmtPct = (num) => num ? (num * 100).toFixed(2) + '%' : 'N/A';

    // Valuation
    document.getElementById('marketCap').textContent = fmtNum(data.fundamentals.market_cap);
    document.getElementById('peRatio').textContent = data.fundamentals.pe_ratio ? data.fundamentals.pe_ratio.toFixed(2) : 'N/A';
    document.getElementById('forwardPe').textContent = data.fundamentals.forward_pe ? data.fundamentals.forward_pe.toFixed(2) : 'N/A';

    // Profitability
    document.getElementById('profitMargin').textContent = fmtPct(data.fundamentals.profit_margin);
    document.getElementById('roe').textContent = fmtPct(data.fundamentals.roe);
    document.getElementById('ebitdaMargin').textContent = fmtPct(data.fundamentals.ebitda_margins);

    // Financial Health
    document.getElementById('debtToEquity').textContent = data.fundamentals.debt_to_equity ? data.fundamentals.debt_to_equity.toFixed(2) : 'N/A';
    document.getElementById('currentRatio').textContent = data.fundamentals.current_ratio ? data.fundamentals.current_ratio.toFixed(2) : 'N/A';
    document.getElementById('freeCashFlow').textContent = fmtNum(data.fundamentals.free_cash_flow);

    // Growth & Market
    document.getElementById('revGrowth').textContent = fmtPct(data.fundamentals.revenue_growth);
    document.getElementById('earnGrowth').textContent = fmtPct(data.fundamentals.earnings_growth);
    document.getElementById('high52').textContent = data.fundamentals.high_52w ? '$' + data.fundamentals.high_52w.toFixed(2) : 'N/A';
    document.getElementById('low52').textContent = data.fundamentals.low_52w ? '$' + data.fundamentals.low_52w.toFixed(2) : 'N/A';

    // Indicators
    document.getElementById('rsiValue').textContent = data.indicators.rsi || 'N/A';
    document.getElementById('macdValue').textContent = data.indicators.macd ? data.indicators.macd.toFixed(2) : 'N/A';
    document.getElementById('sma50Value').textContent = data.indicators.sma_50 || 'N/A';

    // Conclusion / Thesis
    let thesisHtml = data.analysis.conclusion.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    document.getElementById('investmentThesis').innerHTML = thesisHtml;

    // News
    const newsContainer = document.getElementById('newsContainer');
    if (data.news && data.news.length > 0) {
        newsContainer.innerHTML = data.news.map(item => `
            <div class="news-item">
                <div class="news-header">
                    <span class="news-title">${item.title}</span>
                    <span class="sentiment-badge sentiment-${item.sentiment.label.toLowerCase()}">${item.sentiment.label}</span>
                </div>
                <span class="news-publisher">${item.publisher}</span>
            </div>
        `).join('');
    } else {
        newsContainer.innerHTML = '<p style="color: var(--text-secondary);">No recent news available.</p>';
    }

    // Competitors
    const compContainer = document.getElementById('competitorContainer');
    if (data.competitors && data.competitors.length > 0) {
        compContainer.innerHTML = `
            <table class="competitor-table">
                <thead>
                    <tr>
                        <th>Ticker</th>
                        <th>Name</th>
                        <th>P/E</th>
                        <th>ROE</th>
                        <th>Profit Margin</th>
                        <th>Market Cap</th>
                    </tr>
                </thead>
                <tbody>
                    ${data.competitors.map(c => `
                        <tr>
                            <td class="comp-ticker">${c.ticker}</td>
                            <td>${c.name}</td>
                            <td>${c.pe_ratio ? c.pe_ratio.toFixed(2) : 'N/A'}</td>
                            <td>${c.roe ? (c.roe * 100).toFixed(2) + '%' : 'N/A'}</td>
                            <td>${c.profit_margin ? (c.profit_margin * 100).toFixed(2) + '%' : 'N/A'}</td>
                            <td>${fmtNum(c.market_cap)}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;
    } else {
        compContainer.innerHTML = '<p style="color: var(--text-secondary);">No competitors found for this sector.</p>';
    }

    renderChart(data);
}

function renderChart(data) {
    const ctx = document.getElementById('stockChart').getContext('2d');

    if (stockChart) {
        stockChart.destroy();
    }

    stockChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: ['Current Price', 'SMA 50', 'SMA 200'],
            datasets: [{
                label: 'Price Levels',
                data: [
                    data.current_price,
                    data.indicators.sma_50,
                    data.indicators.sma_200
                ],
                backgroundColor: [
                    '#3b82f6',
                    '#10b981',
                    '#f59e0b'
                ],
                borderWidth: 0
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                },
                title: {
                    display: true,
                    text: 'Price vs Moving Averages',
                    color: '#94a3b8'
                }
            },
            scales: {
                y: {
                    beginAtZero: false,
                    grid: {
                        color: 'rgba(255, 255, 255, 0.1)'
                    },
                    ticks: {
                        color: '#94a3b8'
                    }
                },
                x: {
                    grid: {
                        display: false
                    },
                    ticks: {
                        color: '#94a3b8'
                    }
                }
            }
        }
    });
}

function showError(msg) {
    errorDiv.classList.remove('hidden');
    errorMessage.textContent = msg;
}
