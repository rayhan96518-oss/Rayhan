-- ============================================================================
-- OPTIONAL SAMPLE / DEMO DATA FOR LOCAL TESTING ONLY
-- ============================================================================
-- Every record inserted here has is_sample = true so it is clearly identified
-- as sample data and never confused with verified production property listings.
-- Remove sample rows before launching live marketing campaigns:
--   DELETE FROM public.flats WHERE is_sample = true;
--   DELETE FROM public.projects WHERE is_sample = true;
-- ============================================================================

WITH p1 AS (
  INSERT INTO public.projects (
    slug, name_bn, name_en, developer_name, location_bn, location_en,
    full_address, description_bn, description_en, total_floors, total_units,
    completion_status, handover_date, facilities, nearby_locations,
    cover_image_url, google_maps_url, contact_phone, is_published, is_featured, is_sample
  ) VALUES (
    'gulshan-lakeview-residences-sample',
    'গুলশান লেকভিউ রেসিডেন্সেস (নমুনা)',
    'Gulshan Lakeview Residences (Sample)',
    'Navana Heritage Builders',
    'গুলশান ২, ঢাকা',
    'Gulshan 2, Dhaka',
    'Plot 18, Road 71, Gulshan 2, Dhaka 1212',
    'নমুনা তালিকা: গুলশান ২-এর প্রাইম লোকেশনে আধুনিক স্থাপত্যশৈলী ও প্রশস্ত লিভিং স্পেস সমৃদ্ধ প্রিমিয়াম আবাসিক প্রকল্প।',
    'Sample Listing: Contemporary residential tower in Gulshan 2 featuring travertine stone facades, full-height glazing, and landscaped terraces.',
    14, 28, 'ready', 'Ready to Move',
    '["24/7 Security & CCTV", "Double-Height Reception", "Rooftop Garden", "Basement Parking", "Full Backup Generator", "Community Lounge"]'::jsonb,
    '["Gulshan Lake Park (3 min)", "United Hospital (5 min)", "Gulshan 2 Circle (4 min)", "International Schools (6 min)"]'::jsonb,
    '/src/assets/images/project_gulshan_tower_1796826101147.jpg',
    'https://maps.google.com/?q=Gulshan+2,Dhaka',
    '+880 1700-000000',
    true, true, true
  )
  ON CONFLICT (slug) DO UPDATE SET name_en = EXCLUDED.name_en
  RETURNING id
),
p2 AS (
  INSERT INTO public.projects (
    slug, name_bn, name_en, developer_name, location_bn, location_en,
    full_address, description_bn, description_en, total_floors, total_units,
    completion_status, handover_date, facilities, nearby_locations,
    cover_image_url, google_maps_url, contact_phone, is_published, is_featured, is_sample
  ) VALUES (
    'dhanmondi-arbor-suites-sample',
    'ধানমন্ডি আরবর স্যুইটস (নমুনা)',
    'Dhanmondi Arbor Suites (Sample)',
    'Shanta Crest Developments',
    'ধানমন্ডি ৯/এ, ঢাকা',
    'Dhanmondi 9/A, Dhaka',
    'House 42, Road 9/A, Dhanmondi, Dhaka 1209',
    'নমুনা তালিকা: ধানমন্ডির শান্ত পরিবেশে সবুজ টেরেস ও আধুনিক সুযোগ-সুবিধা সমৃদ্ধ বুটিক আবাসিক ভবন।',
    'Sample Listing: Boutique 10-story condominium on a quiet tree-lined lane in Dhanmondi with planted balconies and sunlit interiors.',
    10, 20, 'ongoing', 'December 2027',
    '["High-Speed Lift", "Solar Backup", "Gymnasium", "Prayer Hall", "Intercom & Access Control"]'::jsonb,
    '["Dhanmondi Lake (4 min)", "Labaid Hospital (5 min)", "Satmasjid Road (2 min)"]'::jsonb,
    '/src/assets/images/project_dhanmondi_suites_1796826101010.jpg',
    'https://maps.google.com/?q=Dhanmondi,Dhaka',
    '+880 1700-000000',
    true, true, true
  )
  ON CONFLICT (slug) DO UPDATE SET name_en = EXCLUDED.name_en
  RETURNING id
)
INSERT INTO public.flats (
  project_id, slug, title_bn, title_en, flat_number, floor_number,
  size_sqft, bedrooms, bathrooms, balconies, facing_direction, parking_available,
  price, price_per_sqft, description_bn, description_en, amenities, nearby_locations,
  availability_status, is_published, is_featured, is_special_offer, offer_price,
  floor_plan_url, cover_image_url, is_sample
)
SELECT
  p1.id, 'gulshan-lakeview-b6-2450-sqft-sample',
  'গুলশান ২-এ ২৪৫০ বর্গফুটের লাক্সারি ফ্ল্যাট (নমুনা)',
  '2,450 Sq Ft Luxury South-Facing Flat in Gulshan 2 (Sample)',
  '6B', 6, 2450, 4, 4, 3, 'South', true,
  53900000, 22000,
  'নমুনা তালিকা: দক্ষিণমুখী প্রশস্ত অ্যাপার্টমেন্ট, মার্বেল ফ্লোরিং, মডার্ন কিচেন ও ২টি কার পার্কিং সহ।',
  'Sample Listing: Sunlit 4-bedroom south-facing residence with imported marble flooring, walnut paneling, servant quarters, and reserved parking.',
  '["2 Reserved Parking", "Servant Room & Bath", "Imported Sanitaryware", "Gas & Titas Connection", "Fire Detection System"]'::jsonb,
  '["Gulshan Lake Park", "Gulshan Avenue", "Diplomatic Zone"]'::jsonb,
  'available', true, true, true, 51500000,
  '/src/assets/images/flat_floor_plan_1796826101859.jpg',
  '/src/assets/images/flat_living_interior_1796826101357.jpg',
  true
FROM p1
ON CONFLICT (slug) DO NOTHING;
