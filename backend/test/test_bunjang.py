import asyncio
import json
from curl_cffi import requests

async def test_bunjang_search(keyword: str):
    # 번개장터 검색 API (PC 웹 분석 기반 예상 URL)
    url = f"https://api.bunjang.co.kr/api/1/find_v2.json?q={keyword}&order=date&page=0&request_id=20240324141604&stat_device=w&n=100&stat_category_required=1&req_ref=search&version=4"
    
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36",
        "Accept": "application/json, text/plain, */*",
        "Origin": "https://m.bunjang.co.kr",
        "Referer": "https://m.bunjang.co.kr/",
    }

    try:
        response = requests.get(url, headers=headers, impersonate="chrome110")
        print(f"Status Code: {response.status_code}")
        
        if response.status_code == 200:
            data = response.json()
            list_data = data.get("list", [])
            print(f"Total found: {data.get('num_founds')}")
            print(f"Returned items: {len(list_data)}")
            
            # 처음 2개 항목 출력
            for item in list_data[:2]:
                print({
                    "pid": item.get("pid"),
                    "name": item.get("name"),
                    "price": item.get("price"),
                    "update_time": item.get("update_time"),
                    "created_at": item.get("created_at"),
                    "time": item.get("time"),
                    "status": item.get("status")
                })
        else:
            print("Failed to fetch:", response.text[:200])
    except Exception as e:
        print("Error:", str(e))

if __name__ == "__main__":
    import sys
    keyword = sys.argv[1] if len(sys.argv) > 1 else "DZ5485-612"
    asyncio.run(test_bunjang_search(keyword))
