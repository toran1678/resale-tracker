# ResaleTracker - 개발 진행 현황

> 다른 PC 또는 새 대화에서 이어받을 때 이 파일을 참고하세요.
> Antigravity에게 "NOTES.md 참고해서 이어서 작업해줘" 라고 하면 됩니다.

---

## 프로젝트 개요

리세일(중고 명품/스니커즈) 플랫폼의 **최근 30일 판매 건수**와 **현재 매물 수**로 **회전율**을 계산해 보여주는 데스크톱 앱.

- **목표**: Python, Node.js 설치 없이 `.exe` 하나로 실행 가능
- **크롤링 주의사항**: 업무방해(서버 과부하), 데이터베이스 저작권, 이용약관 위반, 개인정보법(판매자 ID/실명/연락처 수집 금지)

## 아키텍처

```
React (UI) ← Electron ← FastAPI (Python) ← Scrapers ← 각 플랫폼 API/HTML
                                          └─ SQLite (DB)
```

- **React**: UI (Chart.js/Recharts 그래프, 정렬/필터 테이블)
- **Python FastAPI**: 크롤링, DB 관리, 집계 연산
- **SQLite**: 서버리스, Python 내장, 빠른 조회
- **Electron**: React + Python 서버를 `.exe` 하나로 패키징

---

## 수집 대상 플랫폼

| 플랫폼    | 상태        | 비고                                   |
| --------- | ----------- | -------------------------------------- |
| **KREAM** | ✅ PoC 완료 | `curl_cffi` TLS 위장, Bearer 토큰 필요 |
| 번개장터  | 🔲 예정     |                                        |
| 중고나라  | 🔲 예정     |                                        |
| 머스트잇  | 🔲 예정     | 명품 플랫폼                            |
| 구구스    | 🔲 예정     | 명품 플랫폼                            |
| 트렌비    | 🔲 예정     | 명품 플랫폼                            |
| 발란      | 🔲 예정     | 명품 플랫폼                            |

---

## 완료된 작업

### 1. KREAM 스크래퍼 PoC

- `curl_cffi` 라이브러리로 KREAM API 안티봇 우회 성공 (TLS fingerprint 위장)
- 실제 Chrome 브라우저에서 캡처한 X-Kream-\* 헤더로 400 오류 해결
- 네이버 로그인 토큰을 수동 발급해 `kream_token.json`에 저장하는 `save_token.py` 구현
- **공개 API** (토큰 불필요): 상품 정보, 사이즈별 즉시구매가, 마켓 가격, 가격 변동
- **인증 API** (토큰 필요): 체결 내역 (날짜, 사이즈, 가격, 빠른배송 여부) — 페이지네이션 지원

### 핵심 파일

| 파일                       | 설명                                                                          |
| -------------------------- | ----------------------------------------------------------------------------- |
| `backend/kream_scraper.py` | KREAM 스크래퍼 모듈 (`get_product_info`, `get_recent_sales`, `get_all_sales`) |
| `backend/save_token.py`    | KREAM 토큰 저장/검증 유틸                                                     |
| `backend/kream_token.json` | 저장된 토큰 (gitignore됨, 새 PC에서 재발급 필요)                              |
| `backend/database.py`      | SQLite DB 모듈                                                                |
| `backend/main.py`          | FastAPI 서버                                                                  |

### 확인된 KREAM API 엔드포인트

```
GET https://api.kream.co.kr/api/p/products/{id}              → 상품 정보 (공개)
GET https://api.kream.co.kr/api/p/products/{id}/sales        → 체결 내역 (토큰 필요)
```

### 필수 KREAM 헤더

```
X-Kream-Api-Version: 54
X-Kream-Web-Build-Version: 26.2.1
X-Kream-Web-Request-Secret: kream-djscjsghdkd
X-Kream-Client-Datetime: <현재 KST 시각, 형식: YYYYMMDDHHmmss+0900>
```

---

## 🔲 남은 작업

### 4. Electron + React 통합 ← **다음 단계**

- [ ] `electron/main.js` 기본 창 + React 로드
- [ ] Electron 실행 시 Python FastAPI 서버 백그라운드 실행 (`child_process.spawn`)
- [ ] 루트 `package.json` 통합 실행 스크립트 (`concurrently`, `wait-on`)

### 5. UI 구현 (React)

**테이블 정렬 기능:**

- 즉시구매가, 최근 거래변동, 찜, 기간내 체결개수, 총 거래
- 보관판매/일반판매 가격, 판매입찰, 구매입찰, 수집일자

**차트/그래프:**

- 사이즈별 구매입찰/빠른배송 판매입찰/일반배송 판매입찰 개수 그래프
- 옵션별 가격변동 추이 그래프

**상세 지표:**

- 옵션별 (빠른배송/즉시판매) 가격
- 기간별/옵션별 체결개수
- 최근 7일 판매량, 오늘 판매량
- 최근 7일 빠른배송/일반배송 평균 판매가
- 키워드별 랭킹 조회

**기타 기능:**

- 모델코드 복사 버튼
- 상품 엑셀 다운로드 (`xlsx` 라이브러리)
- 수집현황 표시

### 6. 추가 플랫폼 스크래퍼

- [ ] 번개장터, 중고나라, 머스트잇, 구구스, 트렌비, 발란

---

## ⚠️ 추가 확인 필요한 사항

- `wish_count`, `model_number` 필드가 `None`으로 반환됨 → 실제 API 필드명 재확인 필요
- 판매입찰/구매입찰 _개수_ 조회 → `/asks`, `/bids` 엔드포인트가 현재 401이지만 토큰 추가 시 해결될 가능성 있음
- 키워드 랭킹 조회 → KREAM 검색 API 엔드포인트 탐색 필요

---

## 개발 환경 재구성 (새 PC)

```bash
git clone https://github.com/toran1678/resale-tracker.git
cd resale-tracker/backend

python -m venv venv
venv\Scripts\activate
pip install curl_cffi fastapi uvicorn

# 크림에서 토큰 복사 후
python save_token.py <토큰>
python kream_scraper.py  # 동작 확인

# 서버 실행
uvicorn main:app --reload --port 8000
```
