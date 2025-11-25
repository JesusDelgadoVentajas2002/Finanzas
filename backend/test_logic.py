import sys
import os

# Add backend to path
sys.path.append(os.path.join(os.getcwd(), 'backend'))

from main import analyze_stock

try:
    print("Testing analysis for AAPL...")
    result = analyze_stock("AAPL")
    print("Success!")
    print(f"Ticker: {result['ticker']}")
    print(f"Price: {result['current_price']}")
    print(f"RSI: {result['indicators']['rsi']}")
    print(f"Recommendation: {result['analysis']['recommendation']}")
    print("-" * 20)
    
    # Test invalid ticker
    # print("Testing invalid ticker...")
    # analyze_stock("INVALID_TICKER_XYZ")
except Exception as e:
    print(f"Error: {e}")
