package database

import (
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"testing"
)

// locateLocationSeedMigration finds the location directory seed migration.
func locateLocationSeedMigration(t *testing.T) string {
	t.Helper()
	const name = "016_locations_directory_seed.sql"
	candidates := []string{
		filepath.Join("migrations", "locations", name),
		filepath.Join("..", "internal", "database", "migrations", "locations", name),
		filepath.Join("..", "..", "internal", "database", "migrations", "locations", name),
	}
	for _, c := range candidates {
		if info, err := os.Stat(c); err == nil && !info.IsDir() {
			return c
		}
	}
	t.Skipf("%s not present in this checkout; skipping location-directory assertions", name)
	return ""
}

var seedRowPattern = regexp.MustCompile(`(?m)^\(\d+,`)

// TestLocationSeedMigrationContent validates the generated data migration that
// replaced the removed ET.jsonl seed artifact: authoritative counts, alias
// coverage, idempotent upserts, and hierarchy reconciliation statements.
func TestLocationSeedMigrationContent(t *testing.T) {
	path := locateLocationSeedMigration(t)
	content, err := os.ReadFile(path)
	if err != nil {
		t.Fatalf("read location seed migration: %v", err)
	}
	text := string(content)

	if strings.Contains(text, "\\n") {
		t.Fatal("migration contains literal escape sequences; SQL must use real newlines")
	}

	header := regexp.MustCompile(`TOTAL_NODES=(\d+) TOWNS=(\d+) COORDS=(\d+) PRINCIPALS=(\d+)`).FindStringSubmatch(text)
	if header == nil {
		t.Fatal("migration header metrics line missing")
	}

	rows := seedRowPattern.FindAllString(text, -1)
	if len(rows) == 0 {
		t.Fatal("migration contains no value rows")
	}
	if got, want := len(rows), atoi(t, header[1]); got != want {
		t.Fatalf("value rows %d must equal header TOTAL_NODES %d", got, want)
	}
	if atoi(t, header[2]) < 1100 {
		t.Fatalf("expected ≥1100 town nodes in the migration header, got %s", header[2])
	}
	if atoi(t, header[3]) < 400 {
		t.Fatalf("expected ≥400 coordinated nodes in the migration header, got %s", header[3])
	}
	if atoi(t, header[4]) < 300 {
		t.Fatalf("expected ≥300 principal flags in the migration header, got %s", header[4])
	}

	for _, required := range []string{
		"ON CONFLICT (id) DO UPDATE SET",
		"WITH RECURSIVE depths AS (",
		"SET level = d.lvl,",
		"SET is_leaf = NOT EXISTS (",
		"'addissabeba'",
		"'finfinnee'",
		"'አዲስ አበባ'",
		"'ፍንፍኔ'",
		"'Oromiyaa'",
		"'estimated_town_center'",
		"'verified'",
	} {
		if !strings.Contains(text, required) {
			t.Fatalf("migration missing required fragment %q", required)
		}
	}

	// Addis Ababa's canonical row must carry the alias block itself.
	addisID := regexp.MustCompile(`\((\d+),\d+,'region','Addis Ababa'`).FindStringSubmatch(text)
	if addisID == nil {
		t.Fatal("Addis Ababa region row not found in migration")
	}
	addisLine := regexp.MustCompile(`(?m)^\(` + addisID[1] + `,.*$`).FindString(text)
	if addisLine == "" {
		t.Fatalf("row line for Addis Ababa id %s not found", addisID[1])
	}
	for _, probe := range []string{"'addissabeba'", "'finfinnee'", "'ፍንፍኔ'", "'Oromiyaa'"} {
		if probe != "'Oromiyaa'" && !strings.Contains(addisLine, probe) {
			t.Fatalf("Addis Ababa row missing alias %s", probe)
		}
	}

	t.Logf("location seed migration: %s value rows, towns=%s coords=%s principals=%s",
		header[1], header[2], header[3], header[4])
}

// TestLocationSeedMigrationLanguages pins the multilingual contract of the
// location directory: every region row carries its verified Amharic name, the
// three-script Addis Ababa names and Oromo region name are present, zone rows
// carry verified multilingual names, town rows carry transliterated am/om/ti
// (not empty), and alias arrays carry local-script variants for search.
func TestLocationSeedMigrationLanguages(t *testing.T) {
	path := locateLocationSeedMigration(t)
	content, err := os.ReadFile(path)
	if err != nil {
		t.Fatalf("read location seed migration: %v", err)
	}
	text := string(content)

	// Region multilingual names (am/om/ti for all 14 — all three non-empty).
	for _, fragment := range []string{
		"'Addis Ababa','አዲስ አበባ','Finfinnee','ኣዲስ ኣበባ'",
		"'Oromia','ኦሮሚያ','Oromiyaa'",
		"'Tigray','ትግራይ','Tigiraayi','ትግራይ'",
		"'Amhara','አማራ'",
		"'Afar','አፋር'",
		"'Somali','ሶማሌ'",
		"'Benishangul-Gumuz','ቤንሻንጉል ጉሙዝ'",
		"'Gambela','ጋምቤላ'",
		"'Harari','ሐረሪ'",
		"'Sidama','ሲዳማ'",
		"'Dire Dawa','ድሬ ዳዋ'",
		"'Central Ethiopia','መካከለኛ ኢትዮጵያ'",
		"'South Ethiopia','ደቡብ ኢትዮጵያ'",
		"'South West Ethiopia','የደቡብ ምዕራብ ኢትዮጵያ'",
		"'Ethiopia','ኢትዮጵያ','Itoophiyaa'",
	} {
		if !strings.Contains(text, fragment) {
			t.Fatalf("migration missing verified multilingual name fragment %q", fragment)
		}
	}

	// Zone multilingual names: spot-check a selection across different regions.
	for _, fragment := range []string{
		"'West Wellega','ምዕራብ ወለጋ','Wallagga Lixaa'",
		"'East Wellega','ምስራቅ ወለጋ','Wallagga Bahaa'",
		"'Jimma','ጅማ','Jimmaa'",
		"'Afder','አፍደር','Afdaar'",
		"'Agnewak','አኝዋ','Anyiwaa'",
		"'Wolayita','ወላይታ','Walayttaa'",
	} {
		if !strings.Contains(text, fragment) {
			t.Fatalf("migration missing zone multilingual fragment %q", fragment)
		}
	}

	// Row-count contract per node type, straight from the value tuples.
	regionRows := strings.Count(text, ",'region',")
	zoneRows := strings.Count(text, ",'zone',")
	townRows := strings.Count(text, ",'town',")
	if regionRows != 14 {
		t.Fatalf("expected 14 region rows, counted %d", regionRows)
	}
	if zoneRows != 104 {
		t.Fatalf("expected 104 zone rows, counted %d", zoneRows)
	}
	if townRows < 1100 {
		t.Fatalf("expected ≥1100 town rows, counted %d", townRows)
	}

	// Local-script alias variants must ride on canonical rows so Amharic,
	// Oromo, and Tigrinya misspellings resolve through alias search.
	for _, alias := range []string{"'አዲስ አበባ'", "'ፍንፍኔ'", "'ኣዲስ ኣበባ'", "'አድዋ'", "'አክሱም'", "'ጎንደር'", "'ድሬ ዳዋ'", "'ሐዋሳ'", "'ጅጅጋ'"} {
		if !strings.Contains(text, alias) {
			t.Fatalf("migration missing local-script alias %s", alias)
		}
	}

	// Town rows now carry transliterated am/om/ti — none should have three
	// consecutive empty-string literals for all three language columns.
	emptyTownRow := regexp.MustCompile(`(?m)^\(\d+,\d+,'town','[^']+','','',''`).FindString(text)
	if emptyTownRow != "" {
		t.Fatalf("town rows must carry non-empty am/om/ti transliterations; found empty row: %s", emptyTownRow)
	}

	// Every town row must have a non-empty Amharic column (3rd string field
	// after location_type). Spot-check the name_am column is non-blank.
	townAmEmptyRe := regexp.MustCompile(`(?m)^\(\d+,\d+,'town','[^']+',''`)
	if m := townAmEmptyRe.FindString(text); m != "" {
		t.Fatalf("found town row with empty name_am: %s", m)
	}
}

func atoi(t *testing.T, s string) int {
	t.Helper()
	n := 0
	for _, ch := range strings.TrimSpace(s) {
		if ch < '0' || ch > '9' {
			t.Fatalf("non-numeric count %q", s)
		}
		n = n*10 + int(ch-'0')
	}
	return n
}

// TestCategoriesDatasetPresenceOptIn verifies the optional classification
// dataset detection used by VerifyOrSeed's category branch.
func TestCategoriesDatasetPresenceOptIn(t *testing.T) {
	dir := t.TempDir()
	if categoriesDatasetPresent(dir) {
		t.Fatal("empty temp dir must not report a category dataset")
	}
	catDir := filepath.Join(dir, "categories", "classification-systems")
	if err := os.MkdirAll(catDir, 0o755); err != nil {
		t.Fatal(err)
	}
	if !categoriesDatasetPresent(dir) {
		t.Fatal("classification-systems dir present must report a category dataset")
	}
}
