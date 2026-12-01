from __future__ import annotations

from dataclasses import dataclass
from typing import Optional

from .schemas import DirectionCode, RouteCode, SourceReference

REFERENCE_DISCLAIMER = (
    "Las rutas, secuencias de paraderos e itinerarios viales provienen de información publicada en 2019 "
    "(WikiRoutes) y referencias documentales académicas del proyecto (2019-2020). Las coordenadas conservan "
    "la procedencia y el estado declarados en el archivo geográfico proporcionado para este proyecto. Se "
    "emplean como base técnica, sin afirmar certificación oficial vigente a 2026. Los parámetros de distancia "
    "del modelo matemático (46 km y 26 km) permanecen independientes de las longitudes reconstruidas por OSRM."
)

PROVENANCE_SOURCES: list[SourceReference] = [
    SourceReference(
        id="wikiroutes-tm04",
        title="WikiRoutes — Ruta TM-04 (Huancayo: Paccha — Viques)",
        url="https://wikiroutes.info/es/huancayo?routes=54103",
        referenceDate="19.03.2019 (última edición publicada)",
        status="Consultada directamente",
        notes="Secuencia de 67 paraderos de ida, 71 de vuelta, itinerario vial, código anterior TM-11, sobrenombre 'A', tarifa histórica S/ 0.80 - 1.20 y franja 06:30 - 21:00.",
    ),
    SourceReference(
        id="wikiroutes-tm05",
        title="WikiRoutes — Ruta TM-05 (Huancayo: La Victoria — Huari)",
        url="https://wikiroutes.info/es/huancayo?routes=55455",
        referenceDate="01.05.2019 (última edición publicada)",
        status="Consultada directamente",
        notes="Secuencia de 46 paraderos de ida, 46 de vuelta, itinerario vial, código anterior TM-12, sobrenombre 'B', tarifa histórica S/ 0.80 - 1.20 y franja 06:30 - 21:00.",
    ),
    SourceReference(
        id="wikiroutes-agency-8158",
        title="WikiRoutes — Agencia Alfa S.A. (TRANSALFA)",
        url="https://wikiroutes.info/es/agency/8158",
        referenceDate="Referencia 2019 (ficha consultada 2026)",
        status="Consultada directamente",
        notes="Confirma las dos rutas urbanas asociadas a Alfa S.A. (TRANSALFA) en Huancayo: TM-04 y TM-05.",
    ),
    SourceReference(
        id="quispe-cama-2020",
        title="Quispe Cama, H. A. (2020) — Repositorio Universidad Continental (Anexos 19 y 20)",
        url="https://repositorio.continental.edu.pe/bitstream/20.500.12394/7713/2/IV_FIN_105_TE_Quispe_Cama_2020.pdf",
        referenceDate="2020 (datos de campo 2019)",
        status="Bloqueada por verificación anti-bot al consultar PDF directo; se usa referencia documental provista",
        notes="Referencia técnica histórica: Anexos 19 (TM-04) y 20 (TM-05, longitudes históricas aprox. 12,33 km ida y 12,26 km vuelta). El servidor del repositorio presentó reto anti-bot (/.within.website), por lo que no se extrajo contenido adicional del PDF.",
    ),
    SourceReference(
        id="osm-nominatim-osrm",
        title="OpenStreetMap — Nominatim Geocoding & OSRM Driving Router",
        url="https://nominatim.openstreetmap.org / https://router.project-osrm.org",
        referenceDate="Datos cartográficos consultados bajo demanda",
        status="Fuentes configuradas; aún sin coordenadas cargadas",
        notes="Nominatim/OSRM se consultan solo bajo acción explícita, con caché y limitación de tasa. Los puntos devueltos se marcan como geocodificados automáticamente, no validados.",
    ),
    SourceReference(
        id="provided-verified-geodata",
        title="Archivo de paraderos y coordenadas proporcionado para TRANSALFA",
        url="",
        referenceDate="2026-11-30 (archivo entregado al proyecto)",
        status="Importado; se preservan los estados y las fuentes por paradero",
        notes="El archivo declara WGS84/EPSG:4326, 157 coordenadas validadas y 73 paraderos sin coordenada verificada. Las URL originales se almacenan en cada paradero.",
    ),
]


TM04_IDA_STOPS: list[str] = [
    "Paccha",
    "Cementerio de Paccha",
    "Hualahoyo",
    "Parque Nemesio Ráez",
    "Fundo Bravío",
    "Circunvalación",
    "Los Álamos",
    "Víctor Véliz",
    "La Esperanza",
    "Vírgenes del Sol",
    "Salvatierra",
    "Pachacútec",
    "Ferrocarril",
    "Julio Llanos",
    "Rosario",
    "Evitamiento",
    "Atalaya",
    "Progreso",
    "Julio Sumar",
    "Jorge Chávez",
    "Los Manzanos",
    "Mariátegui",
    "Tahuantinsuyo",
    "Manuel Fuentes",
    "Alfonso Ugarte",
    "Parque de los Sombreros",
    "Julio César Tello",
    "Chiclayo",
    "Trujillo",
    "Open Plaza / San Carlos",
    "Ayacucho",
    "Cusco",
    "Ica",
    "Cajamarca",
    "Tarapacá",
    "Áncash",
    "Real",
    "Manco Cápac",
    "Leoncio Prado",
    "Mercado Chilca",
    "Cuartel 9 de Diciembre",
    "28 de Julio",
    "Metro",
    "José Balta",
    "Parque de los Héroes",
    "Arterial",
    "Riva Agüero",
    "Próceres",
    "Los Ángeles",
    "Marcavalle",
    "Breña",
    "Progreso",
    "San Isidro",
    "Amazonas",
    "Plaza de Huancán",
    "7 de Octubre",
    "Libertadores",
    "Catalina Huanca",
    "Huamanmarca",
    "Libertad",
    "Colegio Wari Vilca",
    "Plaza de Huayucachi",
    "Campo Ferial",
    "Parque",
    "Andrés Tomy",
    "Clariza Lazo",
    "Viques",
]

TM04_VUELTA_STOPS: list[str] = [
    "Viques",
    "Clariza Lazo",
    "Andrés Tomy",
    "Parque",
    "Campo Ferial",
    "Plaza de Huayucachi",
    "Colegio Wari Vilca",
    "Libertad",
    "Huamanmarca",
    "Catalina Huanca",
    "Libertadores",
    "7 de Octubre",
    "Plaza de Huancán",
    "Amazonas",
    "San Isidro",
    "Progreso",
    "Breña",
    "Marcavalle",
    "Los Ángeles",
    "Próceres",
    "9 de Diciembre",
    "Arterial",
    "Parque de los Héroes",
    "José Balta",
    "Metro",
    "28 de Julio",
    "Cuartel 9 de Diciembre",
    "Mercado Chilca",
    "Leoncio Prado",
    "Manco Cápac",
    "Ferrocarril",
    "Angaraes",
    "Tarapacá",
    "Pachitea",
    "Ica",
    "Huancas",
    "Giráldez",
    "Puno",
    "Centenario",
    "Uruguay",
    "San Carlos",
    "Manchego Muñoz",
    "Ferrocarril",
    "Grau",
    "Julio César Tello",
    "Parque de los Sombreros",
    "Alfonso Ugarte",
    "Manuel Fuentes",
    "Mariátegui",
    "Ferrocarril",
    "Los Manzanos",
    "Jorge Chávez",
    "Julio Sumar",
    "Progreso",
    "Atalaya",
    "Evitamiento",
    "Rosario",
    "Julio Llanos",
    "La Esperanza",
    "Pachacútec",
    "Salvatierra",
    "Vírgenes del Sol",
    "Circuito Huaytapallana",
    "Víctor Véliz",
    "Los Álamos",
    "Circunvalación",
    "Fundo Bravío",
    "Parque Nemesio Ráez",
    "Hualahoyo",
    "Cementerio de Paccha",
    "Paccha",
]

TM05_IDA_STOPS: list[str] = [
    "La Victoria",
    "Trujillo",
    "Loza",
    "José Olaya",
    "UNCP",
    "La Esperanza",
    "Flor de Mayo",
    "Evitamiento",
    "Tahuantinsuyo",
    "Ferrocarril",
    "Atalaya",
    "Progreso",
    "Julio Sumar",
    "Jorge Chávez",
    "Los Manzanos",
    "Mariátegui",
    "Huáscar",
    "Sebastián Lorente",
    "Julio César Tello",
    "Trujillo",
    "Open Plaza / San Carlos",
    "Ayacucho",
    "Cusco",
    "Ica",
    "Cajamarca",
    "Tarapacá",
    "Áncash",
    "Real",
    "Arequipa",
    "Estación Chilca",
    "Huancavelica",
    "Leoncio Prado",
    "Arterial",
    "Mariscal Castilla",
    "Parque de los Héroes",
    "Huiracocha",
    "Óvalo de Coto Coto",
    "General Córdova",
    "Basadre",
    "San Martín",
    "Progreso",
    "San José",
    "Amazonas",
    "Grifo Warivilca",
    "Alfonso Ugarte",
    "Huari",
]

TM05_VUELTA_STOPS: list[str] = [
    "Huari",
    "Alfonso Ugarte",
    "Grifo Warivilca",
    "Amazonas",
    "San José",
    "Progreso",
    "San Martín",
    "Basadre",
    "Los Próceres",
    "Óvalo de Coto Coto",
    "Huiracocha",
    "Parque de los Héroes",
    "Mariscal Castilla",
    "Arterial",
    "Leoncio Prado",
    "Ferrocarril",
    "Estación Chilca",
    "Arequipa",
    "Real",
    "Angaraes",
    "Tarapacá",
    "Pachitea",
    "Ica",
    "Cusco",
    "Centenario",
    "Uruguay / Open Plaza",
    "Trujillo",
    "Julio César Tello",
    "Sebastián Lorente",
    "Huáscar",
    "Mariátegui",
    "Los Manzanos",
    "Jorge Chávez",
    "Julio Sumar",
    "Progreso",
    "Atalaya",
    "Evitamiento",
    "Tahuantinsuyo",
    "Castilla",
    "Rosario",
    "La Esperanza",
    "UNCP",
    "José Olaya",
    "Bolívar",
    "Trujillo",
    "La Victoria",
]

TM04_ITINERARY_IDA = (
    "Circuito Catalina Huanca-Hualahoyo → Circuito Huaytapallana-San Martín → Avenida La Esperanza → "
    "Avenida Ferrocarril → Avenida José Carlos Mariátegui → Jirón Miguel Grau → Jirón Chiclayo → "
    "Avenida Ferrocarril → Calle Real → Avenida 9 de Diciembre → Óvalo Parque de los Héroes → "
    "Avenida 9 de Diciembre → Avenida Panamericana Sur → Carretera a Viques → Avenida 28 de Julio."
)

TM04_ITINERARY_VUELTA = (
    "Avenida 28 de Julio → Carretera a Viques → Avenida Panamericana Sur → Avenida 9 de Diciembre → "
    "Óvalo Parque de los Héroes → Avenida 9 de Diciembre → Calle Real → Avenida Ferrocarril → "
    "Jirón Ica → Jirón Huancas → Calle Manchego Muñoz → Jirón Trujillo → Jirón Miguel Grau → "
    "Avenida José Carlos Mariátegui → Avenida Ferrocarril → Avenida La Esperanza → "
    "Circuito Huaytapallana-San Martín → Circuito Catalina Huanca-Hualahoyo."
)

TM05_ITINERARY_IDA = (
    "Avenida Bolívar → Avenida Mariscal Castilla → Avenida Evitamiento → Avenida Ferrocarril → "
    "Avenida Huancavelica → Óvalo Parque de los Héroes → Avenida Huancavelica → Óvalo de Coto Coto → "
    "Avenida Los Próceres → Avenida General Córdova."
)

TM05_ITINERARY_VUELTA = (
    "Avenida General Córdova → Avenida Los Próceres → Óvalo de Coto Coto → Avenida Huancavelica → "
    "Óvalo Parque de los Héroes → Avenida Huancavelica → Avenida Ferrocarril → Avenida Evitamiento → "
    "Avenida Mariscal Castilla → Avenida Bolívar."
)


@dataclass(frozen=True)
class StopContextHint:
    corridor: str
    cross_street: Optional[str]
    district: str
    queries: tuple[str, ...]


# Contextual hints derived strictly from the documented itinerary and stop names in Huancayo
# to guide Nominatim disambiguation (no invented coordinates).
def get_stop_context(
    route_id: RouteCode,
    direction: DirectionCode,
    order: int,
    name: str,
) -> StopContextHint:
    n = name.strip()
    nl = n.lower()

    # Route-specific origin / terminal & regional localities
    if nl == "paccha":
        return StopContextHint(
            corridor="Circuito Catalina Huanca-Hualahoyo",
            cross_street=None,
            district="El Tambo",
            queries=(
                "Plaza Principal de Paccha, El Tambo, Huancayo, Peru",
                "Paccha, El Tambo, Huancayo, Junin, Peru",
            ),
        )
    if nl == "cementerio de paccha":
        return StopContextHint(
            corridor="Circuito Catalina Huanca-Hualahoyo",
            cross_street=None,
            district="El Tambo",
            queries=(
                "Cementerio de Paccha, El Tambo, Huancayo, Peru",
                "Cementerio Paccha, Huancayo, Peru",
            ),
        )
    if nl == "hualahoyo":
        return StopContextHint(
            corridor="Circuito Catalina Huanca-Hualahoyo",
            cross_street=None,
            district="El Tambo",
            queries=(
                "Hualahoyo, El Tambo, Huancayo, Peru",
                "Avenida Hualahoyo, El Tambo, Huancayo, Peru",
            ),
        )
    if nl == "parque nemesio ráez":
        return StopContextHint(
            corridor="Circuito Catalina Huanca-Hualahoyo",
            cross_street=None,
            district="El Tambo",
            queries=(
                "Parque Nemesio Raez, El Tambo, Huancayo, Peru",
                "Nemesio Raez, El Tambo, Huancayo, Peru",
            ),
        )
    if nl == "fundo bravío":
        return StopContextHint(
            corridor="Circuito Huaytapallana-San Martín",
            cross_street=None,
            district="El Tambo",
            queries=(
                "Fundo Bravio, El Tambo, Huancayo, Peru",
                "Avenida Huaytapallana, El Tambo, Huancayo, Peru",
            ),
        )
    if nl == "circuito huaytapallana":
        return StopContextHint(
            corridor="Circuito Huaytapallana-San Martín",
            cross_street=None,
            district="El Tambo",
            queries=(
                "Circuito Huaytapallana, El Tambo, Huancayo, Peru",
                "Avenida Huaytapallana, El Tambo, Huancayo, Peru",
            ),
        )
    if nl == "viques":
        return StopContextHint(
            corridor="Avenida 28 de Julio",
            cross_street=None,
            district="Viques",
            queries=(
                "Plaza Principal de Viques, Viques, Huancayo, Peru",
                "Viques, Huancayo, Junin, Peru",
            ),
        )
    if nl in ("clariza lazo", "andrés tomy", "campo ferial", "parque") and route_id == "TM-04":
        return StopContextHint(
            corridor="Carretera a Viques / Avenida 28 de Julio",
            cross_street=None,
            district="Viques / Huayucachi",
            queries=(
                f"{n}, Viques, Huancayo, Peru",
                f"{n}, Huayucachi, Huancayo, Peru",
            ),
        )
    if nl == "plaza de huayucachi":
        return StopContextHint(
            corridor="Avenida Panamericana Sur",
            cross_street=None,
            district="Huayucachi",
            queries=(
                "Plaza de Armas de Huayucachi, Huayucachi, Peru",
                "Huayucachi, Huancayo, Junin, Peru",
            ),
        )
    if nl == "colegio wari vilca":
        return StopContextHint(
            corridor="Avenida Panamericana Sur",
            cross_street=None,
            district="Huancán",
            queries=(
                "Colegio Wari Vilca, Huancan, Huancayo, Peru",
                "Huari, Huancan, Huancayo, Peru",
            ),
        )
    if nl == "plaza de huancán":
        return StopContextHint(
            corridor="Avenida Panamericana Sur",
            cross_street=None,
            district="Huancán",
            queries=(
                "Plaza de Huancan, Huancan, Huancayo, Peru",
                "Huancan, Huancayo, Junin, Peru",
            ),
        )
    if nl == "la victoria":
        return StopContextHint(
            corridor="Avenida Bolívar",
            cross_street="Jirón Arequipa",
            district="El Tambo",
            queries=(
                "La Victoria, El Tambo, Huancayo, Peru",
                "Avenida Bolivar, El Tambo, Huancayo, Peru",
            ),
        )
    if nl == "uncp":
        return StopContextHint(
            corridor="Avenida Mariscal Castilla",
            cross_street=None,
            district="El Tambo",
            queries=(
                "Universidad Nacional del Centro del Peru, El Tambo, Huancayo, Peru",
                "Avenida Mariscal Castilla, El Tambo, Huancayo, Peru",
            ),
        )
    if nl == "huari":
        return StopContextHint(
            corridor="Avenida General Córdova",
            cross_street=None,
            district="Huancán",
            queries=(
                "Huari, Huancan, Huancayo, Peru",
                "Avenida General Cordova, Huancan, Huancayo, Peru",
            ),
        )
    if nl == "grifo warivilca":
        return StopContextHint(
            corridor="Avenida General Córdova",
            cross_street=None,
            district="Huancán",
            queries=(
                "Warivilca, Huancan, Huancayo, Peru",
                "Wari Vilca, Huancan, Huancayo, Peru",
            ),
        )
    if nl == "óvalo de coto coto":
        return StopContextHint(
            corridor="Avenida Huancavelica / Avenida Los Próceres",
            cross_street="Avenida Los Próceres",
            district="Chilca",
            queries=(
                "Ovalo Coto Coto, Chilca, Huancayo, Peru",
                "Avenida Los Proceres, Chilca, Huancayo, Peru",
            ),
        )
    if nl == "parque de los héroes":
        return StopContextHint(
            corridor="Avenida 9 de Diciembre / Avenida Huancavelica",
            cross_street="Avenida Huancavelica",
            district="Chilca",
            queries=(
                "Parque de los Heroes, Chilca, Huancayo, Peru",
                "Ovalo Parque de los Heroes, Huancayo, Peru",
            ),
        )
    if nl == "parque de los sombreros":
        return StopContextHint(
            corridor="Avenida José Carlos Mariátegui / Jirón Miguel Grau",
            cross_street=None,
            district="El Tambo",
            queries=(
                "Parque de los Sombreros, El Tambo, Huancayo, Peru",
                "Parque Sombreros, El Tambo, Huancayo, Peru",
            ),
        )
    if nl in ("open plaza / san carlos", "uruguay / open plaza", "san carlos"):
        return StopContextHint(
            corridor="Avenida Ferrocarril",
            cross_street="Avenida San Carlos",
            district="Huancayo",
            queries=(
                "Open Plaza Huancayo, Huancayo, Peru",
                "Avenida San Carlos, Huancayo, Peru",
            ),
        )
    if nl == "metro":
        return StopContextHint(
            corridor="Avenida 9 de Diciembre / Avenida Huancavelica",
            cross_street=None,
            district="Chilca",
            queries=(
                "Metro, Chilca, Huancayo, Peru",
                "Supermercados Metro, Huancayo, Peru",
            ),
        )
    if nl == "mercado chilca":
        return StopContextHint(
            corridor="Calle Real / Avenida 9 de Diciembre",
            cross_street=None,
            district="Chilca",
            queries=(
                "Mercado de Chilca, Chilca, Huancayo, Peru",
                "Mercado Modelo de Chilca, Huancayo, Peru",
            ),
        )
    if nl == "cuartel 9 de diciembre":
        return StopContextHint(
            corridor="Avenida 9 de Diciembre",
            cross_street=None,
            district="Chilca",
            queries=(
                "Cuartel 9 de Diciembre, Chilca, Huancayo, Peru",
                "9 de Diciembre, Chilca, Huancayo, Peru",
            ),
        )
    if nl == "estación chilca":
        return StopContextHint(
            corridor="Avenida Ferrocarril / Avenida Huancavelica",
            cross_street=None,
            district="Chilca",
            queries=(
                "Estacion Chilca, Chilca, Huancayo, Peru",
                "Avenida Ferrocarril, Chilca, Huancayo, Peru",
            ),
        )

    # Determine corridor street & district by position along each route/direction
    corridor, district = _infer_corridor_and_district(route_id, direction, order, nl)
    cross_street = _infer_cross_street_name(name, corridor)

    queries: list[str] = []
    if cross_street:
        queries.append(f"{cross_street}, {district}, Huancayo, Peru")
    queries.append(f"{n}, {district}, Huancayo, Peru")
    if district != "Huancayo":
        queries.append(f"{n}, Huancayo, Junin, Peru")

    return StopContextHint(
        corridor=corridor,
        cross_street=cross_street,
        district=district,
        queries=tuple(dict.fromkeys(queries)),
    )


def _infer_corridor_and_district(
    route_id: RouteCode, direction: DirectionCode, order: int, nl: str
) -> tuple[str, str]:
    if route_id == "TM-04":
        if direction == "ida":
            if order <= 4:
                return "Circuito Catalina Huanca-Hualahoyo", "El Tambo"
            if order <= 8:
                return "Circuito Huaytapallana-San Martín", "El Tambo"
            if order <= 13:
                return "Avenida La Esperanza", "El Tambo"
            if order <= 22:
                return "Avenida Ferrocarril", "El Tambo"
            if order <= 27:
                return "Avenida José Carlos Mariátegui", "El Tambo"
            if order <= 30:
                return "Jirón Chiclayo / Avenida Ferrocarril", "Huancayo"
            if order <= 36:
                return "Avenida Ferrocarril", "Huancayo"
            if order <= 41:
                return "Calle Real", "Chilca"
            if order <= 48:
                return "Avenida 9 de Diciembre", "Chilca"
            if order <= 55:
                return "Avenida Panamericana Sur", "Huancán"
            if order <= 62:
                return "Avenida Panamericana Sur", "Huayucachi"
            return "Carretera a Viques", "Viques"
        else:
            if order <= 5:
                return "Carretera a Viques", "Viques"
            if order <= 12:
                return "Avenida Panamericana Sur", "Huayucachi"
            if order <= 19:
                return "Avenida Panamericana Sur", "Huancán"
            if order <= 25:
                return "Avenida 9 de Diciembre", "Chilca"
            if order <= 30:
                return "Calle Real", "Chilca"
            if order <= 35:
                return "Avenida Ferrocarril", "Huancayo"
            if order <= 43:
                return "Jirón Huancas / Calle Manchego Muñoz", "Huancayo"
            if order <= 49:
                return "Jirón Miguel Grau / Avenida José Carlos Mariátegui", "El Tambo"
            if order <= 58:
                return "Avenida Ferrocarril", "El Tambo"
            if order <= 62:
                return "Avenida La Esperanza", "El Tambo"
            if order <= 66:
                return "Circuito Huaytapallana-San Martín", "El Tambo"
            return "Circuito Catalina Huanca-Hualahoyo", "El Tambo"
    else:
        # TM-05
        if direction == "ida":
            if order <= 3:
                return "Avenida Bolívar", "El Tambo"
            if order <= 7:
                return "Avenida Mariscal Castilla", "El Tambo"
            if order <= 10:
                return "Avenida Evitamiento", "El Tambo"
            if order <= 16:
                return "Avenida Ferrocarril", "El Tambo"
            if order <= 20:
                return "Avenida Ferrocarril", "Huancayo"
            if order <= 28:
                return "Avenida Ferrocarril", "Huancayo"
            if order <= 35:
                return "Avenida Huancavelica", "Chilca"
            if order <= 37:
                return "Avenida Huancavelica", "Chilca"
            return "Avenida General Córdova", "Huancán"
        else:
            if order <= 9:
                return "Avenida General Córdova", "Huancán"
            if order <= 16:
                return "Avenida Huancavelica", "Chilca"
            if order <= 26:
                return "Avenida Ferrocarril", "Huancayo"
            if order <= 37:
                return "Avenida Ferrocarril", "El Tambo"
            if order <= 39:
                return "Avenida Evitamiento", "El Tambo"
            if order <= 43:
                return "Avenida Mariscal Castilla", "El Tambo"
            return "Avenida Bolívar", "El Tambo"


STREET_PREFIX_MAP: dict[str, str] = {
    "ayacucho": "Jirón Ayacucho",
    "cusco": "Jirón Cusco",
    "ica": "Jirón Ica",
    "cajamarca": "Jirón Cajamarca",
    "tarapacá": "Jirón Tarapacá",
    "áncash": "Jirón Áncash",
    "angaraes": "Jirón Angaraes",
    "pachitea": "Jirón Pachitea",
    "real": "Calle Real",
    "arequipa": "Jirón Arequipa",
    "manco cápac": "Jirón Manco Cápac",
    "leoncio prado": "Avenida Leoncio Prado",
    "28 de julio": "Avenida 28 de Julio",
    "josé balta": "Jirón José Balta",
    "arterial": "Avenida Arterial",
    "próceres": "Avenida Los Próceres",
    "los próceres": "Avenida Los Próceres",
    "mariscal castilla": "Avenida Mariscal Castilla",
    "huancavelica": "Avenida Huancavelica",
    "ferrocarril": "Avenida Ferrocarril",
    "evitamiento": "Avenida Evitamiento",
    "mariátegui": "Avenida José Carlos Mariátegui",
    "tahuantinsuyo": "Avenida Tahuantinsuyo",
    "julio sumar": "Avenida Julio Sumar",
    "jorge chávez": "Jirón Jorge Chávez",
    "los manzanos": "Jirón Los Manzanos",
    "julio césar tello": "Avenida Julio César Tello",
    "chiclayo": "Jirón Chiclayo",
    "trujillo": "Jirón Trujillo",
    "giráldez": "Avenida Giráldez",
    "puno": "Jirón Puno",
    "centenario": "Avenida Centenario",
    "uruguay": "Avenida Uruguay",
    "san carlos": "Avenida San Carlos",
    "manchego muñoz": "Calle Manchego Muñoz",
    "grau": "Jirón Miguel Grau",
    "huancas": "Jirón Huancas",
    "sebastián lorente": "Jirón Sebastián Lorente",
    "huáscar": "Jirón Huáscar",
    "bolívar": "Avenida Bolívar",
    "josé olaya": "Jirón José Olaya",
    "la esperanza": "Avenida La Esperanza",
    "salvatierra": "Jirón Salvatierra",
    "pachacútec": "Jirón Pachacútec",
    "julio llanos": "Jirón Julio Llanos",
    "rosario": "Jirón Rosario",
    "atalaya": "Jirón Atalaya",
    "progreso": "Avenida Progreso",
    "alfonso ugarte": "Jirón Alfonso Ugarte",
    "manuel fuentes": "Jirón Manuel Fuentes",
    "general córdova": "Avenida General Córdova",
    "amazonas": "Jirón Amazonas",
    "san martín": "Jirón San Martín",
    "libertadores": "Jirón Libertadores",
    "catalina huanca": "Avenida Catalina Huanca",
    "huamanmarca": "Avenida Huamanmarca",
    "libertad": "Jirón Libertad",
    "breña": "Jirón Breña",
    "marcavalle": "Avenida Marcavalle",
    "los ángeles": "Avenida Los Ángeles",
    "los álamos": "Jirón Los Álamos",
    "circunvalación": "Avenida Circunvalación",
    "víctor véliz": "Jirón Víctor Véliz",
    "vírgenes del sol": "Jirón Vírgenes del Sol",
    "9 de diciembre": "Avenida 9 de Diciembre",
    "riva agüero": "Jirón Riva Agüero",
    "huiracocha": "Jirón Huiracocha",
    "basadre": "Jirón Jorge Basadre",
    "san josé": "Jirón San José",
    "san isidro": "Jirón San Isidro",
    "castilla": "Avenida Mariscal Castilla",
    "7 de octubre": "Jirón 7 de Octubre",
    "flor de mayo": "Jirón Flor de Mayo",
    "loza": "Jirón Loza",
}


def _infer_cross_street_name(stop_name: str, corridor: str) -> Optional[str]:
    nl = stop_name.strip().lower()
    mapped = STREET_PREFIX_MAP.get(nl)
    if mapped and mapped.lower() not in corridor.lower():
        return mapped
    return None
