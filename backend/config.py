import os
import sys
from pathlib import Path

def get_app_dir() -> Path:
    """
    설정 파일 및 데이터베이스가 저장될 디렉토리를 반환합니다.
    - 패키징된 상태(PyInstaller 등): 사용자 AppData/Roaming/ResaleTracker (OS별 상이)
    - 개발 상태: 현재 파일의 부모 디렉토리 (backend/)
    """
    if getattr(sys, 'frozen', False):
        # PyInstaller 등으로 패키징된 경우
        app_name = "ResaleTracker"
        if sys.platform == "win32":
            base_dir = Path(os.environ.get("APPDATA", "~")).expanduser()
            app_dir = base_dir / app_name
        elif sys.platform == "darwin":
            base_dir = Path("~/Library/Application Support").expanduser()
            app_dir = base_dir / app_name
        else:
            base_dir = Path(os.environ.get("XDG_CONFIG_HOME", "~/.config")).expanduser()
            app_dir = base_dir / app_name
            
        app_dir.mkdir(parents=True, exist_ok=True)
        return app_dir
    else:
        # 개발 모드: backend/ 디렉토리
        return Path(__file__).parent.absolute()

APP_DIR = get_app_dir()
DB_PATH = APP_DIR / "resale_tracker.db"
TOKEN_FILE = APP_DIR / "kream_token.json"
