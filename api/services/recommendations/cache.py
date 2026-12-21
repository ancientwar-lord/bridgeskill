"""In-memory canonical recommendation cache with TTL, single-flight lock, and basic demo rate limit."""

import asyncio
import hashlib
import json
import time
import uuid
from dataclasses import dataclass
from typing import Any

from api.services.recommendations.models import (
    CACHE_SCHEMA_VERSION,
    NORMALIZATION_VERSION,
    CanonicalRecommendationBundle,
    RecommendationKind,
)


def compute_query_hash(
    *,
    kind: RecommendationKind,
    target_role: str,
    location: str,
    experience_level: str,
    job_source: str | None,
    enabled_sources: list[str],
    contract_versions: dict[str, str],
) -> str:
    canonical = {
        "schemaVersion": CACHE_SCHEMA_VERSION,
        "normalizationVersion": NORMALIZATION_VERSION,
        "kind": kind,
        "targetRole": target_role.strip().lower(),
        "location": location.strip().lower(),
        "experienceLevel": experience_level.strip().lower(),
        "jobSource": job_source,
        "enabledSources": sorted(enabled_sources),
        "contractVersions": dict(sorted(contract_versions.items())),
    }
    encoded = json.dumps(canonical, sort_keys=True, separators=(",", ":")).encode("utf-8")
    return hashlib.sha256(encoded).hexdigest()


@dataclass
class _CacheEntry:
    bundle: CanonicalRecommendationBundle
    expires_monotonic: float


class RecommendationCache:
    """
    Demo in-memory cache with:
    - Opaque `dataVersion` lookup
    - Comparable `queryHash` snapshot history (for honest trend deltas)
    - Per-query single-flight `asyncio.Lock` (prevents duplicate paid runs on double-click)
    - Basic per-kind demo rate limit
    """

    def __init__(self, *, max_refresh_per_minute: int = 6) -> None:
        self._by_version: dict[str, _CacheEntry] = {}
        self._latest_by_query: dict[str, CanonicalRecommendationBundle] = {}
        self._locks: dict[str, asyncio.Lock] = {}
        self._refresh_timestamps: list[float] = []
        self._max_refresh_per_minute = max_refresh_per_minute

    def get_lock(self, lock_key: str) -> asyncio.Lock:
        if lock_key not in self._locks:
            self._locks[lock_key] = asyncio.Lock()
        return self._locks[lock_key]

    def check_rate_limit(self) -> bool:
        now = time.monotonic()
        self._refresh_timestamps = [t for t in self._refresh_timestamps if now - t < 60.0]
        if len(self._refresh_timestamps) >= self._max_refresh_per_minute:
            return False
        self._refresh_timestamps.append(now)
        return True

    def get_by_version(self, data_version: str) -> CanonicalRecommendationBundle | None:
        entry = self._by_version.get(data_version)
        if not entry:
            return None
        if time.monotonic() > entry.expires_monotonic:
            del self._by_version[data_version]
            return None
        return entry.bundle

    def get_previous_snapshot(self, query_hash: str) -> CanonicalRecommendationBundle | None:
        return self._latest_by_query.get(query_hash)

    def put(self, bundle: CanonicalRecommendationBundle, ttl_sec: int) -> None:
        expires_mono = time.monotonic() + max(60, ttl_sec)
        self._by_version[bundle.dataVersion] = _CacheEntry(
            bundle=bundle, expires_monotonic=expires_mono
        )
        self._latest_by_query[bundle.queryHash] = bundle

    @staticmethod
    def new_data_version(kind: RecommendationKind) -> str:
        return f"rec-{kind[:4]}-{uuid.uuid4().hex[:12]}"

    def clear(self) -> None:
        self._by_version.clear()
        self._latest_by_query.clear()
        self._refresh_timestamps.clear()


recommendation_cache = RecommendationCache()
