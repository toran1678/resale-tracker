import sqlite3
import os
import json
from curl_cffi import requests
import urllib.parse

def test_kream():
    kw = "아이폰"
    safe_kw = urllib.parse.quote(kw)
    url = f"https://api.kream.co.kr/api/p/products?keyword={safe_kw}&per_page=1"
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        "X-Kream-Api-Version": "54",
        "X-Kream-Web-Request-Secret": "kream-djscjsghdkd",
    }
    try:
        res = requests.get(url, headers=headers, impersonate="chrome120", timeout=10)
        print(f"KREAM Status: {res.status_code}")
        if res.status_code == 200:
            print(f"KREAM Data Found: {len(res.json().get('items', []))}")
    except Exception as e:
        print(f"KREAM Error: {e}")

def test_joongna():
    url = "https://search-api.joongna.com/v3/search/app"
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
        "Content-Type": "application/json",
        "OS-Type": "2",
    }
    payload = {
        "categoryFilter": [{"categoryDepth": 0, "categorySeq": 0}],
        "firstQuantity": 50,
        "jnPayYn": "ALL",
        "keywordSource": "INPUT_KEYWORD",
        "osType": 2,
        "page": 0,
        "parcelFeeYn": "ALL",
        "priceFilter": {"maxPrice": 100000000, "minPrice": 0},
        "quantity": 50,
        "registPeriod": "ALL",
        "saleYn": "SALE_N",
        "sort": "RECENT_SORT",
        "searchWord": "아이폰"
    }
    try:
        res = requests.post(url, headers=headers, json=payload, impersonate="chrome110", timeout=10)
        print(f"Joongna Status: {res.status_code}")
        if res.status_code == 200:
            print(f"Joongna Data Found: {len(res.json().get('data', {}).get('items', []))}")
    except Exception as e:
        print(f"Joongna Error: {e}")

if __name__ == "__main__":
    test_kream()
    test_joongna()
