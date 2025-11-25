const searchBtn = document.getElementById('searchBtn');
const tickerInput = document.getElementById('tickerInput');
const dashboard = document.getElementById('dashboard');
const loading = document.getElementById('loading');
const errorDiv = document.getElementById('error');
const errorMessage = document.getElementById('errorMessage');

let stockChart = null;

searchBtn.addEventListener('click', handleSearch);
tickerInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') handleSearch();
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
    badge.className = 'recommendation-badge'; // Reset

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
    // Convert markdown-style bolding to HTML bold tags for simple rendering
    let thesisHtml = data.analysis.conclusion.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    document.getElementById('investmentThesis').innerHTML = thesisHtml;

    renderChart(data);
}

function renderChart(data) {
    const ctx = document.getElementById('stockChart').getContext('2d');

    if (stockChart) {
        stockChart.destroy();
    }

    // Visualizing Price vs SMAs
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
