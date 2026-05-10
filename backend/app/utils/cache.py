"""
Simple in-memory cache for analytics.
Caches API responses for a specified duration to reduce database load.
"""

import logging
import time
from dataclasses import dataclass
from typing import Any, Optional

logger = logging.getLogger(__name__)


@dataclass
class CacheEntry:
    """Cache entry with expiration."""

    data: Any
    expires_at: float


class SimpleCache:
    """
    Simple in-memory cache with TTL support.
    Thread-unsafe but adequate for single-worker FastAPI.
    """

    def __init__(self, default_ttl: int = 300):  # 5 minutes default
        self._cache: dict[str, CacheEntry] = {}
        self.default_ttl = default_ttl

    def get(self, key: str) -> Optional[Any]:
        """Get value from cache if not expired."""
        entry = self._cache.get(key)
        if entry is None:
            return None

        if time.time() > entry.expires_at:
            # Expired - remove
            del self._cache[key]
            return None

        logger.debug(f"Cache HIT: {key}")
        return entry.data

    def set(self, key: str, value: Any, ttl: Optional[int] = None) -> None:
        """Set value in cache with TTL."""
        ttl = ttl or self.default_ttl
        self._cache[key] = CacheEntry(data=value, expires_at=time.time() + ttl)
        logger.debug(f"Cache SET: {key} (ttl={ttl}s)")

    def delete(self, key: str) -> None:
        """Delete a specific key from cache."""
        if key in self._cache:
            del self._cache[key]
            logger.debug(f"Cache DELETE: {key}")

    def clear(self) -> None:
        """Clear all cache entries."""
        self._cache.clear()
        logger.info("Cache cleared")

    def invalidate_prefix(self, prefix: str) -> int:
        """Invalidate all keys starting with prefix."""
        keys_to_delete = [k for k in self._cache.keys() if k.startswith(prefix)]
        for key in keys_to_delete:
            del self._cache[key]
        if keys_to_delete:
            logger.info(f"Cache invalidated {len(keys_to_delete)} keys with prefix: {prefix}")
        return len(keys_to_delete)


# Global cache instances
analytics_cache = SimpleCache(default_ttl=300)  # 5 minutes
question_cache = SimpleCache(default_ttl=3600)  # 1 hour for questions


def get_analytics_cache() -> SimpleCache:
    """Get the global analytics cache instance."""
    return analytics_cache


def get_question_cache() -> SimpleCache:
    """Get the global question cache instance."""
    return question_cache
