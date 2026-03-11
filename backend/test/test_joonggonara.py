import asyncio
import json
from curl_cffi import requests

async def test_joonggonara_search(keyword: str):
    # 중고나라 앱/웹 공용 API (v3/search/app)
    url = "https://search-api.joongna.com/v3/search/app"
    
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
        "Content-Type": "application/json",
        "OS-Type": "2",
        "Accept": "application/json",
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
        "saleYn": "SALE_N", # 판매완료 포함 여부 (SALE_N 이면 판매중만?)
        "sort": "RECENT_SORT", # PRICE_ASC_SORT, RECENT_SORT 등
        "filterTypeCheckoutByUser": False,
        "adjustSearchKeyword": True,
        "searchWord": keyword
    }

    try:
        res = requests.post(url, headers=headers, json=payload, impersonate="chrome110")
        print(f"Status Code: {res.status_code}")
        
        if res.status_code == 200:
            data = res.json()
            list_data = data.get("data", {}).get("items", [])
            print(f"Total found: {data.get('data', {}).get('totalSize')}")
            print(f"Returned items: {len(list_data)}")
            
            # 처음 2개 항목 출력
            for item in list_data[:2]:
                print(json.dumps({
                    "seq": item.get("seq"),
                    "title": item.get("title"),
                    "price": item.get("price"),
                    "sortDate": item.get("sortDate"),
                    "location": item.get("locationNames"),
                    "url": item.get("url")
                }, ensure_ascii=False, indent=2))
        else:
            print("Failed to fetch:", res.text[:200])
    except Exception as e:
        print("Error:", str(e))

if __name__ == "__main__":
    import sys
    keyword = sys.argv[1] if len(sys.argv) > 1 else "DZ5485-612"
    asyncio.run(test_joonggonara_search(keyword))
