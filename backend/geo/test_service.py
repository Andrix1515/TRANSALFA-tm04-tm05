from __future__ import annotations

import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from . import service
from .import_route_data import import_route_data
from .schemas import StopUpdatePayload


class GeographicRouteServiceTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory()
        self.data_file = Path(self.temp_dir.name) / "geographic_routes.json"
        self.file_patch = patch.object(service, "DATA_FILE", self.data_file)
        self.file_patch.start()

    def tearDown(self) -> None:
        self.file_patch.stop()
        self.temp_dir.cleanup()

    def test_seed_contains_documented_order_and_leaves_coordinates_pending(self) -> None:
        data = service.get_geographic_routes()
        route04 = next(route for route in data.routes if route.id == "TM-04")
        route05 = next(route for route in data.routes if route.id == "TM-05")

        self.assertEqual(len(route04.ida.stops), 67)
        self.assertEqual(route04.ida.stops[0].name, "Paccha")
        self.assertEqual(route04.ida.stops[-1].name, "Viques")
        self.assertEqual(len(route04.vuelta.stops), 71)
        self.assertEqual(len(route05.ida.stops), 46)
        self.assertEqual(len(route05.vuelta.stops), 46)
        self.assertTrue(all(stop.lat is None and stop.lng is None for route in data.routes for direction in (route.ida, route.vuelta) for stop in direction.stops))
        self.assertTrue(self.data_file.exists())

    def test_stop_reordering_is_saved_without_changing_stop_identity(self) -> None:
        route = service.get_geographic_routes().routes[0]
        first_stop = route.ida.stops[0]
        response = service.update_stop(
            "TM-04",
            first_stop.id,
            StopUpdatePayload(direction="ida", order=2),
        )
        updated = next(item for item in response.routes if item.id == "TM-04")

        self.assertEqual(updated.ida.stops[1].id, first_stop.id)
        self.assertEqual(updated.ida.stops[1].name, "Paccha")
        reread = service.get_geographic_routes().routes[0]
        self.assertEqual(reread.ida.stops[1].id, first_stop.id)

    def test_segment_rebuild_uses_osrm_geometry_and_keeps_model_distance_separate(self) -> None:
        route = service.get_geographic_routes().routes[0]
        for stop, lat, lng in (
            (route.ida.stops[0], -12.06, -75.21),
            (route.ida.stops[1], -12.061, -75.209),
        ):
            service.update_stop(
                "TM-04",
                stop.id,
                StopUpdatePayload(direction="ida", lat=lat, lng=lng),
            )
        refreshed = service.get_geographic_routes().routes[0]
        segment_id = refreshed.ida.segments[0].id
        fake_leg = {
            "distance": 900.0,
            "duration": 120.0,
            "steps": [
                {
                    "name": "Avenida de prueba",
                    "geometry": {
                        "coordinates": [[-75.21, -12.06], [-75.2095, -12.0605], [-75.209, -12.061]]
                    },
                }
            ],
        }
        with patch.object(service, "_request_osrm", return_value=[fake_leg]):
            result = service.rebuild_route("TM-04", "ida", segment_id, None, False)

        rebuilt = next(item for item in result.routes if item.id == "TM-04")
        self.assertEqual(rebuilt.ida.segments[0].status, "ok")
        self.assertEqual(rebuilt.ida.segments[0].distanceKm, 0.9)
        self.assertEqual(rebuilt.ida.metrics.reconstructedSegments, 1)
        self.assertEqual(rebuilt.modeledRoundTripKm, 46.0)

    def test_rebuild_without_consecutive_coordinates_fails_explicitly(self) -> None:
        with self.assertRaisesRegex(ValueError, "al menos dos paraderos consecutivos"):
            service.rebuild_route("TM-04", "ida", None, None, False)

    def test_import_supplied_coordinates_preserves_validated_points_and_gaps(self) -> None:
        source = Path(__file__).resolve().parents[2] / "trans_alfa_tm04_tm05_huancayo.json"
        response = import_route_data(source)
        route04 = next(route for route in response.routes if route.id == "TM-04")
        route05 = next(route for route in response.routes if route.id == "TM-05")

        self.assertEqual(route04.ida.metrics.validatedStops, 44)
        self.assertEqual(route04.vuelta.metrics.validatedStops, 49)
        self.assertEqual(route05.ida.metrics.validatedStops, 32)
        self.assertEqual(route05.vuelta.metrics.validatedStops, 32)
        self.assertEqual(sum(direction.metrics.pendingStops for route in response.routes for direction in (route.ida, route.vuelta)), 73)
        self.assertEqual(route05.vuelta.segments[15].status, "desconectado")
        self.assertIsNone(route05.vuelta.segments[15].geometry)
        self.assertTrue(self.data_file.exists())


if __name__ == "__main__":
    unittest.main()
