-- ============================================================================
-- 081_category_foundation_seed.sql
-- Fresh-install foundation for the canonical category hierarchy.
--
-- The full 20k-node classification dataset is intentionally kept outside this
-- repository (the database and the category admin console are authoritative).
-- A brand-new database therefore has no categories at all, which leaves the
-- public browse bar empty and blocks listing creation.
--
-- This seeds the curated root slate the web application expects (mirrors
-- PUBLIC_CATEGORY_SLUGS in frontend/src/lib/taxonomy.ts, in display order).
--
-- Safety: the whole block is skipped when category_hierarchy already contains
-- any row, so an existing or administrator-managed taxonomy is never modified.
-- ============================================================================

DO $$
DECLARE
    seeded_count integer := 0;
BEGIN
    IF EXISTS (SELECT 1 FROM category_hierarchy) THEN
        RAISE NOTICE '081: category_hierarchy already populated - foundation seed skipped.';
        RETURN;
    END IF;

    INSERT INTO category_hierarchy
        (name_en, slug, level, display_order, is_active, is_leaf, classification_system_code)
    VALUES
        ('Electronics',                                    'electronics',                                    0,  1, TRUE, TRUE, 'SYS_PROD'),
        ('Vehicles',                                       'vehicles',                                       0,  2, TRUE, TRUE, 'SYS_PROD'),
        ('Home & Living',                                  'home',                                           0,  3, TRUE, TRUE, 'SYS_PROD'),
        ('Fashion',                                        'fashion',                                        0,  4, TRUE, TRUE, 'SYS_PROD'),
        ('Beauty & Personal Care',                         'beauty-personal-care',                           0,  5, TRUE, TRUE, 'SYS_PROD'),
        ('Food & Beverage',                                'food-beverage',                                  0,  6, TRUE, TRUE, 'SYS_PROD'),
        ('Agriculture',                                    'agriculture',                                    0,  7, TRUE, TRUE, 'SYS_PROD'),
        ('Construction & Infrastructure',                  'construction-infrastructure',                    0,  8, TRUE, TRUE, 'SYS_PROD'),
        ('Industrial & Manufacturing',                     'industrial-manufacturing',                       0,  9, TRUE, TRUE, 'SYS_PROD'),
        ('Chemicals & Raw Materials',                      'chemicals-raw-materials',                        0, 10, TRUE, TRUE, 'SYS_PROD'),
        ('Office & Workplace Supplies',                    'office-workplace-supplies',                      0, 11, TRUE, TRUE, 'SYS_PROD'),
        ('Sports & Fitness',                               'sports-fitness',                                 0, 12, TRUE, TRUE, 'SYS_PROD'),
        ('Arts, Culture & Heritage',                       'arts-culture-heritage',                          0, 13, TRUE, TRUE, 'SYS_PROD'),
        ('Other / Miscellaneous',                          'other-miscellaneous',                            0, 14, TRUE, TRUE, 'SYS_PROD'),
        ('Property & Real Estate',                         'property-real-estate',                           0, 15, TRUE, TRUE, 'SYS_PRM'),
        ('Building Trades & Construction Contracting',     'building-trades-construction-contracting',       0, 16, TRUE, TRUE, 'SYS_SRV'),
        ('Automotive Maintenance & Mechanical Trades',     'automotive-maintenance-mechanical-trades',       0, 17, TRUE, TRUE, 'SYS_SRV'),
        ('Communications & Media',                         'communications-media',                           0, 18, TRUE, TRUE, 'SYS_SRV'),
        ('Business & Professional Services',               'business-professional-services',                 0, 19, TRUE, TRUE, 'SYS_SRV'),
        ('Finance & Insurance',                            'finance-insurance',                              0, 20, TRUE, TRUE, 'SYS_SRV'),
        ('Healthcare & Medicine',                          'healthcare-medicine',                            0, 21, TRUE, TRUE, 'SYS_MED'),
        ('Workforce & Employment',                         'workforce-employment',                           0, 22, TRUE, TRUE, 'SYS_EMP'),
        ('Freelance & Gig Services',                       'freelance-gig-services',                         0, 23, TRUE, TRUE, 'SYS_GIG'),
        ('Tenders & Business Opportunities',               'tenders-business-opportunities',                 0, 24, TRUE, TRUE, 'SYS_OPP'),
        ('Education & Training',                           'education-training',                             0, 25, TRUE, TRUE, 'SYS_SRV'),
        ('Events & Exhibitions',                           'events-exhibitions',                             0, 26, TRUE, TRUE, 'SYS_SRV'),
        ('Logistics & Supply Chain',                       'logistics-supply-chain',                         0, 27, TRUE, TRUE, 'SYS_SRV'),
        ('Personal & Household Services',                  'personal-household-services',                    0, 28, TRUE, TRUE, 'SYS_SRV'),
        ('Cleaning & Facility Management',                 'cleaning-facility-management',                   0, 29, TRUE, TRUE, 'SYS_SRV'),
        ('Legal & Regulatory',                             'legal-regulatory',                               0, 30, TRUE, TRUE, 'SYS_SRV'),
        ('Tourism & Travel',                               'tourism-travel',                                 0, 31, TRUE, TRUE, 'SYS_SRV'),
        ('Security & Protective Services',                 'security-protective',                            0, 32, TRUE, TRUE, 'SYS_SRV'),
        ('Waste Management & Recycling',                   'waste-management-recycling',                     0, 33, TRUE, TRUE, 'SYS_SRV'),
        ('Community & Social Development',                 'community-social-development',                   0, 34, TRUE, TRUE, 'SYS_SRV');

    UPDATE category_hierarchy
       SET path = '/' || id || '/'
     WHERE parent_id IS NULL AND (path IS NULL OR path = '');

    SELECT count(*) INTO seeded_count FROM category_hierarchy;
    RAISE NOTICE '081: seeded % canonical root categories.', seeded_count;
END $$;
