"""Unit tests for deterministic OpenStreetMap hospital lookup."""

import sys
from pathlib import Path
from unittest.mock import MagicMock, patch

BACKEND_SRC = Path(__file__).resolve().parents[1] / "src"
if str(BACKEND_SRC) not in sys.path:
    sys.path.insert(0, str(BACKEND_SRC))

from agents.hospital_lookup import format_hospitals_markdown, search_nearby_hospitals  # noqa: E402


def _mock_response(items, status=200):
    resp = MagicMock()
    resp.status_code = status
    resp.json.return_value = items
    return resp


def test_filters_veterinary_deduplicates_and_puts_verified_phone_first():
    osm_items = [
        {
            "name": "Civil Hospital, Jind",
            "display_name": "Civil Hospital, Jind, NH352A, Jind, Haryana, India",
            "lat": "29.3117",
            "lon": "76.3300",
            "class": "amenity",
            "type": "hospital",
            "extratags": {},
        },
        {
            "name": "Veterinary Hospital, Dhatrath",
            "display_name": "Veterinary Hospital, Dhatrath, Jind, Haryana, India",
            "lat": "29.3200",
            "lon": "76.3400",
            "class": "amenity",
            "type": "hospital",
            "extratags": {},
        },
        {
            "name": "Gangaputra Hospital",
            "display_name": "Gangaputra Hospital, Safidon Road, Jind, Haryana, India",
            "lat": "29.3781",
            "lon": "76.3364",
            "class": "amenity",
            "type": "hospital",
            "extratags": {"phone": "1681237238"},
        },
        {
            "name": "Civil Hospital Jind",
            "display_name": "Civil Hospital, Jind, Duplicate Entry",
            "lat": "29.3117",
            "lon": "76.3300",
            "class": "amenity",
            "type": "hospital",
            "extratags": {},
        },
    ]

    with patch("agents.hospital_lookup.requests.get", return_value=_mock_response(osm_items)) as mocked_get:
        results = search_nearby_hospitals("Jind", "Haryana", "India", limit=10)

    # Fallback free-text runs because fewer than limit//2 non-vet items returned, dedup still holds.
    assert mocked_get.called
    names = [h["name"] for h in results]
    assert "Veterinary Hospital, Dhatrath" not in names
    assert len(results) == 2

    # Hospital with real OSM phone comes first (normalized to +91 for India); no fake numbers for Civil Hospital.
    assert results[0]["name"] == "Gangaputra Hospital"
    assert results[0]["phone"] == "+911681237238"
    assert results[0]["address"] == "Safidon Road, Jind, Haryana, India"
    assert results[0]["maps_url"] == "https://www.google.com/maps/search/?api=1&query=29.3781,76.3364"

    assert results[1]["name"] == "Civil Hospital, Jind"
    assert results[1]["phone"] is None
    assert results[1]["maps_url"] == "https://www.google.com/maps/search/?api=1&query=29.3117,76.3300"


def test_cleans_semicolon_and_extension_phone_tags():
    osm_items = [
        {
            "name": "QRG Central Hospital",
            "display_name": "QRG Central Hospital, Faridabad, Haryana, India",
            "lat": "28.40",
            "lon": "77.31",
            "class": "amenity",
            "type": "hospital",
            "extratags": {"phone": "01294090300(Extn.1956; 1958; 1962)"},
        },
        {
            "name": "Sarvodaya Hospital",
            "display_name": "Sarvodaya Hospital, Sector 8, Faridabad, Haryana, India",
            "lat": "28.37",
            "lon": "77.33",
            "class": "amenity",
            "type": "hospital",
            "extratags": {"phone": "0129-4184444"},
        },
    ]

    with patch("agents.hospital_lookup.requests.get", return_value=_mock_response(osm_items)):
        results = search_nearby_hospitals("Faridabad", "Haryana", "India", limit=10)

    assert [h["phone"] for h in results] == ["+911294090300", "+911294184444"]


def test_format_hospitals_markdown_uses_not_available_when_missing():
    text = format_hospitals_markdown([
        {"name": "Disha Mission Hospital", "address": "Jind, Haryana", "phone": None, "maps_url": None},
    ])
    assert text == "* **Disha Mission Hospital**: Jind, Haryana | Phone: Not available"


def test_filters_roads_and_deduplicates_city_suffix_variants():
    osm_items = [
        {
            "name": "Accord Hospital Road",
            "display_name": "Accord Hospital Road, Sector 79, Faridabad, Haryana, India",
            "lat": "28.3893",
            "lon": "77.3504",
            "class": "highway",
            "type": "residential",
            "extratags": {},
        },
        {
            "name": "Amrita Hospital",
            "display_name": "Amrita Hospital, Sector 89 Road, Faridabad, Haryana, India",
            "lat": "28.4260",
            "lon": "77.3558",
            "class": "amenity",
            "type": "hospital",
            "extratags": {},
        },
        {
            "name": "Amrita Hospital, Faridabad",
            "display_name": "Amrita Hospital, Faridabad, Old Faridabad, Haryana, India",
            "lat": "28.4256",
            "lon": "77.3554",
            "class": "amenity",
            "type": "hospital",
            "extratags": {},
        },
    ]

    with patch("agents.hospital_lookup.requests.get", return_value=_mock_response(osm_items)):
        results = search_nearby_hospitals("Faridabad", "Haryana", "India", limit=10)

    assert len(results) == 1
    assert results[0]["name"] == "Amrita Hospital"
