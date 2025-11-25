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

    // Recommendation
    const badge = document.getElementById('recommendationBadge');
    badge.textContent = data.analysis.recommendation;
    badge.className = 'recommendation-badge'; // Reset
    if (data.analysis.recommendation === 'BUY') badge.classList.add('rec-buy');
    else if (data.analysis.recommendation === 'SELL') badge.classList.add('rec-sell');
    else badge.classList.add('rec-hold');

    // Score & Reasons
    document.getElementById('analysisScore').textContent = data.analysis.score;
    const reasonsList = document.getElementById('analysisReasons');
    reasonsList.innerHTML = '';
    data.analysis.reasons.forEach(reason => {
        const li = document.createElement('li');
        li.textContent = reason;
        reasonsList.appendChild(li);
    });

    // Indicators
    document.getElementById('rsiValue').textContent = data.indicators.rsi || 'N/A';
    document.getElementById('sma50Value').textContent = data.indicators.sma_50 || 'N/A';
    document.getElementById('sma200Value').textContent = data.indicators.sma_200 || 'N/A';

    // Chart (Mock data for now as API doesn't return full history yet, 
    // but we can enhance API to return history or just show a placeholder/single point)
    // For a real app, we'd want the API to return a small history array.
    // Let's assume we might want to add that later. For now, I'll just render a simple bar chart of the indicators vs price or something, 
    // OR better, let's update the API to return history.
    // Actually, let's just show the indicators in the chart for now to keep it simple without changing backend again immediately.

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
