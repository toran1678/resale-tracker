"""
start.py - ResaleTracker API 서버 런처
npm scripts에서 cwd 문제 없이 uvicorn을 실행하기 위한 헬퍼
"""

import os
import sys

# backend 폴더를 CWD + PYTHONPATH로 설정
backend_dir = os.path.dirname(os.path.abspath(__file__))
os.chdir(backend_dir)
sys.path.insert(0, backend_dir)

if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "main:app",
        host="127.0.0.1",
        port=8000,
        log_level="info",
        reload=True,
        reload_dirs=[backend_dir],
    )
