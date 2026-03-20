"""
KREAM 네이버 로그인 토큰 추출기

사용법:
  python kream_auth.py          # 처음 실행: 브라우저 열어서 로그인 진행
  python kream_auth.py --check  # 저장된 토큰 유효성 확인
"""

import json
import sys
import time
from pathlib import Path
from typing import Optional
from datetime import datetime, timezone, timedelta
from playwright.sync_api import sync_playwright
from curl_cffi import requests as cffi_requests

TOKEN_FILE = Path(__file__).parent / "kream_token.json"

def get_now_kst():
    kst = timezone(timedelta(hours=9))
    return datetime.now(kst).strftime("%Y%m%d%H%M%S+0900")

def build_headers(token: str = None):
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

def save_token(token: str):
    TOKEN_FILE.write_text(json.dumps({"token": token, "saved_at": get_now_kst()}), encoding="utf-8")
    print(f"[Auth] Token saved to {TOKEN_FILE}")

def load_token() -> Optional[str]:
    if TOKEN_FILE.exists():
        data = json.loads(TOKEN_FILE.read_text(encoding="utf-8"))
        return data.get("token")
    return None

def verify_token(token: str) -> bool:
    """토큰 유효성 확인 - 체결 내역 API 테스트"""
    r = cffi_requests.get(
        "https://api.kream.co.kr/api/p/products/33229/sales?per_page=1",
        headers=build_headers(token),
        impersonate="chrome120"
    )
    return r.status_code == 200

def extract_token_via_browser() -> Optional[str]:
    """브라우저로 네이버 로그인 → 토큰 자동 추출"""
    captured_token = {"value": None}

    def on_request(request):
        auth = request.headers.get("authorization", "")
        if auth.startswith("Bearer ") and "kream.co.kr" in request.url:
            token = auth.replace("Bearer ", "")
            if len(token) > 20:
                captured_token["value"] = token

    with sync_playwright() as p:
        # 실제 브라우저 창을 띄움 (headless=False)
        browser = p.chromium.launch(headless=False, args=["--start-maximized"])
        context = browser.new_context(viewport={"width": 1280, "height": 800})
        page = context.new_page()

        # 모든 요청에서 Authorization 헤더 캡처
        page.on("request", on_request)

        print("\n" + "="*60)
        print("  브라우저가 열렸습니다!")
        print("  KREAM 화면에서 네이버로 로그인해 주세요.")
        print("  로그인 완료 후 잠시 기다리면 자동으로 토큰이 추출됩니다.")
        print("="*60 + "\n")

        # KREAM 홈 열기
        page.goto("https://kream.co.kr/")

        # 로그인 버튼 찾아 클릭 (자동)
        try:
            page.wait_for_selector("a[href='/login']", timeout=5000)
            page.click("a[href='/login']")
        except:
            pass  # 이미 로그인이 됐거나 다른 구조일 수 있음

        # 토큰이 캡처될 때까지 대기 (최대 3분)
        print("로그인 대기 중... (최대 3분)")
        for i in range(180):
            time.sleep(1)
            if captured_token["value"]:
                print(f"\n[Auth] 토큰 캡처 성공! (대기 {i+1}초)")
                break
            if i % 15 == 14:
                print(f"  {i+1}초 경과... 로그인을 완료해 주세요.")
                # 로그인 완료됐는지 확인: API 요청 직접 발생시키기
                try:
                    page.evaluate("""
                        fetch('https://api.kream.co.kr/api/p/products/33229/sales?per_page=1', {
                            credentials: 'include',
                            headers: {'Accept': 'application/json'}
                        })
                    """)
                except:
                    pass
        else:
            print("\n[Auth] 시간 초과. 브라우저를 닫습니다.")
            browser.close()
            return None

        browser.close()
        return captured_token["value"]

def login():
    """로그인 후 토큰 저장"""
    print("[Auth] 기존 토큰 확인 중...")
    existing = load_token()
    if existing and verify_token(existing):
        print("[Auth] 기존 토큰이 유효합니다. 재로그인 불필요.")
        return existing

    print("[Auth] 브라우저로 로그인을 진행합니다...")
    token = extract_token_via_browser()
    if token:
        save_token(token)
        print(f"[Auth] 로그인 성공!")
        return token
    else:
        print("[Auth] 토큰 추출 실패.")
        return None

def get_sales(product_id: str, token: str, per_page: int = 30):
    """체결 내역 조회"""
    url = f"https://api.kream.co.kr/api/p/products/{product_id}/sales?per_page={per_page}"
    r = cffi_requests.get(url, headers=build_headers(token), impersonate="chrome120")
    print(f"[Sales] Status: {r.status_code}")
    if r.status_code == 200:
        return r.json()
    else:
        print(f"[Sales] Error: {r.text[:200]}")
        return None

if __name__ == "__main__":
    if "--check" in sys.argv:
        token = load_token()
        if token:
            valid = verify_token(token)
            print(f"[Auth] 토큰 유효: {valid}")
        else:
            print("[Auth] 저장된 토큰 없음")
        sys.exit(0)

    # 로그인
    token = login()
    if not token:
        print("로그인 실패. 종료합니다.")
        sys.exit(1)

    # 체결 내역 테스트
    print("\n[Test] 체결 내역 가져오기...")
    data = get_sales("33229", token, per_page=10)
    if data:
        print(f"응답 키: {list(data.keys())}")
        # 배열 찾기
        for k, v in data.items():
            if isinstance(v, list) and len(v) > 0:
                print(f"\n'{k}' 배열 발견! ({len(v)}건)")
                print(f"첫 항목 키: {list(v[0].keys())}")
                print(f"샘플: {json.dumps(v[0], ensure_ascii=False)[:300]}")
