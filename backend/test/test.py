import json
import re
import urllib.parse
import datetime
from typing import Dict, Any, List
from curl_cffi import requests

def get_now_kst() -> datetime.datetime:
    """한국 표준시(KST) 기준 현재 시간 반환"""
    return datetime.datetime.now()

def extract_products_from_html(html_text: str) -> List[Dict[str, Any]]:
    """HTML 내부에 숨겨진 var products = [...]; 혹은 상품 정보를 추출한다."""
    try:
        match = re.search(r"var\s+products\s*=\s*(\[.*?\]);", html_text, re.DOTALL)
        if match:
            return json.loads(match.group(1))
    except:
        pass

    try:
        match = re.search(r"var\s+gdsList\s*=\s*(\[.*?\]);", html_text, re.DOTALL)
        if match:
            return json.loads(match.group(1))
    except:
        pass

    try:
        match = re.search(r"products\s*:\s*(\[.*?\]),", html_text, re.DOTALL)
        if match:
            return json.loads(match.group(1))
    except:
        pass
        
    return []

def get_gugus_data(keyword: str, max_pages: int = 1) -> Dict[str, Any]:
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8",
        "Content-Type": "application/json",
        "Referer": "https://www.gugus.co.kr/",
    }

    safe_keyword = urllib.parse.quote(keyword)
    init_url = f"https://www.gugus.co.kr/search/viewSearchList?searchTerm={safe_keyword}"
    
    try:
        session = requests.Session()
        res = session.get(init_url, headers=headers, impersonate="chrome110", allow_redirects=True)
        
        final_url = res.url
        is_brand_page = "/search/" not in final_url
        
        brand_id = None
        
        if is_brand_page:
            match = re.search(r"fixBrndNo\s*[:=]\s*(\d+)", res.text)
            if match:
                brand_id = int(match.group(1))
                print(f"[Info] 브랜드 페이지로 인식됨 (Brand ID: {brand_id})")
        
        total_to_fetch = max_pages * 50
        all_raw_data = []
        items_per_request = 10000
        
        current_page = 1
        print(f"\n--- '{keyword}' 데이터 수집 시작 (최대 {total_to_fetch}개) ---")
        
        while len(all_raw_data) < total_to_fetch:
            fetch_count = min(items_per_request, total_to_fetch - len(all_raw_data))
            if fetch_count <= 0:
                break
                
            if brand_id:
                api_url = "https://www.gugus.co.kr/goodsList/selectListGoodsBase"
                payload = {
                    "perPage": fetch_count,
                    "page": current_page,
                    "uperCategoryList": [], "categoryList": [], "brandList": [brand_id],
                    "modelList": [], "gradeList": [], "propertyList": [], "shopList": [],
                    "excludeTradingYn": "N", "purcvPsbYn": "N", "sortOrder": "registDate"
                }
            else:
                api_url = "https://www.gugus.co.kr/search/selectListSearchGoods"
                payload = {
                    "perPage": fetch_count,
                    "page": current_page,
                    "searchTerm": keyword,
                    "sortOrder": "registDate"
                }

            api_res = session.post(api_url, headers=headers, json=payload, impersonate="chrome110")
            
            if api_res.status_code == 200:
                page_items = extract_products_from_html(api_res.text)
                items_count = len(page_items) if page_items else 0
                
                # [추가된 부분] 콘솔에서 페이지별 현황 확인
                print(f"[Page {current_page}] API 요청 완료 | 가져온 데이터 수: {items_count}개")
                print(f"    ㄴ 사용된 Payload: {payload}")
                
                # [추가된 부분] 페이지별 Payload 및 응답 결과를 JSON 파일로 저장
                debug_data = {
                    "page": current_page,
                    "api_url": api_url,
                    "payload": payload,
                    "items_count": items_count,
                    "items": page_items if page_items else []
                }
                debug_filename = f"gugus_debug_page{current_page}_{keyword}.json"
                with open(debug_filename, "w", encoding="utf-8") as f:
                    json.dump(debug_data, f, ensure_ascii=False, indent=2)
                print(f"    ㄴ 상세 결과 저장 완료: {debug_filename}\n")

                if not page_items:
                    break
                
                all_raw_data.extend(page_items)
                
                if items_count < fetch_count: 
                    break
                current_page += 1
            else:
                print(f"[gugus] API Error: {api_res.status_code}")
                break

        # 전체 원본 데이터 저장
        try:
            with open(f"gugus_data_ALL_{keyword}.json", "w", encoding="utf-8") as f:
                json.dump(all_raw_data, f, ensure_ascii=False, indent=2)
        except:
            pass

        # 공통 형식으로 변환 로직 (기존과 동일)
        recent_sales = []
        now_str = get_now_kst().strftime("%Y-%m-%d")
        
        for item in all_raw_data:
            price = int(item.get("prstSalePrc", 0))
            gds_no = item.get("gdsNo")
            
            reg_dtm = item.get("regDtm", "")
            dsp_dtm = item.get("dspStrtDtm", "")
            ltly_dtm = item.get("ltlyRegDtm", "")
            
            list_date_raw = dsp_dtm or reg_dtm or ltly_dtm
            list_date = list_date_raw.split("T")[0] if list_date_raw else now_str
            
            sale_stat = item.get("saleStatNm", "")
            updt_dtm = item.get("updtStdDtm") or item.get("ltlyRegDtm")
            
            is_sold = (sale_stat == "거래진행중" or item.get("invtStatCd") == "INVT_STAT61")
            sale_date = updt_dtm.split("T")[0] if is_sold and updt_dtm else None

            recent_sales.append({
                "product_id": str(gds_no),
                "size": item.get("sizePrptValNm") or "FREE",
                "price": price,
                "fast_delivery": 0,
                "url": f"https://www.gugus.co.kr/goods/viewGoods?goodsNo={gds_no}" if gds_no else "",
                "image_url": f"https://image.gugus.co.kr{item.get('gdsImgUrl')}" if item.get('gdsImgUrl') else item.get("mainImgUrl", ""),
                "name": item.get("gdsNm", ""),
                "list_date": list_date,
                "sale_date": sale_date
            })

        prices = [int(item.get("prstSalePrc", 0)) for item in all_raw_data if int(item.get("prstSalePrc", 0)) > 0]
        avg_price = sum(prices) / len(prices) if prices else 0
        lowest_ask = min(prices) if prices else 0

        result = {
            "id": f"GUGUS_{keyword}",
            "name": f"[구구스] {keyword}",
            "translated_name": keyword,
            "brand": "GUGUS",
            "category": "중고명품",
            "release_date": None,
            "original_price": 0,
            "model_number": keyword,
            "image_url": all_raw_data[0].get("mainImgUrl") if all_raw_data else None,
            "last_sale_price": int(avg_price),
            "last_price_normal": int(avg_price),
            "last_price_fast": 0,
            "lowest_ask": lowest_ask,
            "highest_bid": 0,
            "total_sales": len(all_raw_data),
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

    except Exception as e:
        print(f"[gugus] Error: {e}")
        return {
            "platform": "gugus",
            "error": str(e),
            "recent_sales": []
        }

if __name__ == "__main__":
    # max_pages를 3으로 늘려 여러 페이지 동작을 확인해보세요.
    res = get_gugus_data("지갑", max_pages=10)
    
    print(f"\n--- 최종 처리 결과 ---")
    print(f"수집된 매물 수: {len(res['recent_sales'])}건")
    if res['recent_sales']:
        sold_items = [s for s in res['recent_sales'] if s['sale_date']]
        print(f"체결 완료 항목 수: {len(sold_items)}건\n")
        
        for i, item in enumerate(res['recent_sales'][:3]):
            print(f"[{i+1}] {item['name']} | 가격: {item['price']} | 등록: {item['list_date']} | 체결: {item['sale_date']}")
            print(f"    URL: {item['url']}")
        
        if sold_items:
            print(f"\n[체결 완료 건 상세 예시]")
            target = sold_items[0]
            print(f"상품명: {target['name']}")
            print(f"등록일: {target['list_date']}, 체결일: {target['sale_date']}")