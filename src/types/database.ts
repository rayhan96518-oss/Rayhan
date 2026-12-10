export type Language = 'bn' | 'en';

export type AdminRole = 'super_admin' | 'normal_admin';

export type ProjectStatus = 'ongoing' | 'ready' | 'upcoming';

export type FlatAvailability = 'available' | 'hold' | 'sold';

export type FacingDirection =
  | 'North'
  | 'South'
  | 'East'
  | 'West'
  | 'North-East'
  | 'North-West'
  | 'South-East'
  | 'South-West';

export type BannerPlacement =
  | 'hero_banner'
  | 'homepage_middle'
  | 'project_listing'
  | 'flat_listing'
  | 'flat_details'
  | 'sidebar_ad'
  | 'footer_ad';

export type EnquiryStatus =
  | 'new'
  | 'contacted'
  | 'visit_scheduled'
  | 'negotiating'
  | 'closed'
  | 'archived';

export type PhotoCategory =
  | 'interior'
  | 'exterior'
  | 'living_room'
  | 'bedroom'
  | 'kitchen'
  | 'bathroom'
  | 'balcony'
  | 'floor_plan'
  | 'lobby'
  | 'amenities'
  | 'view'
  | 'other';

export interface AdminProfile {
  id: string;
  email: string;
  full_name: string;
  role: AdminRole;
  is_active: boolean;
  mfa_required: boolean;
  invited_by: string | null;
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProjectPhoto {
  id: string;
  project_id: string;
  image_url: string;
  storage_path: string;
  category: 'exterior' | 'lobby' | 'amenities' | 'view' | 'other';
  caption_bn: string;
  caption_en: string;
  sort_order: number;
  is_cover: boolean;
  created_at: string;
}

export interface Project {
  id: string;
  slug: string;
  name_bn: string;
  name_en: string;
  developer_name: string;
  location_bn: string;
  location_en: string;
  full_address: string;
  description_bn: string;
  description_en: string;
  total_floors: number;
  total_units: number;
  completion_status: ProjectStatus;
  handover_date: string;
  facilities: string[];
  nearby_locations: string[];
  cover_image_url: string;
  google_maps_url: string;
  contact_phone: string;
  is_published: boolean;
  is_featured: boolean;
  is_sample: boolean;
  created_at: string;
  updated_at: string;
  available_flats_count?: number;
  photos?: ProjectPhoto[];
}

export interface FlatPhoto {
  id: string;
  flat_id: string;
  image_url: string;
  storage_path: string;
  category:
    | 'interior'
    | 'exterior'
    | 'living_room'
    | 'bedroom'
    | 'kitchen'
    | 'bathroom'
    | 'balcony'
    | 'floor_plan'
    | 'other';
  caption_bn: string;
  caption_en: string;
  sort_order: number;
  is_cover: boolean;
  created_at: string;
}

export interface Flat {
  id: string;
  project_id: string;
  slug: string;
  title_bn: string;
  title_en: string;
  flat_number: string;
  floor_number: number;
  size_sqft: number;
  bedrooms: number;
  bathrooms: number;
  balconies: number;
  facing_direction: FacingDirection;
  parking_available: boolean;
  price: number;
  price_per_sqft: number;
  price_per_sqft_overridden: boolean;
  description_bn: string;
  description_en: string;
  amenities: string[];
  nearby_locations: string[];
  availability_status: FlatAvailability;
  is_published: boolean;
  is_featured: boolean;
  is_special_offer: boolean;
  offer_price: number | null;
  offer_start_date: string | null;
  offer_end_date: string | null;
  floor_plan_url: string;
  cover_image_url: string;
  is_sample: boolean;
  created_at: string;
  updated_at: string;
  project?: Project;
  photos?: FlatPhoto[];
}

export interface Banner {
  id: string;
  title_bn: string;
  title_en: string;
  description_bn: string;
  description_en: string;
  image_url: string;
  storage_path: string;
  target_url: string;
  placement: BannerPlacement;
  start_date: string | null;
  end_date: string | null;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface Enquiry {
  id: string;
  customer_name: string;
  phone: string;
  email: string;
  project_id: string | null;
  flat_id: string | null;
  message: string;
  status: EnquiryStatus;
  internal_notes: string;
  source: string;
  created_at: string;
  updated_at: string;
  project?: Pick<Project, 'id' | 'name_bn' | 'name_en' | 'slug'> | null;
  flat?: Pick<Flat, 'id' | 'title_bn' | 'title_en' | 'flat_number' | 'slug'> | null;
}

export interface ActivityLog {
  id: string;
  actor_id: string | null;
  actor_email: string;
  actor_role: string;
  action: string;
  entity_type: string;
  entity_id: string;
  summary: string;
  metadata: Record<string, unknown>;
  ip_address: string;
  created_at: string;
}

export interface SiteSettings {
  id: number;
  company_name_bn: string;
  company_name_en: string;
  company_logo_url: string;
  tagline_bn: string;
  tagline_en: string;
  hero_title_bn: string;
  hero_title_en: string;
  hero_subtitle_bn: string;
  hero_subtitle_en: string;
  hero_image_url: string;
  phone: string;
  whatsapp_number: string;
  email: string;
  office_address_bn: string;
  office_address_en: string;
  google_maps_url: string;
  facebook_url: string;
  youtube_url: string;
  instagram_url: string;
  linkedin_url: string;
  default_language: Language;
  seo_title_bn: string;
  seo_title_en: string;
  seo_description_bn: string;
  seo_description_en: string;
  footer_text_bn: string;
  footer_text_en: string;
  enforce_mfa: boolean;
  session_timeout_minutes: number;
  updated_at: string;
}

export interface AdminOverview {
  totalProjects: number;
  totalFlats: number;
  availableFlats: number;
  holdFlats: number;
  soldFlats: number;
  totalEnquiries: number;
  recentActivities: ActivityLog[];
  recentFlats: Flat[];
}
