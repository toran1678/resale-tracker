import datetime
import urllib.parse
from datetime import timezone, timedelta
from typing import Dict, Any
from curl_cffi import requests

def get_now_kst() -> datetime.datetime:
    """한국 표준시(KST) 기준 현재 시간 반환"""
    kst = timezone(timedelta(hours=9))
    return datetime.datetime.now(kst)

def get_joonggonara_data(keyword: str, max_pages: int = 3) -> Dict[str, Any]:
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
    
    # 여러 페이지 수집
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
            "saleYn": "ALL", # 전체(판매중+판매완료) 매물 수집하여 내부에서 분리
            "sort": "RECENT_SORT", # 최신순
            "filterTypeCheckoutByUser": False,
            "adjustSearchKeyword": True,
            "searchWord": keyword
        }
        
        try:
            res = requests.post(url, headers=headers, json=payload, impersonate="chrome110")
            if res.status_code != 200:
                print(f"[joonggonara] Page {page} failed: {res.status_code}")
                break
                
            data = res.json()
            list_data = data.get("data", {}).get("items", [])
            
            if not list_data:
                break
                
            # 판매중(SALE_N) 매물 필터링
            active = [item for item in list_data if item.get("saleYn") == "SALE_N"]
            all_active_items.extend(active)
            
            # 판매완료(SALE_Y) 매물 필터링
            sold = [item for item in list_data if item.get("saleYn") == "SALE_Y"]
            all_sold_items.extend(sold)
            
            if len(list_data) < 50:
                break # 마지막 페이지면 종료
                
        except Exception as e:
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

    # 3. 체결 내역 가공 (실제로 팔린 SALE_Y 데이터만 사용)
    recent_sales = []
    for item in all_sold_items:
        try:
            p = int(item.get("price", 0))
            if p <= 0: continue
            
            # sortDate 예: "2026-03-01 03:52:58"
            sort_date_str = item.get("sortDate", "")
            try:
                dt = datetime.datetime.strptime(sort_date_str, "%Y-%m-%d %H:%M:%S")
            except ValueError:
                dt = now
                
            # 상대적 시간 표현 (방금 전, 1일 전 등)
            diff = now - dt
            if diff.days > 30:
                date_str = f"{diff.days // 30}달 전"
            elif diff.days > 0:
                date_str = f"{diff.days}일 전"
            elif diff.seconds >= 3600:
                date_str = f"{diff.seconds // 3600}시간 전"
            elif diff.seconds >= 60:
                date_str = f"{diff.seconds // 60}분 전"
            else:
                date_str = "방금 전"
                
            seq = item.get("seq", "")
            
            recent_sales.append({
                "sale_date": date_str,
                "size": "단일/기타",
                "price": p,
                "fast_delivery": 0, # 중고나라는 빠른 배송/검수 여부가 번개케어/KREAM과 다름
                "timestamp": sort_date_str,
                "url": f"https://web.joongna.com/product/{seq}" if seq else ""
            })
        except Exception as e:
            continue

    # KREAM 호환 반환 구조
    result = {
        "id": keyword, # 식별용 ID
        "name": f"[중나] {rep_name}",
        "translated_name": f"[중나] {keyword}",
        "brand": "JOONGGONARA",
        "category": "일반매물",
        "release_date": None,
        "original_price": 0,
        "model_number": keyword,
        "last_sale_price": int(avg_price),
        "last_price_normal": int(avg_price),
        "last_price_fast": 0,
        "lowest_ask": lowest_ask,
        "highest_bid": 0,
        "total_sales": len(prices),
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
    print(f"평균호가: {data['last_sale_price']}원, 최저가: {data['lowest_ask']}원")
    print(f"총 매물 건수: {data['total_sales']}건")
    if data['recent_sales']:
        print(f"최근 매물: {data['recent_sales'][0]['sale_date']} / {data['recent_sales'][0]['price']}원")
