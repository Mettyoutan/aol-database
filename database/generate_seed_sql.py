"""
Generate database/seed_data.sql from the read-only 3NF CSVs in external/.
Never modifies anything in external/.
"""

import csv
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CSV_DIR = ROOT / "external" / "1nf2nf3nf" / "SCRAPING" / "data" / "normalized" / "3NF"
OUT_SQL = Path(__file__).resolve().parent / "seed_data.sql"

# Parent-first insertion order to satisfy all Foreign Key constraints
TABLES = [
    "country_lpi",
    "transport_modes",
    "carriers",
    "hubs",
    "origin_hubs",
    "destinations",
    "routes",
    "equipment_specs",
    "transport_mode_equipment",
    "coldchain_commodities",
    "transport_mode_commodities",
    "incoterms",
    "transport_mode_incoterms",
    "alliance_partners",
    "carrier_alliance_partners",
    "warehouses",
    "origin_hub_warehouses",
    "destination_city_warehouses",
    "hub_berths",
    "hub_facilities",
    "shipment_records",
]

NUMERIC_COLS = {
    "year", "overall", "customs", "infrastructure", "international_shipments",
    "competence", "tracking", "timeliness", "tare_kg", "payload_kg", "capacity_m3",
    "teu", "ships", "berth_seq", "length_m", "item_seq", "tariff_idr_parsed",
    "min_weight_kg",
}


def sql_literal(col: str, val: str) -> str:
    if val is None or val == "":
        return "NULL"
    if col in NUMERIC_COLS:
        try:
            num = float(val)
            if math.isfinite(num):
                return val
        except ValueError:
            pass
    escaped = (
        val.replace("\\", "\\\\")
        .replace("'", "\\'")
        .replace("\r", "\\r")
        .replace("\n", "\\n")
    )
    return f"'{escaped}'"


def main() -> None:
    lines = [
        "-- Auto-generated MySQL seed data from external/1nf2nf3nf/.../3NF/*.csv",
        "-- Idempotent: clears existing rows (child -> parent) before re-inserting.",
        "USE logistics_db;",
        "SET NAMES utf8mb4;",
        "START TRANSACTION;",
        "",
        "-- Clear existing rows in reverse (child -> parent) order",
    ]
    for table in reversed(TABLES):
        lines.append(f"DELETE FROM `{table}`;")
    lines.append("")

    total_rows = 0
    for table in TABLES:
        csv_path = CSV_DIR / f"{table}.csv"
        with csv_path.open("r", encoding="utf-8-sig", newline="") as f:
            reader = csv.DictReader(f)
            cols = reader.fieldnames or []
            rows = list(reader)

        col_list = ", ".join(f"`{c}`" for c in cols)
        lines.append(f"-- {table} ({len(rows)} rows)")
        for row in rows:
            vals = ", ".join(sql_literal(c, row[c]) for c in cols)
            lines.append(f"INSERT INTO `{table}` ({col_list}) VALUES ({vals});")
        lines.append("")
        total_rows += len(rows)

    lines.append("COMMIT;")
    OUT_SQL.write_text("\n".join(lines), encoding="utf-8")
    print(f"Generated {OUT_SQL} with {total_rows} rows across {len(TABLES)} tables.")


if __name__ == "__main__":
    main()
