from curl_cffi import requests
import json
import re
import time
import html
import urllib.parse
from datetime import datetime, timezone, timedelta
from pathlib import Path
from typing import Optional, List, Dict, Any
# import requests

from config import TOKEN_FILE

def get_now_kst() -> str:
    kst = timezone(timedelta(hours=9))
    return datetime.now(kst).strftime("%Y%m%d%H%M%S+0900")

def load_token_data() -> Dict[str, Optional[str]]:
    if TOKEN_FILE.exists():
        try:
            content = TOKEN_FILE.read_text(encoding="utf-8")
            data = json.loads(content)
            if "device_id" in data:
                return data
            return {"token": data.get("token")}
        except:
            pass
    return {}

def load_token() -> Optional[str]:
    return load_token_data().get("token")

def save_token(token: str, device_id: str = None):
    data = {"token": token.strip()}
    if device_id:
        data["device_id"] = device_id.strip()
    TOKEN_FILE.write_text(json.dumps(data, indent=2), encoding="utf-8")

def build_headers(token_data: Optional[Dict[str, str]] = None) -> dict:
    token = token_data.get("token") if token_data else None
    device_id = token_data.get("device_id") if token_data else None
    
    h = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36",
        "Accept": "application/json, text/plain, */*",
        "Accept-Language": "ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7,en-GB;q=0.6",
        "X-Kream-Api-Version": "56",
        "X-Kream-Client-Datetime": get_now_kst(),
        "X-Kream-Web-Build-Version": "26.4.2",
        "X-Kream-Web-Request-Secret": "kream-djscjsghdkd",
        "X-Kream-Device-Id": device_id or "web;340c907e-fb6c-4c19-b547-49b14299019e",
        "Origin": "https://www.kream.co.kr",
        "Referer": "https://www.kream.co.kr/",
        "priority": "u=1, i",
        "sec-ch-ua": '"Chromium";v="146", "Not-A.Brand";v="24", "Google Chrome";v="146"',
        "sec-ch-ua-mobile": "?0",
        "sec-ch-ua-platform": '"Windows"',
        "sec-fetch-dest": "empty",
        "sec-fetch-mode": "cors",
        "sec-fetch-site": "same-site",
    }
    if token:
        clean = token.strip()
        if not clean.lower().startswith("bearer "):
            h["Authorization"] = f"Bearer {clean}"
        else:
            h["Authorization"] = clean
    return h

def _get(url: str, token_data: Optional[Dict[str, str]] = None, **kwargs) -> Optional[requests.Response]:
    headers = build_headers(token_data)
    
    # 동적 Referer 설정
    if "products/" in url:
        m = re.search(r'/products/([^/]+)', url)
        if m: headers["Referer"] = f"https://kream.co.kr/products/{m.group(1)}"
    else:
        headers["Referer"] = "https://kream.co.kr/"
        
    if "headers" in kwargs:
        headers.update(kwargs.pop("headers"))

    # curl_cffi 특화 옵션
    kwargs.setdefault("impersonate", "chrome")
    kwargs.setdefault("timeout", 15)

    for attempt in range(2):
        try:
            res = requests.get(url, headers=headers, **kwargs)
            if res.status_code == 401:
                print(f"[DEBUG] 401 Unauthorized: {url}")
                raise Exception("KREAM_AUTH_REQUIRED")
            return res
        except Exception as e:
            if attempt == 1: raise e
            time.sleep(1)
    return None

def search_product_by_keyword(keyword: str) -> Optional[str]:
    """검색 페이지 HTML에서 상품 ID 추출 (ID/키워드 모두 지원)"""
    if not keyword: return None
    keyword = keyword.strip()
    if keyword.isdigit(): return keyword

    safe_kw = urllib.parse.quote(keyword)
    
    # 1. HTML 기반 우선 탐색 (API 차단 회피)
    search_url = f"https://kream.co.kr/search?keyword={safe_kw}&tab=products"
    res = _get(search_url, headers={"Accept": "text/html"})
    if res and res.status_code == 200:
        ids = re.findall(r'/products/(\d+)', res.text)
        if ids: return ids[0]

    # 2. API 폴백
    api_url = f"https://api.kream.co.kr/api/p/products?keyword={safe_kw}&per_page=1"
    res_api = _get(api_url)
    if res_api and res_api.status_code == 200:
        data = res_api.json()
        if data.get("items"): return str(data["items"][0]["id"])
    return None

def safe_unescape(text: Any) -> Optional[str]:
    if text is None: return None
    if not isinstance(text, str): return str(text)
    return html.unescape(text).replace("&amp;", "&").strip()

def classify_kream_option(option: Optional[str]) -> Dict[str, Optional[str]]:
    if not option: return {"size": None, "configuration": None}
    
    clean = safe_unescape(option)
    size_patterns = [
        r'^\d+(\.\d+)?(mm|cm)?$',                      
        r'^(XS|S|M|L|XL|XXL|XXXL|XXXXL|FREE|OS|ONE SIZE)$',
        r'^US\s*\d+(\.\d+)?$',                         
        r'^UK\s*\d+(\.\d+)?$',                         
        r'^\d+\(.*\)$',                                
    ]
    
    is_size = False
    for p in size_patterns:
        if re.match(p, clean, re.IGNORECASE):
            is_size = True
            break
            
    if is_size: return {"size": clean, "configuration": None}
    else: return {"size": "ONE SIZE", "configuration": clean}

def get_product_info(product_id: str) -> Optional[dict]:
    """상품 정보 수집"""
    pdp_url = f"https://kream.co.kr/products/{product_id}"
    res = _get(pdp_url, headers={"Accept": "text/html"})
    
    # 기본 정보 폴백 (수집 중단 방지)
    info = {
        "id": str(product_id),
        "name": f"Product {product_id}",
        "translated_name": None,
        "brand": None,
        "model_number": None,
        "image_url": None,
        "release_price": None,
        "last_sale_price": None,
        "size_options": [],
    }

    if not res or res.status_code != 200:
        print(f"[WARN] PDP page unreachable for {product_id}, using basic info.")
        return info

    html_content = res.text
    title_m = re.search(r'<title>(.*?)<\/title>', html_content)
    if title_m:
        parts = [p.strip() for p in re.split(r'[|\-]', title_m.group(1))]
        if parts: info["translated_name"] = safe_unescape(parts[0])

    img_m = re.search(r'<meta\s+property="og:image"\s+content="(.*?)"', html_content)
    if img_m:
        info["image_url"] = img_m.group(1)

    ld_m = re.search(r'<script\s+type="application/ld\+json"\s+id="Product">(.*?)</script>', html_content, re.DOTALL)
    if ld_m:
        try:
            ld = json.loads(ld_m.group(1))
            info["name"] = safe_unescape(ld.get("name"))
            info["model_number"] = safe_unescape(ld.get("sku"))
            brand_obj = ld.get("brand")
            info["brand"] = safe_unescape(brand_obj.get("name") if isinstance(brand_obj, dict) else brand_obj)
            
            if not info["image_url"] and ld.get("image"):
                img_data = ld.get("image")
                info["image_url"] = img_data[0] if isinstance(img_data, list) else img_data
                
            offers = ld.get("offers")
            if offers and isinstance(offers, dict):
                info["last_sale_price"] = offers.get("price")
        except: pass

    # NUXT 데이터에서 이미지 URL 보강 시도
    if not info["image_url"]:
        nuxt_m = re.search(r'window\.__NUXT__=(.*?);<\/script>', html_content)
        if nuxt_m:
            try:
                # 간단한 정규식으로 이미지 URL 패턴 추출
                img_urls = re.findall(r'https://kream-phinf\.pstatic\.net/[^"\']+\.(?:png|jpg|jpeg|webp)', nuxt_m.group(1))
                if img_urls:
                    info["image_url"] = img_urls[0]
            except: pass

    opt_url = f"https://api.kream.co.kr/api/p/options/display?product_id={product_id}&picker_type=buy"
    res_opt = _get(opt_url)
    if res_opt and res_opt.status_code == 200:
        opt_data = res_opt.json()
        header = opt_data.get("header") or {}
        if not info["name"]: info["name"] = safe_unescape(header.get("name_en"))
        if not info["translated_name"]: info["translated_name"] = safe_unescape(header.get("name_ko"))
        if not info["brand"]: info["brand"] = safe_unescape(header.get("brand_name"))
        
        for group in opt_data.get("groups") or []:
            for opt in group.get("options") or []:
                name = opt.get("name")
                cl = classify_kream_option(name)
                info["size_options"].append({
                    "size": cl["size"],
                    "configuration": cl["configuration"],
                    "lowest_ask": opt.get("price"),
                    "highest_bid": None,
                })

    is_generic = len(info["size_options"]) <= 1
    if is_generic:
        t_data = load_token_data()
        token = t_data.get("token")
        if token:
            try:
                sales_data = get_recent_sales(product_id, t_data, per_page=40)
                items = sales_data.get("items", [])
                if items:
                    combos = {}
                    for it in items:
                        key = (it.get("size"), it.get("configuration"))
                        if key not in combos:
                            combos[key] = it.get("price")
                    if combos:
                        info["size_options"] = []
                        for (size, config), price in combos.items():
                            info["size_options"].append({
                                "size": size,
                                "configuration": config,
                                "lowest_ask": price,
                                "highest_bid": None
                            })
            except Exception as e:
                if "KREAM_AUTH_REQUIRED" in str(e):
                    print(f"[WARN] 체결 내역分析 실패: 인증 토큰이 없거나 만료되었습니다.")
                else:
                    print(f"[WARN] 체결 내역 분석 중 오류: {e}")

    if not info["size_options"]:
        info["size_options"].append({
            "size": "ONE SIZE",
            "configuration": "본품",
            "lowest_ask": info.get("last_sale_price"),
            "highest_bid": None
        })

    info["translated_name"] = safe_unescape(info["translated_name"])
    return info

def get_recent_sales(product_id: str, token_data: dict, per_page: int = 50, cursor: Optional[str] = None) -> dict:
    url = f"https://api.kream.co.kr/api/p/products/{product_id}/sales?per_page={per_page}"
    if cursor: url += f"&cursor={cursor}"
    
    res = _get(url, token_data=token_data)
    if not res or res.status_code != 200:
        return {"items": [], "next_cursor": None, "total": 0}
    
    data = res.json()
    items = []
    for item in data.get("items", []):
        opt_text = item.get("option")
        classification = classify_kream_option(opt_text)
        
        # 날짜 포맷팅 (ISO 8601 -> YYYY-MM-DD)
        raw_date = item.get("date_created")
        formatted_date = raw_date[:10] if raw_date else None
        
        items.append({
            "price": item.get("price"),
            "size": classification["size"],
            "configuration": classification["configuration"],
            "sale_date": formatted_date,
            "fast_delivery": item.get("is_immediate_delivery_item"),
            "url": f"https://kream.co.kr/products/{product_id}",
        })
    return {"items": items, "next_cursor": data.get("next_cursor"), "total": data.get("total")}

def get_all_sales(product_id: str, token_data: dict, max_pages: int = 50) -> list:
    all_items, cursor = [], None
    for page in range(max_pages):
        try:
            result = get_recent_sales(product_id, token_data, per_page=50, cursor=cursor)
            if not result["items"]: break
            all_items.extend(result["items"])
            cursor = result.get("next_cursor")
            if not cursor: break
            time.sleep(0.5)
        except Exception as e:
            print(f"[WARN] Sales fetch error at page {page}: {e}")
            break
    return all_items
