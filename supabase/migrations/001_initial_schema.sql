-- ============================================================================
-- DREAM PROPERTIES BD - SUPABASE POSTGRESQL INITIAL MIGRATION
-- ============================================================================
-- Run this migration in the Supabase SQL Editor or via Supabase CLI (`supabase db push`).
-- It creates all tables, constraints, indexes, triggers, Row Level Security (RLS)
-- policies, role escalation guards, and storage bucket policies.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. UTILITY TRIGGER FUNCTION: updated_at
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. ADMIN PROFILES (Strict 2-Role RBAC: super_admin, normal_admin)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) >= 2),
  role TEXT NOT NULL CHECK (role IN ('super_admin', 'normal_admin')),
  is_active BOOLEAN NOT NULL DEFAULT true,
  mfa_required BOOLEAN NOT NULL DEFAULT true,
  invited_by UUID REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_profiles_role ON public.admin_profiles(role);
CREATE INDEX IF NOT EXISTS idx_admin_profiles_active ON public.admin_profiles(is_active);

DROP TRIGGER IF EXISTS trg_admin_profiles_updated_at ON public.admin_profiles;
CREATE TRIGGER trg_admin_profiles_updated_at
  BEFORE UPDATE ON public.admin_profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. SITE SETTINGS (Single-row configuration table)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.site_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  company_name_bn TEXT NOT NULL DEFAULT 'ড্রিম প্রপার্টিজ বিডি',
  company_name_en TEXT NOT NULL DEFAULT 'Dream Properties BD',
  company_logo_url TEXT DEFAULT '',
  tagline_bn TEXT NOT NULL DEFAULT 'ঢাকা ও বাংলাদেশের বিশ্বস্ত রিয়েল এস্টেট মার্কেটিং ও ফ্ল্যাট বিক্রয় পার্টনার',
  tagline_en TEXT NOT NULL DEFAULT 'Trusted Real Estate Marketing & Apartment Sales Partner in Bangladesh',
  hero_title_bn TEXT NOT NULL DEFAULT 'আপনার স্বপ্নের ঠিকানা খুঁজুন বিশ্বস্ততার সাথে',
  hero_title_en TEXT NOT NULL DEFAULT 'Find Your Ideal Residence With Confidence',
  hero_subtitle_bn TEXT NOT NULL DEFAULT 'আমরা দেশের শীর্ষস্থানীয় ডেভেলপার ও ভবন মালিকদের যাচাইকৃত ফ্ল্যাট ও অ্যাপার্টমেন্ট আপনার কাছে পৌঁছে দিই।',
  hero_subtitle_en TEXT NOT NULL DEFAULT 'We market and connect discerning buyers with verified apartments from reputable property developers and building owners across Bangladesh.',
  hero_image_url TEXT DEFAULT '',
  phone TEXT NOT NULL DEFAULT '+880 1700-000000',
  whatsapp_number TEXT NOT NULL DEFAULT '8801700000000',
  email TEXT NOT NULL DEFAULT 'info@dreampropertiesbd.com',
  office_address_bn TEXT NOT NULL DEFAULT 'বাড়ি ২৪, রোড ১১, বনানী, ঢাকা ১২১৩, বাংলাদেশ',
  office_address_en TEXT NOT NULL DEFAULT 'House 24, Road 11, Banani, Dhaka 1213, Bangladesh',
  google_maps_url TEXT DEFAULT 'https://maps.google.com/?q=Banani,Dhaka',
  facebook_url TEXT DEFAULT '',
  youtube_url TEXT DEFAULT '',
  instagram_url TEXT DEFAULT '',
  linkedin_url TEXT DEFAULT '',
  default_language TEXT NOT NULL DEFAULT 'bn' CHECK (default_language IN ('bn', 'en')),
  seo_title_bn TEXT NOT NULL DEFAULT 'ড্রিম প্রপার্টিজ বিডি | বাংলাদেশের প্রিমিয়াম ফ্ল্যাট ও প্রজেক্ট লিস্টিং',
  seo_title_en TEXT NOT NULL DEFAULT 'Dream Properties BD – Premium Apartments & Flats in Bangladesh',
  seo_description_bn TEXT NOT NULL DEFAULT 'ঢাকা ও বাংলাদেশের সেরা আবাসিক এলাকায় রেডি ও চলমান ফ্ল্যাট খুঁজুন ড্রিম প্রপার্টিজ বিডির মাধ্যমে।',
  seo_description_en TEXT NOT NULL DEFAULT 'Discover verified luxury flats and residential projects across Dhaka, Chattogram, and Bangladesh with Dream Properties BD.',
  footer_text_bn TEXT NOT NULL DEFAULT 'ড্রিম প্রপার্টিজ বিডি কোনো ভবন নির্মাণকারী প্রতিষ্ঠান নয়; আমরা বিশ্বস্ত ডেভেলপার ও মালিকদের অ্যাপার্টমেন্ট বিপণন ও বিক্রয়ে সহায়তা করি।',
  footer_text_en TEXT NOT NULL DEFAULT 'Dream Properties BD does not construct buildings; we market and facilitate sales of verified apartments developed by trusted property developers and owners.',
  enforce_mfa BOOLEAN NOT NULL DEFAULT true,
  session_timeout_minutes INTEGER NOT NULL DEFAULT 120 CHECK (session_timeout_minutes BETWEEN 15 AND 1440),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_site_settings_updated_at ON public.site_settings;
CREATE TRIGGER trg_site_settings_updated_at
  BEFORE UPDATE ON public.site_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

INSERT INTO public.site_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 4. PROJECTS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name_bn TEXT NOT NULL CHECK (char_length(trim(name_bn)) >= 2),
  name_en TEXT NOT NULL CHECK (char_length(trim(name_en)) >= 2),
  developer_name TEXT NOT NULL CHECK (char_length(trim(developer_name)) >= 2),
  location_bn TEXT NOT NULL,
  location_en TEXT NOT NULL,
  full_address TEXT NOT NULL,
  description_bn TEXT NOT NULL DEFAULT '',
  description_en TEXT NOT NULL DEFAULT '',
  total_floors INTEGER NOT NULL CHECK (total_floors > 0 AND total_floors <= 150),
  total_units INTEGER NOT NULL CHECK (total_units > 0 AND total_units <= 2000),
  completion_status TEXT NOT NULL DEFAULT 'ongoing' CHECK (completion_status IN ('ongoing', 'ready', 'upcoming')),
  handover_date TEXT DEFAULT '',
  facilities JSONB NOT NULL DEFAULT '[]'::jsonb,
  nearby_locations JSONB NOT NULL DEFAULT '[]'::jsonb,
  cover_image_url TEXT DEFAULT '',
  google_maps_url TEXT DEFAULT '',
  contact_phone TEXT DEFAULT '',
  is_published BOOLEAN NOT NULL DEFAULT false,
  is_featured BOOLEAN NOT NULL DEFAULT false,
  is_sample BOOLEAN NOT NULL DEFAULT false,
  created_by UUID REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_projects_slug ON public.projects(slug);
CREATE INDEX IF NOT EXISTS idx_projects_published ON public.projects(is_published);
CREATE INDEX IF NOT EXISTS idx_projects_location_en ON public.projects(location_en);
CREATE INDEX IF NOT EXISTS idx_projects_status ON public.projects(completion_status);

DROP TRIGGER IF EXISTS trg_projects_updated_at ON public.projects;
CREATE TRIGGER trg_projects_updated_at
  BEFORE UPDATE ON public.projects
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. PROJECT PHOTOS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.project_photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  storage_path TEXT DEFAULT '',
  category TEXT NOT NULL DEFAULT 'exterior' CHECK (category IN ('exterior', 'lobby', 'amenities', 'view', 'other')),
  caption_bn TEXT DEFAULT '',
  caption_en TEXT DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_cover BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_project_photos_project_id ON public.project_photos(project_id, sort_order);

DROP TRIGGER IF EXISTS trg_project_photos_updated_at ON public.project_photos;
CREATE TRIGGER trg_project_photos_updated_at
  BEFORE UPDATE ON public.project_photos
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 6. FLATS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.flats (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  slug TEXT NOT NULL UNIQUE,
  title_bn TEXT NOT NULL CHECK (char_length(trim(title_bn)) >= 2),
  title_en TEXT NOT NULL CHECK (char_length(trim(title_en)) >= 2),
  flat_number TEXT NOT NULL,
  floor_number INTEGER NOT NULL CHECK (floor_number >= 0 AND floor_number <= 150),
  size_sqft INTEGER NOT NULL CHECK (size_sqft > 0 AND size_sqft <= 50000),
  bedrooms INTEGER NOT NULL CHECK (bedrooms >= 0 AND bedrooms <= 20),
  bathrooms INTEGER NOT NULL CHECK (bathrooms >= 0 AND bathrooms <= 20),
  balconies INTEGER NOT NULL DEFAULT 0 CHECK (balconies >= 0 AND balconies <= 20),
  facing_direction TEXT NOT NULL DEFAULT 'South' CHECK (
    facing_direction IN ('North', 'South', 'East', 'West', 'North-East', 'North-West', 'South-East', 'South-West')
  ),
  parking_available BOOLEAN NOT NULL DEFAULT true,
  price BIGINT NOT NULL CHECK (price > 0),
  price_per_sqft INTEGER NOT NULL CHECK (price_per_sqft > 0),
  price_per_sqft_overridden BOOLEAN NOT NULL DEFAULT false,
  description_bn TEXT NOT NULL DEFAULT '',
  description_en TEXT NOT NULL DEFAULT '',
  amenities JSONB NOT NULL DEFAULT '[]'::jsonb,
  nearby_locations JSONB NOT NULL DEFAULT '[]'::jsonb,
  availability_status TEXT NOT NULL DEFAULT 'available' CHECK (availability_status IN ('available', 'hold', 'sold')),
  is_published BOOLEAN NOT NULL DEFAULT false,
  is_featured BOOLEAN NOT NULL DEFAULT false,
  is_special_offer BOOLEAN NOT NULL DEFAULT false,
  offer_price BIGINT CHECK (offer_price IS NULL OR offer_price > 0),
  offer_start_date DATE,
  offer_end_date DATE,
  floor_plan_url TEXT DEFAULT '',
  cover_image_url TEXT DEFAULT '',
  is_sample BOOLEAN NOT NULL DEFAULT false,
  created_by UUID REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(project_id, flat_number),
  CONSTRAINT chk_offer_dates CHECK (offer_end_date IS NULL OR offer_start_date IS NULL OR offer_end_date >= offer_start_date)
);

CREATE INDEX IF NOT EXISTS idx_flats_slug ON public.flats(slug);
CREATE INDEX IF NOT EXISTS idx_flats_project_id ON public.flats(project_id);
CREATE INDEX IF NOT EXISTS idx_flats_published_status ON public.flats(is_published, availability_status);
CREATE INDEX IF NOT EXISTS idx_flats_price ON public.flats(price);
CREATE INDEX IF NOT EXISTS idx_flats_size ON public.flats(size_sqft);
CREATE INDEX IF NOT EXISTS idx_flats_beds ON public.flats(bedrooms);

DROP TRIGGER IF EXISTS trg_flats_updated_at ON public.flats;
CREATE TRIGGER trg_flats_updated_at
  BEFORE UPDATE ON public.flats
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 7. FLAT PHOTOS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.flat_photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  flat_id UUID NOT NULL REFERENCES public.flats(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  storage_path TEXT DEFAULT '',
  category TEXT NOT NULL DEFAULT 'interior' CHECK (
    category IN ('interior', 'exterior', 'living_room', 'bedroom', 'kitchen', 'bathroom', 'balcony', 'floor_plan', 'other')
  ),
  caption_bn TEXT DEFAULT '',
  caption_en TEXT DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_cover BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_flat_photos_flat_id ON public.flat_photos(flat_id, sort_order);

DROP TRIGGER IF EXISTS trg_flat_photos_updated_at ON public.flat_photos;
CREATE TRIGGER trg_flat_photos_updated_at
  BEFORE UPDATE ON public.flat_photos
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 8. BANNERS & ADVERTISEMENTS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.banners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title_bn TEXT NOT NULL,
  title_en TEXT NOT NULL,
  description_bn TEXT DEFAULT '',
  description_en TEXT DEFAULT '',
  image_url TEXT NOT NULL,
  storage_path TEXT DEFAULT '',
  target_url TEXT DEFAULT '',
  placement TEXT NOT NULL CHECK (
    placement IN ('hero_banner', 'homepage_middle', 'project_listing', 'flat_listing', 'flat_details', 'sidebar_ad', 'footer_ad')
  ),
  start_date TIMESTAMPTZ,
  end_date TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_by UUID REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_banner_dates CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date)
);

CREATE INDEX IF NOT EXISTS idx_banners_placement_active ON public.banners(placement, is_active);

DROP TRIGGER IF EXISTS trg_banners_updated_at ON public.banners;
CREATE TRIGGER trg_banners_updated_at
  BEFORE UPDATE ON public.banners
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 9. ENQUIRIES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.enquiries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_name TEXT NOT NULL CHECK (char_length(trim(customer_name)) >= 2),
  phone TEXT NOT NULL CHECK (char_length(trim(phone)) >= 6),
  email TEXT DEFAULT '',
  project_id UUID REFERENCES public.projects(id) ON DELETE SET NULL,
  flat_id UUID REFERENCES public.flats(id) ON DELETE SET NULL,
  message TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'visit_scheduled', 'negotiating', 'closed', 'archived')),
  internal_notes TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'website',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_enquiries_created_at ON public.enquiries(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_enquiries_status ON public.enquiries(status);
CREATE INDEX IF NOT EXISTS idx_enquiries_project_id ON public.enquiries(project_id);

DROP TRIGGER IF EXISTS trg_enquiries_updated_at ON public.enquiries;
CREATE TRIGGER trg_enquiries_updated_at
  BEFORE UPDATE ON public.enquiries
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 10. ACTIVITY LOGS (Immutable audit trail)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  actor_email TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT DEFAULT '',
  summary TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  ip_address TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_activity_logs_created_at ON public.activity_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_logs_actor ON public.activity_logs(actor_id);

-- ----------------------------------------------------------------------------
-- 11. SECURITY HELPER FUNCTIONS (SECURITY DEFINER)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_active_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_profiles
    WHERE id = auth.uid()
      AND is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_profiles
    WHERE id = auth.uid()
      AND is_active = true
      AND role = 'super_admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.mfa_satisfied()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT (
    COALESCE((SELECT enforce_mfa FROM public.site_settings WHERE id = 1), true) = false
    OR (auth.jwt() ->> 'aal') = 'aal2'
  );
$$;

-- Prevent role self-escalation and protect the last active super_admin
CREATE OR REPLACE FUNCTION public.guard_admin_profile_changes()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  remaining_super_admins INTEGER;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    -- Never allow non-super-admins or self-updates to change role or is_active
    IF (NEW.role IS DISTINCT FROM OLD.role OR NEW.is_active IS DISTINCT FROM OLD.is_active) THEN
      IF auth.uid() IS NOT NULL AND NOT public.is_super_admin() THEN
        RAISE EXCEPTION 'Unauthorized role or activation modification';
      END IF;
      IF auth.uid() = OLD.id THEN
        RAISE EXCEPTION 'Administrators cannot modify their own role or active status';
      END IF;
    END IF;

    -- Prevent deactivating or demoting the last active super_admin
    IF OLD.role = 'super_admin' AND OLD.is_active = true AND (NEW.role <> 'super_admin' OR NEW.is_active = false) THEN
      SELECT COUNT(*) INTO remaining_super_admins
      FROM public.admin_profiles
      WHERE role = 'super_admin' AND is_active = true AND id <> OLD.id;

      IF remaining_super_admins = 0 THEN
        RAISE EXCEPTION 'Cannot remove or deactivate the last active Super Admin';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_admin_profiles ON public.admin_profiles;
CREATE TRIGGER trg_guard_admin_profiles
  BEFORE UPDATE ON public.admin_profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_admin_profile_changes();

-- ----------------------------------------------------------------------------
-- 12. ENABLE ROW LEVEL SECURITY (RLS) & POLICIES
-- ----------------------------------------------------------------------------
ALTER TABLE public.admin_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.flats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.flat_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.banners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

-- ADMIN PROFILES
CREATE POLICY "admin_profiles_select_own_or_super"
  ON public.admin_profiles FOR SELECT
  USING (auth.uid() = id OR public.is_super_admin());

CREATE POLICY "admin_profiles_insert_super_only"
  ON public.admin_profiles FOR INSERT
  WITH CHECK (public.is_super_admin() AND public.mfa_satisfied());

CREATE POLICY "admin_profiles_update_super_only"
  ON public.admin_profiles FOR UPDATE
  USING (public.is_super_admin() AND public.mfa_satisfied())
  WITH CHECK (public.is_super_admin() AND public.mfa_satisfied());

-- SITE SETTINGS
CREATE POLICY "site_settings_public_read"
  ON public.site_settings FOR SELECT
  USING (true);

CREATE POLICY "site_settings_super_update"
  ON public.site_settings FOR UPDATE
  USING (public.is_super_admin() AND public.mfa_satisfied())
  WITH CHECK (public.is_super_admin() AND public.mfa_satisfied());

-- PROJECTS
CREATE POLICY "projects_public_read_published"
  ON public.projects FOR SELECT
  USING (is_published = true OR public.is_active_admin());

CREATE POLICY "projects_admin_insert"
  ON public.projects FOR INSERT
  WITH CHECK (public.is_active_admin());

CREATE POLICY "projects_admin_update"
  ON public.projects FOR UPDATE
  USING (public.is_active_admin())
  WITH CHECK (public.is_active_admin());

CREATE POLICY "projects_super_delete"
  ON public.projects FOR DELETE
  USING (public.is_super_admin() AND public.mfa_satisfied());

-- PROJECT PHOTOS
CREATE POLICY "project_photos_public_read"
  ON public.project_photos FOR SELECT
  USING (
    public.is_active_admin()
    OR EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = project_id AND p.is_published = true
    )
  );

CREATE POLICY "project_photos_admin_insert"
  ON public.project_photos FOR INSERT
  WITH CHECK (public.is_active_admin());

CREATE POLICY "project_photos_admin_update"
  ON public.project_photos FOR UPDATE
  USING (public.is_active_admin())
  WITH CHECK (public.is_active_admin());

CREATE POLICY "project_photos_admin_delete"
  ON public.project_photos FOR DELETE
  USING (public.is_active_admin());

-- FLATS
CREATE POLICY "flats_public_read_published"
  ON public.flats FOR SELECT
  USING (
    public.is_active_admin()
    OR (
      is_published = true
      AND EXISTS (
        SELECT 1 FROM public.projects p
        WHERE p.id = project_id AND p.is_published = true
      )
    )
  );

CREATE POLICY "flats_admin_insert"
  ON public.flats FOR INSERT
  WITH CHECK (public.is_active_admin());

CREATE POLICY "flats_admin_update"
  ON public.flats FOR UPDATE
  USING (public.is_active_admin())
  WITH CHECK (public.is_active_admin());

CREATE POLICY "flats_super_delete"
  ON public.flats FOR DELETE
  USING (public.is_super_admin() AND public.mfa_satisfied());

-- FLAT PHOTOS
CREATE POLICY "flat_photos_public_read"
  ON public.flat_photos FOR SELECT
  USING (
    public.is_active_admin()
    OR EXISTS (
      SELECT 1 FROM public.flats f
      WHERE f.id = flat_id AND f.is_published = true
    )
  );

CREATE POLICY "flat_photos_admin_insert"
  ON public.flat_photos FOR INSERT
  WITH CHECK (public.is_active_admin());

CREATE POLICY "flat_photos_admin_update"
  ON public.flat_photos FOR UPDATE
  USING (public.is_active_admin())
  WITH CHECK (public.is_active_admin());

CREATE POLICY "flat_photos_admin_delete"
  ON public.flat_photos FOR DELETE
  USING (public.is_active_admin());

-- BANNERS
CREATE POLICY "banners_public_read_active"
  ON public.banners FOR SELECT
  USING (
    public.is_super_admin()
    OR (
      is_active = true
      AND (start_date IS NULL OR start_date <= NOW())
      AND (end_date IS NULL OR end_date >= NOW())
    )
  );

CREATE POLICY "banners_super_insert"
  ON public.banners FOR INSERT
  WITH CHECK (public.is_super_admin() AND public.mfa_satisfied());

CREATE POLICY "banners_super_update"
  ON public.banners FOR UPDATE
  USING (public.is_super_admin() AND public.mfa_satisfied())
  WITH CHECK (public.is_super_admin() AND public.mfa_satisfied());

CREATE POLICY "banners_super_delete"
  ON public.banners FOR DELETE
  USING (public.is_super_admin() AND public.mfa_satisfied());

-- ENQUIRIES
CREATE POLICY "enquiries_public_insert_only"
  ON public.enquiries FOR INSERT
  WITH CHECK (status = 'new' AND internal_notes = '');

CREATE POLICY "enquiries_admin_select"
  ON public.enquiries FOR SELECT
  USING (public.is_active_admin());

CREATE POLICY "enquiries_admin_update"
  ON public.enquiries FOR UPDATE
  USING (public.is_active_admin())
  WITH CHECK (public.is_active_admin());

CREATE POLICY "enquiries_super_delete"
  ON public.enquiries FOR DELETE
  USING (public.is_super_admin() AND public.mfa_satisfied());

-- ACTIVITY LOGS (Append-only, read by super_admin, never deleted or updated)
CREATE POLICY "activity_logs_super_select"
  ON public.activity_logs FOR SELECT
  USING (public.is_super_admin());

CREATE POLICY "activity_logs_admin_insert"
  ON public.activity_logs FOR INSERT
  WITH CHECK (public.is_active_admin() AND actor_id = auth.uid());

-- ----------------------------------------------------------------------------
-- 13. SUPABASE STORAGE BUCKET & POLICIES (property-media)
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'property-media',
  'property-media',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

CREATE POLICY "property_media_public_read"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'property-media');

CREATE POLICY "property_media_admin_upload"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'property-media'
    AND public.is_active_admin()
  );

CREATE POLICY "property_media_admin_update"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'property-media'
    AND public.is_active_admin()
  );

CREATE POLICY "property_media_admin_delete"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'property-media'
    AND public.is_active_admin()
  );
