-- ============================================================================
-- 082_category_location_consistency.sql
--
-- Database consistency fixes found in the phase-1 audit:
--
--  1. category_hierarchy.status defaulted to lowercase 'active' while the
--     classification engine queries filter `status = 'ACTIVE'`
--     (classification_concepts view projects the column raw), so concept
--     search matched nothing. Normalise the stored casing and the default.
--
--  2. classification_concepts is a compatibility VIEW over category_hierarchy
--     but the backend writes to it (CreateConcept / UpdateConcept). The view is
--     not auto-updatable (COALESCE / constant projections), so every write
--     failed with "cannot insert into view". Add INSTEAD OF INSERT/UPDATE
--     triggers that map the write onto the canonical category_hierarchy row,
--     exactly like the existing classification_placements triggers.
--
--  3. Migrations 060-063 pre-inserted bogus ledger rows ('074'..'077') that are
--     not migration filenames. Remove them so schema_migrations only ever
--     contains applied filenames.
--
--  4. The public /locations/{regions,zones,subcities,woredas,search} endpoints
--     read the legacy flat `locations` table, which nothing ever populates
--     (migration 080 seeds the canonical location_hierarchy, 2,449 nodes).
--     Expose a read-only flat projection over location_hierarchy named
--     locations_flat for those queries.
--
-- Idempotent: safe to re-run, no destructive statements, no data loss.
-- ============================================================================

-- ── 1. Category status casing ───────────────────────────────────────────────
UPDATE category_hierarchy SET status = 'ACTIVE'   WHERE status = 'active';
UPDATE category_hierarchy SET status = 'ARCHIVED' WHERE status = 'archived';
ALTER TABLE category_hierarchy ALTER COLUMN status SET DEFAULT 'ACTIVE';

-- ── 2. Writable classification_concepts compatibility view ──────────────────
CREATE OR REPLACE FUNCTION trg_classification_concepts_insert()
RETURNS trigger AS $$
DECLARE
    v_new_id  integer;
    v_created timestamp;
    v_updated timestamp;
BEGIN
    INSERT INTO category_hierarchy (
        slug, name_en, name_am, name_om, name_ti, description,
        status, metadata, version, created_by, updated_by
    ) VALUES (
        NEW.code,
        COALESCE(NULLIF(NEW.name_en, ''), NULLIF(NEW.canonical_name, ''), NEW.code),
        NULLIF(NEW.name_am, ''),
        NULLIF(NEW.name_om, ''),
        NULLIF(NEW.name_ti, ''),
        NULLIF(NEW.description, ''),
        CASE
            WHEN NEW.status IS NULL OR NEW.status = '' THEN 'ACTIVE'
            WHEN UPPER(NEW.status) IN ('ACTIVE', 'PUBLISHED') THEN 'ACTIVE'
            ELSE NEW.status
        END,
        COALESCE(NEW.metadata, '{}'::jsonb),
        COALESCE(NEW.version, 1),
        NEW.created_by,
        NEW.updated_by
    )
    RETURNING id, created_at, updated_at INTO v_new_id, v_created, v_updated;

    UPDATE category_hierarchy SET path = '/' || v_new_id || '/' WHERE id = v_new_id;

    NEW.id         := v_new_id;
    NEW.created_at := v_created;
    NEW.updated_at := v_updated;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION trg_classification_concepts_update()
RETURNS trigger AS $$
BEGIN
    UPDATE category_hierarchy
       SET name_en     = COALESCE(NULLIF(NEW.name_en, ''), NULLIF(NEW.canonical_name, ''), name_en),
           name_am     = COALESCE(NULLIF(NEW.name_am, ''), name_am),
           name_om     = COALESCE(NULLIF(NEW.name_om, ''), name_om),
           name_ti     = COALESCE(NULLIF(NEW.name_ti, ''), name_ti),
           description = COALESCE(NULLIF(NEW.description, ''), description),
           status      = CASE
                             WHEN NEW.status IS NULL OR NEW.status = '' THEN status
                             WHEN UPPER(NEW.status) IN ('ACTIVE', 'PUBLISHED') THEN 'ACTIVE'
                             ELSE NEW.status
                         END,
           metadata    = COALESCE(NEW.metadata, metadata),
           version     = COALESCE(NEW.version, version),
           updated_by  = COALESCE(NEW.updated_by, updated_by),
           updated_at  = NOW()
     WHERE id = OLD.id;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_classification_concepts_io_insert ON classification_concepts;
CREATE TRIGGER trg_classification_concepts_io_insert
    INSTEAD OF INSERT ON classification_concepts
    FOR EACH ROW EXECUTE FUNCTION trg_classification_concepts_insert();

DROP TRIGGER IF EXISTS trg_classification_concepts_io_update ON classification_concepts;
CREATE TRIGGER trg_classification_concepts_io_update
    INSTEAD OF UPDATE ON classification_concepts
    FOR EACH ROW EXECUTE FUNCTION trg_classification_concepts_update();

-- ── 3. Ledger hygiene ───────────────────────────────────────────────────────
DELETE FROM schema_migrations WHERE version IN ('074', '075', '076', '077');

-- ── 4. Flat location projection over the canonical directory ────────────────
CREATE OR REPLACE VIEW locations_flat AS
WITH RECURSIVE tree AS (
    SELECT lh.id            AS node_id,
           lh.parent_id     AS next_parent_id,
           lh.location_type AS location_type,
           lh.name_en,
           lh.name_am,
           lh.name_om,
           lh.name_ti,
           TRUE             AS is_self,
           0                AS depth
    FROM location_hierarchy lh
    WHERE lh.is_active = TRUE

    UNION ALL

    SELECT t.node_id,
           p.parent_id,
           p.location_type,
           p.name_en,
           p.name_am,
           p.name_om,
           p.name_ti,
           FALSE,
           t.depth + 1
    FROM tree t
    JOIN location_hierarchy p ON p.id = t.next_parent_id
    WHERE t.depth < 8
)
SELECT
    t.node_id::integer AS id,
    MAX(CASE WHEN t.location_type = 'region' THEN t.name_en END) AS region,
    MAX(CASE WHEN t.location_type = 'zone'   THEN t.name_en END) AS zone,
    MAX(CASE WHEN t.location_type = 'subcity' THEN t.name_en END) AS subcity,
    MAX(CASE WHEN t.is_self AND t.location_type IN ('woreda', 'town')
             THEN t.name_en END) AS woreda,
    MAX(CASE WHEN t.location_type = 'region' THEN t.name_am END) AS region_am,
    MAX(CASE WHEN t.location_type = 'region' THEN t.name_om END) AS region_or,
    MAX(CASE WHEN t.location_type = 'region' THEN t.name_ti END) AS region_ti,
    MAX(CASE WHEN t.location_type = 'zone'   THEN t.name_am END) AS zone_am,
    MAX(CASE WHEN t.location_type = 'zone'   THEN t.name_om END) AS zone_or,
    MAX(CASE WHEN t.location_type = 'zone'   THEN t.name_ti END) AS zone_ti,
    MAX(CASE WHEN t.location_type = 'subcity' THEN t.name_am END) AS subcity_am,
    MAX(CASE WHEN t.location_type = 'subcity' THEN t.name_om END) AS subcity_or,
    MAX(CASE WHEN t.location_type = 'subcity' THEN t.name_ti END) AS subcity_ti,
    MAX(CASE WHEN t.is_self AND t.location_type IN ('woreda', 'town')
             THEN t.name_am END) AS woreda_am,
    MAX(CASE WHEN t.is_self AND t.location_type IN ('woreda', 'town')
             THEN t.name_om END) AS woreda_or,
    MAX(CASE WHEN t.is_self AND t.location_type IN ('woreda', 'town')
             THEN t.name_ti END) AS woreda_ti
FROM tree t
GROUP BY t.node_id
HAVING MAX(CASE WHEN t.location_type = 'region' THEN t.name_en END) IS NOT NULL;
