import sqlite3
import os

def check_logs():
    db_path = os.path.join(os.getcwd(), 'backend', 'resale_tracker.db')
    if not os.path.exists(db_path):
        print(f"DB not found at {db_path}")
        return

    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    rows = conn.execute('SELECT * FROM collection_log ORDER BY id DESC LIMIT 50').fetchall()
    
    print(f"{'ID':<5} | {'Platform':<15} | {'Success':<8} | {'Message'}")
    print("-" * 60)
    for r in rows:
        print(f"{r['id']:<5} | {r['platform']:<15} | {r['success']:<8} | {r['message']}")

if __name__ == "__main__":
    check_logs()
