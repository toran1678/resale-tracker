import json
import re
import urllib.parse
import datetime
from typing import Dict, Any, List
import requests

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

    # 방법 4: 페이지 2+ - wishProduct({"gdsNo":...}, this) onclick 속성에서 추출
    try:
        import html as html_lib
        raw_items = re.findall(r'onclick="wishProduct\((\{.*?\})\s*,\s*this\)"', html_text, re.DOTALL)
        if raw_items:
            results = []
            for raw in raw_items:
                try:
                    decoded = html_lib.unescape(raw)
                    item = json.loads(decoded)
                    results.append(item)
                except:
                    continue
            if results:
                return results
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
    # result-view endpoint properly triggers brand redirects for luxury brands
    init_url = f"https://www.gugus.co.kr/search/result-view?searchTerm={safe_keyword}"
    
    try:
        session = requests.Session()
        res = session.get(init_url, headers=headers, allow_redirects=True, timeout=15)
        
        final_url = res.url
        is_brand_page = "/search/" not in final_url
        
        brand_id = None
        
        if is_brand_page:
            match = re.search(r"fixBrndNo\s*[:=]\s*(\d+)", res.text)
            if match:
                brand_id = int(match.group(1))
                print(f"[Info] 브랜드 페이지로 인식됨 (Brand ID: {brand_id})")
            else:
                # Fallback for other patterns found in brand pages
                match = re.search(r"\"brndNo\"\s*:\s*(\d+)", res.text)
                if match:
                    brand_id = int(match.group(1))
                    print(f"[Info] 브랜드 페이지로 인식됨 (brndNo: {brand_id})")
        
        PER_PAGE = 20  # 구구스 API 페이지당 반환 개수
        all_raw_data = []
        
        print(f"\n--- '{keyword}' 데이터 수집 시작 (최대 {max_pages}페이지 = {max_pages * PER_PAGE}개) ---")
        
        for current_page in range(1, max_pages + 1):
            if brand_id:
                api_url = "https://www.gugus.co.kr/goodsList/selectListGoodsBase"
                payload = {
                    "perPage": PER_PAGE,
                    "page": current_page,
                    "uperCategoryList": [], "categoryList": [], "brandList": [brand_id],
                    "modelList": [], "gradeList": [], "propertyList": [], "shopList": [],
                    "excludeTradingYn": "N", "purcvPsbYn": "N", "sortOrder": "registDate"
                }
            else:
                api_url = "https://www.gugus.co.kr/search/selectOpenSearchGoods"
                payload = {
                    "perPage": PER_PAGE,
                    "page": current_page,
                    "uperCategoryList": [], "categoryList": [], "brandList": [], "modelList": [],
                    "gradeList": [], "propertyList": [], "shopList": [],
                    "excludeTradingYn": "N", "purcvPsbYn": "N", "orginSearchTermYn": "Y",
                    "sortOrder": "ltlyRegDtm", "searchTerm": keyword
                }

            try:
                api_res = session.post(api_url, headers=headers, json=payload, timeout=15)
                
                if api_res.status_code == 200:
                    page_items = extract_products_from_html(api_res.text)
                    items_count = len(page_items) if page_items else 0
                    
                    print(f"[Page {current_page}] 가져온 데이터: {items_count}개")
                    
                    if not page_items:
                        break  # 마지막 페이지 도달
                    
                    all_raw_data.extend(page_items)
                    
                    if items_count < PER_PAGE:  # 마지막 페이지 감지 (결과가 perPage보다 적음)
                        break
                else:
                    print(f"[gugus] API Error: {api_res.status_code}")
                    break
            except Exception as e:
                print(f"[gugus] Request Error: {e}")
                break

        # 전체 원본 데이터 저장 (분석용 - 이제 필요 시에만 해제)
        # try:
        #     with open(f"gugus_data_{keyword}.json", "w", encoding="utf-8") as f:
        #         json.dump(all_raw_data, f, ensure_ascii=False, indent=2)
        # except:
        #     pass

        # 공통 형식으로 변환 루프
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
            "product_id": keyword, # DB 일관성을 위해 keyword를 ID로 사용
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
