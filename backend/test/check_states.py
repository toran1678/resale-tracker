import json

with open("d:/Workspace/01_Projects/resale-tracker/backend/joongna_debug_output.json", "r", encoding="utf-8") as f:
    data = json.load(f)
    
items = data.get("data", {}).get("items", [])
state_counts = {}
for item in items:
    state = item.get("state")
    state_counts[state] = state_counts.get(state, 0) + 1
    
print("State counts:", state_counts)

# Let's see an example of state != 0 if any
for item in items:
    if item.get("state") != 0:
        print("\nSold out example:")
        print(f"Title: {item.get('title')}")
        print(f"State: {item.get('state')}")
        break
