import datetime
from curl_cffi import requests
import json
import os

def debug_joongna():
    url = "https://search-api.joongna.com/v3/search/app"
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36",
        "Content-Type": "application/json",
        "OS-Type": "2",
        "Accept": "application/json",
    }
    
    payload = {
        "categoryFilter": [{"categoryDepth": 0, "categorySeq": 0}],
        "firstQuantity": 20,
        "jnPayYn": "ALL",
        "keywordSource": "INPUT_KEYWORD",
        "osType": 2,
        "page": 0,
        "parcelFeeYn": "ALL",
        "priceFilter": {"maxPrice": 100000000, "minPrice": 0},
        "quantity": 20,
        "registPeriod": "ALL",
        "sort": "RECENT_SORT",
        "searchWord": "아디다스저지",
        "filterTypeCheckoutByUser": False,
        "adjustSearchKeyword": True,
        "saleYn": "SALE_Y"
    }
    
    output_path = "joongna_debug_output.json"
    
    try:
        res = requests.post(url, headers=headers, json=payload, impersonate="chrome110")
        if res.status_code == 200:
            data = res.json()
            with open(output_path, "w", encoding="utf-8") as f:
                json.dump(data, f, indent=2, ensure_ascii=False)
            print(f"Success! Output saved to {output_path}")
        else:
            print(f"Error: {res.status_code}")
    except Exception as e:
        print(f"Exception: {e}")

if __name__ == "__main__":
    debug_joongna()
