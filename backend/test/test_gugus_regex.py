import re
import json

def extract_products_from_html(html_text):
    # 전략 3: products : [...] 형태 (객체 필드)
    # 쉼표(,)나 중괄호(})로 끝나는 경우 모두 대응
    try:
        # 이 regex가 문제일 수 있음
        match = re.search(r"([\"']?)products\1\s*:\s*(\[.*?\])(?=[,}\n])", html_text, re.DOTALL)
        if match:
            print(f"Matched Group 2: {match.group(2)[:100]}...")
            return json.loads(match.group(2))
    except Exception as e:
        print(f"Strategy 3 Error: {e}")
        
    return []

# 시뮬레이션용 HTML
html_sample = """
<script>
    var someObj = {
        products : [{"gdsNm":"Test Item 1", "prstSalePrc":10000}, {"gdsNm":"Test Item 2", "prstSalePrc":20000}],
        otherField: "val"
    };
</script>
"""

items = extract_products_from_html(html_sample)
print(f"Items found: {len(items)}")

# 쉼표 없는 경우 테스트
html_sample_2 = """
{
    "products" : [{"gdsNo":123}]
}
"""
items_2 = extract_products_from_html(html_sample_2)
print(f"Items found in sample 2: {len(items_2)}")
