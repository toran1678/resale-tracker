import datetime
import urllib.parse
from datetime import timezone, timedelta
from typing import Dict, Any
import requests

def get_now_kst() -> datetime.datetime:
    """한국 표준시(KST) 기준 현재 시간 반환"""
    kst = timezone(timedelta(hours=9))
    return datetime.datetime.now(kst)

def get_joonggonara_data(keyword: str, max_pages: int = 50) -> Dict[str, Any]:
    """
    중고나라 v3 검색 API를 이용하여 특정 키워드에 대한 매물 데이터를 수집하고 통계를 계산합니다.
    """
    url = "https://search-api.joongna.com/v3/search/app"
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36",
        "Content-Type": "application/json",
        "OS-Type": "2",
        "Accept": "application/json",
    }
    
    all_active_items = []
    all_sold_items = []
    all_items = [] # 체결 내역 가공을 위해 전체 아이템 보관
    
    # 🔥 중복 및 불량 데이터 식별을 위한 Set 보관소
    seen_identifiers = set()
    
    # "SALE_Y" 파라미터로 판매중+판매완료 통합 수집 (이중 루프 제거)
    for page in range(max_pages): 
        payload = {
            "categoryFilter": [{"categoryDepth": 0, "categorySeq": 0}],
            "firstQuantity": 50,
            "jnPayYn": "ALL",
            "keywordSource": "INPUT_KEYWORD",
            "osType": 2,
            "page": page,
            "parcelFeeYn": "ALL",
            "priceFilter": {"maxPrice": 100000000, "minPrice": 0},
            "quantity": 50,
            "registPeriod": "ALL",
            "sort": "RECENT_SORT",
            "searchWord": keyword,
            "filterTypeCheckoutByUser": False,
            "adjustSearchKeyword": True,
            "saleYn": "SALE_Y" # 이 파라미터 하나로 전체 수집
        }
        
        try:
            res = requests.post(url, headers=headers, json=payload, proxies={})
            if res.status_code != 200:
                raise Exception(f"[joonggonara] API request failed with status {res.status_code}: {res.text[:100]}")
                
            data = res.json()
            items = data.get("data", {}).get("items", [])
            
            if not items:
                break
                
            # 수집된 아이템을 state 기준으로 즉시 분류
            for item in items:
                # 🔥 1. 광고/배너 등 상품이 아닌 데이터 제외
                if item.get("objectType") != "product":
                    continue
                
                seq = item.get("seq")
                
                # 🔥 2. 고유 번호(seq)가 없거나 0인 유령 매물 제외
                if not seq or seq == 0:
                    continue
                    
                # 🔥 3. 이미 수집한 번호라면 중복 차단
                if seq in seen_identifiers:
                    continue
                
                # 검문소 통과: 정상 매물이므로 식별자 등록
                seen_identifiers.add(seq)
                
                all_items.append(item)
                state = item.get("state", -1)
                if state == 0:
                    all_active_items.append(item)
                else: # state 3 등 판매완료 처리
                    all_sold_items.append(item)
            
            if len(items) < 50:
                break # 마지막 페이지면 종료
                
        except Exception as e:
            if page == 0:
                raise e
            print(f"[joonggonara] Page {page} Error: {e}")
            break

    if not all_active_items:
        all_active_items = [] # 방어 코드

    # 1. 가격 추출 (현재 판매중만)
    prices = []
    for item in all_active_items:
        try:
            p = int(item.get("price", 0))
            if p > 0: prices.append(p)
        except: continue
        
    lowest_ask = min(prices) if prices else 0
    avg_price = sum(prices) / len(prices) if prices else 0
    
    # 2. 대표명 추출 (첫 번째 항목의 이름 혹은 검색어)
    rep_name = str(all_active_items[0].get("title", keyword)) if all_active_items else keyword

    # 최근 판매가 (가장 최근 팔린 금액)
    real_last_sale_price = 0
    if all_sold_items:
        try:
            real_last_sale_price = int(all_sold_items[0].get("price", 0))
        except:
            pass
    if real_last_sale_price == 0:
        real_last_sale_price = int(avg_price)

    now = get_now_kst().replace(tzinfo=None) # 계산 편의를 위해 naive로 변경

    # 3. 체결 내역 가공 (전체 수집된 all_items를 대상으로 가공)
    recent_sales = []
    for item in all_items:
        try:
            p = int(item.get("price", 0))
            if p <= 0: continue
            
            # sortDate 예: "2026-03-01 03:52:58"
            sort_date_str = item.get("sortDate") or item.get("registDate") or item.get("regDate") or ""
            try:
                if " " in sort_date_str:
                    dt = datetime.datetime.strptime(sort_date_str, "%Y-%m-%d %H:%M:%S")
                elif "-" in sort_date_str:
                    dt = datetime.datetime.strptime(sort_date_str, "%Y-%m-%d")
                else:
                    dt = now
            except:
                dt = now
                
            date_str = dt.strftime("%Y-%m-%d")
            seq = item.get("seq", "")
            state = item.get("state", -1)
            
            sale_data = {
                "product_id": str(seq),
                "size": "단일/기타",
                "price": p,
                "fast_delivery": 0,
                "timestamp": sort_date_str,
                "url": f"https://web.joongna.com/product/{seq}" if seq else "",
                "image_url": item.get("url", ""),
                "name": item.get("title") or rep_name
            }
            
            # state 값에 따라 날짜 제어
            if state == 0: # 판매 중
                sale_data["list_date"] = date_str
                sale_data["sale_date"] = None
            else: # 판매 완료 (state == 3 등)
                sale_data["list_date"] = date_str
                sale_data["sale_date"] = date_str
                
            recent_sales.append(sale_data)
        except Exception as e:
            continue

    # 공통 반환 구조
    result = {
        "id": keyword,
        "name": f"[중나] {rep_name}",
        "translated_name": f"[중나] {keyword}",
        "brand": "JOONGGONARA",
        "category": "일반매물",
        "release_date": None,
        "original_price": 0,
        "model_number": keyword,
        "image_url": all_active_items[0].get("image", all_active_items[0].get("url", None)) if all_active_items else None,
        "last_sale_price": real_last_sale_price,
        "last_price_normal": int(avg_price),
        "last_price_fast": 0,
        "lowest_ask": lowest_ask,
        "highest_bid": 0,
        "total_sales": len(prices), # 현재 판매중인 매물 수로 유지
        "change_value": 0,
        "change_percentage": 0.0,
        "price_premium": 0,
        "price_premium_pct": 0.0,
        "wish_count": 0,
        "review_count": 0,
        "size_options": [{"size": "단일/기타", "lowest_ask": lowest_ask, "highest_bid": 0}],
        "recent_sales": recent_sales,
    }
    
    return result

if __name__ == "__main__":
    import json
    data = get_joonggonara_data("닌텐도", max_pages=1)
    # 디버깅 용 출력
    print(f"상품명: {data['name']}")
    print(f"평균호가: {data['last_price_normal']}원, 최저가: {data['lowest_ask']}원")
    print(f"총 매물 건수(판매중): {data['total_sales']}건")
    if data['recent_sales']:
        print(f"최근 매물: 등록일 {data['recent_sales'][0]['list_date']} / 체결일 {data['recent_sales'][0]['sale_date']} / {data['recent_sales'][0]['price']}원")
        