"""Encrypts just the patient's name before it is stored, so a database leak (a stolen backup, a
misconfigured permission) shows clinical content without a name attached to it. Everything else
(code, dates, visit reasons, note content) is stored as plain JSON; MySQL's own storage is the
encryption-at-rest layer for that. The key lives only in the FIELD_KEY environment variable."""

import os
from functools import lru_cache

from cryptography.fernet import Fernet, InvalidToken

PREFIX = "enc:"


@lru_cache
def _fernet():
    key = os.environ.get("FIELD_KEY")
    if not key:
        raise RuntimeError("FIELD_KEY is not set. Generate one with Fernet.generate_key() and set it as an env var.")
    return Fernet(key.encode())


def encrypt_name(plain: str) -> str:
    return PREFIX + _fernet().encrypt(plain.encode()).decode()


def decrypt_name(value: str) -> str:
    if not value.startswith(PREFIX):
        return value  # not encrypted (e.g. old/test data) - show as-is rather than fail
    try:
        return _fernet().decrypt(value[len(PREFIX):].encode()).decode()
    except InvalidToken:
        return "(name could not be decrypted)"
