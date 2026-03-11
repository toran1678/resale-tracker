# ResaleTracker

개인용 중고 명품 및 스니커즈 리세일(KREAM, 중고나라, 번개장터, 구구스, 후루츠패밀리 등)의 플랫폼별 시세, 등록 현황, 회전율 등을 통합하여 스크래핑/수집하고 분석할 수 있는 종합 데스크톱 애플리케이션입니다.

## 🌟 주요 기능
- **다중 플랫폼 지원**: KREAM(크림), 중고나라, 번개장터, 구구스, 후루츠패밀리의 검색 결과를 일괄 / 개별 수집합니다.
- **통계 대시보드 리포팅**: 플랫폼별 평균 가격, 등록 수, 체결 수, 사이즈별 등록 분포 등을 7일/30일/90일 기간 필터로 한 번에 시각화하여 확인합니다.
- **프로젝트 단위 매니지먼트**: 키워드 기반 "리서치 프로젝트"를 생성하여 흩어진 검색 데이터들을 체계적으로 보관합니다.
- **KREAM API 자동 인증 지원**: 브라우저 기반 인증 헤더를 모달 창에서 입력받아 안전하게 관리 및 캐싱합니다.
- **완벽한 포터블(Portable) 지원**: 클릭 한 번으로 `.exe` 단일 실행 파일로 독립 패키징이 가능합니다. 사용자 PC에 파이썬, 노드 등이 없어도 실행할 수 있습니다.

## 🛠 기술 스택
- **웹/프론트엔드**: Electron, React, TypeScript, Vite, Chart.js
- **백엔드/크롤러**: Python, FastAPI, SQLite, curl_cffi, Playwright (향후 확장 대응)
- **앱 빌드/패키징**: PyInstaller, electron-builder

## 🚀 로컬 환경 실행 가이드 (개발자용)

### 필수 요구사항
- Node.js (v18+)
- Python (v3.12+)

### 설치 및 구동
1. **의존성 설치**
```bash
# 루트 디렉토리 (Electron & concurrently 등) 패키지 설치
npm install

# 프론트엔드 패키지 설치
cd frontend
npm install

# 파이썬 가상환경 구성 및 백엔드 의존성 설치
cd ../backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
```

2. **통합 실행**
*프론트엔드 서버, FastAPI 서버, Electron 앱을 한 번에 실행합니다.*
```bash
# 루트 디렉토리에서
npm run dev
```

## 📦 단일 실행 파일(.exe) 패키징(빌드) 방법
작성된 프로그램은 `electron-builder`와 `PyInstaller`를 결합하여 사용자 PC에서 독립적으로 동작하는 하나의 `Setup.exe` 설치 파일로 변환할 수 있습니다.

```bash
# 1. 백엔드(FastAPI) 포터블 서버 사전 빌드 (생성 위치: backend/dist/server/server.exe)
cd backend
python build_backend.py

# 2. 프론트엔드 빌드 및 전체 Electron 통합 번들링 (실행 위치: 루트 디렉토리)
cd ..
npm run build
```

빌드가 성공하면 `dist-electron/ResaleTracker Setup 1.0.0.exe` 파일이 1개 생성됩니다. 배포 시 해당 파일만 제공하면 됩니다. (이 파일이 설치되면 백엔드용 데이터베이스 `.db` 파일과 토큰 설정은 사용자 컴퓨터의 `%APPDATA%\ResaleTracker` 폴더에 생성/저장됩니다.)

## 📝 크림(KREAM) API 토큰 획득 및 설정법
크림 시세 조회 시 최근 401 권한 문제가 발생할 수 있습니다. 이럴 때는 앱 내의 **[KREAM 인증 토큰 설정]** 모달을 통해 토큰을 주입합니다.
1. 웹 브라우저에서 크림 닷컴에 로그인
2. 개발자 도구(F12) - Network 탭에서 `items?screen...` 와 같은 상품 데이터 조회 API 클릭
3. Request Headers 섹션의 `Authorization: Bearer` 헤더 문자열과 하단 `X-Kream-Device-Id` 문자열을 찾아 복사
4. 앱의 설정 모달 창에 붙여넣기

## 📄 라이선스 (License)
해당 프로젝트는 개인 학습 및 프라이빗 리서치 용도로 작성되었습니다. 플랫폼들의 API 과도화(Abuse) 크롤링 행위는 강력히 금지하며, 이에 따른 법적 책임은 실행자 본인에게 있습니다.
