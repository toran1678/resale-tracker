"""
database.py - ResaleTracker SQLite DB 모듈

멀티 플랫폼 지원 + 프로젝트(리서치) 단위 구조:
- platform: "kream" | "bunjang" | "joonggonara" | "gugus" | "fruits" | ...
- 검색 키워드 단위로 프로젝트를 생성하고, 각 플랫폼 수집 결과를 연결
"""

import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone, timedelta
from pathlib import Path
from typing import Optional

DB_PATH = Path(__file__).parent / "resale_tracker.db"
KST = timezone(timedelta(hours=9))


def now_kst_str() -> str:
    return datetime.now(KST).strftime("%Y-%m-%d %H:%M:%S")


def today_kst_str() -> str:
    return datetime.now(KST).strftime("%Y-%m-%d")


@contextmanager
def get_conn():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA foreign_keys=ON")
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


# ── 초기화 ────────────────────────────────────────────────────────────────────

def init_db():
    with get_conn() as conn:
        conn.executescript("""
        -- 프로젝트(리서치 단위) 테이블
        CREATE TABLE IF NOT EXISTS projects (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            name        TEXT NOT NULL,
            keyword     TEXT NOT NULL,
            created_at  TEXT NOT NULL,
            updated_at  TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS products (
            platform            TEXT NOT NULL,
            product_id          TEXT NOT NULL,
            project_id          INTEGER,
            name                TEXT,
            translated_name     TEXT,
            brand               TEXT,
            category            TEXT,
            release_date        TEXT,
            original_price      REAL,
            model_number        TEXT,
            image_url           TEXT,
            last_sale_price     REAL,
            last_price_normal   REAL,
            last_price_fast     REAL,
            lowest_ask          REAL,
            highest_bid         REAL,
            total_sales         INTEGER,
            change_value        REAL,
            change_percentage   REAL,
            price_premium       REAL,
            price_premium_pct   REAL,
            sales_90d           INTEGER DEFAULT 0,
            sales_30d           INTEGER DEFAULT 0,
            sales_7d            INTEGER DEFAULT 0,
            wish_count          INTEGER,
            review_count        INTEGER,
            updated_at          TEXT,
            PRIMARY KEY (platform, product_id),
            FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE SET NULL
        );

        CREATE TABLE IF NOT EXISTS size_options (
            platform        TEXT NOT NULL,
            product_id      TEXT NOT NULL,
            size            TEXT NOT NULL,
            lowest_ask      REAL,
            highest_bid     REAL,
            lowest_95       REAL,
            lowest_100      REAL,
            lowest_normal   REAL,
            PRIMARY KEY (platform, product_id, size),
            FOREIGN KEY (platform, product_id) REFERENCES products(platform, product_id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS sales_history (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            platform        TEXT NOT NULL,
            product_id      TEXT NOT NULL,
            sale_date       TEXT NOT NULL,
            size            TEXT,
            price           REAL NOT NULL,
            fast_delivery   INTEGER NOT NULL DEFAULT 0,
            condition       TEXT,
            components      TEXT,
            url             TEXT,
            image_url       TEXT,
            product_name    TEXT,
            user_condition  TEXT,
            user_components TEXT,
            user_size       TEXT,
            list_date       TEXT,
            UNIQUE (platform, product_id, sale_date, size, price, fast_delivery, url)
        );
        CREATE INDEX IF NOT EXISTS idx_sales_lookup
            ON sales_history (platform, product_id, sale_date);

        CREATE TABLE IF NOT EXISTS collection_log (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            platform        TEXT NOT NULL,
            product_id      TEXT NOT NULL,
            project_id      INTEGER,
            collected_at    TEXT NOT NULL,
            success         INTEGER NOT NULL DEFAULT 1,
            message         TEXT,
            FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE SET NULL
        );
        CREATE INDEX IF NOT EXISTS idx_log_lookup
            ON collection_log (platform, product_id, collected_at);
        """)

        # 기존 DB 마이그레이션 (없는 컬럼 추가)
        _migrate(conn)


def _migrate(conn: sqlite3.Connection):
    """기존 DB에 새 컬럼을 안전하게 추가한다."""
    with conn:
        # sales_history UNIQUE 제약 조건 업데이트 (list_date 포함)
        # SQLite는 기존 제약 조건 수정이 어려우므로 테이블 재성성을 통해 마이그레이션
        try:
            conn.execute("SELECT list_date FROM sales_history LIMIT 1")
        except sqlite3.OperationalError:
            conn.execute("ALTER TABLE sales_history ADD COLUMN list_date TEXT")

        # UNIQUE 제약 조건을 확인하기 위해 임시 테이블 생성 후 이전
        table_info = conn.execute("PRAGMA table_info(sales_history)").fetchall()
        has_list_date = any(col[1] == 'list_date' for col in table_info)
        
        # 현재 제약 조건 확인은 복잡하므로, 안전하게 재성성 시도
        # 단, url 컬럼 추가 등 기존 마이그레이션과 순서 고려 필요
        for col_name in ["url", "condition", "components", "image_url", "product_name"]:
            try:
                conn.execute(f"ALTER TABLE sales_history ADD COLUMN {col_name} TEXT")
            except sqlite3.OperationalError: pass

        # 최종 스킴으로 재구성 (기존 데이터 보존)
        conn.executescript("""
            CREATE TABLE IF NOT EXISTS sales_history_new (
                id              INTEGER PRIMARY KEY AUTOINCREMENT,
                platform        TEXT NOT NULL,
                product_id      TEXT NOT NULL,
                sale_date       TEXT NOT NULL,
                size            TEXT,
                price           REAL NOT NULL,
                fast_delivery   INTEGER NOT NULL DEFAULT 0,
                condition       TEXT,
                components      TEXT,
                url             TEXT,
                image_url       TEXT,
                product_name    TEXT,
                user_condition  TEXT,
                user_components TEXT,
                user_size       TEXT,
                list_date       TEXT,
                UNIQUE (platform, product_id, sale_date, list_date, size, price, fast_delivery, url)
            );
            INSERT OR IGNORE INTO sales_history_new 
            SELECT * FROM sales_history;
            DROP TABLE sales_history;
            ALTER TABLE sales_history_new RENAME TO sales_history;
            CREATE INDEX IF NOT EXISTS idx_sales_lookup ON sales_history (platform, product_id, sale_date);
        """)
        
    migrations = [
        "ALTER TABLE products ADD COLUMN project_id INTEGER",
        "ALTER TABLE products ADD COLUMN image_url TEXT",
        "ALTER TABLE collection_log ADD COLUMN project_id INTEGER",
        "ALTER TABLE sales_history ADD COLUMN user_condition TEXT",
        "ALTER TABLE sales_history ADD COLUMN user_components TEXT",
        "ALTER TABLE sales_history ADD COLUMN user_size TEXT",
        "ALTER TABLE products ADD COLUMN sales_90d INTEGER DEFAULT 0",
        "ALTER TABLE products ADD COLUMN sales_30d INTEGER DEFAULT 0",
        "ALTER TABLE products ADD COLUMN sales_7d INTEGER DEFAULT 0",
        "ALTER TABLE sales_history ADD COLUMN list_date TEXT",
    ]
    for sql in migrations:
        try:
            conn.execute(sql)
        except Exception:
            pass  # 이미 존재하는 컬럼은 무시


# ── 프로젝트 CRUD ─────────────────────────────────────────────────────────────

def create_project(name: str, keyword: str) -> int:
    """새 프로젝트를 생성하고 id를 반환한다."""
    now = now_kst_str()
    with get_conn() as conn:
        cur = conn.execute(
            "INSERT INTO projects (name, keyword, created_at, updated_at) VALUES (?, ?, ?, ?)",
            (name, keyword, now, now)
        )
        return cur.lastrowid


def get_projects() -> list[dict]:
    """프로젝트 목록을 최신순으로 반환한다."""
    with get_conn() as conn:
        rows = conn.execute("""
        SELECT p.*,
            (SELECT COUNT(DISTINCT platform) FROM products pr WHERE pr.project_id = p.id) AS platform_count,
            (SELECT COUNT(*) FROM sales_history s JOIN products pr ON s.platform = pr.platform AND s.product_id = pr.product_id WHERE pr.project_id = p.id) AS product_count,
            (SELECT MAX(collected_at) FROM collection_log cl WHERE cl.project_id = p.id AND cl.success = 1) AS last_collected
        FROM projects p
        ORDER BY p.updated_at DESC
        """).fetchall()
        return [dict(r) for r in rows]


def get_project(project_id: int) -> Optional[dict]:
    """특정 프로젝트를 반환한다."""
    with get_conn() as conn:
        row = conn.execute(
            "SELECT * FROM projects WHERE id = ?", (project_id,)
        ).fetchone()
        return dict(row) if row else None


def delete_project(project_id: int) -> bool:
    """프로젝트와 연결된 상품/로그를 모두 삭제한다."""
    with get_conn() as conn:
        conn.execute("DELETE FROM sales_history WHERE product_id IN "
                     "(SELECT product_id FROM products WHERE project_id=?)", (project_id,))
        conn.execute("DELETE FROM size_options WHERE product_id IN "
                     "(SELECT product_id FROM products WHERE project_id=?)", (project_id,))
        conn.execute("DELETE FROM products WHERE project_id=?", (project_id,))
        conn.execute("DELETE FROM collection_log WHERE project_id=?", (project_id,))
        cur = conn.execute("DELETE FROM projects WHERE id=?", (project_id,))
        return cur.rowcount > 0


# ── 상품 정보 삽입/갱신 ───────────────────────────────────────────────────────

def upsert_product(platform: str, info: dict, project_id: Optional[int] = None):
    """상품 기본 정보를 삽입하거나 갱신한다."""
    with get_conn() as conn:
        conn.execute("""
        INSERT INTO products (
            platform, product_id, project_id, name, translated_name, brand, category,
            release_date, original_price, model_number, image_url,
            last_sale_price, last_price_normal, last_price_fast,
            lowest_ask, highest_bid, total_sales,
            change_value, change_percentage,
            price_premium, price_premium_pct,
            wish_count, review_count, updated_at
        ) VALUES (
            :platform, :product_id, :project_id, :name, :translated_name, :brand, :category,
            :release_date, :original_price, :model_number, :image_url,
            :last_sale_price, :last_price_normal, :last_price_fast,
            :lowest_ask, :highest_bid, :total_sales,
            :change_value, :change_percentage,
            :price_premium, :price_premium_pct,
            :wish_count, :review_count, :updated_at
        )
        ON CONFLICT(platform, product_id) DO UPDATE SET
            project_id        = COALESCE(excluded.project_id, project_id),
            name              = excluded.name,
            translated_name   = excluded.translated_name,
            brand             = excluded.brand,
            category          = excluded.category,
            release_date      = excluded.release_date,
            original_price    = excluded.original_price,
            model_number      = excluded.model_number,
            image_url         = COALESCE(excluded.image_url, image_url),
            last_sale_price   = excluded.last_sale_price,
            last_price_normal = excluded.last_price_normal,
            last_price_fast   = excluded.last_price_fast,
            lowest_ask        = excluded.lowest_ask,
            highest_bid       = excluded.highest_bid,
            total_sales       = excluded.total_sales,
            change_value      = excluded.change_value,
            change_percentage = excluded.change_percentage,
            price_premium     = excluded.price_premium,
            price_premium_pct = excluded.price_premium_pct,
            wish_count        = excluded.wish_count,
            review_count      = excluded.review_count,
            sales_90d         = excluded.sales_90d,
            sales_30d         = excluded.sales_30d,
            sales_7d          = excluded.sales_7d,
            updated_at        = excluded.updated_at
        """, {
            "platform":         platform,
            "product_id":       str(info.get("product_id", info.get("id", ""))),
            "project_id":       project_id or info.get("project_id"),
            "name":             info.get("name"),
            "translated_name":  info.get("translated_name"),
            "brand":            info.get("brand"),
            "category":         info.get("category"),
            "release_date":     info.get("release_date"),
            "original_price":   info.get("original_price"),
            "model_number":     info.get("model_number"),
            "image_url":        info.get("image_url"),
            "last_sale_price":  info.get("last_sale_price"),
            "last_price_normal": info.get("last_price_normal"),
            "last_price_fast":  info.get("last_price_fast"),
            "lowest_ask":       info.get("lowest_ask"),
            "highest_bid":      info.get("highest_bid"),
            "total_sales":      info.get("total_sales"),
            "change_value":     info.get("change_value"),
            "change_percentage": info.get("change_percentage"),
            "price_premium":    info.get("price_premium"),
            "price_premium_pct": info.get("price_premium_pct"),
            "wish_count":       info.get("wish_count"),
            "review_count":     info.get("review_count"),
            "sales_90d":        info.get("sales_90d", 0),
            "sales_30d":        info.get("sales_30d", 0),
            "sales_7d":         info.get("sales_7d", 0),
            "updated_at":       now_kst_str(),
        })


def upsert_size_options(platform: str, product_id: str, size_options: list):
    """사이즈별 가격 정보를 삽입하거나 갱신한다."""
    with get_conn() as conn:
        # 기존 옵션 삭제 후 재삽입 (옵션이 사라질 수도 있으므로)
        conn.execute(
            "DELETE FROM size_options WHERE platform=? AND product_id=?",
            (platform, product_id)
        )
        conn.executemany("""
        INSERT OR REPLACE INTO size_options
            (platform, product_id, size, lowest_ask, highest_bid, lowest_95, lowest_100, lowest_normal)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """, [
            (platform, product_id,
             opt.get("size"), opt.get("lowest_ask"), opt.get("highest_bid"),
             opt.get("lowest_95"), opt.get("lowest_100"), opt.get("lowest_normal"))
            for opt in size_options
        ])


# ── 체결 내역 삽입 ────────────────────────────────────────────────────────────

def insert_sales(platform: str, product_id: str, items: list) -> int:
    """체결 내역을 INSERT OR IGNORE로 저장하고 새로 삽입된 건수를 반환한다."""
    inserted = 0
    with get_conn() as conn:
        for item in items:
            # list_date와 sale_date 추출
            list_date = item.get("list_date") or ""
            sale_date = item.get("sale_date") or item.get("date") or item.get("timestamp") or ""
            
            # YYYY-MM-DD 형식으로 정규화
            if list_date: list_date = list_date[:10]
            if sale_date: sale_date = sale_date[:10]
            
            # KREAM 등에서 날짜 정보가 아예 없는 경우에만 timestamp/date 필드 활용
            if not sale_date and not list_date:
                fallback = item.get("timestamp") or item.get("date") or ""
                if fallback:
                    if "전" in fallback or "지금" in fallback:
                        from datetime import date
                        sale_date = date.today().isoformat()
                    else:
                        sale_date = fallback[:10]
            
            # 둘 다 없는 경우 방어 (빈 문자열)
            if not list_date: list_date = ""
            if not sale_date: sale_date = ""

            cur = conn.execute("""
            INSERT OR IGNORE INTO sales_history
                (platform, product_id, sale_date, size, price, fast_delivery, condition, components, url, image_url, product_name, list_date)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, (
                platform, product_id,
                sale_date,
                item.get("size"),
                item.get("price"),
                1 if item.get("fast_delivery") else 0,
                item.get("condition"),
                item.get("components"),
                item.get("url", ""),
                item.get("image_url", ""),
                item.get("name", item.get("product_name", "")),
                list_date
            ))
            inserted += cur.rowcount
    return inserted


# ── 수집 로그 기록 ────────────────────────────────────────────────────────────

def log_collection(platform: str, product_id: str, success: bool, message: str = ""):
    with get_conn() as conn:
        conn.execute("""
        INSERT INTO collection_log (platform, product_id, collected_at, success, message)
        VALUES (?, ?, ?, ?, ?)
        """, (platform, product_id, now_kst_str(), 1 if success else 0, message))


# ── 조회 ─────────────────────────────────────────────────────────────────────

def get_products_with_stats(
    platform: Optional[str] = None,
    project_id: Optional[int] = None
) -> list[dict]:
    """
    상품 목록 + 통계 집계:
    - sales_90d  : 최근 90일 체결수
    - sales_30d  : 최근 30일 체결수
    - sales_7d   : 최근 7일 체결수
    - sales_today: 오늘 체결수
    - avg_price_30d: 최근 30일 평균가
    - avg_price_7d : 최근 7일 평균가
    - turnover_rate : 회전율 = sales_30d / max(total_sales, 1) * 100
    """
    today = today_kst_str()
    from datetime import date, timedelta as td
    d90 = (date.today() - td(days=90)).isoformat()
    d30 = (date.today() - td(days=30)).isoformat()
    d7  = (date.today() - td(days=7)).isoformat()

    conditions = []
    params: list = []
    if platform:
        conditions.append("p.platform = ?")
        params.append(platform)
    if project_id:
        conditions.append("p.project_id = ?")
        params.append(project_id)
    where = ("WHERE " + " AND ".join(conditions)) if conditions else ""

    with get_conn() as conn:
        rows = conn.execute(f"""
        SELECT
            p.*,
            COALESCE(s90.cnt, 0)  AS sales_90d,
            COALESCE(s30.cnt, 0)  AS sales_30d,
            COALESCE(s7.cnt,  0)  AS sales_7d,
            COALESCE(st.cnt,  0)  AS sales_today,
            COALESCE(s30.avg_price, 0) AS avg_price_30d,
            COALESCE(s7.avg_price,  0) AS avg_price_7d,
            cl.last_collected
        FROM products p
        LEFT JOIN (
            SELECT platform, product_id, COUNT(*) AS cnt
            FROM sales_history
            WHERE sale_date >= '{d90}'
            GROUP BY platform, product_id
        ) s90 ON p.platform=s90.platform AND p.product_id=s90.product_id
        LEFT JOIN (
            SELECT platform, product_id, COUNT(*) AS cnt, AVG(price) AS avg_price
            FROM sales_history
            WHERE sale_date >= '{d30}'
            GROUP BY platform, product_id
        ) s30 ON p.platform=s30.platform AND p.product_id=s30.product_id
        LEFT JOIN (
            SELECT platform, product_id, COUNT(*) AS cnt, AVG(price) AS avg_price
            FROM sales_history
            WHERE sale_date >= '{d7}'
            GROUP BY platform, product_id
        ) s7 ON p.platform=s7.platform AND p.product_id=s7.product_id
        LEFT JOIN (
            SELECT platform, product_id, COUNT(*) AS cnt
            FROM sales_history
            WHERE sale_date = '{today}'
            GROUP BY platform, product_id
        ) st ON p.platform=st.platform AND p.product_id=st.product_id
        LEFT JOIN (
            SELECT platform, product_id, MAX(collected_at) AS last_collected
            FROM collection_log
            WHERE success=1
            GROUP BY platform, product_id
        ) cl ON p.platform=cl.platform AND p.product_id=cl.product_id
        {where}
        ORDER BY p.updated_at DESC
        """, params).fetchall()

    result = []
    for r in rows:
        d = dict(r)
        total = d.get("total_sales") or 1
        raw_rate = (d["sales_30d"] / total) * 100
        d["turnover_rate"] = round(min(raw_rate, 100.0), 2)
        result.append(d)
    return result

def get_project_results(project_id: int) -> list[dict]:
    """해당 프로젝트에 속하는 모든 플랫폼의 '개별 매물' 목록을 반환합니다."""
    with get_conn() as conn:
        # 각 플랫폼별로 수집된 '가장 최근의 상품의 이미지/이름 정보'를 가져와 sales_history와 매칭
        # KREAM의 체결내역, 번장/중나의 상품 리스트가 모두 sales_history에 들어 있음
        rows = conn.execute("""
            SELECT 
                s.platform,
                s.product_id,
                COALESCE(NULLIF(s.product_name, ''), p.name) AS product_name,
                p.translated_name,
                COALESCE(NULLIF(s.image_url, ''), p.image_url) AS image_url,
                s.price,
                s.sale_date,
                s.url,
                COALESCE(s.user_condition, s.condition) AS condition,
                COALESCE(s.user_components, s.components) AS components,
                COALESCE(s.user_size, s.size) AS size,
                s.fast_delivery,
                s.id AS sale_id,
                s.user_condition,
                s.user_components,
                s.user_size,
                s.list_date
            FROM sales_history s
            JOIN products p ON s.platform = p.platform AND s.product_id = p.product_id
            WHERE p.project_id = ?
            ORDER BY COALESCE(NULLIF(s.sale_date, ''), s.list_date) DESC, s.price ASC
        """, (project_id,)).fetchall()
        
    return [dict(r) for r in rows]

def get_product_detail(platform: str, product_id: str) -> Optional[dict]:
    """상품 상세 + 사이즈별 가격 정보를 반환한다."""
    with get_conn() as conn:
        row = conn.execute(
            "SELECT * FROM products WHERE platform=? AND product_id=?",
            (platform, product_id)
        ).fetchone()
        if not row:
            return None
        detail = dict(row)

        sizes = conn.execute(
            "SELECT * FROM size_options WHERE platform=? AND product_id=? ORDER BY size",
            (platform, product_id)
        ).fetchall()
        detail["size_options"] = [dict(s) for s in sizes]

        # 최근 100건 체결 내역 (condition/components 포함)
        sales = conn.execute(
            """SELECT sale_date, size, price, fast_delivery, condition, components, url
               FROM sales_history
               WHERE platform=? AND product_id=?
               ORDER BY sale_date DESC LIMIT 100""",
            (platform, product_id)
        ).fetchall()
        detail["recent_sales"] = [dict(s) for s in sales]

    return detail


def delete_product(platform: str, product_id: str) -> bool:
    """상품 및 관련 데이터를 삭제한다. 삭제된 경우 True."""
    with get_conn() as conn:
        # CASCADE 설정이 있으나 size_options은 FK, sales_history/log는 없으므로 명시 삭제
        conn.execute(
            "DELETE FROM sales_history WHERE platform=? AND product_id=?",
            (platform, product_id)
        )
        conn.execute(
            "DELETE FROM collection_log WHERE platform=? AND product_id=?",
            (platform, product_id)
        )
        cur = conn.execute(
            "DELETE FROM products WHERE platform=? AND product_id=?",
            (platform, product_id)
        )
        return cur.rowcount > 0
def update_sale_item(sale_id: int, data: dict) -> bool:
    """사용자가 수정한 매물 정보(상태, 구성품, 사이즈)를 저장한다."""
    allowed_keys = {"user_condition", "user_components", "user_size"}
    update_parts = []
    params = []
    
    for k, v in data.items():
        if k in allowed_keys:
            update_parts.append(f"{k} = ?")
            params.append(v)
            
    if not update_parts:
        return False
        
    params.append(sale_id)
    with get_conn() as conn:
        cur = conn.execute(
            f"UPDATE sales_history SET {', '.join(update_parts)} WHERE id = ?",
            params
        )
        return cur.rowcount > 0


def delete_sale_item(sale_id: int) -> bool:
    """특정 매물을 삭제한다. 성공 시 True."""
    with get_conn() as conn:
        cur = conn.execute("DELETE FROM sales_history WHERE id = ?", (sale_id,))
        return cur.rowcount > 0


def get_project_stats(project_id: int) -> dict:
    """프로젝트 전체의 통계 정보를 계산하여 반환한다."""
    with get_conn() as conn:
        # 1. 플랫폼별 매물 수 및 평균가 (차트용)
        platform_stats = conn.execute("""
            SELECT 
                s.platform,
                COUNT(*) as count,
                AVG(s.price) as avg_price
            FROM sales_history s
            JOIN products p ON s.platform = p.platform AND s.product_id = p.product_id
            WHERE p.project_id = ?
            GROUP BY s.platform
        """, (project_id,)).fetchall()

        # 2. 기간별 판매 수 합계 (7/30/90일)
        # KREAM의 경우 product 테이블의 통계 필드를 사용하고, 나머지는 sales_history의 날짜 기준 (데이터가 쌓여야 함)
        stats_7d = conn.execute("""
            SELECT SUM(p.sales_7d) 
            FROM products p 
            WHERE p.project_id = ?
        """, (project_id,)).fetchone()[0] or 0

        stats_30d = conn.execute("""
            SELECT SUM(p.sales_30d) 
            FROM products p 
            WHERE p.project_id = ?
        """, (project_id,)).fetchone()[0] or 0

        stats_90d = conn.execute("""
            SELECT SUM(p.sales_90d) 
            FROM products p 
            WHERE p.project_id = ?
        """, (project_id,)).fetchone()[0] or 0

        return {
            "platform_distribution": [dict(r) for r in platform_stats],
            "sales_7d": int(stats_7d),
            "sales_30d": int(stats_30d),
            "sales_90d": int(stats_90d)
        }
