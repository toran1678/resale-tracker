
import json
import re
import urllib.parse
from kream_scraper import search_product_by_keyword, get_product_info

def test_kream_flow(keyword: str):
    print(f"--- KREAM Flow Test: '{keyword}' ---")
    
    # 1. ID 검색 (HTML 파싱 방식)
    product_id = search_product_by_keyword(keyword)
    print(f"Step 1: Search Result ID = {product_id}")
    
    if not product_id:
        print("!! Failed to find product ID.")
        return

    # 2. 정보 수집 (API 조합 방식)
    info = get_product_info(product_id)
    if info:
        print(f"Step 2: Info Success")
        print(f" - Name: {info.get('name')}")
        print(f" - KR Name: {info.get('translated_name')}")
        print(f" - Brand: {info.get('brand')}")
        print(f" - Model: {info.get('model_number')}")
        print(f" - Price: {info.get('last_sale_price')}")
        print(f" - Image: {info.get('image_url')}")
        
        sizes = info.get('size_options', [])
        print(f" - Sizes: {len(sizes)} options")
        for s in sizes[:5]: # 상위 5개만 출력
            print(f"   * Size: {s.get('size')}, Config: {s.get('configuration')}, Ask: {s.get('lowest_ask')}")
    else:
        print("!! Failed to get product info.")

if __name__ == "__main__":
    import sys
    kw = sys.argv[1] if len(sys.argv) > 1 else "샤넬"
    test_kream_flow(kw)
