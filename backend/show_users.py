"""
show_users.py -- list every participant's username and password.

Run from backend/:   python show_users.py
"""
from analytics import store

with store.db() as conn:
    users = store.all_users(conn)

if not users:
    print("No accounts yet.")
for u in users:
    print(f"{u['username']:<24} {u['password']:<24} created {store.iso(u['created_at'])[:16].replace('T', ' ')} UTC")
