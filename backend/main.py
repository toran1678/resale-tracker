"""
main.py - ResaleTracker FastAPI 서버 (v2)

엔드포인트:
  POST   /api/projects                             : 프로젝트 생성
  GET    /api/projects                             : 프로젝트 목록
  DELETE /api/projects/{id}                        : 프로젝트 삭제
  POST   /api/projects/{id}/collect               : 전 플랫폼 일괄 수집
  GET    /api/projects/{id}/results               : 프로젝트 내 상품 목록+통계
  POST   /api/products/{platform}/{id}/collect    : 단일 상품 수집 (기존 호환)
  GET    /api/products                            : 상품 목록 + 통계
  GET    /api/products/{platform}/{id}            : 상품 상세
  DELETE /api/products/{platform}/{id}            : 상품 삭제
"""

from contextlib import asynccontextmanager
from typing import Optional

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import httpx
import time
import sys

import database as db

# 지원 플랫폼
SUPPORTED_PLATFORMS = {"kream", "bunjang", "joonggonara", "gugus", "fruits"}


@asynccontextmanager
async def lifespan(app: FastAPI):
    db.init_db()
    yield


app = FastAPI(
    title="ResaleTracker API",
    description="멀티 플랫폼 리서치 도구 — 번개장터·중고나라·KREAM 등 통합 수집",
    version="2.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    print(f"[DEBUG] Validation Error: {exc.errors()}")
    print(f"[DEBUG] Raw Body: {await request.body()}")
    return JSONResponse(
        status_code=422,
        content={"detail": exc.errors(), "body": str(await request.body())},
    )

@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    import traceback
    error_msg = f"Unhandled Exception: {str(exc)}"
    print(f"[ERROR] {error_msg}")
    print(traceback.format_exc())
    
    # 보안상 운영 환경에서는 상세 정보를 숨기는 것이 좋지만, 
    # 현재는 배포 후 오류 진단이 중요하므로 상세 메시지를 포함합니다.
    return JSONResponse(
        status_code=500,
        content={
            "detail": error_msg,
            "type": type(exc).__name__,
            "traceback": traceback.format_exc() if not getattr(sys, 'frozen', False) else "Logs are available in the terminal."
        }
    )

# ── 원격 상태 관리 ────────────────────────────────────────────────────────────

KILL_SWITCH_URL = "https://gist.githubusercontent.com/toran1678/b722103b2bfdacbd8c24e311354bc4dc/raw/status.txt"
_cached_status = {"value": "ON", "expires": 0}

async def get_remote_status():
    global _cached_status
    now = time.time()
    if now < _cached_status["expires"]:
        return _cached_status["value"]
    
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            res = await client.get(KILL_SWITCH_URL)
            status = res.text.strip().upper()
            _cached_status = {"value": status, "expires": now + 600} # 10분 캐시
            return status
    except Exception as e:
        print(f"[WARN] Kill switch check failed: {e}")
        return "OFF" # 실패 시 차단 (Fail-Secure) ON으로 바꾸면 실패 시 차단 X


# ── Pydantic 모델 ─────────────────────────────────────────────────────────────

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
    condition: Optional[str] = None
    components: Optional[str] = None
    url: Optional[str] = None


class ProductSummary(BaseModel):
    platform: str
    product_id: str
    project_id: Optional[int] = None
    name: Optional[str]
    translated_name: Optional[str]
    brand: Optional[str]
    model_number: Optional[str]
    image_url: Optional[str] = None
    last_sale_price: Optional[float]
    lowest_ask: Optional[float]
    highest_bid: Optional[float]
    total_sales: Optional[int]
    change_value: Optional[float]
    change_percentage: Optional[float]
    price_premium: Optional[float]
    price_premium_pct: Optional[float]
    wish_count: Optional[int]
    sales_90d: int = 0
    sales_30d: int
    sales_7d: int
    sales_today: int
    avg_price_30d: float
    avg_price_7d: float = 0.0
    turnover_rate: float
    last_collected: Optional[str]
    updated_at: Optional[str]


class ProjectItemResult(BaseModel):
    platform: str
    product_id: str
    product_name: Optional[str] = None
    translated_name: Optional[str] = None
    image_url: Optional[str] = None
    sale_date: Optional[str] = None
    price: Optional[float] = None
    url: Optional[str] = None
    condition: Optional[str] = None
    components: Optional[str] = None
    fast_delivery: Optional[int] = None
    sale_id: Optional[int] = None
    size: Optional[str] = None
    user_condition: Optional[str] = None
    user_components: Optional[str] = None
    user_size: Optional[str] = None
    list_date: Optional[str] = None
    is_favorite: Optional[int] = 0


class ProductDetail(ProductSummary):
    category: Optional[str]
    release_date: Optional[str]
    original_price: Optional[float]
    last_price_normal: Optional[float]
    last_price_fast: Optional[float]
    review_count: Optional[int]
    size_options: list[SizeOption]


class BulkDeleteRequest(BaseModel):
    sale_ids: list[int]


class CollectResult(BaseModel):
    platform: str
    product_id: str
    product_name: Optional[str]
    sales_collected: int
    message: str


class ProjectCreate(BaseModel):
    name: str
    keyword: str


class SalePreview(BaseModel):
    platform: str
    product_id: str
    name: Optional[str] = None
    price: float
    sale_date: Optional[str] = None
    url: Optional[str] = None
    image_url: Optional[str] = None
    size: Optional[str] = None
    condition: Optional[str] = None
    components: Optional[str] = None
    list_date: Optional[str] = None


class ProductPreview(BaseModel):
    platform: str
    product_id: str
    name: Optional[str]
    translated_name: Optional[str] = None
    brand: Optional[str] = None
    image_url: Optional[str] = None
    sales: list[SalePreview]
    # KREAM의 경우 추가 필드들 (통계 등)
    extra_info: Optional[dict] = None


class CommitRequest(BaseModel):
    project_id: int
    platform: str
    product_id: str
    product_info: dict  # upsert_product용
    sales: list[dict]    # insert_sales용


class ProjectSummary(BaseModel):
    id: int
    name: str
    keyword: str
    platform_count: int = 0
    product_count: int = 0
    last_collected: Optional[str] = None
    created_at: str
    updated_at: str


class PlatformStat(BaseModel):
    platform: str
    count: int
    avg_price: float

class ProjectStats(BaseModel):
    platform_distribution: list[PlatformStat]
    sales_7d: int
    sales_30d: int
    sales_90d: int
    size_distribution: dict  # { "overall": {}, "by_platform": {} }
    trend_stats: dict  # { "sales": { "7d": {}, ... }, "listings": { ... } }

class SaleUpdate(BaseModel):
    user_condition: Optional[str] = None
    user_components: Optional[str] = None
    user_size: Optional[str] = None
    is_favorite: Optional[int] = None


class ProjectCollectResult(BaseModel):
    project_id: int
    results: list[CollectResult]


class TokenUpdate(BaseModel):
    token: str
    device_id: Optional[str] = None


# ── 헬퍼 ─────────────────────────────────────────────────────────────────────

def _check_platform(platform: str):
    if platform not in SUPPORTED_PLATFORMS:
        raise HTTPException(
            status_code=501,
            detail=f"플랫폼 '{platform}'은 아직 지원하지 않습니다. 지원 중: {sorted(SUPPORTED_PLATFORMS)}"
        )


def _fetch_only(platform: str, product_id: str, max_pages: int) -> ProductPreview:
    """DB 저장 없이 데이터만 긁어서 반환"""
    _check_platform(platform)

    if platform == "kream":
        from kream_scraper import get_product_info, get_all_sales, load_token_data, search_product_by_keyword
        
        # 1. 키워드/ID로 KREAM 상품 찾기
        real_id = search_product_by_keyword(product_id)
        if not real_id:
            raise HTTPException(status_code=404, detail=f"KREAM 검색 결과 없음: {product_id}")
            
        info = get_product_info(real_id)
        if not info:
            raise HTTPException(status_code=404, detail=f"KREAM 상품 정보 수집 실패: {real_id}")
            
        t_data = load_token_data()
        token = t_data.get("token")
        sales_data = []
        if token:
            try:
                sales_data = get_all_sales(real_id, t_data, max_pages=100) # 모든 데이터 수집을 위해 한도 대폭 상향
            except Exception as e:
                if str(e) == "KREAM_AUTH_REQUIRED":
                    raise HTTPException(status_code=401, detail="KREAM 인증 토큰이 만료되었습니다. 다시 설정해주세요.")
                raise e
            
        return ProductPreview(
            platform=platform,
            product_id=product_id, # 입력받은 키워드 유지
            name=info.get("name"),
            translated_name=info.get("translated_name"),
            brand=info.get("brand"),
            image_url=info.get("image_url"),
            sales=[SalePreview(
                platform=platform,
                product_id=s.get("product_id") or product_id,
                name=s.get("name") or info.get("name"),
                price=s["price"],
                sale_date=s.get("sale_date") or s.get("date"),
                size=s.get("size"),
                condition=None,
                components=None,
                url=s.get("url"),
                image_url=s.get("image_url"),
                list_date=s.get("list_date")
            ) for s in sales_data],
            extra_info=info # 통계 등 보관
        )

    elif platform == "bunjang":
        import bunjang_scraper
        info = bunjang_scraper.get_bunjang_data(product_id, max_pages=max_pages)
        sales = info.get("recent_sales", [])
        return ProductPreview(
            platform=platform,
            product_id=product_id,
            name=info.get("translated_name") or info.get("name"),
            image_url=info.get("image_url"),
            sales=[SalePreview(
                platform=platform,
                product_id=s.get("product_id") or product_id,
                name=s.get("name"),
                price=s["price"],
                sale_date=s.get("sale_date"),
                url=s.get("url"),
                image_url=s.get("image_url"),
                condition=s.get("condition"),
                components=s.get("components"),
                list_date=s.get("list_date")
            ) for s in sales],
            extra_info=info
        )

    elif platform == "joonggonara":
        import joonggonara_scraper
        info = joonggonara_scraper.get_joonggonara_data(product_id, max_pages=max_pages)
        sales = info.get("recent_sales", [])
        return ProductPreview(
            platform=platform,
            product_id=product_id,
            name=info.get("translated_name") or info.get("name"),
            image_url=info.get("image_url"),
            sales=[SalePreview(
                platform=platform,
                product_id=s.get("product_id") or product_id,
                name=s.get("name"),
                price=s["price"],
                sale_date=s.get("sale_date"),
                url=s.get("url"),
                image_url=s.get("image_url"),
                condition=s.get("condition"),
                components=s.get("components"),
                list_date=s.get("list_date")
            ) for s in sales],
            extra_info=info
        )
    
    elif platform in ["gugus", "fruits"]:
        # 유사 로직...
        m = __import__(f"{platform}_scraper")
        f = getattr(m, f"get_{platform}_data")
        info = f(product_id, max_pages=max_pages) # 하드코딩된 10 제거 -> 전달받은 max_pages 사용
        sales = info.get("recent_sales", [])
        return ProductPreview(
            platform=platform,
            product_id=product_id,
            name=info.get("name"),
            sales=[SalePreview(
                platform=platform,
                product_id=s.get("product_id") or product_id,
                name=s.get("name"),
                price=s["price"],
                sale_date=s.get("sale_date") or s.get("date"),
                list_date=s.get("list_date"),
                size=s.get("size"),
                url=s.get("url"),
                image_url=s.get("image_url")
            ) for s in sales],
            extra_info=info
        )
    
    raise HTTPException(status_code=501, detail=f"Preview not implemented for {platform}")


def _collect_single(platform: str, product_id: str, max_pages: int, project_id: Optional[int] = None) -> CollectResult:
    """단일 플랫폼 수집 공통 로직 (동기). 성공/실패 CollectResult 반환."""
    _check_platform(platform)

    if platform == "kream":
        from kream_scraper import get_product_info, get_all_sales, load_token_data, search_product_by_keyword

        # 1. 키워드로 KREAM 상품 검색
        real_product_id = search_product_by_keyword(product_id)
        if not real_product_id:
            db.log_collection(platform, product_id, success=False, message="KREAM 검색 결과 없음")
            raise HTTPException(status_code=404, detail=f"KREAM에서 '{product_id}' 검색 결과를 찾을 수 없습니다.")

        # 2. 정보 수집 (찾은 ID로)
        info = get_product_info(real_product_id)
        if not info:
            db.log_collection(platform, real_product_id, success=False, message="상품 정보 수집 실패")
            raise HTTPException(status_code=404, detail=f"KREAM 상품 #{real_product_id}를 찾을 수 없습니다.")

        # 3. DB 저장 (표시용 ID는 검색어인 product_id 유지, 또는 KREAM 고유명 유지 여부 고민 필요)
        # 멀티 플랫폼 뷰어 목적상 검색어 자체를 ID로 묶는 것이 편리하므로 product_id를 키워드로 유지
        info["product_id"] = product_id 
        
        db.upsert_product(platform, info, project_id=project_id)
        db.upsert_size_options(platform, product_id, info.get("size_options", []))

        t_data = load_token_data()
        token = t_data.get("token")
        sales_count = 0
        if token:
            try:
                sales = get_all_sales(real_product_id, t_data)
                sales_count = db.insert_sales(platform, product_id, sales)
            except Exception as e:
                if str(e) == "KREAM_AUTH_REQUIRED":
                    db.log_collection(platform, product_id, success=False, message="KREAM 토큰 만료")
                    raise HTTPException(status_code=401, detail="KREAM 토큰이 만료되었습니다.")
                raise e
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
        db.upsert_product(platform, info, project_id=project_id)
        db.upsert_size_options(platform, product_id, info.get("size_options", []))
        sales_count = db.insert_sales(platform, product_id, sales)

        db.log_collection(platform, product_id, success=True)
        return CollectResult(
            platform=platform,
            product_id=product_id,
            product_name=info.get("translated_name") or info.get("name"),
            sales_collected=sales_count,
            message="번개장터 수집 완료",
        )

    elif platform == "joonggonara":
        import joonggonara_scraper

        try:
            info = joonggonara_scraper.get_joonggonara_data(product_id, max_pages=max_pages)
        except Exception as e:
            db.log_collection(platform, product_id, success=False, message=str(e))
            raise HTTPException(status_code=404, detail=str(e))

        sales = info.pop("recent_sales", [])
        db.upsert_product(platform, info, project_id=project_id)
        db.upsert_size_options(platform, product_id, info.get("size_options", []))
        sales_count = db.insert_sales(platform, product_id, sales)

        db.log_collection(platform, product_id, success=True)
        return CollectResult(
            platform=platform,
            product_id=product_id,
            product_name=info.get("translated_name") or info.get("name"),
            sales_collected=sales_count,
            message="중고나라 수집 완료",
        )

    elif platform == "gugus":
        import gugus_scraper
        try:
            # 전달받은 max_pages가 10으로 하드코딩되어 있는지 확인하고 요청값 그대로 전달
            info = gugus_scraper.get_gugus_data(product_id, max_pages=max_pages)
            sales = info.pop("recent_sales", [])
            db.upsert_product(platform, info, project_id=project_id)
            sales_count = db.insert_sales(platform, product_id, sales)
            db.log_collection(platform, product_id, success=True, message=f"{sales_count}건 수집 완료")
            return CollectResult(platform=platform, product_id=product_id, product_name=info.get("name"), sales_collected=sales_count, message="구구스 수집 완료")
        except Exception as e:
            db.log_collection(platform, product_id, success=False, message=str(e))
            return CollectResult(platform=platform, product_id=product_id, product_name=None, sales_collected=0, message=f"구구스 실패: {e}")

    elif platform == "fruits":
        import fruits_scraper
        try:
            # max_pages 파라미터 반영 (기본 1 -> 요청값)
            info = fruits_scraper.get_fruits_data(product_id, max_pages=max_pages)
            sales = info.pop("recent_sales", [])
            db.upsert_product(platform, info, project_id=project_id)
            sales_count = db.insert_sales(platform, product_id, sales)
            db.log_collection(platform, product_id, success=True)
            return CollectResult(platform=platform, product_id=product_id, product_name=info.get("name"), sales_collected=sales_count, message="후르츠 수집 완료")
        except Exception as e:
            db.log_collection(platform, product_id, success=False, message=str(e))
            return CollectResult(platform=platform, product_id=product_id, product_name=None, sales_collected=0, message=f"후르츠 실패: {e}")


# ── 프로젝트 엔드포인트 ───────────────────────────────────────────────────────

@app.post(
    "/api/projects",
    response_model=ProjectSummary,
    summary="프로젝트 생성",
    description="검색 키워드로 새 리서치 프로젝트를 만듭니다.",
)
async def create_project(body: ProjectCreate):
    project_id = db.create_project(name=body.name, keyword=body.keyword)
    project = db.get_project(project_id)
    return ProjectSummary(
        id=project["id"],
        name=project["name"],
        keyword=project["keyword"],
        created_at=project["created_at"],
        updated_at=project["updated_at"],
    )


@app.get(
    "/api/projects",
    response_model=list[ProjectSummary],
    summary="프로젝트 목록",
)
async def list_projects():
    rows = db.get_projects()
    return [ProjectSummary(**{k: v for k, v in r.items() if k in ProjectSummary.model_fields}) for r in rows]


@app.delete(
    "/api/projects/{project_id}",
    summary="프로젝트 삭제",
)
async def remove_project(project_id: int):
    deleted = db.delete_project(project_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="프로젝트를 찾을 수 없습니다.")
    return {"message": f"프로젝트 #{project_id} 삭제 완료"}


@app.post(
    "/api/projects/{project_id}/collect",
    response_model=ProjectCollectResult,
    summary="프로젝트 전 플랫폼 일괄 수집",
    description="프로젝트의 키워드로 모든 지원 플랫폼에서 동시에 수집합니다.",
)
async def collect_project(
    project_id: int,
    max_pages: int = Query(3, description="페이지 수 (Gugus: 페이지당 20건, Others: 페이지당 50건)"),
):
    project = db.get_project(project_id)
    if not project:
        raise HTTPException(status_code=404, detail="프로젝트를 찾을 수 없습니다.")

    keyword = project["keyword"]
    results = []

    # 번개장터 수집
    try:
        r = _collect_single("bunjang", keyword, max_pages, project_id=project_id)
        results.append(r)
    except Exception as e:
        results.append(CollectResult(platform="bunjang", product_id=keyword, product_name=None, sales_collected=0, message=f"실패: {e}"))

    # 중고나라 수집
    try:
        r = _collect_single("joonggonara", keyword, max_pages, project_id=project_id)
        results.append(r)
    except Exception as e:
        results.append(CollectResult(platform="joonggonara", product_id=keyword, product_name=None, sales_collected=0, message=f"실패: {e}"))

    # KREAM 수집
    try:
        r = _collect_single("kream", keyword, max_pages, project_id=project_id)
        results.append(r)
    except Exception as e:
        results.append(CollectResult(platform="kream", product_id=keyword, product_name=None, sales_collected=0, message=f"실패: {e}"))

    # 구구스 수집
    try:
        r = _collect_single("gugus", keyword, max_pages, project_id=project_id)
        results.append(r)
    except Exception as e:
        results.append(CollectResult(platform="gugus", product_id=keyword, product_name=None, sales_collected=0, message=f"실패: {e}"))

    # 후르츠패밀리 수집
    try:
        r = _collect_single("fruits", keyword, max_pages, project_id=project_id)
        results.append(r)
    except Exception as e:
        results.append(CollectResult(platform="fruits", product_id=keyword, product_name=None, sales_collected=0, message=f"실패: {e}"))

    return ProjectCollectResult(project_id=project_id, results=results)


@app.get(
    "/api/projects/{project_id}/results",
    response_model=list[ProjectItemResult],
    summary="프로젝트 수집 결과",
    description="프로젝트에 속한 모든 플랫폼의 개별 매물 목록을 반환합니다.",
)
async def get_project_results(project_id: int):
    project = db.get_project(project_id)
    if not project:
        raise HTTPException(status_code=404, detail="프로젝트를 찾을 수 없습니다.")
    rows = db.get_project_results(project_id)
    return [ProjectItemResult(**row) for row in rows]


@app.get("/api/projects/{project_id}/stats", response_model=ProjectStats, summary="프로젝트 통계 조회")
async def get_project_stats_api(project_id: int):
    return db.get_project_stats(project_id)


# ── 기존 단일 상품 수집 엔드포인트 (하위 호환) ───────────────────────────────

@app.post("/api/projects/{project_id}/preview-collect", response_model=ProductPreview, summary="수집 미리보기")
async def preview_collect(
    project_id: int,
    platform: str,
    product_id: Optional[str] = None, # 기본은 프로젝트 키워드
    max_pages: int = Query(100, description="미리보기 수집 페이지"),
):
    project = db.get_project(project_id)
    if not project:
        raise HTTPException(status_code=404, detail="프로젝트 없음")
    
    target_id = product_id or project["keyword"]
    return _fetch_only(platform, target_id, max_pages)


@app.post("/api/projects/{project_id}/commit-results", summary="수집 결과 확정 저장")
async def commit_results(body: CommitRequest):
    # body: project_id, platform, product_id, product_info, sales
    
    # [BUG FIX] KREAM 등의 경우 내부 ID와 키워드가 다를 수 있으므로 
    # body.product_id(키워드)를 기준으로 일관성 있게 저장한다.
    p_info = body.product_info.copy()
    p_info["product_id"] = body.product_id
    
    db.upsert_product(body.platform, p_info, project_id=body.project_id)
    
    # 사이즈 옵션이 있다면 저장
    if "size_options" in p_info:
        db.upsert_size_options(body.platform, body.product_id, p_info["size_options"])
    
    # 선택된 세일즈만 저장
    count = db.insert_sales(body.platform, body.product_id, body.sales)
    
    db.log_collection(body.platform, body.product_id, success=True, message=f"{count}건 선택 저장")
    return {"message": f"{count}건 저장 완료", "sales_collected": count}


@app.post(
    "/api/products/{platform}/{product_id}/collect",
    response_model=CollectResult,
    summary="단일 상품 수집",
    description="특정 플랫폼에서 단건 수집합니다.",
)
async def collect_product(
    platform: str,
    product_id: str,
    max_pages: int = Query(1, description="페이지 수 (Gugus: 페이지당 20건, Others: 페이지당 50건)"),
):
    return _collect_single(platform, product_id, max_pages)


@app.get(
    "/api/products",
    response_model=list[ProductSummary],
    summary="상품 목록",
)
async def list_products(platform: Optional[str] = Query(None, description="플랫폼 필터")):
    rows = db.get_products_with_stats(platform)
    return [ProductSummary(**row) for row in rows]


@app.get(
    "/api/products/{platform}/{product_id}",
    response_model=ProductDetail,
    summary="상품 상세",
)
async def get_product(platform: str, product_id: str):
    _check_platform(platform)
    detail = db.get_product_detail(platform, product_id)
    if not detail:
        raise HTTPException(status_code=404, detail="상품을 찾을 수 없습니다.")

    stats_list = db.get_products_with_stats(platform)
    stats = next((s for s in stats_list if s["product_id"] == product_id), {})
    detail.update({
        "sales_90d":     stats.get("sales_90d", 0),
        "sales_30d":     stats.get("sales_30d", 0),
        "sales_7d":      stats.get("sales_7d", 0),
        "sales_today":   stats.get("sales_today", 0),
        "avg_price_30d": stats.get("avg_price_30d", 0),
        "avg_price_7d":  stats.get("avg_price_7d", 0),
        "turnover_rate": stats.get("turnover_rate", 0.0),
        "last_collected": stats.get("last_collected"),
    })
    return ProductDetail(**detail)


@app.delete(
    "/api/products/{platform}/{product_id}",
    summary="상품 삭제",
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
@app.get("/api/health")
async def health_check():
    return {"status": "ok"}


@app.get("/api/app-status", summary="앱 사용 가능 여부 확인")
async def check_app_status():
    status = await get_remote_status()
    return {"status": status}


@app.patch("/api/sales/{sale_id}", summary="매물 정보 수정")
async def update_sale(sale_id: int, body: SaleUpdate):
    success = db.update_sale_item(sale_id, body.model_dump(exclude_unset=True))
    if not success:
        raise HTTPException(status_code=404, detail="매물을 찾을 수 없거나 수정할 내용이 없습니다.")
    return {"message": "수정 완료"}


@app.delete("/api/sales/{sale_id}", summary="매물 삭제")
async def delete_sale(sale_id: int):
    success = db.delete_sale_item(sale_id)
    if not success:
        raise HTTPException(status_code=404, detail="매물을 찾을 수 없습니다.")
    return {"message": "삭제 완료"}


@app.post("/api/sales/bulk", summary="매물 대량 삭제")
async def delete_sales_bulk(body: BulkDeleteRequest):
    count = db.delete_sale_items(body.sale_ids)
    return {"message": f"{count}건 삭제 완료", "deleted_count": count}


# ── 디버깅/진단 엔드포인트 ──────────────────────────────────────────────────

@app.get("/api/debug/dns", summary="DNS 해성 테스트")
async def debug_dns(host: str = Query("google.com")):
    import socket
    try:
        ais = socket.getaddrinfo(host, None)
        ips = list(set([res[4][0] for res in ais]))
        return {
            "status": "success",
            "host": host,
            "ips": ips,
            "message": "DNS resolution successful"
        }
    except Exception as e:
        return {
            "status": "error",
            "host": host,
            "error_type": type(e).__name__,
            "message": str(e)
        }

@app.get("/api/debug/connect", summary="HTTP 연결 테스트")
async def debug_connect(url: str = Query("https://google.com")):
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            res = await client.get(url)
            return {
                "status": "success",
                "url": url,
                "status_code": res.status_code,
                "message": "Connection successful via httpx"
            }
    except Exception as e:
        return {
            "status": "error",
            "url": url,
            "error_type": type(e).__name__,
            "message": str(e)
        }

@app.get("/api/debug/curl-resolve", summary="curl_cffi 수동 DNS 테스트")
async def debug_curl_resolve(host: str = Query("api.bunjang.co.kr"), path: str = Query("/")):
    import socket
    from curl_cffi import requests as cffi_requests
    try:
        # 1. 시스템 DNS로 먼저 해결
        ais = socket.getaddrinfo(host, None)
        ip = ais[0][4][0]
        
        # 2. curl_cffi Session 사용 (resolve는 사실 Curl 객체 옵션이라 직접 넘기기 까다로울 수 있음)
        # 대신 URL을 IP로 바꾸고 Host 헤더를 수동으로 넣는 방식 시도
        url = f"https://{ip}{path}"
        headers = {"Host": host}
        
        # SSL 검증을 끄거나 SNI 설정을 해야 함 (curl_cffi에서는 verify=False 가능)
        res = cffi_requests.get(
            url, 
            headers=headers, 
            impersonate="chrome120", 
            timeout=10, 
            proxies={}, 
            verify=False # IP로 접속하므로 인증서 불일치 발생 방지
        )
        
        return {
            "status": "success",
            "host": host,
            "resolved_ip": ip,
            "status_code": res.status_code,
            "message": "Connection successful via IP + Host header (SSL Verify Disabled)"
        }
    except Exception as e:
        return {
            "status": "error",
            "host": host,
            "error_type": type(e).__name__,
            "message": str(e)
        }


@app.post("/api/settings/kream-token", summary="KREAM 토큰 저장")
async def update_kream_token(body: TokenUpdate):
    from kream_scraper import save_token
    try:
        save_token(body.token, body.device_id)
        return {"message": "토큰 저장 완료"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
