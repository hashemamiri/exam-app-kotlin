#!/usr/bin/env python3
"""V381.1: validate actual cache-version contract, never pin an obsolete literal."""
import re
from urllib.parse import parse_qs, urlsplit

TOKEN = re.compile(r"[A-Za-z0-9][A-Za-z0-9._-]{0,95}\Z")

def read_version(source, language):
    pattern = (r'^\s*const\s+val\s+SHARD_VERSION\s*=\s*"([^"\r\n]*)"'
               if language == 'kotlin' else
               r"^\s*var\s+SHARD_VERSION\s*=\s*['\"]([^'\"\r\n]*)['\"]")
    matches = re.findall(pattern, source, re.M)
    if len(matches) != 1 or not TOKEN.fullmatch(matches[0]):
        raise ValueError('Missing, duplicate, empty or malformed SHARD_VERSION')
    return matches[0]

def shared_version(models, site):
    android = read_version(models, 'kotlin')
    web = read_version(site, 'javascript')
    if android != web:
        raise ValueError('Android and site SHARD_VERSION mismatch')
    return android

def request_has_version(url, expected):
    if not TOKEN.fullmatch(expected):
        return False
    try:
        return parse_qs(urlsplit(url).query, keep_blank_values=True).get('v') == [expected]
    except ValueError:
        return False
