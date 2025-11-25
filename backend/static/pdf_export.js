// Enhanced PDF Export Function
function exportToPDF() {
    if (!currentData) return;

    try {
        const { jsPDF } = window.jspdf;
        const pdf = new jsPDF();
        let y = 15;

        // Helper: Section Header
        const addSection = (title, size = 11) => {
            pdf.setFontSize(size);
            pdf.setFont('helvetica', 'bold');
            pdf.setTextColor(41, 128, 185);
            pdf.text(title, 20, y);
            pdf.setTextColor(0, 0, 0);
            y += 6;
        };

        // Helper: Normal Text
        const addText = (text, indent = 20, size = 9) => {
            pdf.setFontSize(size);
            pdf.setFont('helvetica', 'normal');
            const lines = pdf.splitTextToSize(text, 170);
            pdf.text(lines, indent, y);
            y += lines.length * 4;
        };

        // PAGE 1: Executive Summary
        pdf.setFontSize(16);
        pdf.setFont('helvetica', 'bold');
        pdf.text(`${currentData.name} (${currentData.ticker})`, 20, y);
        y += 8;

        pdf.setFontSize(10);
        pdf.setFont('helvetica', 'normal');
        pdf.text(`Price: $${currentData.current_price.toFixed(2)} ${currentData.currency}`, 20, y);

        const recColor = currentData.analysis.recommendation.includes('BUY') ? [16, 185, 129] :
            currentData.analysis.recommendation.includes('SELL') ? [239, 68, 68] : [245, 158, 11];
        pdf.setFont('helvetica', 'bold');
        pdf.setTextColor(...recColor);
        pdf.text(`${currentData.analysis.recommendation}`, 120, y);
        pdf.setTextColor(0, 0, 0);
        y += 8;

        // Metrics
        addSection('Valuation Metrics');
        addText(`Market Cap: ${fmtNum(currentData.fundamentals.market_cap)}  |  P/E: ${currentData.fundamentals.pe_ratio ? currentData.fundamentals.pe_ratio.toFixed(2) : 'N/A'}  |  Fwd P/E: ${currentData.fundamentals.forward_pe ? currentData.fundamentals.forward_pe.toFixed(2) : 'N/A'}`, 25);
        y += 2;

        addSection('Profitability');
        addText(`Profit Margin: ${fmtPct(currentData.fundamentals.profit_margin)}  |  ROE: ${fmtPct(currentData.fundamentals.roe)}  |  EBITDA: ${fmtPct(currentData.fundamentals.ebitda_margins)}`, 25);
        y += 2;

        addSection('Financial Health');
        addText(`Debt/Equity: ${currentData.fundamentals.debt_to_equity ? currentData.fundamentals.debt_to_equity.toFixed(2) : 'N/A'}  |  Current Ratio: ${currentData.fundamentals.current_ratio ? currentData.fundamentals.current_ratio.toFixed(2) : 'N/A'}  |  FCF: ${fmtNum(currentData.fundamentals.free_cash_flow)}`, 25);
        y += 2;

        addSection('Growth');
        addText(`Revenue: ${fmtPct(currentData.fundamentals.revenue_growth)}  |  Earnings: ${fmtPct(currentData.fundamentals.earnings_growth)}  |  52W: $${currentData.fundamentals.low_52w ? currentData.fundamentals.low_52w.toFixed(2) : 'N/A'} - $${currentData.fundamentals.high_52w ? currentData.fundamentals.high_52w.toFixed(2) : 'N/A'}`, 25);
        y += 2;

        addSection('Technical');
        addText(`RSI: ${currentData.indicators.rsi || 'N/A'}  |  MACD: ${currentData.indicators.macd ? currentData.indicators.macd.toFixed(2) : 'N/A'}`, 25);
        y += 4;

        // Chart
        addSection('Historical Price (1 Year)', 12);
        const chartCanvas = document.getElementById('historicalChart');
        if (chartCanvas) {
            const chartImg = chartCanvas.toDataURL('image/png');
            pdf.addImage(chartImg, 'PNG', 15, y, 180, 85);
            y += 90;
        }

        // Dividends
        if (currentData.dividend_info && currentData.dividend_info.yield) {
            addSection('Dividends');
            addText(`Yield: ${(currentData.dividend_info.yield * 100).toFixed(2)}%  |  Payout: ${currentData.dividend_info.payout_ratio ? (currentData.dividend_info.payout_ratio * 100).toFixed(2) + '%' : 'N/A'}  |  Annual: $${currentData.dividend_info.dividend_rate ? currentData.dividend_info.dividend_rate.toFixed(2) : 'N/A'}  |  5Y CAGR: ${currentData.dividend_info.cagr ? currentData.dividend_info.cagr.toFixed(2) + '%' : 'N/A'}`, 25);

            if (currentData.dividend_info.history && currentData.dividend_info.history.length > 0) {
                y += 2;
                pdf.setFontSize(9);
                pdf.setFont('helvetica', 'bold');
                pdf.text('Recent:', 25, y);
                y += 4;
                pdf.setFontSize(8);
                pdf.setFont('helvetica', 'normal');
                let divText = currentData.dividend_info.history.slice(0, 6).map(d => `${d.date}: $${d.amount.toFixed(4)}`).join('  |  ');
                const divLines = pdf.splitTextToSize(divText, 165);
                pdf.text(divLines, 25, y);
                y += divLines.length * 3.5 + 3;
            }
        }

        // PAGE 2: Thesis & News
        if (y > 240) {
            pdf.addPage();
            y = 15;
        } else {
            y += 5;
        }

        addSection('Investment Thesis', 12);
        pdf.setFontSize(9);
        pdf.setFont('helvetica', 'normal');
        const thesis = currentData.analysis.conclusion.replace(/\*\*/g, '');
        const splitThesis = pdf.splitTextToSize(thesis, 170);
        pdf.text(splitThesis, 20, y);
        y += splitThesis.length * 3.8 + 6;

        // News
        if (currentData.news && currentData.news.length > 0) {
            if (y > 250) {
                pdf.addPage();
                y = 15;
            }
            addSection('Recent News', 12);
            pdf.setFontSize(8);

            currentData.news.slice(0, 5).forEach(item => {
                if (y > 275) {
                    pdf.addPage();
                    y = 15;
                }
                const sentColor = item.sentiment.label === 'Positive' ? [16, 185, 129] :
                    item.sentiment.label === 'Negative' ? [239, 68, 68] : [245, 158, 11];
                pdf.setTextColor(...sentColor);
                pdf.setFont('helvetica', 'bold');
                pdf.text(`[${item.sentiment.label}]`, 20, y);
                pdf.setTextColor(0, 0, 0);
                pdf.setFont('helvetica', 'normal');

                const newsText = ` ${item.title}`;
                const splitNews = pdf.splitTextToSize(newsText, 150);
                pdf.text(splitNews, 42, y);
                y += splitNews.length * 3.2;

                pdf.setFontSize(7);
                pdf.setTextColor(100, 100, 100);
                pdf.text(`Source: ${item.publisher}`, 42, y);
                pdf.setTextColor(0, 0, 0);
                pdf.setFontSize(8);
                y += 4;
            });
        }

        // PAGE 3: Competitors
        if (currentData.competitors && currentData.competitors.length > 0) {
            pdf.addPage();
            y = 15;
            addSection('Competitor Comparison', 12);

            pdf.setFontSize(8);
            pdf.setFont('helvetica', 'bold');
            pdf.setFillColor(240, 240, 240);
            pdf.rect(20, y - 3, 170, 6, 'F');
            pdf.text('Ticker', 22, y);
            pdf.text('Company', 45, y);
            pdf.text('P/E', 105, y);
            pdf.text('ROE', 125, y);
            pdf.text('Margin', 145, y);
            pdf.text('Mkt Cap', 165, y);
            y += 5;

            pdf.setFont('helvetica', 'normal');
            currentData.competitors.forEach((comp, idx) => {
                if (y > 280) {
                    pdf.addPage();
                    y = 15;
                }

                if (idx % 2 === 0) {
                    pdf.setFillColor(250, 250, 250);
                    pdf.rect(20, y - 3, 170, 5, 'F');
                }

                pdf.text(comp.ticker, 22, y);
                const name = comp.name.length > 22 ? comp.name.substring(0, 22) + '...' : comp.name;
                pdf.text(name, 45, y);
                pdf.text(comp.pe_ratio ? comp.pe_ratio.toFixed(1) : 'N/A', 105, y);
                pdf.text(comp.roe ? (comp.roe * 100).toFixed(1) + '%' : 'N/A', 125, y);
                pdf.text(comp.profit_margin ? (comp.profit_margin * 100).toFixed(1) + '%' : 'N/A', 145, y);
                pdf.text(fmtNum(comp.market_cap), 165, y);
                y += 5;
            });
        }

        // Footer
        y = 285;
        pdf.setFontSize(7);
        pdf.setTextColor(150, 150, 150);
        pdf.text(`Generated by InvestAI | ${new Date().toLocaleDateString()} | For informational purposes only`, 20, y);

        pdf.save(`${currentData.ticker}_InvestAI_Report.pdf`);
    } catch (err) {
        console.error('PDF error:', err);
        alert('Error generating PDF: ' + err.message);
    }
}

// Attach to export button
if (typeof exportBtn !== 'undefined') {
    exportBtn.addEventListener('click', exportToPDF);
}
