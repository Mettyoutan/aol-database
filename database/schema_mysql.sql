-- MySQL / MariaDB (XAMPP) 3NF Schema — Logistics & Supply Chain (21 Tables)
-- Adapted from external/1nf2nf3nf/SCRAPING/data/normalized/3NF/schema.sql
-- Engine: InnoDB | Charset: utf8mb4

CREATE DATABASE IF NOT EXISTS logistics_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE logistics_db;

SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS shipment_records;
DROP TABLE IF EXISTS hub_facilities;
DROP TABLE IF EXISTS hub_berths;
DROP TABLE IF EXISTS destination_city_warehouses;
DROP TABLE IF EXISTS origin_hub_warehouses;
DROP TABLE IF EXISTS warehouses;
DROP TABLE IF EXISTS carrier_alliance_partners;
DROP TABLE IF EXISTS alliance_partners;
DROP TABLE IF EXISTS transport_mode_incoterms;
DROP TABLE IF EXISTS incoterms;
DROP TABLE IF EXISTS transport_mode_commodities;
DROP TABLE IF EXISTS coldchain_commodities;
DROP TABLE IF EXISTS transport_mode_equipment;
DROP TABLE IF EXISTS equipment_specs;
DROP TABLE IF EXISTS routes;
DROP TABLE IF EXISTS destinations;
DROP TABLE IF EXISTS origin_hubs;
DROP TABLE IF EXISTS hubs;
DROP TABLE IF EXISTS carriers;
DROP TABLE IF EXISTS transport_modes;
DROP TABLE IF EXISTS country_lpi;

SET FOREIGN_KEY_CHECKS = 1;

CREATE TABLE country_lpi (
    country                  VARCHAR(100) PRIMARY KEY,
    year                     INT,
    overall                  DOUBLE,
    customs                  DOUBLE,
    infrastructure           DOUBLE,
    international_shipments  DOUBLE,
    competence               DOUBLE,
    tracking                 DOUBLE,
    timeliness               DOUBLE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE transport_modes (
    transport_mode VARCHAR(100) PRIMARY KEY
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE carriers (
    carrier_id          VARCHAR(10) PRIMARY KEY,
    carrier_brand       VARCHAR(150) NOT NULL UNIQUE,
    carrier_legal_name  VARCHAR(200),
    carrier_hq_location VARCHAR(200),
    carrier_website     VARCHAR(255)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE hubs (
    hub_name     VARCHAR(255) PRIMARY KEY,
    hub_operator TEXT,
    latitude     VARCHAR(100),
    longitude    VARCHAR(100),
    details      TEXT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE origin_hubs (
    origin_unlocode VARCHAR(10) PRIMARY KEY,
    origin_city     VARCHAR(100),
    hub_name        VARCHAR(255),
    CONSTRAINT fk_origin_hubs_hub
        FOREIGN KEY (hub_name) REFERENCES hubs (hub_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- utf8mb4_bin preserves exact case-variant city names from CSV (e.g., PEKANBARU vs Pekanbaru)
CREATE TABLE destinations (
    destination_city_raw VARCHAR(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin PRIMARY KEY,
    destination_unlocode VARCHAR(10),
    hub_name             VARCHAR(255),
    CONSTRAINT fk_destinations_hub
        FOREIGN KEY (hub_name) REFERENCES hubs (hub_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE routes (
    route_id                  VARCHAR(10) PRIMARY KEY,
    route_title               VARCHAR(255) NOT NULL,
    carrier_id                VARCHAR(10),
    primary_tariff_source_url TEXT,
    CONSTRAINT fk_routes_carrier
        FOREIGN KEY (carrier_id) REFERENCES carriers (carrier_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE equipment_specs (
    spec_id        VARCHAR(10) PRIMARY KEY,
    equipment_type VARCHAR(150),
    tare_kg        DOUBLE,
    payload_kg     DOUBLE,
    capacity_m3    DOUBLE,
    dimensions     VARCHAR(150)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE transport_mode_equipment (
    transport_mode VARCHAR(100),
    spec_id        VARCHAR(10),
    PRIMARY KEY (transport_mode, spec_id),
    CONSTRAINT fk_tme_mode FOREIGN KEY (transport_mode) REFERENCES transport_modes (transport_mode),
    CONSTRAINT fk_tme_spec FOREIGN KEY (spec_id) REFERENCES equipment_specs (spec_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE coldchain_commodities (
    commodity_id   VARCHAR(10) PRIMARY KEY,
    commodity_name VARCHAR(150),
    temp_range     VARCHAR(100),
    humidity       VARCHAR(100),
    shelf_life     VARCHAR(100)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE transport_mode_commodities (
    transport_mode VARCHAR(100),
    commodity_id   VARCHAR(10),
    PRIMARY KEY (transport_mode, commodity_id),
    CONSTRAINT fk_tmc_mode FOREIGN KEY (transport_mode) REFERENCES transport_modes (transport_mode),
    CONSTRAINT fk_tmc_comm FOREIGN KEY (commodity_id) REFERENCES coldchain_commodities (commodity_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE incoterms (
    incoterm_code                VARCHAR(10) PRIMARY KEY,
    export_responsibility        VARCHAR(50),
    main_carriage_responsibility VARCHAR(50),
    insurance_responsibility     VARCHAR(50),
    import_responsibility        VARCHAR(50)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE transport_mode_incoterms (
    transport_mode VARCHAR(100),
    incoterm_code  VARCHAR(10),
    PRIMARY KEY (transport_mode, incoterm_code),
    CONSTRAINT fk_tmi_mode FOREIGN KEY (transport_mode) REFERENCES transport_modes (transport_mode),
    CONSTRAINT fk_tmi_inco FOREIGN KEY (incoterm_code) REFERENCES incoterms (incoterm_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE alliance_partners (
    partner_id   VARCHAR(10) PRIMARY KEY,
    partner_name VARCHAR(255),
    country      VARCHAR(100),
    teu          DOUBLE,
    ships        DOUBLE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE carrier_alliance_partners (
    carrier_id VARCHAR(10),
    partner_id VARCHAR(10),
    PRIMARY KEY (carrier_id, partner_id),
    CONSTRAINT fk_cap_carrier FOREIGN KEY (carrier_id) REFERENCES carriers (carrier_id),
    CONSTRAINT fk_cap_partner FOREIGN KEY (partner_id) REFERENCES alliance_partners (partner_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE warehouses (
    warehouse_id   VARCHAR(10) PRIMARY KEY,
    facility_type  VARCHAR(150),
    warehouse_name VARCHAR(255),
    owner          VARCHAR(255),
    capacity       VARCHAR(150),
    `condition`    VARCHAR(150),
    permit_no      VARCHAR(100),
    city           VARCHAR(150),
    address        TEXT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE origin_hub_warehouses (
    origin_unlocode VARCHAR(10),
    warehouse_id    VARCHAR(10),
    PRIMARY KEY (origin_unlocode, warehouse_id),
    CONSTRAINT fk_ohw_origin FOREIGN KEY (origin_unlocode) REFERENCES origin_hubs (origin_unlocode),
    CONSTRAINT fk_ohw_wh     FOREIGN KEY (warehouse_id) REFERENCES warehouses (warehouse_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE destination_city_warehouses (
    destination_city_raw VARCHAR(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin,
    warehouse_id         VARCHAR(10),
    PRIMARY KEY (destination_city_raw, warehouse_id),
    CONSTRAINT fk_dcw_dest FOREIGN KEY (destination_city_raw) REFERENCES destinations (destination_city_raw),
    CONSTRAINT fk_dcw_wh   FOREIGN KEY (warehouse_id) REFERENCES warehouses (warehouse_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE hub_berths (
    origin_unlocode VARCHAR(10),
    berth_seq       INT,
    terminal_name   VARCHAR(255),
    quantity_text   VARCHAR(150),
    length_text     VARCHAR(150),
    length_m        DOUBLE,
    draft_text      VARCHAR(150),
    PRIMARY KEY (origin_unlocode, berth_seq),
    CONSTRAINT fk_hb_origin FOREIGN KEY (origin_unlocode) REFERENCES origin_hubs (origin_unlocode)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE hub_facilities (
    origin_unlocode VARCHAR(10),
    item_seq        INT,
    facility_type   VARCHAR(255),
    capacity_text   VARCHAR(150),
    PRIMARY KEY (origin_unlocode, item_seq),
    CONSTRAINT fk_hf_origin FOREIGN KEY (origin_unlocode) REFERENCES origin_hubs (origin_unlocode)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE shipment_records (
    record_id            VARCHAR(20) PRIMARY KEY,
    carrier_id           VARCHAR(10),
    route_id             VARCHAR(10),
    origin_unlocode      VARCHAR(10),
    destination_city_raw VARCHAR(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin,
    transport_mode       VARCHAR(100),
    service_tier         VARCHAR(150),
    tariff_per_kg_raw    VARCHAR(100),
    tariff_idr_parsed    DOUBLE,
    min_weight_raw       VARCHAR(100),
    min_weight_kg        DOUBLE,
    lead_time_raw        VARCHAR(100),
    route_notes          TEXT,
    lpi_country          VARCHAR(100),
    scraped_at           VARCHAR(50),
    CONSTRAINT fk_sr_carrier FOREIGN KEY (carrier_id) REFERENCES carriers (carrier_id),
    CONSTRAINT fk_sr_route   FOREIGN KEY (route_id) REFERENCES routes (route_id),
    CONSTRAINT fk_sr_origin  FOREIGN KEY (origin_unlocode) REFERENCES origin_hubs (origin_unlocode),
    CONSTRAINT fk_sr_dest    FOREIGN KEY (destination_city_raw) REFERENCES destinations (destination_city_raw),
    CONSTRAINT fk_sr_mode    FOREIGN KEY (transport_mode) REFERENCES transport_modes (transport_mode),
    CONSTRAINT fk_sr_lpi     FOREIGN KEY (lpi_country) REFERENCES country_lpi (country)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
