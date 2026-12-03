import requests
import json

def test_bunjang():
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        "Accept": "application/json, text/plain, */*",
        "Origin": "https://m.bunjang.co.kr",
        "Referer": "https://m.bunjang.co.kr/",
    }
    url = "https://api.bunjang.co.kr/api/1/find_v2.json?q=%EB%82%98%EC%9D%B4%ED%82%A4&order=date&page=0&request_id=20240324141604&stat_device=w&n=50&stat_category_required=1&req_ref=search&version=4"
    res = requests.get(url, headers=headers)
    print("Bunjang status:", res.status_code)

def test_joonggonara():
    url = "https://search-api.joongna.com/v3/search/app"
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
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
        "sort": "RECENT_SORT",
        "searchWord": "나이키",
        "filterTypeCheckoutByUser": False,
        "adjustSearchKeyword": True,
        "saleYn": "SALE_Y"
    }
    res = requests.post(url, headers=headers, json=payload)
    print("Joonggonara status:", res.status_code)

if __name__ == "__main__":
    test_bunjang()
    test_joonggonara()
