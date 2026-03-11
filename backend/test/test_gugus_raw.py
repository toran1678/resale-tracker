
import json
import urllib.parse
from curl_cffi import requests

def test_gugus_search(keyword):
    # Gugus search URL
    # URL might be different now, let's try the one in the scraper
    safe_keyword = urllib.parse.quote(keyword)
    api_url = "https://www.gugus.co.kr/goodsList/selectListGoodsBase"
    payload = {
        "perPage": 20,
        "page": 1,
        "uperCategoryList": [],
        "categoryList": [],
        "brandList": [16], # 샤넬 16
        "modelList": [],
        "gradeList": [],
        "propertyList": [],
        "shopList": [],
        "excludeTradingYn": "N",
        "purcvPsbYn": "N",
        "sortOrder": "registDate"
    }
    
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8",
        "Content-Type": "application/json",
    }
    
    print(f"Calling Gugus API for brand 16")
    try:
        res = requests.post(api_url, headers=headers, json=payload, impersonate="chrome110")
        print(f"Status Code: {res.status_code}")
        
        with open("gugus_api_output.html", "w", encoding="utf-8") as f:
            f.write(res.text)
        
        print(f"Response snippet: {res.text[:500]}...")
        if "item" in res.text.lower() or "product" in res.text.lower() or "gdsList" in res.text:
            print("Found potential data in API response.")
            
    except Exception as e:
        print(f"Error: {e}")

if __name__ == "__main__":
    test_gugus_search("샤넬")
