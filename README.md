# ResaleTracker

크림(KREAM) 등 리셀 플랫폼의 **최근 30일 판매 건수**와 **현재 매물 수**를 기반으로 **회전율을 계산**해 보여주는 데스크톱 프로그램.

> 파이썬, Node.js 등 별도 설치 없이 `.exe` 파일 하나로 실행하는 것이 목표.

---

## 기술 스택

| 역할                 | 기술                      |
| -------------------- | ------------------------- |
| UI                   | React + TypeScript (Vite) |
| 크롤링 / 데이터 처리 | Python 3.9                |
| 로컬 DB              | SQLite                    |
| 데스크톱 앱 패키징   | Electron                  |

---

## 프로젝트 구조

```
ResaleTracker/
├── frontend/        # React UI (Vite + TypeScript)
├── backend/         # Python 크롤러 + FastAPI 서버
│   ├── test_kream.py    # KREAM 스크래퍼 모듈
│   └── save_token.py    # KREAM 로그인 토큰 저장 유틸
├── electron/        # Electron 메인 프로세스
└── package.json     # 루트 (Electron + 통합 실행 스크립트)
```

---

## 개발 환경 세팅

### 1. Python 환경 (backend)

Python **3.9** 사용.

```bash
cd backend
python -m venv venv

# Windows
venv\Scripts\activate

# Mac/Linux
source venv/bin/activate

pip install curl_cffi fastapi uvicorn playwright
playwright install chromium
```

### 2. KREAM 로그인 토큰 발급

체결 내역 조회는 로그인 토큰이 필요합니다.

1. Chrome에서 [kream.co.kr](https://kream.co.kr) 접속 후 네이버 로그인
2. **F12 → Network 탭 → 아무 `api.kream.co.kr` 요청 클릭**
3. **Request Headers → `authorization`** 값 복사 (`Bearer ` 이후 부분)
4. 아래 명령어로 저장:

```bash
python save_token.py <복사한_토큰>
```

> ⚠️ `kream_token.json`은 `.gitignore`에 포함되어 있습니다. 절대 커밋하지 마세요.

#### 토큰 위치 참고

크림 사이트 → `localStorage` → `_token.local.p-2`의 Value 값

### 3. 스크래퍼 동작 확인

```bash
python test_kream.py
```

### 4. Frontend

```bash
cd frontend
npm install
npm run dev
```

---

## 수집 데이터

| 데이터                                        | 공개 여부      |
| --------------------------------------------- | -------------- |
| 상품명, 브랜드, 카테고리                      | 🔓 공개        |
| 최근 거래가, 즉시구매가, 즉시판매가           | 🔓 공개        |
| 사이즈별 즉시구매/판매가, 빠른배송/일반배송가 | 🔓 공개        |
| 누적 체결 수, 가격 변동률, 프리미엄           | 🔓 공개        |
| 체결 내역 (날짜, 사이즈, 가격, 배송 유형)     | 🔒 로그인 필요 |

---

## 주의사항

- 크롤링 시 서버 부하를 일으키는 과도한 요청은 **업무방해죄**에 해당할 수 있습니다.
- 수집한 데이터를 **상업적으로 대량 복제**하는 경우 데이터베이스 제작자 권리 침해입니다.
- **판매자 개인정보**(아이디, 연락처 등)는 수집하지 않습니다.
- 이 프로젝트는 **개인 학습 및 개인 사용 목적**으로만 사용하세요.
