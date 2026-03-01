"""
database.py - ResaleTracker SQLite DB 모듈

멀티 플랫폼 지원: (platform, product_id) 복합 키로 구분
- platform: "kream" | "bunjang" | "joonggonara" | "mustit" | "gugus" | "trenbe" | "balaan"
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
        CREATE TABLE IF NOT EXISTS products (
            platform            TEXT NOT NULL,
            product_id          TEXT NOT NULL,
            name                TEXT,
            translated_name     TEXT,
            brand               TEXT,
            category            TEXT,
            release_date        TEXT,
            original_price      REAL,
            model_number        TEXT,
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
            wish_count          INTEGER,
            review_count        INTEGER,
            updated_at          TEXT,
            PRIMARY KEY (platform, product_id)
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
            url             TEXT,
            UNIQUE (platform, product_id, sale_date, size, price, fast_delivery, url)
        );
        CREATE INDEX IF NOT EXISTS idx_sales_lookup
            ON sales_history (platform, product_id, sale_date);

        CREATE TABLE IF NOT EXISTS collection_log (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            platform        TEXT NOT NULL,
            product_id      TEXT NOT NULL,
            collected_at    TEXT NOT NULL,
            success         INTEGER NOT NULL DEFAULT 1,
            message         TEXT
        );
        CREATE INDEX IF NOT EXISTS idx_log_lookup
            ON collection_log (platform, product_id, collected_at);
        """)

        # URL 컬럼 수동 마이그레이션 (기존 테이블에 없으면 추가)
        try:
            conn.execute("ALTER TABLE sales_history ADD COLUMN url TEXT")
        except Exception:
            pass


# ── 상품 정보 삽입/갱신 ───────────────────────────────────────────────────────

def upsert_product(platform: str, info: dict):
    """상품 기본 정보를 삽입하거나 갱신한다."""
    with get_conn() as conn:
        conn.execute("""
        INSERT INTO products (
            platform, product_id, name, translated_name, brand, category,
            release_date, original_price, model_number,
            last_sale_price, last_price_normal, last_price_fast,
            lowest_ask, highest_bid, total_sales,
            change_value, change_percentage,
            price_premium, price_premium_pct,
            wish_count, review_count, updated_at
        ) VALUES (
            :platform, :product_id, :name, :translated_name, :brand, :category,
            :release_date, :original_price, :model_number,
            :last_sale_price, :last_price_normal, :last_price_fast,
            :lowest_ask, :highest_bid, :total_sales,
            :change_value, :change_percentage,
            :price_premium, :price_premium_pct,
            :wish_count, :review_count, :updated_at
        )
        ON CONFLICT(platform, product_id) DO UPDATE SET
            name              = excluded.name,
            translated_name   = excluded.translated_name,
            brand             = excluded.brand,
            category          = excluded.category,
            release_date      = excluded.release_date,
            original_price    = excluded.original_price,
            model_number      = excluded.model_number,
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
            updated_at        = excluded.updated_at
        """, {
            "platform":         platform,
            "product_id":       str(info.get("product_id", info.get("id", ""))),
            "name":             info.get("name"),
            "translated_name":  info.get("translated_name"),
            "brand":            info.get("brand"),
            "category":         info.get("category"),
            "release_date":     info.get("release_date"),
            "original_price":   info.get("original_price"),
            "model_number":     info.get("model_number"),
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
            # 1. 원본 날짜인 timestamp 필드가 있다면 최우선 적용
            ts_date = item.get("timestamp", "")
            if ts_date:
                # "2023-10-15 14:00:00" 형태라면 앞 10자리(YYYY-MM-DD) 사용
                sale_date = ts_date[:10]
            else:
                # 2. timestamp가 없으면 다른 필드 (kream은 "date", 타플랫폼은 "sale_date")
                fallback_date = item.get("date", item.get("sale_date", ""))
                sale_date = fallback_date[:10] if fallback_date else ""

                # 프론트엔드용 상대시간("방금 전", "1시간 전") 파싱 보정
                if sale_date and ("전" in fallback_date or "지금" in fallback_date):
                    from datetime import date
                    sale_date = date.today().isoformat()

            cur = conn.execute("""
            INSERT OR IGNORE INTO sales_history
                (platform, product_id, sale_date, size, price, fast_delivery, url)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """, (
                platform, product_id,
                sale_date,
                item.get("size"),
                item.get("price"),
                1 if item.get("fast_delivery") else 0,
                item.get("url", "")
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

def get_products_with_stats(platform: Optional[str] = None) -> list[dict]:
    """
    상품 목록 + 통계 집계:
    - sales_30d  : 최근 30일 체결수
    - sales_7d   : 최근 7일 체결수
    - sales_today: 오늘 체결수
    - avg_price_30d: 최근 30일 평균가
    - last_collected: 마지막 수집 시각
    - turnover_rate : 회전율 = sales_30d / max(total_sales, 1) * 100
    """
    today = today_kst_str()
    from datetime import date, timedelta as td
    d30 = (date.today() - td(days=30)).isoformat()
    d7  = (date.today() - td(days=7)).isoformat()

    where = "WHERE p.platform = ?" if platform else ""
    params = (platform,) if platform else ()

    with get_conn() as conn:
        rows = conn.execute(f"""
        SELECT
            p.*,
            COALESCE(s30.cnt, 0)  AS sales_30d,
            COALESCE(s7.cnt,  0)  AS sales_7d,
            COALESCE(st.cnt,  0)  AS sales_today,
            COALESCE(s30.avg_price, 0) AS avg_price_30d,
            cl.last_collected
        FROM products p
        LEFT JOIN (
            SELECT platform, product_id, COUNT(*) AS cnt, AVG(price) AS avg_price
            FROM sales_history
            WHERE sale_date >= '{d30}'
            GROUP BY platform, product_id
        ) s30 ON p.platform=s30.platform AND p.product_id=s30.product_id
        LEFT JOIN (
            SELECT platform, product_id, COUNT(*) AS cnt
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
        # 회전율이 100%를 초과하는 경우(중고 플랫폼 특성상 검색된 매물보다 누적 체결이 더 많을 때) 보정
        d["turnover_rate"] = round(min(raw_rate, 100.0), 2)
        result.append(d)
    return result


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

        # 최근 50건 체결 내역
        sales = conn.execute(
            """SELECT sale_date, size, price, fast_delivery, url
               FROM sales_history
               WHERE platform=? AND product_id=?
               ORDER BY sale_date DESC LIMIT 50""",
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
