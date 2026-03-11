"""
start.py - ResaleTracker API 서버 런처
npm scripts에서 cwd 문제 없이 uvicorn을 실행하기 위한 헬퍼
"""

import os
import sys
import multiprocessing

# PyInstaller 환경에서의 멀티프로세싱 지원
multiprocessing.freeze_support()

class DummyStream:
    def write(self, data): pass
    def flush(self): pass
    def isatty(self): return False

# 패키징된 환경(frozen) 플래그 또는 windowed 모드 등에서 stdout/stderr가 None일 경우 대비
if sys.stdout is None:
    sys.stdout = DummyStream()
if sys.stderr is None:
    sys.stderr = DummyStream()

# backend 폴더를 CWD + PYTHONPATH로 설정
backend_dir = os.path.dirname(os.path.abspath(__file__))
os.chdir(backend_dir)
sys.path.insert(0, backend_dir)

if __name__ == "__main__":
    import uvicorn
    import main
    
    is_frozen = getattr(sys, 'frozen', False)

    if is_frozen:
        uvicorn.run(
            main.app,
            host="127.0.0.1",
            port=8000,
            log_level="info",
            reload=False,
        )
    else:
        uvicorn.run(
            "main:app",
            host="127.0.0.1",
            port=8000,
            log_level="info",
            reload=True,
        )
