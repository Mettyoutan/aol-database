# Logistics & Cargo Route Finder

Domestic Indonesian cargo route discovery, tariff estimation, logistics hub network exploration, and shipment operations management.

## Core Shipping Entities

**Shipment Record**:
A single published freight tariff entry from an **Origin Hub** to a **Destination** operated by a **Carrier** along a **Route** using a specific **Transport Mode**.
_Avoid_: Order, transaction, booking, fare

**Route**:
A named corridor offered by a **Carrier** that groups one or more **Shipment Records** and references a primary tariff source.
_Avoid_: Path, lane, trip

**Carrier**:
A logistics or expedition company that publishes **Routes** and **Shipment Records**, and may participate in global shipping alliances through **Alliance Partners**.
_Avoid_: Vendor, provider, courier, expedition

**Transport Mode**:
The physical carriage classification (such as land, sea, air, or multimodal) governing a **Shipment Record** and determining applicable **Equipment Specs**, **Incoterms**, and **Cold-Chain Commodities**.
_Avoid_: Shipping method, delivery type

## Locations & Infrastructure

**Hub**:
A physical port, airport, or logistics node that may carry geographic coordinates and serve as an **Origin Hub** or link to a **Destination**.
_Avoid_: Station, depot, terminal

**Origin Hub**:
A departure **Hub** identified by a UN/LOCODE from which **Shipment Records** originate, optionally detailing **Hub Berths**, **Hub Facilities**, and linked **Warehouses**.
_Avoid_: Source city, departure port, sender location

**Destination**:
A target delivery city referenced by **Shipment Records**, preserving exact raw city naming while optionally linking to a **Hub** and local **Warehouses**.
_Avoid_: Drop-off, arrival city, recipient location

**Warehouse**:
A storage or bonded logistics facility linked to an **Origin Hub** or a **Destination** city.
_Avoid_: Storage, godown, inventory center

**Hub Berth**:
A vessel berthing terminal record belonging to an **Origin Hub**, describing berth count, length, and draft.
_Avoid_: Dock, pier

**Hub Facility**:
An operational infrastructure item and capacity specification belonging to an **Origin Hub**.
_Avoid_: Amenity, asset

## Reference Standards & Indicators

**Equipment Spec**:
A standardized cargo container or air ULD specification (tare, payload, capacity, dimensions) associated with one or more **Transport Modes**.
_Avoid_: Vehicle, container type, fleet

**Incoterm**:
An international commercial trade rule defining export, main carriage, insurance, and import responsibilities for a **Transport Mode**.
_Avoid_: Trade term, contract clause

**Cold-Chain Commodity**:
A temperature-sensitive cargo category with required temperature range, humidity, and shelf life linked to compatible **Transport Modes**.
_Avoid_: Perishable, product, cargo item

**Alliance Partner**:
A global shipping line partner associated with a **Carrier**, including fleet scale (TEU and ship count).
_Avoid_: Affiliate, partner company

**Country LPI**:
The World Bank Logistics Performance Index benchmark for a country across customs, infrastructure, international shipments, competence, tracking, and timeliness.
_Avoid_: Country score, logistics rating

## Pricing & Estimation

**Tariff Estimate**:
The calculated freight cost for a **Shipment Record** given a requested cargo weight, computed as the per-kilogram tariff multiplied by the greater of the requested weight and the record's minimum chargeable weight.
_Avoid_: Quote, invoice, total price

**Lead Time**:
The estimated transit duration for a **Shipment Record**, expressed as a raw text range (such as days) that may be unparseable or missing on some records.
_Avoid_: ETA, delivery date, SLA

## Access & Roles

**User Account**:
A registered identity with credentials and a role (`user` for standard access or `admin` for operational data management).
_Avoid_: Profile, member, login

