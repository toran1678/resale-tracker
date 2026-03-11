
import sys
import os
# 현재 디렉토리를 path에 추가
sys.path.append(os.getcwd())

from fruits_scraper import get_fruits_data
import json

def test():
    keyword = "샤넬"
    print(f"'{keyword}' 검색 테스트 시작 (6페이지 수집 시도)...")
    result = get_fruits_data(keyword, max_pages=6)
    
    items = result.get("recent_sales", [])
    print(f"수집된 아이템 수: {len(items)}")
    
    if items:
        for i, item in enumerate(items[:3]):
            print(f"[{i+1}] {item['name']}")
            print(f"    가격: {item['price']} | 상태: {item['status']} | 조건: {item['condition']}")
            print(f"    URL: {item['url']}")
            print(f"    ID: {item['product_id']}")
    
    raw_file = result.get("raw_file")
    if raw_file and os.path.exists(raw_file):
        print(f"원본 데이터 파일 생성됨: {raw_file}")
    else:
        print("원본 데이터 파일 생성 실패")

if __name__ == "__main__":
    test()
