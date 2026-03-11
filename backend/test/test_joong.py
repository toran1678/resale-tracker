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
        "saleYn": "SALE_Y",
        "sort": "RECENT_SORT", 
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
            
            # --- JSON 파일로 전체 데이터 저장 ---
            filename = f"joongna_data_{keyword}.json"
            with open(filename, "w", encoding="utf-8") as f:
                json.dump(data, f, ensure_ascii=False, indent=4)
            print(f"✅ 전체 데이터가 '{filename}' 파일로 저장되었습니다!\n")
            
            # --- 상태 요약 출력 ---
            print(f"Total found: {data.get('data', {}).get('totalSize')}")
            print(f"Returned items: {len(list_data)}")
            
            active_count = 0
            sold_count = 0
            
            for item in list_data:
                sale_status = item.get("saleYn", "UNKNOWN")
                if sale_status == "SALE_N":
                    active_count += 1
                elif sale_status in ["SALE_Y", "SALE_ING", "HIDDEN"]:
                    sold_count += 1
                    
            print(f"\n[현재 페이지 상태 요약]")
            print(f"판매 중(SALE_N): {active_count}개")
            print(f"판매 완료/예약/숨김(SALE_Y 등): {sold_count}개")

        else:
            print("Failed to fetch:", res.text[:200])
            
    except Exception as e:
        print("Error:", str(e))

if __name__ == "__main__":
    import sys
    keyword = sys.argv[1] if len(sys.argv) > 1 else "닌텐도" 
    asyncio.run(test_joonggonara_search(keyword))