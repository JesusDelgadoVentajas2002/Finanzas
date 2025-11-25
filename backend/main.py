from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import yfinance as yf
import pandas as pd
import numpy as np

from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse

import os
from textblob import TextBlob

# ... imports ...

app = FastAPI()

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount static files
static_dir = os.path.join(os.path.dirname(__file__), "static")
app.mount("/static", StaticFiles(directory=static_dir), name="static")

@app.get("/")
async def read_root():
    return FileResponse(os.path.join(static_dir, 'index.html'))

# Popular tickers for autocomplete (S&P 500 subset + common stocks)
POPULAR_TICKERS = [
    {"symbol": "AAPL", "name": "Apple Inc."},
    {"symbol": "MSFT", "name": "Microsoft Corporation"},
    {"symbol": "GOOGL", "name": "Alphabet Inc."},
    {"symbol": "AMZN", "name": "Amazon.com Inc."},
    {"symbol": "TSLA", "name": "Tesla Inc."},
    {"symbol": "META", "name": "Meta Platforms Inc."},
    {"symbol": "NVDA", "name": "NVIDIA Corporation"},
    {"symbol": "JPM", "name": "JPMorgan Chase & Co."},
    {"symbol": "V", "name": "Visa Inc."},
    {"symbol": "WMT", "name": "Walmart Inc."},
    {"symbol": "JNJ", "name": "Johnson & Johnson"},
    {"symbol": "PG", "name": "Procter & Gamble Co."},
    {"symbol": "MA", "name": "Mastercard Inc."},
    {"symbol": "HD", "name": "Home Depot Inc."},
    {"symbol": "DIS", "name": "Walt Disney Co."},
    {"symbol": "BAC", "name": "Bank of America Corp."},
    {"symbol": "NFLX", "name": "Netflix Inc."},
    {"symbol": "KO", "name": "Coca-Cola Co."},
    {"symbol": "PEP", "name": "PepsiCo Inc."},
    {"symbol": "INTC", "name": "Intel Corporation"},
    {"symbol": "AMD", "name": "Advanced Micro Devices"},
    {"symbol": "PLUG", "name": "Plug Power Inc."},
    {"symbol": "NIO", "name": "NIO Inc."},
    {"symbol": "HIVE", "name": "HIVE Digital Technologies"},
]

@app.get("/api/autocomplete")
def autocomplete(q: str):
    """Autocomplete ticker search"""
    if not q or len(q) < 1:
        return []
    
    q_lower = q.lower()
    matches = [
        ticker for ticker in POPULAR_TICKERS
        if q_lower in ticker["symbol"].lower() or q_lower in ticker["name"].lower()
    ]
    return matches[:10]  # Return top 10 matches

def analyze_sentiment(text):
    """Analyze sentiment of text using TextBlob"""
    try:
        blob = TextBlob(text)
        polarity = blob.sentiment.polarity  # -1 (negative) to 1 (positive)
        
        if polarity > 0.1:
            return {"score": polarity, "label": "Positive"}
        elif polarity < -0.1:
            return {"score": polarity, "label": "Negative"}
        else:
            return {"score": polarity, "label": "Neutral"}
    except:
        return {"score": 0, "label": "Neutral"}

@app.get("/api/analyze/{ticker}")
def analyze_stock(ticker: str):
    try:
        stock = yf.Ticker(ticker)
        
        # Get historical data for technical analysis (1 year)
        hist = stock.history(period="1y")
        
        if hist.empty:
            raise HTTPException(status_code=404, detail="Ticker not found or no data available")
            
        # Basic Info
        info = stock.info
        current_price = info.get('currentPrice', hist['Close'].iloc[-1])
        
        # --- Technical Analysis ---
        # 1. RSI (Relative Strength Index)
        delta = hist['Close'].diff()
        gain = (delta.where(delta > 0, 0)).rolling(window=14).mean()
        loss = (-delta.where(delta < 0, 0)).rolling(window=14).mean()
        rs = gain / loss
        rsi = 100 - (100 / (1 + rs))
        current_rsi = rsi.iloc[-1]
        
        # 2. SMA (Simple Moving Average)
        sma_50 = hist['Close'].rolling(window=50).mean().iloc[-1]
        sma_200 = hist['Close'].rolling(window=200).mean().iloc[-1]

        # 3. MACD (Moving Average Convergence Divergence)
        ema_12 = hist['Close'].ewm(span=12, adjust=False).mean()
        ema_26 = hist['Close'].ewm(span=26, adjust=False).mean()
        macd_line = ema_12 - ema_26
        signal_line = macd_line.ewm(span=9, adjust=False).mean()
        current_macd = macd_line.iloc[-1]
        current_signal = signal_line.iloc[-1]
        
        # --- Fundamental Data (Deep Dive) ---
        # Profile
        sector = info.get('sector', 'Unknown')
        industry = info.get('industry', 'Unknown')
        summary = info.get('longBusinessSummary', 'No summary available.')
        
        # Valuation
        pe_ratio = info.get('trailingPE')
        forward_pe = info.get('forwardPE')
        market_cap = info.get('marketCap')
        
        # Profitability
        profit_margin = info.get('profitMargins')
        roe = info.get('returnOnEquity')
        ebitda_margins = info.get('ebitdaMargins')
        
        # Financial Health
        debt_to_equity = info.get('debtToEquity')
        current_ratio = info.get('currentRatio')
        free_cash_flow = info.get('freeCashflow')
        
        # Growth
        revenue_growth = info.get('revenueGrowth')
        earnings_growth = info.get('earningsGrowth')
        
        # Market Data
        volume = info.get('volume')
        high_52w = info.get('fiftyTwoWeekHigh')
        low_52w = info.get('fiftyTwoWeekLow')

        # --- Decision Logic ---
        score = 0
        reasons = []
        
        # RSI Logic
        if current_rsi < 35:
            score += 1.5
            reasons.append(f"RSI is low ({current_rsi:.1f}) - Potential Oversold/Buy")
        elif current_rsi > 65:
            score -= 1.5
            reasons.append(f"RSI is high ({current_rsi:.1f}) - Potential Overbought/Sell")
            
        # SMA Logic
        if current_price > sma_50:
            score += 1
            reasons.append("Price above 50-day SMA (Bullish Trend)")
        else:
            score -= 1
            reasons.append("Price below 50-day SMA (Bearish Trend)")

        # MACD Logic
        if current_macd > current_signal:
            score += 1.5
            reasons.append("MACD above Signal Line (Bullish Momentum)")
        else:
            score -= 1.5
            reasons.append("MACD below Signal Line (Bearish Momentum)")

        # Fundamental Logic (P/E Check)
        if pe_ratio:
            if pe_ratio < 15:
                score += 1
                reasons.append(f"Low P/E Ratio ({pe_ratio:.1f}) - Undervalued?")
            elif pe_ratio > 50:
                score -= 0.5
                reasons.append(f"High P/E Ratio ({pe_ratio:.1f}) - Growth priced in?")
        
        # Profitability Logic
        if profit_margin and profit_margin > 0.20:
            score += 0.5
            reasons.append(f"High Profit Margins ({profit_margin:.1%})")
        
        # Growth Logic
        if revenue_growth and revenue_growth > 0.15:
            score += 0.5
            reasons.append(f"Strong Revenue Growth ({revenue_growth:.1%})")

        # Recommendation
        if score >= 2.5:
            recommendation = "STRONG BUY"
        elif score >= 0.5:
            recommendation = "BUY"
        elif score <= -2.5:
            recommendation = "STRONG SELL"
        elif score <= -0.5:
            recommendation = "SELL"
        else:
            recommendation = "HOLD"
            
        # --- Narrative Generation ---
        thesis = []
        thesis.append(f"**Technical Outlook**: The stock is currently trading at ${current_price:.2f}. ")
        if score > 0:
            thesis.append("Technical indicators are generally positive, suggesting upward momentum. ")
        else:
            thesis.append("Technical indicators are showing weakness or consolidation. ")
            
        thesis.append(f"**Fundamental Context**: {ticker} operates in the {sector} sector. ")
        if pe_ratio:
            if pe_ratio < 20:
                thesis.append("It appears to be valued attractively relative to earnings. ")
            else:
                thesis.append("It trades at a premium valuation, likely due to growth expectations. ")
                
        if profit_margin and profit_margin > 0.15:
            thesis.append("The company is highly profitable, which provides a safety cushion. ")
        elif profit_margin and profit_margin < 0:
            thesis.append("However, the company is currently not profitable, which adds risk. ")
            
        if debt_to_equity and debt_to_equity > 150:
            thesis.append("Investors should be cautious of the high debt levels. ")
            
        thesis.append(f"**Conclusion**: Based on the aggregate score of {score}, the model suggests a **{recommendation}**. ")
        if recommendation == "HOLD":
            thesis.append("Wait for a clearer signal before entering a position.")
        elif "BUY" in recommendation:
            thesis.append("The confluence of factors supports a long position, but ensure to set stop-losses.")
        elif "SELL" in recommendation:
            thesis.append("It might be a good time to take profits or wait for a pullback.")

        conclusion_text = "".join(thesis)
        
        
        # --- News & Sentiment Analysis ---
        news_items = []
        try:
            # yfinance news is accessed differently
            news_data = stock.news if stock.news else []
            
            for article in news_data[:5]:  # Get first 5 articles
                # yfinance news has nested structure: article['content']['title']
                content = article.get('content')
                
                # Skip if content is None
                if not content:
                    continue
                
                title = content.get('title', 'No title available')
                publisher = content.get('provider', {}).get('displayName', 'Unknown')
                link = content.get('clickThroughUrl', {}).get('url') or content.get('canonicalUrl', {}).get('url', '#')
                pub_date = content.get('pubDate', 0)
                
                sentiment = analyze_sentiment(title)
                news_items.append({
                    "title": title,
                    "publisher": publisher,
                    "link": link,
                    "published": pub_date,
                    "sentiment": sentiment
                })
        except Exception as e:
            # Silently continue if news fails
            pass
        
        # --- Competitor Analysis ---
        competitors = []
        try:
            # Get a few tickers from the same sector (simplified approach)
            # In production, you'd use a proper screener or database
            sector_tickers = {
                "Technology": ["AAPL", "MSFT", "GOOGL", "META", "NVDA"],
                "Consumer Cyclical": ["AMZN", "TSLA", "NKE", "HD", "MCD"],
                "Consumer Defensive": ["KO", "PEP", "WMT", "PG", "COST"],
                "Financial Services": ["JPM", "BAC", "WFC", "GS", "MS"],
                "Financial": ["JPM", "BAC", "WFC", "GS", "MS"],
                "Healthcare": ["JNJ", "UNH", "PFE", "ABBV", "TMO"],
                "Energy": ["XOM", "CVX", "COP", "SLB", "EOG"],
                "Industrials": ["BA", "CAT", "GE", "UPS", "HON"],
                "Communication Services": ["GOOGL", "META", "DIS", "NFLX", "T"],
                "Utilities": ["NEE", "DUK", "SO", "D", "AEP"],
                "Real Estate": ["AMT", "PLD", "CCI", "EQIX", "PSA"],
                "Basic Materials": ["LIN", "APD", "SHW", "ECL", "NEM"],
            }
            
            potential_competitors = sector_tickers.get(sector, [])
            # Remove current ticker from list
            potential_competitors = [t for t in potential_competitors if t.upper() != ticker.upper()][:3]
            
            for comp_ticker in potential_competitors:
                try:
                    comp_stock = yf.Ticker(comp_ticker)
                    comp_info = comp_stock.info
                    competitors.append({
                        "ticker": comp_ticker,
                        "name": comp_info.get('longName', comp_ticker),
                        "pe_ratio": comp_info.get('trailingPE'),
                        "profit_margin": comp_info.get('profitMargins'),
                        "roe": comp_info.get('returnOnEquity'),
                        "market_cap": comp_info.get('marketCap')
                    })
                except Exception as e:
                    continue
        except Exception as e:
            pass
        
        # --- Historical Price Data (for chart) ---
        historical_data = []
        try:
            # Get last year of data
            hist_prices = hist[['Close']].tail(252)  # ~1 year of trading days
            for date, row in hist_prices.iterrows():
                historical_data.append({
                    "date": date.strftime('%Y-%m-%d'),
                    "price": round(row['Close'], 2)
                })
        except:
            pass
        
        # --- Dividend Analysis ---
        dividend_info = {
            "yield": info.get('dividendYield'),
            "payout_ratio": info.get('payoutRatio'),
            "ex_dividend_date": info.get('exDividendDate'),
            "dividend_rate": info.get('dividendRate'),
            "five_year_avg_yield": info.get('fiveYearAvgDividendYield'),
            "history": [],
            "cagr": None
        }
        
        try:
            # Get dividend history
            dividends = stock.dividends
            if not dividends.empty:
                # Last 12 dividends
                recent_divs = dividends.tail(12)
                for date, amount in recent_divs.items():
                    dividend_info["history"].append({
                        "date": date.strftime('%Y-%m-%d'),
                        "amount": round(amount, 4)
                    })
                
                # Calculate CAGR (5-year if available)
                if len(dividends) > 1:
                    try:
                        # Get dividends from 5 years ago and recent
                        five_years_ago = dividends[dividends.index < (dividends.index[-1] - pd.DateOffset(years=5))]
                        if not five_years_ago.empty:
                            old_div = five_years_ago.tail(4).sum()  # Annual div 5 years ago
                            new_div = dividends.tail(4).sum()  # Recent annual div
                            years = 5
                            if old_div > 0:
                                cagr = ((new_div / old_div) ** (1/years)) - 1
                                dividend_info["cagr"] = round(cagr * 100, 2)  # As percentage
                    except:
                        pass
        except:
            pass
        
        # --- Earnings Date ---
        earnings_date = None
        try:
            earnings_dates = info.get('earningsDate')
            if earnings_dates:
                # Get next earnings date
                earnings_date = earnings_dates[0] if isinstance(earnings_dates, list) else earnings_dates
        except:
            pass
            
        return {
            "ticker": ticker.upper(),
            "name": info.get('longName', ticker),
            "current_price": current_price,
            "currency": info.get('currency', 'USD'),
            "profile": {
                "sector": sector,
                "industry": industry,
                "summary": summary
            },
            "fundamentals": {
                "market_cap": market_cap,
                "pe_ratio": pe_ratio,
                "forward_pe": forward_pe,
                "profit_margin": profit_margin,
                "roe": roe,
                "ebitda_margins": ebitda_margins,
                "debt_to_equity": debt_to_equity,
                "current_ratio": current_ratio,
                "free_cash_flow": free_cash_flow,
                "revenue_growth": revenue_growth,
                "earnings_growth": earnings_growth,
                "volume": volume,
                "high_52w": high_52w,
                "low_52w": low_52w
            },
            "indicators": {
                "rsi": round(current_rsi, 2) if not np.isnan(current_rsi) else None,
                "sma_50": round(sma_50, 2) if not np.isnan(sma_50) else None,
                "sma_200": round(sma_200, 2) if not np.isnan(sma_200) else None,
                "macd": round(current_macd, 2) if not np.isnan(current_macd) else None,
                "macd_signal": round(current_signal, 2) if not np.isnan(current_signal) else None,
            },
            "analysis": {
                "recommendation": recommendation,
                "score": score,
                "reasons": reasons,
                "conclusion": conclusion_text
            },
            "news": news_items,
            "competitors": competitors,
            "historical_data": historical_data,
            "dividend_info": dividend_info,
            "earnings_date": earnings_date
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
