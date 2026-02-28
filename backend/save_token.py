"""
KREAM 토큰 저장 스크립트

사용법:
  python save_token.py <토큰값>

예시:
  python save_token.py eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
"""

import sys
import json
from pathlib import Path
from datetime import datetime, timezone, timedelta
from curl_cffi import requests as cffi_requests

TOKEN_FILE = Path(__file__).parent / "kream_token.json"

def get_now_kst():
    kst = timezone(timedelta(hours=9))
    return datetime.now(kst).strftime("%Y%m%d%H%M%S+0900")

def build_headers(token: str):
    return {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Safari/537.36",
        "Accept": "application/json, text/plain, */*",
        "X-Kream-Api-Version": "54",
        "X-Kream-Client-Datetime": get_now_kst(),
        "X-Kream-Web-Build-Version": "26.2.1",
        "X-Kream-Web-Request-Secret": "kream-djscjsghdkd",
        "X-Kream-Device-Id": "web;340c907e-fb6c-4c19-b547-49b14299019e",
        "Origin": "https://kream.co.kr",
        "Referer": "https://kream.co.kr/",
        "Authorization": f"Bearer {token}",
    }

if len(sys.argv) < 2:
    print("사용법: python save_token.py <토큰값>")
    print("\n토큰 찾는 방법:")
    print("  Chrome에서 KREAM 접속 후 F12 -> Network 탭 -> api.kream.co.kr 요청 클릭")
    print("  -> Request Headers -> Authorization: Bearer <이 값을 복사>")
    sys.exit(1)

token = sys.argv[1].strip().removeprefix("Bearer ").strip()
print(f"[Auth] 토큰 유효성 확인 중...")

r = cffi_requests.get(
    "https://api.kream.co.kr/api/p/products/33229/sales?per_page=5",
    headers=build_headers(token),
    impersonate="chrome120"
)

if r.status_code == 200:
    TOKEN_FILE.write_text(json.dumps({"token": token, "saved_at": get_now_kst()}), encoding="utf-8")
    print(f"[Auth] 토큰 유효! kream_token.json 에 저장됨")
    
    # 체결 내역 샘플 출력
    data = r.json()
    print(f"\n[Test] 응답 키: {list(data.keys())}")
    for k, v in data.items():
        if isinstance(v, list) and len(v) > 0:
            print(f"\n'{k}' 배열 발견! ({len(v)}건)")
            print(f"첫 항목 키: {list(v[0].keys())}")
            import json as _json
            print(f"샘플: {_json.dumps(v[0], ensure_ascii=False)[:400]}")
elif r.status_code == 401:
    print(f"[Auth] 토큰이 유효하지 않거나 만료됨: {r.text[:200]}")
else:
    print(f"[Auth] 응답 오류 {r.status_code}: {r.text[:200]}")
