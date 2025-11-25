from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import yfinance as yf
import pandas as pd
import numpy as np

from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse

import os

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
        
        # 2. SMA (Simple Moving Average) - 50 and 200 days
        sma_50 = hist['Close'].rolling(window=50).mean().iloc[-1]
        sma_200 = hist['Close'].rolling(window=200).mean().iloc[-1]
        
        # --- Decision Logic ---
        score = 0
        reasons = []
        
        # RSI Logic
        if current_rsi < 30:
            score += 1
            reasons.append("RSI indicates oversold (Buy signal)")
        elif current_rsi > 70:
            score -= 1
            reasons.append("RSI indicates overbought (Sell signal)")
            
        # SMA Logic
        if current_price > sma_50:
            score += 0.5
            reasons.append("Price above 50-day SMA (Bullish)")
        else:
            score -= 0.5
            reasons.append("Price below 50-day SMA (Bearish)")
            
        # Recommendation
        if score >= 1:
            recommendation = "BUY"
        elif score <= -1:
            recommendation = "SELL"
        else:
            recommendation = "HOLD"
            
        return {
            "ticker": ticker.upper(),
            "name": info.get('longName', ticker),
            "current_price": current_price,
            "currency": info.get('currency', 'USD'),
            "indicators": {
                "rsi": round(current_rsi, 2) if not np.isnan(current_rsi) else None,
                "sma_50": round(sma_50, 2) if not np.isnan(sma_50) else None,
                "sma_200": round(sma_200, 2) if not np.isnan(sma_200) else None,
            },
            "analysis": {
                "recommendation": recommendation,
                "score": score,
                "reasons": reasons
            }
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
