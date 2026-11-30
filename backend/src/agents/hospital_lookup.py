"""Deterministic OpenStreetMap (Nominatim) hospital lookup.

Queries Nominatim directly instead of routing hospital names and phone numbers
through an LLM crew, eliminating fabricated hospital names and fake sequential
phone numbers while returning Google Maps links for every real OSM coordinate.
"""

from __future__ import annotations

import re
from typing import Any, Optional
from urllib.parse import urlencode

import requests

_NOMINATIM_URL = "https://nominatim.openstreetmap.org/search"
_HEADERS = {"User-Agent": "MediSarthiApp/1.0"}
_NON_HUMAN_RE = re.compile(
    r"\b(veterinary|vet\b|animal|pet clinic|cattle|pashu|dog|livestock)\b",
    re.IGNORECASE,
)
_HEALTHCARE_CLASSES = {"amenity", "healthcare"}
_HEALTHCARE_TYPES = {"hospital", "clinic", "doctors"}


def _clean_address(name: str, display_name: str) -> str:
    """Strip duplicate leading hospital name from Nominatim's display_name."""
    if not display_name:
        return ""
    if name and display_name.lower().startswith(name.lower() + ","):
        trimmed = display_name[len(name) + 1 :].strip()
        if trimmed:
            return trimmed
    return display_name


def _extract_phone(extratags: dict[str, Any], country: str = "India") -> Optional[str]:
    """Return a cleaned primary OSM phone string (E.164 for India), or None."""
    raw = (
        extratags.get("phone")
        or extratags.get("contact:phone")
        or extratags.get("contact:mobile")
        or ""
    ).strip()
    if not raw:
        return None

    # Strip parenthetical extension notes before splitting multiple numbers.
    cleaned = re.sub(r"\([^)]*\)", "", raw)
    first = re.split(r"[;/,]", cleaned)[0]
    first = re.sub(r"\([^)]*$", "", first).strip()
    if not first:
        return None

    if country.strip().lower() == "india":
        digits = re.sub(r"\D", "", first)
        if len(digits) == 10:
            return f"+91{digits}"
        if len(digits) == 11 and digits.startswith("0"):
            return f"+91{digits[1:]}"
        if len(digits) == 12 and digits.startswith("91"):
            return f"+{digits}"
    return first


def _is_human_hospital(item: dict[str, Any]) -> bool:
    """Filter out roads, veterinary clinics, and non-medical OSM nodes."""
    extratags = item.get("extratags") or {}
    if str(extratags.get("healthcare", "")).lower() == "veterinary":
        return False

    item_class = str(item.get("class") or "").lower()
    item_type = str(item.get("type") or "").lower()
    if item_class == "highway":
        return False
    if item_class not in _HEALTHCARE_CLASSES and item_type not in _HEALTHCARE_TYPES:
        return False

    name = (item.get("name") or item.get("display_name") or "").strip()
    if not name or _NON_HUMAN_RE.search(name):
        return False

    return True


def _dedup_key(name: str, city: str) -> str:
    """Normalize hospital name so 'Amrita Hospital' and 'Amrita Hospital, Faridabad' match."""
    cleaned = re.sub(rf",?\s*{re.escape(city)}\s*$", "", name, flags=re.IGNORECASE).strip()
    return re.sub(r"[^a-z0-9]+", "", (cleaned or name).lower())


def _normalize_item(item: dict[str, Any], country: str = "India") -> dict[str, Optional[str]]:
    """Convert a raw Nominatim item into MediSarthi's hospital dict schema."""
    display_name = (item.get("display_name") or "").strip()
    name = (item.get("name") or "").strip()
    if not name and display_name:
        name = display_name.split(",", 1)[0].strip()

    extratags = item.get("extratags") or {}
    lat = item.get("lat")
    lon = item.get("lon")
    maps_url = (
        f"https://www.google.com/maps/search/?api=1&query={lat},{lon}"
        if lat and lon
        else None
    )

    return {
        "name": name or "Hospital",
        "address": _clean_address(name, display_name),
        "phone": _extract_phone(extratags, country=country),
        "maps_url": maps_url,
    }


def _query_nominatim(params: dict[str, Any]) -> list[dict[str, Any]]:
    url = f"{_NOMINATIM_URL}?{urlencode(params)}"
    response = requests.get(url, headers=_HEADERS, timeout=10)
    if response.status_code != 200:
        raise RuntimeError(f"Error fetching hospitals: HTTP {response.status_code}")
    data = response.json()
    return data if isinstance(data, list) else []


def search_nearby_hospitals(
    city: str,
    state: str,
    country: str = "India",
    limit: int = 10,
) -> list[dict[str, Optional[str]]]:
    """Fetch real nearby hospitals from OpenStreetMap Nominatim."""
    fetch_limit = max(int(limit or 10) * 4, 40)
    primary_params = {
        "city": city,
        "state": state,
        "country": country,
        "amenity": "hospital",
        "format": "json",
        "limit": fetch_limit,
        "extratags": 1,
        "addressdetails": 1,
    }
    raw_items = [
        item for item in _query_nominatim(primary_params)
        if _is_human_hospital(item)
    ]

    min_desired = max(3, int(limit or 10) // 2)
    if len(raw_items) < min_desired:
        fallback_params = {
            "q": f"hospital in {city}, {state}, {country}",
            "format": "json",
            "limit": fetch_limit,
            "extratags": 1,
            "addressdetails": 1,
        }
        try:
            extra_items = [
                item for item in _query_nominatim(fallback_params)
                if _is_human_hospital(item)
            ]
            raw_items.extend(extra_items)
        except Exception:
            if not raw_items:
                raise

    seen_names: set[str] = set()
    hospitals: list[dict[str, Optional[str]]] = []
    for item in raw_items:
        norm = _normalize_item(item, country=country)
        key = _dedup_key(norm["name"] or "", city)
        if not key or key in seen_names:
            continue
        seen_names.add(key)
        hospitals.append(norm)

    # Put hospitals with a verified OSM phone number first so Recommended picks one.
    hospitals.sort(key=lambda h: 0 if h.get("phone") else 1)
    return hospitals[: int(limit or 10)]


def format_hospitals_markdown(hospitals: list[dict[str, Optional[str]]]) -> str:
    """Format normalized hospital dicts into clean markdown lines."""
    if not hospitals:
        return "No hospitals found."
    return "\n".join(
        f"* **{h['name']}**: {h.get('address') or 'Address unavailable'} | Phone: {h.get('phone') or 'Not available'}"
        for h in hospitals
    )
