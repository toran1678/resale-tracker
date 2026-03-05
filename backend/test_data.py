import sqlite3
import os

def check_db():
    base_dir = os.path.dirname(os.path.abspath(__file__))
    db_path = os.path.join(base_dir, 'resale_tracker.db')
    
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    
    # 1. 프로젝트 확인
    projects = conn.execute("SELECT * FROM projects").fetchall()
    print("=== Projects ===")
    for p in projects:
        print(dict(p))
        
    print("\n=== Products ===")
    products = conn.execute("SELECT platform, product_id, project_id, name, total_sales FROM products").fetchall()
    for p in products:
        print(dict(p))
        
    print("\n=== Sales History ===")
    sales = conn.execute("SELECT platform, product_id, COUNT(*) as cnt FROM sales_history GROUP BY platform, product_id").fetchall()
    for s in sales:
        print(dict(s))
        
    print("\n=== Joined Results for Project 1 ===")
    joined = conn.execute("""
            SELECT 
                s.platform,
                s.product_id,
                p.name AS product_name,
                p.translated_name,
                p.image_url,
                s.sale_date,
                s.price,
                s.url,
                s.condition,
                s.components,
                s.fast_delivery
            FROM sales_history s
            JOIN products p ON s.platform = p.platform AND s.product_id = p.product_id
            WHERE p.project_id = 1
            ORDER BY s.sale_date DESC, s.price ASC
    """).fetchall()
    print(f"Total joined rows for project 1: {len(joined)}")

if __name__ == "__main__":
    check_db()
