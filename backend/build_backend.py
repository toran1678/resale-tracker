import os
import sys
import subprocess
from pathlib import Path
import shutil

def build():
    backend_dir = Path(__file__).parent.absolute()
    os.chdir(backend_dir)
    
    # PyInstaller command
    venv_pyinstaller = backend_dir / "venv" / "Scripts" / "pyinstaller.exe"
    if not venv_pyinstaller.exists():
        print(f"Error: Could not find pyinstaller at {venv_pyinstaller}")
        print("Please ensure you have run 'pip install pyinstaller' in your venv.")
        sys.exit(1)

    cmd = [
        str(venv_pyinstaller),
        "--name=server",
        "--noconfirm",
        "--hidden-import=uvicorn",
        "--hidden-import=fastapi",
        "--hidden-import=pydantic",
        "--hidden-import=curl_cffi",
        "--hidden-import=playwright",
        "--hidden-import=dateutil",
        "start.py" # 진입점
    ]
    
    print(f"Running PyInstaller: {' '.join(cmd)}")
    result = subprocess.run(cmd)
    
    if result.returncode != 0:
        print("Backend build failed!")
        sys.exit(result.returncode)
        
    print("Backend build successful!")

if __name__ == "__main__":
    build()
