import sys
import json
from pathlib import Path
from datetime import datetime, timezone, timedelta
from curl_cffi import requests as cffi_requests

TOKEN_FILE = Path(__file__).parent / "kream_token.json"

def get_now_kst():
    kst = timezone(timedelta(hours=9))
    return datetime.now(kst).strftime("%Y%m%d%H%M%S+0900")

def build_headers(token: str, device_id: str = None):
    h = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Safari/537.36",
        "Accept": "application/json, text/plain, */*",
        "X-Kream-Api-Version": "54",
        "X-Kream-Client-Datetime": get_now_kst(),
        "X-Kream-Web-Build-Version": "26.2.2",
        "X-Kream-Web-Request-Secret": "kream-djscjsghdkd",
        "X-Kream-Device-Id": device_id or "web;340c907e-fb6c-4c19-b547-49b14299019e",
        "Origin": "https://kream.co.kr",
        "Referer": "https://kream.co.kr/",
        "Priority": "u=1, i",
    }
    
    clean = token.strip()
    if not clean.lower().startswith("bearer "):
        h["Authorization"] = f"Bearer {clean}"
    else:
        h["Authorization"] = clean
        
    return h

if len(sys.argv) < 2:
    print("사용법: python save_token.py <토큰값> [디바이스ID]")
    print("\n토큰 및 디바이스 ID 찾는 방법:")
    print("  1. Chrome에서 KREAM 접속 후 F12 -> Network 탭")
    print("  2. api.kream.co.kr 로 시작하는 '/sales' 요청 클릭")
    print("  3. Request Headers 섹션에서 값 복사:")
    print("     - Authorization: Bearer <이 값을 복사하여 첫번째 인자로 사용>")
    print("     - X-Kream-Device-Id: web;XXXXX... <이 값을 복사하여 두번째 인자로 사용>")
    sys.exit(1)

token = sys.argv[1].strip()
device_id = sys.argv[2].strip() if len(sys.argv) > 2 else None

print(f"[Auth] 토큰 유효성 확인 중...")

r = cffi_requests.get(
    "https://api.kream.co.kr/api/p/products/33229/sales?per_page=5",
    headers=build_headers(token, device_id),
    impersonate="chrome120"
)

if r.status_code == 200:
    save_data = {"token": token.removeprefix("Bearer ").strip(), "saved_at": get_now_kst()}
    if device_id:
        save_data["device_id"] = device_id
        
    TOKEN_FILE.write_text(json.dumps(save_data, indent=2), encoding="utf-8")
    print(f"[Auth] 인증 성공! kream_token.json 에 토큰과 Device-ID가 저장되었습니다.")
    
    data = r.json()
    print(f"\n[Test] 응답 데이터 확인:")
    if "items" in data and len(data["items"]) > 0:
        sample = data["items"][0]
        print(f" - 첫 번째 체결 내역 -> 가격: {sample.get('price')}, 옵션: {sample.get('option')}")
elif r.status_code == 401:
    print(f"[Auth] ❌ 토큰이 유효하지 않거나 만료되었습니다.")
    print(f"[디버그] 응답 메시지: {r.text[:200]}")
    print("\n!! 주의: 'Token has been revoked' 오류 발생 시, 브라우저의 x-kream-device-id를 두번째 인자로 함께 입력하셔야 합니다.")
else:
    print(f"[Auth] 응답 오류 {r.status_code}: {r.text[:200]}")
