"""Helper: create a +clerk_test user via Clerk Backend API (prints email only)."""
import secrets
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from tests.test_accounts import bapi  # noqa: E402

email = f"gdui{secrets.token_hex(3)}+clerk_test@example.com"
bapi("/users", {"email_address": [email], "password": "Gd-Test-pass-9871!", "skip_password_checks": True})
print(email)
