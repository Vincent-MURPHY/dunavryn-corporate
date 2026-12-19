"""Render public-domain Natural Earth 1:50m data in a Europe-centered projection."""
import argparse
from hashlib import sha256
import json
from math import cos, log, pi, radians, sin, tan
from pathlib import Path

EXPECTED = "3e458fc036ad0a66411f2c1e6cac49c5d7bfb81cb1123bc513b22511a2b7fdeb"
NODES = {
    "cert_fr": (2.35, 48.86, -26, 34, "FR"),
    "euvd": (23.73, 37.98, 25, 16, "GR"),
    "cert_eu": (4.35, 50.85, -36, -22, "BE"),
    "circl": (6.13, 49.61, 43, 24, "LU"),
    "bsi": (7.10, 50.74, 56, -22, "DE"),
    "ncsc_nl": (4.30, 52.08, -22, -56, "NL"),
    "cert_at": (16.37, 48.21, 28, 29, "AT"),
    "ireland": (-8.25, 53.0, 0, 0, "IE"),
}
HIGHLIGHTS = {"France", "Greece", "Belgium", "Luxembourg", "Germany", "Netherlands", "Austria", "Ireland"}
EDGES = ((0, -37, True), (0, 65, False), (1, 28, True), (1, 81, False))


def project(lon, lat):
    first, second, origin = map(radians, (35, 65, 53))
    lng, phi = radians(lon - 14), radians(lat)
    t = lambda v: tan(pi / 4 + v / 2)
    n = log(cos(first) / cos(second)) / log(t(second) / t(first))
    f = cos(first) * t(first) ** n / n
    rho, rho_center = f / t(phi) ** n, f / t(origin) ** n
    return (525 + 1160 * rho * sin(n * lng), 299 - 1160 * (rho_center - rho * cos(n * lng)))


def clip(points):
    for axis, bound, above in EDGES:
        if not points:
            break
        output = []
        last = points[-1]
        for point in points:
            inside = lambda p: (p[axis] >= bound) if above else (p[axis] <= bound)
            if inside(point) != inside(last):
                fraction = (bound - last[axis]) / (point[axis] - last[axis])
                output.append(tuple(last[i] + fraction * (point[i] - last[i]) for i in range(2)))
            if inside(point):
                output.append(point)
            last = point
        points = output
    return points


def path_for(points):
    projected = [project(x, y) for x, y, *_ in clip(points)]
    if not projected:
        return ""
    points = [projected[0]]
    for x, y in projected[1:]:
        px, py = points[-1]
        if (x - px) ** 2 + (y - py) ** 2 >= .65 ** 2:
            points.append((x, y))
    if len(points) < 3:
        return ""
    return "M" + "L".join(f"{x:.1f},{y:.1f}" for x, y in points) + "Z"


def build(source, svg, nodes):
    raw = source.read_bytes()
    if sha256(raw).hexdigest() != EXPECTED:
        raise ValueError("Unexpected Natural Earth map digest")
    countries = []
    for feature in json.loads(raw)["features"]:
        name = feature["properties"]["ADMIN"]
        geom = feature["geometry"]
        polygons = [geom["coordinates"]] if geom["type"] == "Polygon" else geom["coordinates"]
        shape = "".join(path_for(ring) for polygon in polygons for ring in polygon)
        if shape:
            countries.append(f'<path class="{"focus" if name in HIGHLIGHTS else "land"}" d="{shape}"/>')
    svg.write_text(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 640" fill-rule="evenodd">'
        '<!-- Natural Earth 1:50m Admin 0 Countries v5.1.2, public domain. -->'
        '<style>.land,.focus{stroke:#377585;stroke-width:.7;stroke-linejoin:round}'
        '.land{fill:#122e3c}.focus{fill:#153c47;stroke:#468b96}</style>'
        + "".join(countries) + '</svg>\n', encoding="utf-8"
    )
    coords = {}
    for key, (lon, lat, dx, dy, country) in NODES.items():
        x, y = project(lon, lat)
        coords[key] = {"x": round(x, 1), "y": round(y, 1), "dx": dx, "dy": dy, "country": country}
    nodes.write_text(json.dumps(coords, sort_keys=True, indent=2) + "\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("svg", type=Path)
    parser.add_argument("nodes", type=Path)
    args = parser.parse_args()
    build(args.source, args.svg, args.nodes)
