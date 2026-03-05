from typing import Optional

def get_fruits_data(keyword: str, max_pages: int = 1) -> dict:
    """후르츠패밀리 수집기 (UI 작업 후 구현 예정)"""
    return {
        "platform": "fruits",
        "name": f"{keyword} (Fruits)",
        "recent_sales": []
    }
