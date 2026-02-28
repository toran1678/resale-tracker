# ResaleTracker - 개발 진행 현황

> 다른 PC 또는 새 대화에서 이어받을 때 이 파일을 참고하세요.
> Antigravity에게 "NOTES.md 참고해서 이어서 작업해줘" 라고 하면 됩니다.

---

## 완료된 작업

### 1. KREAM 스크래퍼 PoC

- `curl_cffi` 라이브러리로 KREAM API 안티봇 우회 성공 (TLS fingerprint 위장)
- 실제 Chrome 브라우저에서 캡처한 X-Kream-\* 헤더로 400 오류 해결
- 네이버 로그인 토큰을 수동 발급해 `kream_token.json`에 저장하는 `save_token.py` 구현
- **공개 API** (토큰 불필요): 상품 정보, 사이즈별 즉시구매가, 마켓 가격, 가격 변동
- **인증 API** (토큰 필요): 체결 내역 (날짜, 사이즈, 가격, 빠른배송 여부) — 페이지네이션 지원

### 핵심 파일

| 파일                       | 설명                                                                         |
| -------------------------- | ---------------------------------------------------------------------------- |
| `backend/test_kream.py`    | 메인 스크래퍼 모듈 (`get_product_info`, `get_recent_sales`, `get_all_sales`) |
| `backend/save_token.py`    | KREAM 토큰 저장/검증 유틸                                                    |
| `backend/kream_token.json` | 저장된 토큰 (gitignore됨, 새 PC에서 재발급 필요)                             |

### 확인된 API 엔드포인트

```
GET https://api.kream.co.kr/api/p/products/{id}              → 상품 정보 (공개)
GET https://api.kream.co.kr/api/p/products/{id}/sales        → 체결 내역 (토큰 필요)
```

### 필수 헤더

```
X-Kream-Api-Version: 54
X-Kream-Web-Build-Version: 26.2.1
X-Kream-Web-Request-Secret: kream-djscjsghdkd
X-Kream-Client-Datetime: <현재 KST 시각, 형식: YYYYMMDDHHmmss+0900>
```

---

## 🔲 남은 작업

### 2. SQLite DB 설계 및 구현 ← **다음 단계**

- [ ] 테이블 설계: `products`, `sales_history`, `collection_log`
- [ ] Python `sqlite3`로 데이터 삽입/조회 함수 구현
- [ ] 30일 체결 수, 오늘 판매량, 평균가 등 집계 쿼리 작성

### 3. FastAPI 로컬 서버

- [ ] `/api/products/{id}` — 상품 수집 트리거 + 결과 반환
- [ ] `/api/products/list` — 수집된 상품 목록 + 회전율 계산
- [ ] PyInstaller로 Python 서버 → `.exe` 패키징

### 4. Electron + React 통합

- [ ] `electron/main.js` 기본 창 + React 로드
- [ ] Electron 실행 시 Python FastAPI 서버 백그라운드 실행 (`child_process.spawn`)
- [ ] 루트 `package.json` 통합 실행 스크립트 (`concurrently`, `wait-on`)

### 5. UI 구현 (React)

- [ ] 상품 목록 테이블 (정렬 기능: 즉시구매가, 체결수, 가격변동 등)
- [ ] 사이즈별 가격/입찰 현황 그래프 (Chart.js 또는 Recharts)
- [ ] 옵션별 가격변동 추이 그래프
- [ ] 엑셀 다운로드 기능 (`xlsx` 라이브러리)
- [ ] 모델코드 복사 버튼

---

## ⚠️ 추가 확인 필요한 사항

- `wish_count` (찜 개수), `model_number` (모델코드) 필드가 `None`으로 반환됨 → 실제 API 필드명 재확인 필요
- 판매입찰/구매입찰 _개수_ 조회 → `/asks`, `/bids` 엔드포인트가 현재 401이지만 토큰 추가 시 해결될 가능성 있음
- 키워드 랭킹 조회 → KREAM 검색 API 엔드포인트 탐색 필요

---

## 개발 환경 재구성 (새 PC)

```bash
git clone https://github.com/toran1678/resale-tracker.git
cd resale-tracker/backend

python -m venv venv
venv\Scripts\activate
pip install curl_cffi fastapi uvicorn playwright
playwright install chromium

# 크림에서 토큰 복사 후
python save_token.py <토큰>
python test_kream.py  # 동작 확인
```
