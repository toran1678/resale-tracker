"""
main.py - ResaleTracker FastAPI 서버

엔드포인트:
  POST   /api/products/{platform}/{id}/collect  : KREAM 수집 + DB 저장
  GET    /api/products                          : 상품 목록 + 통계
  GET    /api/products/{platform}/{id}          : 상품 상세
  DELETE /api/products/{platform}/{id}          : 상품 삭제
"""

from contextlib import asynccontextmanager
from typing import Optional

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

import database as db

# 지원 플랫폼
SUPPORTED_PLATFORMS = {"kream", "bunjang", "joonggonara"}


@asynccontextmanager
async def lifespan(app: FastAPI):
    db.init_db()
    yield


app = FastAPI(
    title="ResaleTracker API",
    description="리세일 플랫폼 데이터 수집 및 회전율 분석",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Pydantic 응답 모델 ────────────────────────────────────────────────────────

class SizeOption(BaseModel):
    size: Optional[str]
    lowest_ask: Optional[float]
    highest_bid: Optional[float]
    lowest_95: Optional[float]
    lowest_100: Optional[float]
    lowest_normal: Optional[float]


class SaleRecord(BaseModel):
    sale_date: str
    size: Optional[str]
    price: float
    fast_delivery: int
    url: Optional[str] = None


class ProductSummary(BaseModel):
    platform: str
    product_id: str
    name: Optional[str]
    translated_name: Optional[str]
    brand: Optional[str]
    model_number: Optional[str]
    last_sale_price: Optional[float]
    lowest_ask: Optional[float]
    highest_bid: Optional[float]
    total_sales: Optional[int]
    change_value: Optional[float]
    change_percentage: Optional[float]
    price_premium: Optional[float]
    price_premium_pct: Optional[float]
    wish_count: Optional[int]
    sales_30d: int
    sales_7d: int
    sales_today: int
    avg_price_30d: float
    turnover_rate: float
    last_collected: Optional[str]
    updated_at: Optional[str]


class ProductDetail(ProductSummary):
    category: Optional[str]
    release_date: Optional[str]
    original_price: Optional[float]
    last_price_normal: Optional[float]
    last_price_fast: Optional[float]
    review_count: Optional[int]
    size_options: list[SizeOption]
    recent_sales: list[SaleRecord]


class CollectResult(BaseModel):
    platform: str
    product_id: str
    product_name: Optional[str]
    sales_collected: int
    message: str


# ── 헬퍼 ─────────────────────────────────────────────────────────────────────

def _check_platform(platform: str):
    if platform not in SUPPORTED_PLATFORMS:
        raise HTTPException(
            status_code=501,
            detail=f"플랫폼 '{platform}'은 아직 지원하지 않습니다. 지원 중: {sorted(SUPPORTED_PLATFORMS)}"
        )


# ── 엔드포인트 ────────────────────────────────────────────────────────────────

@app.post(
    "/api/products/{platform}/{product_id}/collect",
    response_model=CollectResult,
    summary="상품 수집",
    description="지정한 플랫폼에서 상품 정보 및 체결 내역을 수집해 DB에 저장합니다.",
)
async def collect_product(
    platform: str, 
    product_id: str,
    max_pages: int = Query(3, description="검색형 플랫폼(번장, 중나) 수집 페이지 수 (기본 3)")
):
    _check_platform(platform)

    if platform == "kream":
        from kream_scraper import get_product_info, get_all_sales, load_token

        info = get_product_info(product_id)
        if not info:
            db.log_collection(platform, product_id, success=False, message="상품 정보 수집 실패")
            raise HTTPException(status_code=404, detail=f"KREAM 상품 #{product_id}를 찾을 수 없습니다.")

        db.upsert_product(platform, info)
        db.upsert_size_options(platform, product_id, info.get("size_options", []))

        token = load_token()
        sales_count = 0
        if token:
            sales = get_all_sales(product_id, token)
            sales_count = db.insert_sales(platform, product_id, sales)
        else:
            print("[WARN] KREAM 토큰 없음 — 체결 내역 수집 생략")

        db.log_collection(platform, product_id, success=True)
        return CollectResult(
            platform=platform,
            product_id=product_id,
            product_name=info.get("translated_name") or info.get("name"),
            sales_collected=sales_count,
            message="수집 완료" + ("" if token else " (토큰 없음: 체결 내역 제외)"),
        )
        
    elif platform == "bunjang":
        import bunjang_scraper
        
        try:
            info = bunjang_scraper.get_bunjang_data(product_id, max_pages=max_pages)
        except Exception as e:
            db.log_collection(platform, product_id, success=False, message=str(e))
            raise HTTPException(status_code=404, detail=str(e))
            
        sales = info.pop("recent_sales", [])
        db.upsert_product(platform, info)
        db.upsert_size_options(platform, product_id, info.get("size_options", []))
        sales_count = db.insert_sales(platform, product_id, sales)
            
        db.log_collection(platform, product_id, success=True)
        return CollectResult(
            platform=platform,
            product_id=product_id,
            product_name=info.get("translated_name") or info.get("name"),
            sales_collected=sales_count,
            message="번개케어 묶음 수집 완료",
        )

    elif platform == "joonggonara":
        import joonggonara_scraper
        
        try:
            info = joonggonara_scraper.get_joonggonara_data(product_id, max_pages=max_pages)
        except Exception as e:
            db.log_collection(platform, product_id, success=False, message=str(e))
            raise HTTPException(status_code=404, detail=str(e))
            
        sales = info.pop("recent_sales", [])
        db.upsert_product(platform, info)
        db.upsert_size_options(platform, product_id, info.get("size_options", []))
        sales_count = db.insert_sales(platform, product_id, sales)
            
        db.log_collection(platform, product_id, success=True)
        return CollectResult(
            platform=platform,
            product_id=product_id,
            product_name=info.get("translated_name") or info.get("name"),
            sales_collected=sales_count,
            message="중고나라 매물 수집 완료",
        )


@app.get(
    "/api/products",
    response_model=list[ProductSummary],
    summary="상품 목록",
    description="수집된 상품 목록과 30일 통계/회전율을 반환합니다.",
)
async def list_products(platform: Optional[str] = Query(None, description="플랫폼 필터 (예: kream)")):
    rows = db.get_products_with_stats(platform)
    return [ProductSummary(**row) for row in rows]


@app.get(
    "/api/products/{platform}/{product_id}",
    response_model=ProductDetail,
    summary="상품 상세",
    description="상품 상세 정보, 사이즈별 가격, 최근 체결 50건을 반환합니다.",
)
async def get_product(platform: str, product_id: str):
    _check_platform(platform)
    detail = db.get_product_detail(platform, product_id)
    if not detail:
        raise HTTPException(status_code=404, detail="상품을 찾을 수 없습니다.")

    # 통계 집계 (목록 함수 재활용)
    stats_list = db.get_products_with_stats(platform)
    stats = next((s for s in stats_list if s["product_id"] == product_id), {})
    detail.update({
        "sales_30d":    stats.get("sales_30d", 0),
        "sales_7d":     stats.get("sales_7d", 0),
        "sales_today":  stats.get("sales_today", 0),
        "avg_price_30d": stats.get("avg_price_30d", 0),
        "turnover_rate": stats.get("turnover_rate", 0.0),
        "last_collected": stats.get("last_collected"),
    })
    return ProductDetail(**detail)


@app.delete(
    "/api/products/{platform}/{product_id}",
    summary="상품 삭제",
    description="상품 및 관련 체결 내역, 수집 로그를 모두 삭제합니다.",
)
async def remove_product(platform: str, product_id: str):
    _check_platform(platform)
    deleted = db.delete_product(platform, product_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="상품을 찾을 수 없습니다.")
    return {"message": f"{platform}/{product_id} 삭제 완료"}


# ── 헬스체크 ──────────────────────────────────────────────────────────────────

@app.api_route("/health", methods=["GET", "HEAD"], summary="헬스체크")
async def health():
    return {"status": "ok", "version": app.version}
