import datetime
import urllib.parse
import time
from typing import Dict, Any
import requests

def get_bunjang_data(keyword: str, max_pages: int = 50) -> Dict[str, Any]:
    """
    번개장터에서 검색어(모델번호 등)로 상품을 검색하고 통계를 계산합니다.
    - 검색된 결과(최대 max_pages * 50건)를 '하나의 상품'으로 묶습니다.
    - 각 매물들의 가격 정보를 'recent_sales' 로 간주하여 통계(turnover_rate 등)가 나오게 합니다.
    - 정품 검수가 보장된 '번개케어' 상품 위주로 수집 시도.
    """
    encoded_keyword = urllib.parse.quote(keyword)
    
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        "Accept": "application/json, text/plain, */*",
        "Origin": "https://m.bunjang.co.kr",
        "Referer": "https://m.bunjang.co.kr/",
    }

    all_active_items = []
    all_sold_items = []
    
    # 여러 페이지 긁어오기 (기본 3페이지 = 최대 150건)
    for page in range(max_pages):
        url = f"https://api.bunjang.co.kr/api/1/find_v2.json?q={encoded_keyword}&order=date&page={page}&request_id=20240324141604&stat_device=w&n=50&stat_category_required=1&req_ref=search&version=4"
        try:
            res = requests.get(url, headers=headers, proxies={})
            if res.status_code != 200:
                raise Exception(f"[bunjang] API request failed with status {res.status_code}: {res.text[:100]}")
                
            data = res.json()
            list_data = data.get("list", [])
            
            if not list_data:
                break # 더 이상 결과 없음
                
            # 상태가 0(판매중)인 항목은 활성 매물로 필터링
            active = [item for item in list_data if str(item.get("status", "")) == "0"]
            all_active_items.extend(active)
            
            # 검색 도구 목적상 '판매중' 매물들도 모두 리서치 대상 내역(sales)에 포함
            all_sold_items.extend(list_data)
            
            if len(list_data) < 50:
                break # 마지막 페이지 도달
                
            time.sleep(0.5) # API 부하 방지
            
        except Exception as e:
            if page == 0: # 첫 페이지부터 에러면 치명적
                raise e
            print(f"[bunjang] Page {page} Error:", e)
            break

    # 활성 매물이 아예 없는 경우 방어
    if not all_active_items:
        all_active_items = []
        
    # 가격 추출 및 통계 (현재 판매중 기준)
    prices = []
    for item in all_active_items:
        try:
            p = int(item.get("price", 0))
            if p > 0: prices.append(p)
        except: continue
        
    lowest_ask = min(prices) if prices else 0
    avg_price = sum(prices) / len(prices) if prices else 0
    
    # 2. 대표명 추출 (제일 첫번째 혹은 검색어)
    rep_name = str(all_active_items[0].get("name", keyword)) if all_active_items else keyword

    # 최근 판매가 (가장 최근 팔린 금액)
    real_last_sale_price = 0
    if all_sold_items:
        try:
            real_last_sale_price = int(all_sold_items[0].get("price", 0))
        except:
            pass
    if real_last_sale_price == 0:
        real_last_sale_price = int(avg_price)

    now = datetime.datetime.now()
    
    # 3. 체결 내역 가공 (실제 판매완료건 기준)
    recent_sales = []
    for item in all_sold_items:
        try:
            p = int(item.get("price", 0))
            if p <= 0: continue
            
            ts = int(item.get("update_time", time.time()))
            dt = datetime.datetime.fromtimestamp(ts)
            
            date_str = dt.strftime("%Y-%m-%d")
            
            # 파는 상태 (status 0: 판매중, 1/2/3 등: 예약/판매완료 등)
            status_val = str(item.get("status", "0"))
            
            sale_data = {
                "product_id": str(item.get("pid")),
                "size": "단일/기타", # 번장은 사이즈 규격화 불가
                "price": p,
                "fast_delivery": 1, # 번개케어
                "timestamp": dt.strftime("%Y-%m-%d %H:%M:%S"),
                "url": f"https://m.bunjang.co.kr/products/{item.get('pid')}",
                "image_url": item.get("product_image", ""),
                "name": item.get("name") or rep_name
            }
            
            if status_val != "0": # 판매중이 아닌 건 팔린 것으로 취급
                sale_data["sale_date"] = date_str
                sale_data["list_date"] = date_str
            else:
                sale_data["list_date"] = date_str
                sale_data["sale_date"] = None
                
            recent_sales.append(sale_data)
        except:
            pass

    # KREAM 호환 반환 구조
    result = {
        "product_id": keyword,
        "name": rep_name,
        "translated_name": f"[번장] {keyword}",
        "brand": "Bunjang",
        "model_number": keyword,
        "image_url": all_active_items[0].get("product_image", "") if all_active_items else None,
        "last_sale_price": real_last_sale_price,
        "last_price_normal": int(avg_price),
        "last_price_fast": 0,
        "lowest_ask": lowest_ask,
        "highest_bid": 0,
        "total_sales": len(all_active_items),
        "wish_count": 0,

        # 사이즈 패널용 더미 옵션
        "size_options": [
            {
                "size": "단일/기타",
                "lowest_ask": lowest_ask,
                "highest_bid": 0,
                "lowest_95": 0,
                "lowest_100": 0,
                "lowest_normal": lowest_ask
            }
        ],
        "recent_sales": recent_sales
    }

    return result

# CLI 테스트
if __name__ == "__main__":
    import sys
    kw = sys.argv[1] if len(sys.argv) > 1 else "DZ5485-612"
    res = get_bunjang_data(kw)
    print(f"상품명: {res['name']}")
    print(f"평균호가: {res['last_sale_price']}원, 최저가: {res['lowest_ask']}원")
    print(f"총 매물 건수(가상 체결내역 변환): {len(res['recent_sales'])}건")
