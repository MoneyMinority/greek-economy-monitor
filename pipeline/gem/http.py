"""HTTP client with timeouts, retries, back-off and rate-limit handling."""
import logging
import time

import requests

log = logging.getLogger("gem.http")
USER_AGENT = "economic-data-pipeline/0.1"
RETRY_STATUS = {429, 500, 502, 503, 504}


class FetchError(RuntimeError):
    """A request failed for good. The caller must keep the previous valid data."""


def get(url, params=None, timeout=60, attempts=4, headers=None):
    last = "no attempt made"
    for attempt in range(1, attempts + 1):
        wait = 2 ** attempt
        try:
            r = requests.get(url, params=params, timeout=timeout,
                             headers={"User-Agent": USER_AGENT, **(headers or {})})
        except requests.RequestException as exc:
            last = f"{type(exc).__name__}: {exc}"
        else:
            if r.status_code == 200:
                return r
            last = f"HTTP {r.status_code}: {r.text[:300]}"
            if r.status_code not in RETRY_STATUS:
                break
            retry_after = r.headers.get("Retry-After", "")
            if retry_after.isdigit():
                wait = min(int(retry_after), 60)
        log.warning("attempt=%s url=%s error=%s", attempt, url, last)
        if attempt < attempts:
            time.sleep(wait)
    raise FetchError(f"{url} -> {last}")
