package database

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"os"
	"path/filepath"
	"sort"
	"strings"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/your-org/used-tools-marketplace/internal/models"
	"github.com/your-org/used-tools-marketplace/internal/repository"
	"github.com/your-org/used-tools-marketplace/internal/service"
)

const (
	expectedMasterCategoryCount = 20528
	expectedMasterLocationCount = 1800 // baseline now includes ~1,231 town nodes + ~1,218 admin nodes
)

// LocateLoccatDataDir finds the location & category master data directory.
func LocateLoccatDataDir(custom string) string {
	if custom != "" {
		if info, err := os.Stat(custom); err == nil && info.IsDir() {
			return custom
		}
	}
	candidates := []string{
		"internal/database/loccatdata",
		"backend/internal/database/loccatdata",
		"../internal/database/loccatdata",
		"../../internal/database/loccatdata",
		"loccatdata",
	}
	for _, c := range candidates {
		if info, err := os.Stat(c); err == nil && info.IsDir() {
			return c
		}
	}
	return "internal/database/loccatdata"
}

// categoriesDatasetPresent reports whether classification seed files exist.
// The category JSON dataset was intentionally removed from this repository;
// absence therefore means "database authoritative", never a seed failure.
func categoriesDatasetPresent(dataDir string) bool {
	info, err := os.Stat(filepath.Join(dataDir, "categories", "classification-systems"))
	return err == nil && info.IsDir()
}

// CheckSeedStatus reports raw master-data row counts. The boolean uses the
// static floors only as a fast path; VerifyOrSeed re-evaluates completeness
// against the datasets that actually exist in this checkout.
func CheckSeedStatus(ctx context.Context, pool *pgxpool.Pool) (categoriesCount int, locationsCount int, isSeeded bool, err error) {
	if err := pool.QueryRow(ctx, `SELECT count(*) FROM category_hierarchy`).Scan(&categoriesCount); err != nil {
		return 0, 0, false, fmt.Errorf("count category_hierarchy rows: %w", err)
	}
	if err := pool.QueryRow(ctx, `SELECT count(*) FROM location_hierarchy`).Scan(&locationsCount); err != nil {
		return 0, 0, false, fmt.Errorf("count location_hierarchy rows: %w", err)
	}
	isSeeded = categoriesCount >= expectedMasterCategoryCount && locationsCount >= expectedMasterLocationCount
	return categoriesCount, locationsCount, isSeeded, nil
}

func getClassificationSystemDirs(baseDir string) ([]string, error) {
	sysBase := filepath.Join(baseDir, "categories", "classification-systems")
	entries, err := os.ReadDir(sysBase)
	if err != nil {
		return nil, err
	}
	var systems []string
	for _, e := range entries {
		if e.IsDir() {
			systems = append(systems, e.Name())
		}
	}
	if len(systems) == 0 {
		// Fallback: support both old SYS_* names and new full-word folder names
		return []string{
			"production", "service", "employment", "gig", "health", "tender", "property",
			"SYS_PROD", "SYS_SRV", "SYS_EMP", "SYS_GIG", "SYS_MED", "SYS_OPP", "SYS_PRM",
		}, nil
	}
	return systems, nil
}

func getSystemFamilyFiles(baseDir, sys string) ([]string, error) {
	famDir := filepath.Join(baseDir, "categories", "classification-systems", sys, "families")
	entries, err := os.ReadDir(famDir)
	if err != nil {
		return nil, err
	}
	var files []string
	for _, e := range entries {
		if filepath.Ext(e.Name()) == ".json" && !strings.HasSuffix(e.Name(), "_backup.json") && !strings.HasSuffix(e.Name(), ".bak") {
			files = append(files, filepath.Join(famDir, e.Name()))
		}
	}
	return files, nil
}

// VerifyOrSeed verifies master data after migrations have run.
//
// Locations: the canonical Ethiopia directory is published by migration
// locations/016_locations_directory_seed.sql, so completeness is verified against the
// authoritative node count above. A shortfall means the data migration did
// not apply and is reported as a hard error; there is deliberately no
// seed-file fallback to keep a single source of truth in the migration ledger.
//
// Categories: classification seed files were intentionally removed from this
// repository, mirroring the same principle. When the optional dataset is absent
// the database stays authoritative and seeding is skipped with a warning; when
// it exists, unreadable content surfaces as a hard error.
func VerifyOrSeed(ctx context.Context, pool *pgxpool.Pool, customDataDir string) error {
	dataDir := LocateLoccatDataDir(customDataDir)
	catDataset := categoriesDatasetPresent(dataDir)

	catCount, locCount, isSeeded, err := CheckSeedStatus(ctx, pool)
	if err != nil {
		return fmt.Errorf("check master data seed status: %w", err)
	}
	if isSeeded && locCount >= expectedMasterLocationCount {
		log.Printf("[HUNTIQ DB] ✓ Master data verified: %d categories, %d locations properly seeded.", catCount, locCount)
		return nil
	}
	if locCount < expectedMasterLocationCount {
		return fmt.Errorf(
			"location directory incomplete: %d/%d canonical nodes — migration locations/016_locations_directory_seed.sql was not applied; rerun migrations before seeding categories",
			locCount, expectedMasterLocationCount,
		)
	}

	log.Printf("[HUNTIQ DB] ⚙ Category master data incomplete (%d categories). Classification dataset present: %t (dir %s).",
		catCount, catDataset, dataDir)

	repo := repository.NewMasterDataRepo(pool)
	svc := service.NewMasterDataService(repo)

	expectedCategories := 0
	if catDataset {
		systems, err := getClassificationSystemDirs(dataDir)
		if err != nil {
			return fmt.Errorf("list classification systems in %s: %w", dataDir, err)
		}
		var allCategories []models.MasterCategoryNode
		seenIDs := make(map[int]string)

		for _, sys := range systems {
			files, err := getSystemFamilyFiles(dataDir, sys)
			if err != nil {
				log.Printf("[HUNTIQ DB] Warning: classification system %q has no readable family files: %v", sys, err)
				continue
			}
			for _, fPath := range files {
				content, err := os.ReadFile(fPath)
				if err != nil {
					return fmt.Errorf("read category family %s: %w", fPath, err)
				}
				nodes, err := flattenCategoryDoc(content, sys)
				if err != nil {
					return fmt.Errorf("load category family %s: %w", fPath, err)
				}
				for _, c := range nodes {
					if c.ID <= 0 {
						return fmt.Errorf("invalid category ID in %s (slug %q)", fPath, c.Slug)
					}
					if previousFile, exists := seenIDs[c.ID]; exists {
						return fmt.Errorf("duplicate category ID %d in %s and %s", c.ID, previousFile, fPath)
					}
					seenIDs[c.ID] = fPath
					allCategories = append(allCategories, c)
				}
			}
		}

		expectedCategories = len(allCategories)
		if expectedCategories > 0 {
			sort.SliceStable(allCategories, func(i, j int) bool {
				return allCategories[i].Level < allCategories[j].Level
			})
			log.Printf("[HUNTIQ DB] Seeding %d canonical categories across all classification systems...", expectedCategories)
			req := models.MasterDataImportRequest{
				DatasetType:     "categories",
				Version:         "2.0.0",
				DryRun:          false,
				CategoryRecords: allCategories,
			}
			res, err := svc.ImportCategories(ctx, req, 1, "127.0.0.1")
			if err != nil {
				log.Printf("[HUNTIQ DB] Warning: category import error: %v", err)
			} else {
				log.Printf("[HUNTIQ DB]   ✓ Categories seeded: %d created, %d updated, %d errors", res.Created, res.Updated, res.Errors)
			}
		}
	} else {
		log.Printf("[HUNTIQ DB] Classification seed dataset absent — skipping category seeding; existing category_hierarchy rows are authoritative.")
	}

	catFinal, locFinal, _, err := CheckSeedStatus(ctx, pool)
	if err != nil {
		return fmt.Errorf("verify master data seed status: %w", err)
	}
	if catDataset && expectedCategories > 0 && catFinal < expectedCategories {
		return fmt.Errorf("master data seed incomplete: categories %d/%d", catFinal, expectedCategories)
	}
	if !catDataset {
		log.Printf("[HUNTIQ DB] ✓ Location directory verified (%d nodes). No classification seed dataset present; category rows are authoritative (%d).", locFinal, catFinal)
		return nil
	}
	log.Printf("[HUNTIQ DB] ✓ Master data seed verification complete: %d categories, %d locations active.", catFinal, locFinal)
	return nil
}

// AutoMigrateAndSeed is the unified startup routine that validates migrations, applies pending ones, and verifies seeds.
func AutoMigrateAndSeed(ctx context.Context, pool *pgxpool.Pool) error {
	if err := RunMigrations(ctx, pool, ""); err != nil {
		return fmt.Errorf("auto-migration error: %w", err)
	}
	if err := VerifyOrSeed(ctx, pool, ""); err != nil {
		return fmt.Errorf("auto-seed error: %w", err)
	}
	// Seed demo banners (idempotent — skips if 10+ banners already exist)
	if err := SeedDemoBanners(ctx, pool); err != nil {
		log.Printf("[HUNTIQ DB] Warning: banner seed non-fatal error: %v", err)
	}
	return nil
}

// ─── Nested-tree category loader ──────────────────────────────────────────────
//
// flattenCategoryDoc reads a family JSON file that uses the nested tree format
// (Option D) and returns a flat []MasterCategoryNode with all inherited fields
// populated: classification_system_code, parent_id, path, and level.
//
// It also accepts the legacy flat-array format for backward compatibility,
// filling in any missing inherited fields from the file header.
//
// File format expected:
//
//	{
//	  "classification_system": "SYS_SRV",   <- inherited by every node
//	  "categories": [                        <- root nodes only
//	    { "id":3161, "slug":"tourism", "names":{...}, "is_leaf":false,
//	      "children": [
//	        { "id":3162, "slug":"eco-adventure-tourism", "names":{...},
//	          "children": [ {"id":3163,...} ]
//	        }
//	      ]
//	    }
//	  ]
//	}

// nestedNode is used for JSON unmarshalling of the nested tree format.
// It carries Children which the flat MasterCategoryNode does not have.
type nestedNode struct {
	models.MasterCategoryNode
	IsActive *bool        `json:"is_active"`
	Children []nestedNode `json:"children,omitempty"`
}

func flattenCategoryDoc(data []byte, fallbackSysCode string) ([]models.MasterCategoryNode, error) {
	var doc struct {
		ClassificationSystem string       `json:"classification_system"`
		Categories           []nestedNode `json:"categories"`
	}
	if err := json.Unmarshal(data, &doc); err != nil {
		return nil, fmt.Errorf("parse JSON: %w", err)
	}
	if len(doc.Categories) == 0 {
		return nil, fmt.Errorf("no categories found")
	}

	sysCode := doc.ClassificationSystem
	if sysCode == "" {
		sysCode = fallbackSysCode
	}

	var result []models.MasterCategoryNode
	var walk func(nodes []nestedNode, parentID *int, parentPath string, level int)
	walk = func(nodes []nestedNode, parentID *int, parentPath string, level int) {
		for _, n := range nodes {
			c := n.MasterCategoryNode
			// Inject inherited fields — these are NOT stored in the JSON file
			c.ClassificationSystemCode = sysCode
			c.ParentID = parentID
			c.Level = level
			path := parentPath + fmt.Sprintf("%d/", c.ID)
			c.Path = path
			// is_leaf: not stored in JSON — derived from whether this node has active children
			c.IsLeaf = len(n.Children) == 0
			// is_archived implies is_active=false. Otherwise default to active only
			// when the source did not explicitly provide is_active.
			if c.IsArchived {
				c.IsActive = false
			} else if n.IsActive != nil {
				c.IsActive = *n.IsActive
			} else {
				c.IsActive = true
			}
			if len(c.ReviewReasons) > 0 {
				c.NeedsReview = true
			}
			result = append(result, c)
			if len(n.Children) > 0 {
				walk(n.Children, &c.ID, path, level+1)
			}
		}
	}
	walk(doc.Categories, nil, "/", 0)
	return result, nil
}
