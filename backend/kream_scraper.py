"""
kream_scraper.py - KREAM 크림 데이터 수집 모듈

[공개 API] get_product_info(product_id)  : 상품 기본 정보 + 마켓 가격 + 사이즈별 입찰
[인증 API] get_recent_sales / get_all_sales : 체결 내역 (Bearer 토큰 필요)
"""

import json
from datetime import datetime, timezone, timedelta
from pathlib import Path
from typing import Optional
from curl_cffi import requests

TOKEN_FILE = Path(__file__).parent / "kream_token.json"


def get_now_kst() -> str:
    kst = timezone(timedelta(hours=9))
    return datetime.now(kst).strftime("%Y%m%d%H%M%S+0900")


def load_token() -> Optional[str]:
    if TOKEN_FILE.exists():
        return json.loads(TOKEN_FILE.read_text(encoding="utf-8")).get("token")
    return None


def build_headers(token: Optional[str] = None) -> dict:
    h = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Safari/537.36",
        "Accept": "application/json, text/plain, */*",
        "X-Kream-Api-Version": "54",
        "X-Kream-Client-Datetime": get_now_kst(),
        "X-Kream-Web-Build-Version": "26.2.1",
        "X-Kream-Web-Request-Secret": "kream-djscjsghdkd",
        "X-Kream-Device-Id": "web;340c907e-fb6c-4c19-b547-49b14299019e",
        "Origin": "https://kream.co.kr",
        "Referer": "https://kream.co.kr/",
    }
    if token:
        h["Authorization"] = f"Bearer {token}"
    return h


def _get(url: str, token: Optional[str] = None) -> Optional[dict]:
    r = requests.get(url, headers=build_headers(token), impersonate="chrome120")
    if r.status_code == 200:
        return r.json()
    print(f"[WARN] {r.status_code} {url}: {r.text[:150]}")
    return None


# ── 상품 기본 정보 (공개) ─────────────────────────────────────────────────────

def get_product_info(product_id: str) -> Optional[dict]:
    import urllib.parse
    safe_product_id = urllib.parse.quote(product_id)
    data = _get(f"https://api.kream.co.kr/api/p/products/{safe_product_id}")
    if not data:
        return None

    release = data.get("release", {})
    market  = data.get("market",  {})
    brand   = data.get("brand",   {})
    info    = data.get("additional_info", {})
    summary = data.get("sales_summary", {})

    size_options = []
    for opt in data.get("sales_options", []):
        po = opt.get("product_option", {})
        size_options.append({
            "size":          po.get("name"),
            "lowest_ask":    opt.get("lowest_ask"),
            "highest_bid":   opt.get("highest_bid"),
            "lowest_95":     opt.get("lowest_95"),
            "lowest_100":    opt.get("lowest_100"),
            "lowest_normal": opt.get("lowest_normal"),
        })

    return {
        "id":              release.get("id"),
        "name":            release.get("name"),
        "translated_name": release.get("translated_name"),
        "brand":           brand.get("name"),
        "category":        release.get("category"),
        "release_date":    info.get("release_date"),
        "original_price":  info.get("original_price"),
        "model_number":    info.get("style_code"),
        "last_sale_price":   market.get("last_sale_price"),
        "last_price_normal": market.get("last_price_normal"),
        "last_price_fast":   market.get("last_price_verified_fast"),
        "lowest_ask":        market.get("lowest_ask"),
        "highest_bid":       market.get("highest_bid"),
        "total_sales":       market.get("total_sales"),
        "change_value":      market.get("change_value"),
        "change_percentage": market.get("change_percentage"),
        "price_premium":     market.get("pricepremium"),
        "price_premium_pct": market.get("pricepremium_percentage"),
        "wish_count":        summary.get("wish_count"),
        "review_count":      summary.get("review_count"),
        "size_options":      size_options,
    }


# ── 체결 내역 (인증 필요) ─────────────────────────────────────────────────────

def get_recent_sales(product_id: str, token: str, per_page: int = 50,
                     cursor: Optional[str] = None) -> dict:
    url = f"https://api.kream.co.kr/api/p/products/{product_id}/sales?per_page={per_page}"
    if cursor:
        url += f"&cursor={cursor}"
    data = _get(url, token=token)
    if not data:
        return {"items": [], "next_cursor": None, "total": 0}
    items = [{
        "price":         item.get("price"),
        "size":          item.get("option"),
        "date":          item.get("date_created"),
        "fast_delivery": item.get("is_immediate_delivery_item"),
    } for item in data.get("items", [])]
    return {"items": items, "next_cursor": data.get("next_cursor"), "total": data.get("total")}


def get_all_sales(product_id: str, token: str, max_pages: int = 20) -> list:
    all_items, cursor = [], None
    for page in range(max_pages):
        result = get_recent_sales(product_id, token, per_page=50, cursor=cursor)
        all_items.extend(result["items"])
        cursor = result.get("next_cursor")
        if not cursor:
            print(f"[Sales] 완료: {len(all_items)}건 (총 {result['total']}건)")
            break
        print(f"[Sales] 페이지 {page+1}: {len(result['items'])}건 (누적 {len(all_items)}건)")
    return all_items
