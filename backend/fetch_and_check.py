import json
import urllib.request

url = "https://search-api.joongna.com/v3/search/app"
headers = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36",
    "Content-Type": "application/json",
    "OS-Type": "2",
    "Accept": "application/json",
}

payload = {
    "categoryFilter": [{"categoryDepth": 0, "categorySeq": 0}],
    "firstQuantity": 100,
    "jnPayYn": "ALL",
    "keywordSource": "INPUT_KEYWORD",
    "osType": 2,
    "page": 0,
    "parcelFeeYn": "ALL",
    "priceFilter": {"maxPrice": 100000000, "minPrice": 0},
    "quantity": 100,
    "registPeriod": "ALL",
    "sort": "RECENT_SORT",
    "searchWord": "아디다스저지",
    "filterTypeCheckoutByUser": False,
    "adjustSearchKeyword": True,
    "saleYn": "SALE_Y"
}

req = urllib.request.Request(url, data=json.dumps(payload).encode('utf-8'), headers=headers, method='POST')

try:
    with urllib.request.urlopen(req) as response:
        data = json.loads(response.read().decode('utf-8'))
        items = data.get("data", {}).get("items", [])
        
        print(f"Total items fetched: {len(items)}")
        
        states = set()
        for item in items:
            states.add(item.get("state"))
        print(f"Unique states: {states}")
        
        print("\nItems with state != 0:")
        for item in items:
            if item.get("state") != 0:
                print(f"- Title: {item.get('title')}, state: {item.get('state')}")
                # Print all fields for one sold item
                print(json.dumps(item, indent=2, ensure_ascii=False))
                break
                
except Exception as e:
    print(f"Error: {e}")
