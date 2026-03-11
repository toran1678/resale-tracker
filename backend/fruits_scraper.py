
import json
import datetime
import os
from typing import Dict, Any, List, Optional
from curl_cffi import requests

def get_now_kst() -> datetime.datetime:
    """한국 표준시(KST) 기준 현재 시간 반환"""
    return datetime.datetime.now()

def to_base36(n: int) -> str:
    """숫자를 Base36 문자열로 변환한다 (0-9, a-z)."""
    chars = "0123456789abcdefghijklmnopqrstuvwxyz"
    if n == 0:
        return "0"
    res = ""
    while n > 0:
        n, r = divmod(n, 36)
        res = chars[r] + res
    return res

def get_fruits_data(keyword: str, max_pages: int = 1) -> Dict[str, Any]:
    """
    후루츠패밀리(Fruits Family) 데이터를 수집한다.
    GraphQL API를 사용하여 데이터를 가져온다.
    """
    url = "https://web-server.production.fruitsfamily.com/graphql"
    
    import urllib.parse
    safe_keyword = urllib.parse.quote(keyword)
    
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36",
        "Accept": "*/*",
        "Content-Type": "application/json",
        "Origin": "https://fruitsfamily.com",
        "Referer": f"https://fruitsfamily.com/search/{safe_keyword}",
    }

    all_raw_data = []
    standardized_items = []
    
    limit = 50
    
    for page in range(max_pages):
        offset = page * limit
        
        payload = {
            "operationName": "SeeProducts",
            "variables": {
                "filter": { "query": keyword },
                "sort": "POPULAR",
                "offset": offset,
                "limit": limit
            },
            "query": """
            query SeeProducts($filter: ProductFilter!, $offset: Int, $limit: Int, $sort: String) {
              searchProducts(filter: $filter, offset: $offset, limit: $limit, sort: $sort) {
                id
                title
                brand
                price
                createdAt
                category
                description
                status
                resizedSmallImages
                condition
                like_count
                __typename
              }
            }
            """
        }

        try:
            res = requests.post(url, headers=headers, json=payload, impersonate="chrome110")
            if res.status_code != 200:
                print(f"[Fruits] Error: {res.status_code}")
                break
                
            data = res.json()
            data_content = data.get("data") or {}
            products = data_content.get("searchProducts") or []
            
            if not products:
                break
                
            all_raw_data.extend(products)
            
            for p in products:
                if not p:
                    continue
                # 데이터 정규화
                p_id = p.get("id")
                title = p.get("title")
                status = p.get("status")
                
                # 날짜 처리
                created_at = p.get("createdAt", "")
                list_date = created_at[:10] if created_at else ""
                
                sale_date = ""
                if status == "sold":
                    sale_date = list_date
                
                # 이미지
                images = p.get("resizedSmallImages", [])
                image_url = images[0] if images else ""
                
                # 상세 URL (Base36 ID + URL-encoded Title 사용)
                try:
                    b36_id = to_base36(int(p_id))
                    safe_title = urllib.parse.quote(title.replace("/", " "))
                    product_url = f"https://fruitsfamily.com/product/{b36_id}/{safe_title}"
                except:
                    product_url = f"https://fruitsfamily.com/product/{p_id}/"
                
                # 상태/조건
                condition_map = {
                    "NEW": "새상품",
                    "LIKE_NEW": "미사용급",
                    "LIGHTLY_WORN": "중고(깨끗함)",
                    "WORN": "중고(사용감 있음)"
                }
                raw_condition = p.get("condition")
                display_condition = condition_map.get(raw_condition, raw_condition)
                
                item = {
                    "platform": "fruits",
                    "product_id": p_id,
                    "name": title,
                    "price": p.get("price"),
                    "sale_date": sale_date,
                    "list_date": list_date,
                    "url": product_url,
                    "image_url": image_url,
                    "size": "FREE",
                    "condition": display_condition,
                    "status": status,
                    "brand": p.get("brand")
                }
                standardized_items.append(item)
                
        except Exception as e:
            print(f"[Fruits] Exception in loop: {e}")
            break

    # 원본 데이터 저장 (분석용 - 이제 필요 시에만 해제)
    # try:
    #     filename = f"fruits_data_{keyword}.json"
    #     with open(filename, "w", encoding="utf-8") as f:
    #         json.dump(all_raw_data, f, ensure_ascii=False, indent=2)
    # except:
    #     pass

    # 메타데이터 및 결과 구성
    prices = [p.get("price", 0) for p in standardized_items if p.get("price", 0) > 0]
    avg_price = sum(prices) / len(prices) if prices else 0
    lowest_ask = min(prices) if prices else 0

    return {
        "product_id": keyword,
        "name": f"[후루츠] {keyword}",
        "translated_name": keyword,
        "brand": "FRUITS",
        "category": "빈티지 패션",
        "image_url": standardized_items[0]["image_url"] if standardized_items else None,
        "last_sale_price": int(avg_price),
        "lowest_ask": lowest_ask,
        "total_sales": len(standardized_items),
        "recent_sales": standardized_items,
        "raw_file": f"fruits_data_{keyword}.json" if all_raw_data else None
    }
