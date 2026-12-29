package database

import (
	"context"
	"log"

	"github.com/jackc/pgx/v5/pgxpool"
)

// SeedDemoBanners inserts 20 showcase banner images if the table is empty.
// Each image is from Unsplash (public, no attribution required for dev).
// 10 scenarios × 2 sides (seller/buyer perspective).
// Admin can replace or add banners via the admin UI at any time.
func SeedDemoBanners(ctx context.Context, pool *pgxpool.Pool) error {
	var count int
	if err := pool.QueryRow(ctx, `SELECT count(*) FROM hero_banners WHERE is_active=true`).Scan(&count); err != nil {
		return err
	}
	if count >= 10 {
		log.Printf("[HUNTIQ DB] ✓ Banners: %d active banners already exist — skipping demo seed.", count)
		return nil
	}

	// 10 paired scenarios — each has a seller/lister side and a buyer/finder side.
	// banner_type = 'seller' shows in the left panel, 'buyer' in the right panel.
	// sort_order pairs them: same sort_order = same scenario step.
	type bannerRow struct {
		bannerType    string
		mediaURL      string
		title         string
		subtitle      string
		promotionText string
		sortOrder     int
	}

	rows := []bannerRow{
		// 1. Electronics / phones
		{
			bannerType:    "seller",
			mediaURL:      "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&q=80",
			title:         "Sell your electronics",
			subtitle:      "Phones, laptops, tablets — list in 2 minutes",
			promotionText: "0% fee first week",
			sortOrder:     1,
		},
		{
			bannerType: "buyer",
			mediaURL:   "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=800&q=80",
			title:      "Find phones & gadgets near you",
			subtitle:   "Browse verified listings in your city",
			sortOrder:  1,
		},

		// 2. Vehicles / cars
		{
			bannerType:    "seller",
			mediaURL:      "https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?w=800&q=80",
			title:         "List your vehicle",
			subtitle:      "Cars, motorbikes, trucks — reach buyers fast",
			promotionText: "Top placement included",
			sortOrder:     2,
		},
		{
			bannerType: "buyer",
			mediaURL:   "https://images.unsplash.com/photo-1517524285303-d6fc683dddf8?w=800&q=80",
			title:      "Buy or rent a vehicle",
			subtitle:   "Filter by city, price, and type",
			sortOrder:  2,
		},

		// 3. Property rental — landlord / tenant
		{
			bannerType:    "seller",
			mediaURL:      "https://images.unsplash.com/photo-1560184897-ae75f418493e?w=800&q=80",
			title:         "Rent out your property",
			subtitle:      "Apartments, villas, commercial spaces",
			promotionText: "Free first month",
			sortOrder:     3,
		},
		{
			bannerType: "buyer",
			mediaURL:   "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=800&q=80",
			title:      "Find your next home",
			subtitle:   "Rent in Bole, Kirkos, CMC & more",
			sortOrder:  3,
		},

		// 4. Jobs / employment — employer / job seeker
		{
			bannerType:    "seller",
			mediaURL:      "https://images.unsplash.com/photo-1521737711867-e3b97375f902?w=800&q=80",
			title:         "Post a job vacancy",
			subtitle:      "Reach thousands of skilled candidates",
			promotionText: "Post free today",
			sortOrder:     4,
		},
		{
			bannerType: "buyer",
			mediaURL:   "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800&q=80",
			title:      "Find work near you",
			subtitle:   "Full-time, part-time, freelance jobs",
			sortOrder:  4,
		},

		// 5. Furniture / home goods
		{
			bannerType:    "seller",
			mediaURL:      "https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=800&q=80",
			title:         "Sell your furniture",
			subtitle:      "Sofas, beds, tables — fast pickup",
			promotionText: "Gold sellers get top search",
			sortOrder:     5,
		},
		{
			bannerType: "buyer",
			mediaURL:   "https://images.unsplash.com/photo-1524758631624-e2822e304c36?w=800&q=80",
			title:      "Furnish your home",
			subtitle:   "Quality second-hand, priced to move",
			sortOrder:  5,
		},

		// 6. Services / repairs — provider / customer
		{
			bannerType:    "seller",
			mediaURL:      "https://images.unsplash.com/photo-1504328345606-18bbc8c9d7d1?w=800&q=80",
			title:         "Offer your services",
			subtitle:      "Plumbing, electric, cleaning & more",
			promotionText: "Verified providers earn more",
			sortOrder:     6,
		},
		{
			bannerType: "buyer",
			mediaURL:   "https://images.unsplash.com/photo-1581578731548-c64695cc6952?w=800&q=80",
			title:      "Hire trusted professionals",
			subtitle:   "Reviewed & rated in your area",
			sortOrder:  6,
		},

		// 7. Clothing / fashion
		{
			bannerType:    "seller",
			mediaURL:      "https://images.unsplash.com/photo-1483985988355-763728e1935b?w=800&q=80",
			title:         "Sell fashion & clothing",
			subtitle:      "List new or used — no commission first week",
			promotionText: "Free listing",
			sortOrder:     7,
		},
		{
			bannerType: "buyer",
			mediaURL:   "https://images.unsplash.com/photo-1445205170230-053b83016050?w=800&q=80",
			title:      "Shop local fashion",
			subtitle:   "Clothes, shoes, accessories near you",
			sortOrder:  7,
		},

		// 8. Food / groceries / agriculture
		{
			bannerType:    "seller",
			mediaURL:      "https://images.unsplash.com/photo-1543362906-acfc16c67564?w=800&q=80",
			title:         "Sell fresh produce",
			subtitle:      "Farmers & vendors — reach buyers daily",
			promotionText: "Zero startup fee",
			sortOrder:     8,
		},
		{
			bannerType: "buyer",
			mediaURL:   "https://images.unsplash.com/photo-1573246123716-6b1782bfc499?w=800&q=80",
			title:      "Buy fresh & local",
			subtitle:   "Directly from farmers in your region",
			sortOrder:  8,
		},

		// 9. Tools / equipment — B2B
		{
			bannerType:    "seller",
			mediaURL:      "https://images.unsplash.com/photo-1504148455328-c376907d081c?w=800&q=80",
			title:         "Sell tools & equipment",
			subtitle:      "Industrial, construction, hand tools",
			promotionText: "Gold tier — lower fees",
			sortOrder:     9,
		},
		{
			bannerType: "buyer",
			mediaURL:   "https://images.unsplash.com/photo-1572981779307-38b8cabb2407?w=800&q=80",
			title:      "Rent or buy equipment",
			subtitle:   "Save on tools — buy used, buy smart",
			sortOrder:  9,
		},

		// 10. Property for sale — developer / investor
		{
			bannerType:    "seller",
			mediaURL:      "https://images.unsplash.com/photo-1486325212027-8081e485255e?w=800&q=80",
			title:         "Sell your property",
			subtitle:      "Land, houses, commercial — nationwide reach",
			promotionText: "Premium placement",
			sortOrder:     10,
		},
		{
			bannerType: "buyer",
			mediaURL:   "https://images.unsplash.com/photo-1570129477492-45c003edd2be?w=800&q=80",
			title:      "Invest in property",
			subtitle:   "Find land & houses across Ethiopia",
			sortOrder:  10,
		},
	}

	inserted := 0
	for _, r := range rows {
		_, err := pool.Exec(ctx,
			`INSERT INTO hero_banners (banner_type, media_type, media_url, title, subtitle, promotion_text, is_active, sort_order)
			 VALUES ($1, 'image', $2, $3, $4, $5, true, $6)
			 ON CONFLICT DO NOTHING`,
			r.bannerType, r.mediaURL, r.title, r.subtitle, r.promotionText, r.sortOrder,
		)
		if err != nil {
			log.Printf("[HUNTIQ DB] Warning: could not insert banner row (type=%s sort=%d): %v", r.bannerType, r.sortOrder, err)
			continue
		}
		inserted++
	}

	log.Printf("[HUNTIQ DB] ✓ Demo banners seeded: %d rows inserted.", inserted)
	return nil
}
