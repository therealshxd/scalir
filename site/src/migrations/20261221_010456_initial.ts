import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_pages_hero_links_link_type" AS ENUM('reference', 'custom', 'phone');
  CREATE TYPE "public"."enum_pages_hero_links_link_appearance" AS ENUM('brand', 'heroOutline', 'link');
  CREATE TYPE "public"."enum_pages_hero_info_icon" AS ENUM('award', 'badgeCheck', 'bellRing', 'building', 'calendarCheck', 'cctv', 'clipboardList', 'conciergeBell', 'dog', 'eye', 'footprints', 'globe', 'handshake', 'heartPulse', 'lifeBuoy', 'mail', 'mapPin', 'phoneCall', 'pin', 'shieldCheck', 'siren', 'target', 'userRound', 'users');
  CREATE TYPE "public"."enum_pages_blocks_page_intro_links_link_type" AS ENUM('reference', 'custom', 'phone');
  CREATE TYPE "public"."enum_pages_blocks_page_intro_links_style" AS ENUM('primary', 'secondary');
  CREATE TYPE "public"."enum_pages_blocks_page_intro_heading_size" AS ENUM('standard', 'large');
  CREATE TYPE "public"."enum_pages_blocks_text_links_link_type" AS ENUM('reference', 'custom', 'phone');
  CREATE TYPE "public"."enum_pages_blocks_text_links_style" AS ENUM('primary', 'secondary');
  CREATE TYPE "public"."enum_pages_blocks_text_image_side" AS ENUM('right', 'left');
  CREATE TYPE "public"."enum_pages_blocks_cross_links_links_link_type" AS ENUM('reference', 'custom', 'phone');
  CREATE TYPE "public"."enum_pages_blocks_feature_cards_cards_icon" AS ENUM('award', 'badgeCheck', 'bellRing', 'building', 'calendarCheck', 'cctv', 'clipboardList', 'conciergeBell', 'dog', 'eye', 'footprints', 'globe', 'handshake', 'heartPulse', 'lifeBuoy', 'mail', 'mapPin', 'phoneCall', 'pin', 'shieldCheck', 'siren', 'target', 'userRound', 'users');
  CREATE TYPE "public"."enum_pages_blocks_note_tone" AS ENUM('info', 'warning');
  CREATE TYPE "public"."enum_pages_blocks_download_cards_cards_link_type" AS ENUM('reference', 'custom', 'phone');
  CREATE TYPE "public"."enum_pages_blocks_app_section_app" AS ENUM('image-optimiser');
  CREATE TYPE "public"."enum_pages_blocks_app_section_goal" AS ENUM('web', 'email', 'social', 'tiny', 'best');
  CREATE TYPE "public"."enum_pages_blocks_app_section_format" AS ENUM('auto', 'jpeg', 'png', 'webp', 'avif');
  CREATE TYPE "public"."enum_pages_blocks_roadmap_statuses" AS ENUM('shipped', 'in-progress', 'next', 'later');
  CREATE TYPE "public"."enum_pages_blocks_roadmap_groups_status" AS ENUM('shipped', 'in-progress', 'next', 'later');
  CREATE TYPE "public"."enum_pages_blocks_roadmap_app" AS ENUM('all', 'scalir', 'image-optimiser', 'pdf-compressor');
  CREATE TYPE "public"."enum_pages_hero_type" AS ENUM('none', 'home', 'page');
  CREATE TYPE "public"."enum_pages_hero_icon" AS ENUM('award', 'badgeCheck', 'bellRing', 'building', 'calendarCheck', 'cctv', 'clipboardList', 'conciergeBell', 'dog', 'eye', 'footprints', 'globe', 'handshake', 'heartPulse', 'lifeBuoy', 'mail', 'mapPin', 'phoneCall', 'pin', 'shieldCheck', 'siren', 'target', 'userRound', 'users');
  CREATE TYPE "public"."enum_pages_hero_aside_type" AS ENUM('none', 'stat', 'info', 'contact', 'image');
  CREATE TYPE "public"."enum_pages_folder" AS ENUM('convert');
  CREATE TYPE "public"."enum_pages_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__pages_v_version_hero_links_link_type" AS ENUM('reference', 'custom', 'phone');
  CREATE TYPE "public"."enum__pages_v_version_hero_links_link_appearance" AS ENUM('brand', 'heroOutline', 'link');
  CREATE TYPE "public"."enum__pages_v_version_hero_info_icon" AS ENUM('award', 'badgeCheck', 'bellRing', 'building', 'calendarCheck', 'cctv', 'clipboardList', 'conciergeBell', 'dog', 'eye', 'footprints', 'globe', 'handshake', 'heartPulse', 'lifeBuoy', 'mail', 'mapPin', 'phoneCall', 'pin', 'shieldCheck', 'siren', 'target', 'userRound', 'users');
  CREATE TYPE "public"."enum__pages_v_blocks_page_intro_links_link_type" AS ENUM('reference', 'custom', 'phone');
  CREATE TYPE "public"."enum__pages_v_blocks_page_intro_links_style" AS ENUM('primary', 'secondary');
  CREATE TYPE "public"."enum__pages_v_blocks_page_intro_heading_size" AS ENUM('standard', 'large');
  CREATE TYPE "public"."enum__pages_v_blocks_text_links_link_type" AS ENUM('reference', 'custom', 'phone');
  CREATE TYPE "public"."enum__pages_v_blocks_text_links_style" AS ENUM('primary', 'secondary');
  CREATE TYPE "public"."enum__pages_v_blocks_text_image_side" AS ENUM('right', 'left');
  CREATE TYPE "public"."enum__pages_v_blocks_cross_links_links_link_type" AS ENUM('reference', 'custom', 'phone');
  CREATE TYPE "public"."enum__pages_v_blocks_feature_cards_cards_icon" AS ENUM('award', 'badgeCheck', 'bellRing', 'building', 'calendarCheck', 'cctv', 'clipboardList', 'conciergeBell', 'dog', 'eye', 'footprints', 'globe', 'handshake', 'heartPulse', 'lifeBuoy', 'mail', 'mapPin', 'phoneCall', 'pin', 'shieldCheck', 'siren', 'target', 'userRound', 'users');
  CREATE TYPE "public"."enum__pages_v_blocks_note_tone" AS ENUM('info', 'warning');
  CREATE TYPE "public"."enum__pages_v_blocks_download_cards_cards_link_type" AS ENUM('reference', 'custom', 'phone');
  CREATE TYPE "public"."enum__pages_v_blocks_app_section_app" AS ENUM('image-optimiser');
  CREATE TYPE "public"."enum__pages_v_blocks_app_section_goal" AS ENUM('web', 'email', 'social', 'tiny', 'best');
  CREATE TYPE "public"."enum__pages_v_blocks_app_section_format" AS ENUM('auto', 'jpeg', 'png', 'webp', 'avif');
  CREATE TYPE "public"."enum__pages_v_blocks_roadmap_statuses" AS ENUM('shipped', 'in-progress', 'next', 'later');
  CREATE TYPE "public"."enum__pages_v_blocks_roadmap_groups_status" AS ENUM('shipped', 'in-progress', 'next', 'later');
  CREATE TYPE "public"."enum__pages_v_blocks_roadmap_app" AS ENUM('all', 'scalir', 'image-optimiser', 'pdf-compressor');
  CREATE TYPE "public"."enum__pages_v_version_hero_type" AS ENUM('none', 'home', 'page');
  CREATE TYPE "public"."enum__pages_v_version_hero_icon" AS ENUM('award', 'badgeCheck', 'bellRing', 'building', 'calendarCheck', 'cctv', 'clipboardList', 'conciergeBell', 'dog', 'eye', 'footprints', 'globe', 'handshake', 'heartPulse', 'lifeBuoy', 'mail', 'mapPin', 'phoneCall', 'pin', 'shieldCheck', 'siren', 'target', 'userRound', 'users');
  CREATE TYPE "public"."enum__pages_v_version_hero_aside_type" AS ENUM('none', 'stat', 'info', 'contact', 'image');
  CREATE TYPE "public"."enum__pages_v_version_folder" AS ENUM('convert');
  CREATE TYPE "public"."enum__pages_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_faqs_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__faqs_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_roadmap_items_status" AS ENUM('shipped', 'in-progress', 'next', 'later');
  CREATE TYPE "public"."enum_roadmap_items_app" AS ENUM('scalir', 'image-optimiser', 'pdf-compressor');
  CREATE TYPE "public"."enum_subscribers_source" AS ENUM('coming-soon', 'import');
  CREATE TYPE "public"."enum_redirects_to_type" AS ENUM('reference', 'custom');
  CREATE TYPE "public"."enum_forms_confirmation_type" AS ENUM('message', 'redirect');
  CREATE TYPE "public"."enum_payload_jobs_log_task_slug" AS ENUM('inline', 'schedulePublish');
  CREATE TYPE "public"."enum_payload_jobs_log_state" AS ENUM('failed', 'succeeded');
  CREATE TYPE "public"."enum_payload_jobs_task_slug" AS ENUM('inline', 'schedulePublish');
  CREATE TYPE "public"."enum_payload_folders_folder_type" AS ENUM('media');
  CREATE TYPE "public"."enum_site_settings_contacts_icon" AS ENUM('award', 'badgeCheck', 'bellRing', 'building', 'calendarCheck', 'cctv', 'clipboardList', 'conciergeBell', 'dog', 'eye', 'footprints', 'globe', 'handshake', 'heartPulse', 'lifeBuoy', 'mail', 'mapPin', 'phoneCall', 'pin', 'shieldCheck', 'siren', 'target', 'userRound', 'users');
  CREATE TYPE "public"."enum_site_settings_socials_platform" AS ENUM('instagram', 'tiktok', 'soundcloud', 'youtube', 'facebook', 'x', 'linkedin', 'website');
  CREATE TYPE "public"."enum_site_settings_analytics_google_ads_conversions_event" AS ENUM('form_submit', 'images-added', 'optimise', 'optimise-single', 'compare-opened', 'download-zip', 'save-folder', 'preset', 'goal', 'format', 'open-full-app', 'sample-photos');
  CREATE TYPE "public"."enum_site_settings_registered_in" AS ENUM('England and Wales', 'Scotland', 'Northern Ireland');
  CREATE TYPE "public"."enum_site_settings_spam_protection_provider" AS ENUM('turnstile', 'recaptcha', 'off');
  CREATE TYPE "public"."enum_email_settings_header_align" AS ENUM('left', 'center', 'right');
  CREATE TYPE "public"."enum_email_settings_footer_align" AS ENUM('left', 'center', 'right');
  CREATE TYPE "public"."enum_email_settings_background" AS ENUM('background', 'secondary', 'border', 'primary', 'foreground', 'muted', 'white');
  CREATE TYPE "public"."enum_email_settings_panel" AS ENUM('background', 'secondary', 'border', 'primary', 'foreground', 'muted', 'white');
  CREATE TYPE "public"."enum_email_settings_text" AS ENUM('background', 'secondary', 'border', 'primary', 'foreground', 'muted', 'white');
  CREATE TYPE "public"."enum_email_settings_muted" AS ENUM('background', 'secondary', 'border', 'primary', 'foreground', 'muted', 'white');
  CREATE TYPE "public"."enum_email_settings_heading" AS ENUM('background', 'secondary', 'border', 'primary', 'foreground', 'muted', 'white');
  CREATE TYPE "public"."enum_email_settings_accent" AS ENUM('background', 'secondary', 'border', 'primary', 'foreground', 'muted', 'white');
  CREATE TYPE "public"."enum_email_settings_button" AS ENUM('background', 'secondary', 'border', 'primary', 'foreground', 'muted', 'white');
  CREATE TYPE "public"."enum_email_settings_button_text" AS ENUM('background', 'secondary', 'border', 'primary', 'foreground', 'muted', 'white');
  CREATE TYPE "public"."enum_email_settings_provider" AS ENUM('resend', 'smtp');
  CREATE TYPE "public"."enum_header_nav_items_link_type" AS ENUM('reference', 'custom', 'phone');
  CREATE TYPE "public"."enum_header_cta_link_type" AS ENUM('reference', 'custom', 'phone');
  CREATE TYPE "public"."enum_header_cta_link_appearance" AS ENUM('brand', 'heroOutline');
  CREATE TYPE "public"."enum_footer_columns_links_link_type" AS ENUM('reference', 'custom', 'phone');
  CREATE TABLE "pages_hero_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"link_type" "enum_pages_hero_links_link_type" DEFAULT 'reference',
  	"link_new_tab" boolean,
  	"link_url" varchar,
  	"link_contact" varchar,
  	"link_label" varchar,
  	"link_appearance" "enum_pages_hero_links_link_appearance" DEFAULT 'brand',
  	"link_arrow" boolean DEFAULT true
  );
  
  CREATE TABLE "pages_hero_info" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"kicker" varchar,
  	"icon" "enum_pages_hero_info_icon",
  	"text" varchar
  );
  
  CREATE TABLE "pages_blocks_page_intro_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"link_type" "enum_pages_blocks_page_intro_links_link_type" DEFAULT 'reference',
  	"link_new_tab" boolean,
  	"link_url" varchar,
  	"link_contact" varchar,
  	"link_label" varchar,
  	"style" "enum_pages_blocks_page_intro_links_style" DEFAULT 'primary'
  );
  
  CREATE TABLE "pages_blocks_page_intro" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"hide_section" boolean DEFAULT false,
  	"heading" varchar,
  	"lead" jsonb,
  	"show_breadcrumb" boolean DEFAULT true,
  	"heading_size" "enum_pages_blocks_page_intro_heading_size" DEFAULT 'standard',
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_text_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"link_type" "enum_pages_blocks_text_links_link_type" DEFAULT 'reference',
  	"link_new_tab" boolean,
  	"link_url" varchar,
  	"link_contact" varchar,
  	"link_label" varchar,
  	"style" "enum_pages_blocks_text_links_style" DEFAULT 'primary'
  );
  
  CREATE TABLE "pages_blocks_text" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"hide_section" boolean DEFAULT false,
  	"anchor" varchar,
  	"heading" varchar,
  	"subheading" varchar,
  	"badge" varchar,
  	"body" jsonb,
  	"image_id" integer,
  	"image_side" "enum_pages_blocks_text_image_side" DEFAULT 'right',
  	"caption" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_steps_steps" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"body" varchar
  );
  
  CREATE TABLE "pages_blocks_steps" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"hide_section" boolean DEFAULT false,
  	"anchor" varchar,
  	"heading" varchar,
  	"subheading" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_fact_table_columns" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar
  );
  
  CREATE TABLE "pages_blocks_fact_table_rows_cells" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"text" varchar
  );
  
  CREATE TABLE "pages_blocks_fact_table_rows" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "pages_blocks_fact_table" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"hide_section" boolean DEFAULT false,
  	"anchor" varchar,
  	"heading" varchar,
  	"subheading" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_comparison_rows" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"feature" varchar,
  	"scalir" varchar,
  	"other" varchar
  );
  
  CREATE TABLE "pages_blocks_comparison" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"hide_section" boolean DEFAULT false,
  	"anchor" varchar,
  	"heading" varchar,
  	"subheading" varchar,
  	"competitor_name" varchar,
  	"verdict" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_cross_links_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"link_type" "enum_pages_blocks_cross_links_links_link_type" DEFAULT 'reference',
  	"link_new_tab" boolean,
  	"link_url" varchar,
  	"link_contact" varchar,
  	"link_label" varchar,
  	"blurb" varchar
  );
  
  CREATE TABLE "pages_blocks_cross_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"hide_section" boolean DEFAULT false,
  	"anchor" varchar,
  	"heading" varchar,
  	"subheading" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_feature_cards_cards" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"body" jsonb,
  	"icon" "enum_pages_blocks_feature_cards_cards_icon"
  );
  
  CREATE TABLE "pages_blocks_feature_cards" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"hide_section" boolean DEFAULT false,
  	"anchor" varchar,
  	"heading" varchar,
  	"subheading" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_note" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"hide_section" boolean DEFAULT false,
  	"anchor" varchar,
  	"body" jsonb,
  	"tone" "enum_pages_blocks_note_tone" DEFAULT 'info',
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_formats_input_formats" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"format" varchar
  );
  
  CREATE TABLE "pages_blocks_formats_output_formats" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"format" varchar
  );
  
  CREATE TABLE "pages_blocks_formats" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"hide_section" boolean DEFAULT false,
  	"anchor" varchar,
  	"heading" varchar,
  	"subheading" varchar,
  	"input_label" varchar DEFAULT 'Input',
  	"output_label" varchar DEFAULT 'Output',
  	"note" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_code" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"hide_section" boolean DEFAULT false,
  	"anchor" varchar,
  	"heading" varchar,
  	"subheading" varchar,
  	"intro" varchar,
  	"code" varchar,
  	"language" varchar,
  	"copy_label" varchar DEFAULT 'Copy',
  	"copied_label" varchar DEFAULT 'Copied',
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_download_cards_cards" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"badge" varchar,
  	"platform" varchar,
  	"label" varchar,
  	"file_pattern" varchar,
  	"link_type" "enum_pages_blocks_download_cards_cards_link_type" DEFAULT 'reference',
  	"link_new_tab" boolean,
  	"link_url" varchar,
  	"link_contact" varchar,
  	"link_label" varchar,
  	"note" varchar
  );
  
  CREATE TABLE "pages_blocks_download_cards" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"hide_section" boolean DEFAULT false,
  	"anchor" varchar,
  	"heading" varchar,
  	"subheading" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_faq" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"hide_section" boolean DEFAULT false,
  	"eyebrow" varchar,
  	"eyebrow_accent" boolean DEFAULT false,
  	"heading" varchar,
  	"description" varchar,
  	"open_first" boolean DEFAULT false,
  	"anchor" varchar DEFAULT 'faqs',
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_app_section" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"hide_section" boolean DEFAULT false,
  	"app" "enum_pages_blocks_app_section_app" DEFAULT 'image-optimiser',
  	"goal" "enum_pages_blocks_app_section_goal",
  	"format" "enum_pages_blocks_app_section_format",
  	"full_size" boolean DEFAULT false,
  	"fit_within" numeric,
  	"max_m_b" numeric,
  	"quality_floor" numeric,
  	"show_full_app" boolean DEFAULT true,
  	"remember_settings" boolean DEFAULT false,
  	"anchor" varchar DEFAULT 'tool',
  	"note" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_roadmap_statuses" (
  	"order" integer NOT NULL,
  	"parent_id" varchar NOT NULL,
  	"value" "enum_pages_blocks_roadmap_statuses",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "pages_blocks_roadmap_groups" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"status" "enum_pages_blocks_roadmap_groups_status",
  	"label" varchar,
  	"badge" varchar,
  	"note" varchar
  );
  
  CREATE TABLE "pages_blocks_roadmap" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"hide_section" boolean DEFAULT false,
  	"eyebrow" varchar,
  	"eyebrow_accent" boolean DEFAULT false,
  	"heading" varchar,
  	"description" varchar,
  	"app" "enum_pages_blocks_roadmap_app" DEFAULT 'all',
  	"anchor" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"breadcrumb" varchar,
  	"hero_type" "enum_pages_hero_type" DEFAULT 'page',
  	"hero_media_id" integer,
  	"hero_eyebrow" varchar,
  	"hero_icon" "enum_pages_hero_icon",
  	"hero_title" varchar,
  	"hero_title_accent" varchar,
  	"hero_tagline" varchar,
  	"hero_lead" varchar,
  	"hero_second_lead" varchar,
  	"hero_location_line" varchar,
  	"hero_form_panel_enabled" boolean DEFAULT true,
  	"hero_form_panel_heading" varchar,
  	"hero_form_panel_intro" varchar,
  	"hero_form_panel_form_id" integer,
  	"hero_form_panel_privacy_note" varchar,
  	"hero_aside_type" "enum_pages_hero_aside_type" DEFAULT 'none',
  	"hero_stat_number" varchar,
  	"hero_stat_unit" varchar,
  	"hero_stat_caption" varchar,
  	"hero_aside_image_id" integer,
  	"meta_title" varchar,
  	"meta_image_id" integer,
  	"meta_description" varchar,
  	"meta_noindex" boolean DEFAULT false,
  	"published_at" timestamp(3) with time zone,
  	"generate_slug" boolean DEFAULT true,
  	"slug" varchar,
  	"folder" "enum_pages_folder",
  	"path" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_pages_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "pages_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"pages_id" integer,
  	"faqs_id" integer
  );
  
  CREATE TABLE "_pages_v_version_hero_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"link_type" "enum__pages_v_version_hero_links_link_type" DEFAULT 'reference',
  	"link_new_tab" boolean,
  	"link_url" varchar,
  	"link_contact" varchar,
  	"link_label" varchar,
  	"link_appearance" "enum__pages_v_version_hero_links_link_appearance" DEFAULT 'brand',
  	"link_arrow" boolean DEFAULT true,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_version_hero_info" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"kicker" varchar,
  	"icon" "enum__pages_v_version_hero_info_icon",
  	"text" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_page_intro_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"link_type" "enum__pages_v_blocks_page_intro_links_link_type" DEFAULT 'reference',
  	"link_new_tab" boolean,
  	"link_url" varchar,
  	"link_contact" varchar,
  	"link_label" varchar,
  	"style" "enum__pages_v_blocks_page_intro_links_style" DEFAULT 'primary',
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_page_intro" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"hide_section" boolean DEFAULT false,
  	"heading" varchar,
  	"lead" jsonb,
  	"show_breadcrumb" boolean DEFAULT true,
  	"heading_size" "enum__pages_v_blocks_page_intro_heading_size" DEFAULT 'standard',
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_text_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"link_type" "enum__pages_v_blocks_text_links_link_type" DEFAULT 'reference',
  	"link_new_tab" boolean,
  	"link_url" varchar,
  	"link_contact" varchar,
  	"link_label" varchar,
  	"style" "enum__pages_v_blocks_text_links_style" DEFAULT 'primary',
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_text" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"hide_section" boolean DEFAULT false,
  	"anchor" varchar,
  	"heading" varchar,
  	"subheading" varchar,
  	"badge" varchar,
  	"body" jsonb,
  	"image_id" integer,
  	"image_side" "enum__pages_v_blocks_text_image_side" DEFAULT 'right',
  	"caption" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_steps_steps" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"body" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_steps" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"hide_section" boolean DEFAULT false,
  	"anchor" varchar,
  	"heading" varchar,
  	"subheading" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_fact_table_columns" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"label" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_fact_table_rows_cells" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"text" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_fact_table_rows" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_fact_table" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"hide_section" boolean DEFAULT false,
  	"anchor" varchar,
  	"heading" varchar,
  	"subheading" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_comparison_rows" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"feature" varchar,
  	"scalir" varchar,
  	"other" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_comparison" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"hide_section" boolean DEFAULT false,
  	"anchor" varchar,
  	"heading" varchar,
  	"subheading" varchar,
  	"competitor_name" varchar,
  	"verdict" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_cross_links_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"link_type" "enum__pages_v_blocks_cross_links_links_link_type" DEFAULT 'reference',
  	"link_new_tab" boolean,
  	"link_url" varchar,
  	"link_contact" varchar,
  	"link_label" varchar,
  	"blurb" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_cross_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"hide_section" boolean DEFAULT false,
  	"anchor" varchar,
  	"heading" varchar,
  	"subheading" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_feature_cards_cards" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"body" jsonb,
  	"icon" "enum__pages_v_blocks_feature_cards_cards_icon",
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_feature_cards" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"hide_section" boolean DEFAULT false,
  	"anchor" varchar,
  	"heading" varchar,
  	"subheading" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_note" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"hide_section" boolean DEFAULT false,
  	"anchor" varchar,
  	"body" jsonb,
  	"tone" "enum__pages_v_blocks_note_tone" DEFAULT 'info',
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_formats_input_formats" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"format" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_formats_output_formats" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"format" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_formats" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"hide_section" boolean DEFAULT false,
  	"anchor" varchar,
  	"heading" varchar,
  	"subheading" varchar,
  	"input_label" varchar DEFAULT 'Input',
  	"output_label" varchar DEFAULT 'Output',
  	"note" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_code" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"hide_section" boolean DEFAULT false,
  	"anchor" varchar,
  	"heading" varchar,
  	"subheading" varchar,
  	"intro" varchar,
  	"code" varchar,
  	"language" varchar,
  	"copy_label" varchar DEFAULT 'Copy',
  	"copied_label" varchar DEFAULT 'Copied',
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_download_cards_cards" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"badge" varchar,
  	"platform" varchar,
  	"label" varchar,
  	"file_pattern" varchar,
  	"link_type" "enum__pages_v_blocks_download_cards_cards_link_type" DEFAULT 'reference',
  	"link_new_tab" boolean,
  	"link_url" varchar,
  	"link_contact" varchar,
  	"link_label" varchar,
  	"note" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_download_cards" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"hide_section" boolean DEFAULT false,
  	"anchor" varchar,
  	"heading" varchar,
  	"subheading" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_faq" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"hide_section" boolean DEFAULT false,
  	"eyebrow" varchar,
  	"eyebrow_accent" boolean DEFAULT false,
  	"heading" varchar,
  	"description" varchar,
  	"open_first" boolean DEFAULT false,
  	"anchor" varchar DEFAULT 'faqs',
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_app_section" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"hide_section" boolean DEFAULT false,
  	"app" "enum__pages_v_blocks_app_section_app" DEFAULT 'image-optimiser',
  	"goal" "enum__pages_v_blocks_app_section_goal",
  	"format" "enum__pages_v_blocks_app_section_format",
  	"full_size" boolean DEFAULT false,
  	"fit_within" numeric,
  	"max_m_b" numeric,
  	"quality_floor" numeric,
  	"show_full_app" boolean DEFAULT true,
  	"remember_settings" boolean DEFAULT false,
  	"anchor" varchar DEFAULT 'tool',
  	"note" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_roadmap_statuses" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum__pages_v_blocks_roadmap_statuses",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_roadmap_groups" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"status" "enum__pages_v_blocks_roadmap_groups_status",
  	"label" varchar,
  	"badge" varchar,
  	"note" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_roadmap" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"hide_section" boolean DEFAULT false,
  	"eyebrow" varchar,
  	"eyebrow_accent" boolean DEFAULT false,
  	"heading" varchar,
  	"description" varchar,
  	"app" "enum__pages_v_blocks_roadmap_app" DEFAULT 'all',
  	"anchor" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_title" varchar,
  	"version_breadcrumb" varchar,
  	"version_hero_type" "enum__pages_v_version_hero_type" DEFAULT 'page',
  	"version_hero_media_id" integer,
  	"version_hero_eyebrow" varchar,
  	"version_hero_icon" "enum__pages_v_version_hero_icon",
  	"version_hero_title" varchar,
  	"version_hero_title_accent" varchar,
  	"version_hero_tagline" varchar,
  	"version_hero_lead" varchar,
  	"version_hero_second_lead" varchar,
  	"version_hero_location_line" varchar,
  	"version_hero_form_panel_enabled" boolean DEFAULT true,
  	"version_hero_form_panel_heading" varchar,
  	"version_hero_form_panel_intro" varchar,
  	"version_hero_form_panel_form_id" integer,
  	"version_hero_form_panel_privacy_note" varchar,
  	"version_hero_aside_type" "enum__pages_v_version_hero_aside_type" DEFAULT 'none',
  	"version_hero_stat_number" varchar,
  	"version_hero_stat_unit" varchar,
  	"version_hero_stat_caption" varchar,
  	"version_hero_aside_image_id" integer,
  	"version_meta_title" varchar,
  	"version_meta_image_id" integer,
  	"version_meta_description" varchar,
  	"version_meta_noindex" boolean DEFAULT false,
  	"version_published_at" timestamp(3) with time zone,
  	"version_generate_slug" boolean DEFAULT true,
  	"version_slug" varchar,
  	"version_folder" "enum__pages_v_version_folder",
  	"version_path" varchar,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__pages_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean,
  	"autosave" boolean
  );
  
  CREATE TABLE "_pages_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"pages_id" integer,
  	"faqs_id" integer
  );
  
  CREATE TABLE "faqs" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"_order" varchar,
  	"question" varchar,
  	"topic_id" integer,
  	"answer" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_faqs_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "_faqs_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version__order" varchar,
  	"version_question" varchar,
  	"version_topic_id" integer,
  	"version_answer" jsonb,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__faqs_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  CREATE TABLE "faq_topics" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"_order" varchar,
  	"name" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "roadmap_items" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"_order" varchar,
  	"title" varchar NOT NULL,
  	"description" jsonb,
  	"status" "enum_roadmap_items_status" DEFAULT 'next' NOT NULL,
  	"app" "enum_roadmap_items_app" DEFAULT 'scalir' NOT NULL,
  	"shipped_in" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "media" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"alt" varchar NOT NULL,
  	"caption" jsonb,
  	"prefix" varchar DEFAULT 'media',
  	"_objectkey" varchar,
  	"folder_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"url" varchar,
  	"thumbnail_u_r_l" varchar,
  	"filename" varchar,
  	"mime_type" varchar,
  	"filesize" numeric,
  	"width" numeric,
  	"height" numeric,
  	"focal_x" numeric,
  	"focal_y" numeric,
  	"sizes_thumbnail_url" varchar,
  	"sizes_thumbnail_width" numeric,
  	"sizes_thumbnail_height" numeric,
  	"sizes_thumbnail_mime_type" varchar,
  	"sizes_thumbnail_filesize" numeric,
  	"sizes_thumbnail_filename" varchar,
  	"sizes_square_url" varchar,
  	"sizes_square_width" numeric,
  	"sizes_square_height" numeric,
  	"sizes_square_mime_type" varchar,
  	"sizes_square_filesize" numeric,
  	"sizes_square_filename" varchar,
  	"sizes_small_url" varchar,
  	"sizes_small_width" numeric,
  	"sizes_small_height" numeric,
  	"sizes_small_mime_type" varchar,
  	"sizes_small_filesize" numeric,
  	"sizes_small_filename" varchar,
  	"sizes_medium_url" varchar,
  	"sizes_medium_width" numeric,
  	"sizes_medium_height" numeric,
  	"sizes_medium_mime_type" varchar,
  	"sizes_medium_filesize" numeric,
  	"sizes_medium_filename" varchar,
  	"sizes_large_url" varchar,
  	"sizes_large_width" numeric,
  	"sizes_large_height" numeric,
  	"sizes_large_mime_type" varchar,
  	"sizes_large_filesize" numeric,
  	"sizes_large_filename" varchar,
  	"sizes_xlarge_url" varchar,
  	"sizes_xlarge_width" numeric,
  	"sizes_xlarge_height" numeric,
  	"sizes_xlarge_mime_type" varchar,
  	"sizes_xlarge_filesize" numeric,
  	"sizes_xlarge_filename" varchar,
  	"sizes_og_url" varchar,
  	"sizes_og_width" numeric,
  	"sizes_og_height" numeric,
  	"sizes_og_mime_type" varchar,
  	"sizes_og_filesize" numeric,
  	"sizes_og_filename" varchar
  );
  
  CREATE TABLE "subscribers" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"email" varchar NOT NULL,
  	"first_name" varchar,
  	"last_name" varchar,
  	"mobile" varchar,
  	"source" "enum_subscribers_source" NOT NULL,
  	"attribution_utm_source" varchar,
  	"attribution_utm_medium" varchar,
  	"attribution_utm_campaign" varchar,
  	"attribution_utm_term" varchar,
  	"attribution_utm_content" varchar,
  	"attribution_gclid" varchar,
  	"attribution_fbclid" varchar,
  	"attribution_ttclid" varchar,
  	"attribution_landing_page" varchar,
  	"consent_text" varchar,
  	"consented_at" timestamp(3) with time zone,
  	"unsubscribed" boolean DEFAULT false,
  	"unsubscribed_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "users_sessions" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"created_at" timestamp(3) with time zone,
  	"expires_at" timestamp(3) with time zone NOT NULL
  );
  
  CREATE TABLE "users" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"invited_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"email" varchar NOT NULL,
  	"reset_password_token" varchar,
  	"reset_password_expiration" timestamp(3) with time zone,
  	"salt" varchar,
  	"hash" varchar,
  	"reset_password_requested_at" timestamp(3) with time zone,
  	"login_attempts" numeric DEFAULT 0,
  	"lock_until" timestamp(3) with time zone
  );
  
  CREATE TABLE "redirects" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"from" varchar NOT NULL,
  	"to_type" "enum_redirects_to_type" DEFAULT 'reference',
  	"to_url" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "redirects_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"pages_id" integer
  );
  
  CREATE TABLE "forms_blocks_checkbox" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"label" varchar,
  	"width" numeric,
  	"required" boolean,
  	"default_value" boolean,
  	"block_name" varchar
  );
  
  CREATE TABLE "forms_blocks_email" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"label" varchar,
  	"width" numeric,
  	"required" boolean,
  	"block_name" varchar
  );
  
  CREATE TABLE "forms_blocks_message" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"message" jsonb,
  	"block_name" varchar
  );
  
  CREATE TABLE "forms_blocks_select_options" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar NOT NULL,
  	"value" varchar NOT NULL
  );
  
  CREATE TABLE "forms_blocks_select" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"label" varchar,
  	"width" numeric,
  	"default_value" varchar,
  	"placeholder" varchar,
  	"required" boolean,
  	"block_name" varchar
  );
  
  CREATE TABLE "forms_blocks_text" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"label" varchar,
  	"width" numeric,
  	"default_value" varchar,
  	"required" boolean,
  	"block_name" varchar
  );
  
  CREATE TABLE "forms_blocks_textarea" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"label" varchar,
  	"width" numeric,
  	"default_value" varchar,
  	"required" boolean,
  	"block_name" varchar
  );
  
  CREATE TABLE "forms_blocks_select_many_options" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar NOT NULL,
  	"value" varchar NOT NULL
  );
  
  CREATE TABLE "forms_blocks_select_many" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"label" varchar,
  	"width" numeric,
  	"placeholder" varchar,
  	"required" boolean,
  	"block_name" varchar
  );
  
  CREATE TABLE "forms_emails" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"email_to" varchar,
  	"cc" varchar,
  	"bcc" varchar,
  	"reply_to" varchar,
  	"email_from" varchar,
  	"subject" varchar DEFAULT 'You''ve received a new message.' NOT NULL,
  	"message" jsonb
  );
  
  CREATE TABLE "forms" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"submit_button_label" varchar,
  	"confirmation_type" "enum_forms_confirmation_type" DEFAULT 'message',
  	"confirmation_message" jsonb,
  	"redirect_url" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "form_submissions_submission_data" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"field" varchar NOT NULL,
  	"value" varchar NOT NULL
  );
  
  CREATE TABLE "form_submissions" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"form_id" integer NOT NULL,
  	"sender" varchar,
  	"sent_from_label" varchar,
  	"sent_from_title" varchar,
  	"sent_from_collection" varchar,
  	"sent_from_doc" numeric,
  	"attribution_utm_source" varchar,
  	"attribution_utm_medium" varchar,
  	"attribution_utm_campaign" varchar,
  	"attribution_utm_term" varchar,
  	"attribution_utm_content" varchar,
  	"attribution_gclid" varchar,
  	"attribution_fbclid" varchar,
  	"attribution_ttclid" varchar,
  	"attribution_landing_page" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "two_factor" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"user_id" integer NOT NULL,
  	"app_secret" varchar,
  	"app_pending_secret" varchar,
  	"app_last_step" numeric,
  	"email_on" boolean,
  	"email_code" varchar,
  	"email_code_expires_at" timestamp(3) with time zone,
  	"email_code_sent_at" timestamp(3) with time zone,
  	"email_failed_at" timestamp(3) with time zone,
  	"recovery_codes" jsonb,
  	"held" jsonb,
  	"wrong_codes" numeric,
  	"locked_until" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_kv" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar NOT NULL,
  	"data" jsonb NOT NULL
  );
  
  CREATE TABLE "payload_jobs_log" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"executed_at" timestamp(3) with time zone NOT NULL,
  	"completed_at" timestamp(3) with time zone NOT NULL,
  	"task_slug" "enum_payload_jobs_log_task_slug" NOT NULL,
  	"task_i_d" varchar NOT NULL,
  	"input" jsonb,
  	"output" jsonb,
  	"state" "enum_payload_jobs_log_state" NOT NULL,
  	"error" jsonb
  );
  
  CREATE TABLE "payload_jobs" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"input" jsonb,
  	"completed_at" timestamp(3) with time zone,
  	"total_tried" numeric DEFAULT 0,
  	"has_error" boolean DEFAULT false,
  	"error" jsonb,
  	"task_slug" "enum_payload_jobs_task_slug",
  	"queue" varchar DEFAULT 'default',
  	"wait_until" timestamp(3) with time zone,
  	"processing" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_folders_folder_type" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_payload_folders_folder_type",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "payload_folders" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"folder_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_locked_documents" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"global_slug" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_locked_documents_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"pages_id" integer,
  	"faqs_id" integer,
  	"faq_topics_id" integer,
  	"roadmap_items_id" integer,
  	"media_id" integer,
  	"subscribers_id" integer,
  	"users_id" integer,
  	"redirects_id" integer,
  	"forms_id" integer,
  	"form_submissions_id" integer,
  	"two_factor_id" integer,
  	"payload_folders_id" integer
  );
  
  CREATE TABLE "payload_preferences" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar,
  	"value" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_preferences_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer
  );
  
  CREATE TABLE "payload_migrations" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"batch" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "site_settings_contacts" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar NOT NULL,
  	"phone_display" varchar,
  	"phone_dial" varchar,
  	"email" varchar,
  	"description" varchar,
  	"icon" "enum_site_settings_contacts_icon"
  );
  
  CREATE TABLE "site_settings_socials" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"platform" "enum_site_settings_socials_platform" NOT NULL,
  	"url" varchar NOT NULL,
  	"label" varchar
  );
  
  CREATE TABLE "site_settings_analytics_google_ads_conversions" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"event" "enum_site_settings_analytics_google_ads_conversions_event",
  	"label" varchar
  );
  
  CREATE TABLE "site_settings" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"company_name" varchar DEFAULT 'Scalir' NOT NULL,
  	"legal_name" varchar DEFAULT 'Scalir',
  	"company_number" varchar,
  	"registered_in" "enum_site_settings_registered_in",
  	"registered_office" varchar,
  	"address" varchar,
  	"credit_enabled" boolean DEFAULT false,
  	"credit_text" varchar DEFAULT 'Made by shad.digital' NOT NULL,
  	"credit_url" varchar DEFAULT 'https://shad.digital' NOT NULL,
  	"logo_id" integer,
  	"mailing_list_consent_label" varchar DEFAULT 'I''d like to get emails from Scalir. I can unsubscribe at any time.' NOT NULL,
  	"mailing_list_success_message" varchar DEFAULT 'You''re on the list. Thanks for signing up.' NOT NULL,
  	"mailing_list_already_subscribed_message" varchar DEFAULT 'You''re already on the list.' NOT NULL,
  	"mailing_list_error_message" varchar DEFAULT 'Something went wrong there. Please try again.' NOT NULL,
  	"welcome_email_subject" varchar DEFAULT 'You''re on the list' NOT NULL,
  	"welcome_email_text" varchar DEFAULT 'Thanks for signing up. We''ll email you when the new website is live.' NOT NULL,
  	"welcome_email_unsubscribe_link" varchar DEFAULT 'Unsubscribe' NOT NULL,
  	"unsubscribe_page_heading" varchar DEFAULT 'Unsubscribe' NOT NULL,
  	"unsubscribe_page_text" varchar DEFAULT 'Stop emails from Scalir to {email}?' NOT NULL,
  	"unsubscribe_page_button" varchar DEFAULT 'Unsubscribe' NOT NULL,
  	"unsubscribe_page_done_message" varchar DEFAULT 'You''ve been unsubscribed. Sorry to see you go.' NOT NULL,
  	"unsubscribe_page_invalid_message" varchar DEFAULT 'This unsubscribe link doesn''t work. Email us and we''ll take you off the list.' NOT NULL,
  	"form_wording_required" varchar DEFAULT 'Please fill this in' NOT NULL,
  	"form_wording_email" varchar DEFAULT 'Please enter a valid email address' NOT NULL,
  	"form_wording_url" varchar DEFAULT 'Please enter a full link, starting with https://' NOT NULL,
  	"form_wording_phone" varchar DEFAULT 'Please enter a valid phone number' NOT NULL,
  	"form_wording_postcode" varchar DEFAULT 'Please enter a valid postcode' NOT NULL,
  	"form_wording_address" varchar DEFAULT 'Please enter the house number and street' NOT NULL,
  	"form_wording_town" varchar DEFAULT 'Please enter the town or city' NOT NULL,
  	"form_wording_no_links" varchar DEFAULT 'Please leave links out of this field' NOT NULL,
  	"form_wording_consent" varchar DEFAULT 'Please tick the box so we can email you' NOT NULL,
  	"form_wording_select" varchar DEFAULT 'Select' NOT NULL,
  	"form_wording_spam" varchar DEFAULT 'We couldn''t verify you''re human. Please try again.' NOT NULL,
  	"form_wording_too_many" varchar DEFAULT 'Too many tries. Please wait a few minutes and try again.' NOT NULL,
  	"form_wording_general" varchar DEFAULT 'Something went wrong. Please try again, or email us at {email}.' NOT NULL,
  	"spam_protection_provider" "enum_site_settings_spam_protection_provider" DEFAULT 'turnstile' NOT NULL,
  	"spam_protection_turnstile_site_key" varchar,
  	"spam_protection_turnstile_secret_key" varchar,
  	"spam_protection_recaptcha_site_key" varchar,
  	"spam_protection_recaptcha_secret_key" varchar,
  	"spam_protection_recaptcha_min_score" numeric DEFAULT 0.5,
  	"two_factor_required" boolean DEFAULT false,
  	"two_factor_app" boolean DEFAULT true,
  	"two_factor_email" boolean DEFAULT true,
  	"seo_search_hide_site" boolean DEFAULT true,
  	"seo_defaults_title_suffix" varchar DEFAULT ' | Scalir',
  	"seo_defaults_description" varchar DEFAULT 'Free bulk image compressor — compress, resize and convert images online in your browser. JPG, PNG, WebP, AVIF, HEIC, GIF, TIFF, BMP. No uploads, no sign-up, completely private.' NOT NULL,
  	"seo_defaults_share_image_id" integer,
  	"seo_google_enabled" boolean DEFAULT false,
  	"seo_google_verification" varchar,
  	"seo_bing_enabled" boolean DEFAULT false,
  	"seo_bing_verification" varchar,
  	"seo_organisation_enabled" boolean DEFAULT true,
  	"seo_organisation_logo_id" integer,
  	"analytics_staging_run_on_staging" boolean DEFAULT false,
  	"analytics_umami_enabled" boolean DEFAULT false,
  	"analytics_umami_website_id" varchar,
  	"analytics_umami_script_url" varchar,
  	"analytics_ga4_enabled" boolean DEFAULT false,
  	"analytics_ga4_measurement_id" varchar,
  	"analytics_google_ads_enabled" boolean DEFAULT false,
  	"analytics_google_ads_conversion_id" varchar,
  	"analytics_gtm_enabled" boolean DEFAULT false,
  	"analytics_gtm_container_id" varchar,
  	"analytics_meta_pixel_enabled" boolean DEFAULT false,
  	"analytics_meta_pixel_pixel_id" varchar,
  	"analytics_tiktok_enabled" boolean DEFAULT false,
  	"analytics_tiktok_pixel_id" varchar,
  	"analytics_tiktok_match_contacts" boolean,
  	"cookie_consent_banner_enabled" boolean DEFAULT true,
  	"cookie_consent_banner_heading" varchar DEFAULT 'Cookies',
  	"cookie_consent_banner_text" varchar DEFAULT 'We’d like to use cookies to see how the site is used and to measure our ads. They’re only set if you say yes.',
  	"cookie_consent_banner_accept_label" varchar DEFAULT 'Accept all' NOT NULL,
  	"cookie_consent_banner_reject_label" varchar DEFAULT 'Reject all' NOT NULL,
  	"cookie_consent_banner_choose_label" varchar DEFAULT 'Choose' NOT NULL,
  	"cookie_consent_banner_save_label" varchar DEFAULT 'Save choices' NOT NULL,
  	"cookie_consent_banner_settings_label" varchar DEFAULT 'Cookie settings' NOT NULL,
  	"cookie_consent_banner_policy_label" varchar DEFAULT 'Privacy policy' NOT NULL,
  	"cookie_consent_banner_policy_page_id" integer,
  	"cookie_consent_categories_necessary_label" varchar DEFAULT 'Necessary' NOT NULL,
  	"cookie_consent_categories_necessary_text" varchar DEFAULT 'Keep the site working and remember your cookie choices. Always on.' NOT NULL,
  	"cookie_consent_categories_statistics_label" varchar DEFAULT 'Statistics' NOT NULL,
  	"cookie_consent_categories_statistics_text" varchar DEFAULT 'Show us which pages people look at (Google Analytics).' NOT NULL,
  	"cookie_consent_categories_marketing_label" varchar DEFAULT 'Marketing' NOT NULL,
  	"cookie_consent_categories_marketing_text" varchar DEFAULT 'Let us measure our ads on Google, Facebook, Instagram and TikTok.' NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "email_settings_notify_emails" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"email" varchar NOT NULL
  );
  
  CREATE TABLE "email_settings" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"logo_id" integer,
  	"logo_width" numeric DEFAULT 160 NOT NULL,
  	"title" varchar DEFAULT 'Scalir',
  	"header_align" "enum_email_settings_header_align" DEFAULT 'left' NOT NULL,
  	"footer_align" "enum_email_settings_footer_align" DEFAULT 'left' NOT NULL,
  	"background" "enum_email_settings_background" DEFAULT 'background' NOT NULL,
  	"panel" "enum_email_settings_panel" DEFAULT 'secondary' NOT NULL,
  	"text" "enum_email_settings_text" DEFAULT 'foreground' NOT NULL,
  	"muted" "enum_email_settings_muted" DEFAULT 'muted' NOT NULL,
  	"heading" "enum_email_settings_heading" DEFAULT 'white' NOT NULL,
  	"accent" "enum_email_settings_accent" DEFAULT 'primary' NOT NULL,
  	"button" "enum_email_settings_button" DEFAULT 'primary' NOT NULL,
  	"button_text" "enum_email_settings_button_text" DEFAULT 'background' NOT NULL,
  	"footer_text" varchar DEFAULT '© {year} Scalir. All rights reserved.' NOT NULL,
  	"show_socials" boolean DEFAULT true,
  	"provider" "enum_email_settings_provider" DEFAULT 'resend' NOT NULL,
  	"resend_api_key" varchar,
  	"smtp_host" varchar,
  	"smtp_port" numeric DEFAULT 587,
  	"smtp_user" varchar,
  	"smtp_password" varchar,
  	"from_name" varchar DEFAULT 'Scalir',
  	"from_address" varchar,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "coming_soon" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"show" boolean DEFAULT true,
  	"eyebrow" varchar DEFAULT 'Free bulk image compressor' NOT NULL,
  	"title" varchar DEFAULT 'SCALIR' NOT NULL,
  	"tagline" varchar DEFAULT 'Website coming soon.' NOT NULL,
  	"lead" varchar DEFAULT 'Free bulk image compressor — compress, resize and convert images online in your browser. JPG, PNG, WebP, AVIF, HEIC, GIF, TIFF, BMP. No uploads, no sign-up, completely private.' NOT NULL,
  	"call_label" varchar DEFAULT 'Call' NOT NULL,
  	"email_label" varchar DEFAULT 'Email' NOT NULL,
  	"footer" varchar DEFAULT 'United Kingdom' NOT NULL,
  	"privacy_label" varchar DEFAULT 'Privacy policy' NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "header_nav_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"link_type" "enum_header_nav_items_link_type" DEFAULT 'reference',
  	"link_new_tab" boolean,
  	"link_url" varchar,
  	"link_contact" varchar,
  	"link_label" varchar NOT NULL,
  	"badge" varchar
  );
  
  CREATE TABLE "header" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"cta_link_type" "enum_header_cta_link_type" DEFAULT 'reference',
  	"cta_link_new_tab" boolean,
  	"cta_link_url" varchar,
  	"cta_link_contact" varchar,
  	"cta_link_label" varchar NOT NULL,
  	"cta_link_appearance" "enum_header_cta_link_appearance" DEFAULT 'brand',
  	"cta_link_arrow" boolean DEFAULT true,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "header_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"pages_id" integer
  );
  
  CREATE TABLE "footer_columns_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"link_type" "enum_footer_columns_links_link_type" DEFAULT 'reference',
  	"link_new_tab" boolean,
  	"link_url" varchar,
  	"link_contact" varchar,
  	"link_label" varchar NOT NULL
  );
  
  CREATE TABLE "footer_columns" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"heading" varchar NOT NULL
  );
  
  CREATE TABLE "footer" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"strapline" varchar,
  	"copyright" varchar DEFAULT '© {year} Scalir. All rights reserved.',
  	"bottom_line" varchar,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "footer_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"pages_id" integer
  );
  
  CREATE TABLE "not_found" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"heading" varchar DEFAULT 'Page not found' NOT NULL,
  	"text" varchar DEFAULT 'It may have moved, or the link may be wrong.' NOT NULL,
  	"home_label" varchar DEFAULT 'Back to the home page' NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "llms_intro_key_facts" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"fact" varchar NOT NULL
  );
  
  CREATE TABLE "llms_intro" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"intro_heading" varchar DEFAULT 'About' NOT NULL,
  	"introduction" varchar,
  	"key_facts_heading" varchar DEFAULT 'Key facts' NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "pages_hero_links" ADD CONSTRAINT "pages_hero_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_hero_info" ADD CONSTRAINT "pages_hero_info_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_page_intro_links" ADD CONSTRAINT "pages_blocks_page_intro_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_page_intro"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_page_intro" ADD CONSTRAINT "pages_blocks_page_intro_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_text_links" ADD CONSTRAINT "pages_blocks_text_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_text"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_text" ADD CONSTRAINT "pages_blocks_text_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_text" ADD CONSTRAINT "pages_blocks_text_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_steps_steps" ADD CONSTRAINT "pages_blocks_steps_steps_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_steps"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_steps" ADD CONSTRAINT "pages_blocks_steps_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_fact_table_columns" ADD CONSTRAINT "pages_blocks_fact_table_columns_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_fact_table"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_fact_table_rows_cells" ADD CONSTRAINT "pages_blocks_fact_table_rows_cells_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_fact_table_rows"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_fact_table_rows" ADD CONSTRAINT "pages_blocks_fact_table_rows_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_fact_table"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_fact_table" ADD CONSTRAINT "pages_blocks_fact_table_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_comparison_rows" ADD CONSTRAINT "pages_blocks_comparison_rows_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_comparison"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_comparison" ADD CONSTRAINT "pages_blocks_comparison_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_cross_links_links" ADD CONSTRAINT "pages_blocks_cross_links_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_cross_links"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_cross_links" ADD CONSTRAINT "pages_blocks_cross_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_feature_cards_cards" ADD CONSTRAINT "pages_blocks_feature_cards_cards_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_feature_cards"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_feature_cards" ADD CONSTRAINT "pages_blocks_feature_cards_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_note" ADD CONSTRAINT "pages_blocks_note_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_formats_input_formats" ADD CONSTRAINT "pages_blocks_formats_input_formats_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_formats"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_formats_output_formats" ADD CONSTRAINT "pages_blocks_formats_output_formats_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_formats"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_formats" ADD CONSTRAINT "pages_blocks_formats_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_code" ADD CONSTRAINT "pages_blocks_code_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_download_cards_cards" ADD CONSTRAINT "pages_blocks_download_cards_cards_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_download_cards"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_download_cards" ADD CONSTRAINT "pages_blocks_download_cards_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_faq" ADD CONSTRAINT "pages_blocks_faq_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_app_section" ADD CONSTRAINT "pages_blocks_app_section_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_roadmap_statuses" ADD CONSTRAINT "pages_blocks_roadmap_statuses_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."pages_blocks_roadmap"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_roadmap_groups" ADD CONSTRAINT "pages_blocks_roadmap_groups_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_roadmap"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_roadmap" ADD CONSTRAINT "pages_blocks_roadmap_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages" ADD CONSTRAINT "pages_hero_media_id_media_id_fk" FOREIGN KEY ("hero_media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages" ADD CONSTRAINT "pages_hero_form_panel_form_id_forms_id_fk" FOREIGN KEY ("hero_form_panel_form_id") REFERENCES "public"."forms"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages" ADD CONSTRAINT "pages_hero_aside_image_id_media_id_fk" FOREIGN KEY ("hero_aside_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages" ADD CONSTRAINT "pages_meta_image_id_media_id_fk" FOREIGN KEY ("meta_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_rels" ADD CONSTRAINT "pages_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_rels" ADD CONSTRAINT "pages_rels_pages_fk" FOREIGN KEY ("pages_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_rels" ADD CONSTRAINT "pages_rels_faqs_fk" FOREIGN KEY ("faqs_id") REFERENCES "public"."faqs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_version_hero_links" ADD CONSTRAINT "_pages_v_version_hero_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_version_hero_info" ADD CONSTRAINT "_pages_v_version_hero_info_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_page_intro_links" ADD CONSTRAINT "_pages_v_blocks_page_intro_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_page_intro"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_page_intro" ADD CONSTRAINT "_pages_v_blocks_page_intro_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_text_links" ADD CONSTRAINT "_pages_v_blocks_text_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_text"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_text" ADD CONSTRAINT "_pages_v_blocks_text_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_text" ADD CONSTRAINT "_pages_v_blocks_text_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_steps_steps" ADD CONSTRAINT "_pages_v_blocks_steps_steps_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_steps"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_steps" ADD CONSTRAINT "_pages_v_blocks_steps_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_fact_table_columns" ADD CONSTRAINT "_pages_v_blocks_fact_table_columns_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_fact_table"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_fact_table_rows_cells" ADD CONSTRAINT "_pages_v_blocks_fact_table_rows_cells_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_fact_table_rows"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_fact_table_rows" ADD CONSTRAINT "_pages_v_blocks_fact_table_rows_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_fact_table"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_fact_table" ADD CONSTRAINT "_pages_v_blocks_fact_table_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_comparison_rows" ADD CONSTRAINT "_pages_v_blocks_comparison_rows_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_comparison"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_comparison" ADD CONSTRAINT "_pages_v_blocks_comparison_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_cross_links_links" ADD CONSTRAINT "_pages_v_blocks_cross_links_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_cross_links"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_cross_links" ADD CONSTRAINT "_pages_v_blocks_cross_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_feature_cards_cards" ADD CONSTRAINT "_pages_v_blocks_feature_cards_cards_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_feature_cards"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_feature_cards" ADD CONSTRAINT "_pages_v_blocks_feature_cards_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_note" ADD CONSTRAINT "_pages_v_blocks_note_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_formats_input_formats" ADD CONSTRAINT "_pages_v_blocks_formats_input_formats_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_formats"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_formats_output_formats" ADD CONSTRAINT "_pages_v_blocks_formats_output_formats_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_formats"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_formats" ADD CONSTRAINT "_pages_v_blocks_formats_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_code" ADD CONSTRAINT "_pages_v_blocks_code_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_download_cards_cards" ADD CONSTRAINT "_pages_v_blocks_download_cards_cards_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_download_cards"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_download_cards" ADD CONSTRAINT "_pages_v_blocks_download_cards_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_faq" ADD CONSTRAINT "_pages_v_blocks_faq_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_app_section" ADD CONSTRAINT "_pages_v_blocks_app_section_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_roadmap_statuses" ADD CONSTRAINT "_pages_v_blocks_roadmap_statuses_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_pages_v_blocks_roadmap"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_roadmap_groups" ADD CONSTRAINT "_pages_v_blocks_roadmap_groups_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_roadmap"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_roadmap" ADD CONSTRAINT "_pages_v_blocks_roadmap_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v" ADD CONSTRAINT "_pages_v_parent_id_pages_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v" ADD CONSTRAINT "_pages_v_version_hero_media_id_media_id_fk" FOREIGN KEY ("version_hero_media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v" ADD CONSTRAINT "_pages_v_version_hero_form_panel_form_id_forms_id_fk" FOREIGN KEY ("version_hero_form_panel_form_id") REFERENCES "public"."forms"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v" ADD CONSTRAINT "_pages_v_version_hero_aside_image_id_media_id_fk" FOREIGN KEY ("version_hero_aside_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v" ADD CONSTRAINT "_pages_v_version_meta_image_id_media_id_fk" FOREIGN KEY ("version_meta_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_rels" ADD CONSTRAINT "_pages_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_rels" ADD CONSTRAINT "_pages_v_rels_pages_fk" FOREIGN KEY ("pages_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_rels" ADD CONSTRAINT "_pages_v_rels_faqs_fk" FOREIGN KEY ("faqs_id") REFERENCES "public"."faqs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "faqs" ADD CONSTRAINT "faqs_topic_id_faq_topics_id_fk" FOREIGN KEY ("topic_id") REFERENCES "public"."faq_topics"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_faqs_v" ADD CONSTRAINT "_faqs_v_parent_id_faqs_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."faqs"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_faqs_v" ADD CONSTRAINT "_faqs_v_version_topic_id_faq_topics_id_fk" FOREIGN KEY ("version_topic_id") REFERENCES "public"."faq_topics"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "media" ADD CONSTRAINT "media_folder_id_payload_folders_id_fk" FOREIGN KEY ("folder_id") REFERENCES "public"."payload_folders"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "users_sessions" ADD CONSTRAINT "users_sessions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "redirects_rels" ADD CONSTRAINT "redirects_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."redirects"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "redirects_rels" ADD CONSTRAINT "redirects_rels_pages_fk" FOREIGN KEY ("pages_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "forms_blocks_checkbox" ADD CONSTRAINT "forms_blocks_checkbox_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."forms"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "forms_blocks_email" ADD CONSTRAINT "forms_blocks_email_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."forms"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "forms_blocks_message" ADD CONSTRAINT "forms_blocks_message_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."forms"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "forms_blocks_select_options" ADD CONSTRAINT "forms_blocks_select_options_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."forms_blocks_select"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "forms_blocks_select" ADD CONSTRAINT "forms_blocks_select_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."forms"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "forms_blocks_text" ADD CONSTRAINT "forms_blocks_text_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."forms"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "forms_blocks_textarea" ADD CONSTRAINT "forms_blocks_textarea_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."forms"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "forms_blocks_select_many_options" ADD CONSTRAINT "forms_blocks_select_many_options_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."forms_blocks_select_many"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "forms_blocks_select_many" ADD CONSTRAINT "forms_blocks_select_many_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."forms"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "forms_emails" ADD CONSTRAINT "forms_emails_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."forms"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "form_submissions_submission_data" ADD CONSTRAINT "form_submissions_submission_data_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."form_submissions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "form_submissions" ADD CONSTRAINT "form_submissions_form_id_forms_id_fk" FOREIGN KEY ("form_id") REFERENCES "public"."forms"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "two_factor" ADD CONSTRAINT "two_factor_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_jobs_log" ADD CONSTRAINT "payload_jobs_log_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."payload_jobs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_folders_folder_type" ADD CONSTRAINT "payload_folders_folder_type_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payload_folders"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_folders" ADD CONSTRAINT "payload_folders_folder_id_payload_folders_id_fk" FOREIGN KEY ("folder_id") REFERENCES "public"."payload_folders"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payload_locked_documents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_pages_fk" FOREIGN KEY ("pages_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_faqs_fk" FOREIGN KEY ("faqs_id") REFERENCES "public"."faqs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_faq_topics_fk" FOREIGN KEY ("faq_topics_id") REFERENCES "public"."faq_topics"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_roadmap_items_fk" FOREIGN KEY ("roadmap_items_id") REFERENCES "public"."roadmap_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_subscribers_fk" FOREIGN KEY ("subscribers_id") REFERENCES "public"."subscribers"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_redirects_fk" FOREIGN KEY ("redirects_id") REFERENCES "public"."redirects"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_forms_fk" FOREIGN KEY ("forms_id") REFERENCES "public"."forms"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_form_submissions_fk" FOREIGN KEY ("form_submissions_id") REFERENCES "public"."form_submissions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_two_factor_fk" FOREIGN KEY ("two_factor_id") REFERENCES "public"."two_factor"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_payload_folders_fk" FOREIGN KEY ("payload_folders_id") REFERENCES "public"."payload_folders"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payload_preferences"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "site_settings_contacts" ADD CONSTRAINT "site_settings_contacts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."site_settings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "site_settings_socials" ADD CONSTRAINT "site_settings_socials_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."site_settings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "site_settings_analytics_google_ads_conversions" ADD CONSTRAINT "site_settings_analytics_google_ads_conversions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."site_settings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "site_settings" ADD CONSTRAINT "site_settings_logo_id_media_id_fk" FOREIGN KEY ("logo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "site_settings" ADD CONSTRAINT "site_settings_seo_defaults_share_image_id_media_id_fk" FOREIGN KEY ("seo_defaults_share_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "site_settings" ADD CONSTRAINT "site_settings_seo_organisation_logo_id_media_id_fk" FOREIGN KEY ("seo_organisation_logo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "site_settings" ADD CONSTRAINT "site_settings_cookie_consent_banner_policy_page_id_pages_id_fk" FOREIGN KEY ("cookie_consent_banner_policy_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "email_settings_notify_emails" ADD CONSTRAINT "email_settings_notify_emails_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."email_settings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "email_settings" ADD CONSTRAINT "email_settings_logo_id_media_id_fk" FOREIGN KEY ("logo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "header_nav_items" ADD CONSTRAINT "header_nav_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."header"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "header_rels" ADD CONSTRAINT "header_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."header"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "header_rels" ADD CONSTRAINT "header_rels_pages_fk" FOREIGN KEY ("pages_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "footer_columns_links" ADD CONSTRAINT "footer_columns_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."footer_columns"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "footer_columns" ADD CONSTRAINT "footer_columns_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."footer"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "footer_rels" ADD CONSTRAINT "footer_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."footer"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "footer_rels" ADD CONSTRAINT "footer_rels_pages_fk" FOREIGN KEY ("pages_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "llms_intro_key_facts" ADD CONSTRAINT "llms_intro_key_facts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."llms_intro"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "pages_hero_links_order_idx" ON "pages_hero_links" USING btree ("_order");
  CREATE INDEX "pages_hero_links_parent_id_idx" ON "pages_hero_links" USING btree ("_parent_id");
  CREATE INDEX "pages_hero_info_order_idx" ON "pages_hero_info" USING btree ("_order");
  CREATE INDEX "pages_hero_info_parent_id_idx" ON "pages_hero_info" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_page_intro_links_order_idx" ON "pages_blocks_page_intro_links" USING btree ("_order");
  CREATE INDEX "pages_blocks_page_intro_links_parent_id_idx" ON "pages_blocks_page_intro_links" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_page_intro_order_idx" ON "pages_blocks_page_intro" USING btree ("_order");
  CREATE INDEX "pages_blocks_page_intro_parent_id_idx" ON "pages_blocks_page_intro" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_page_intro_path_idx" ON "pages_blocks_page_intro" USING btree ("_path");
  CREATE INDEX "pages_blocks_text_links_order_idx" ON "pages_blocks_text_links" USING btree ("_order");
  CREATE INDEX "pages_blocks_text_links_parent_id_idx" ON "pages_blocks_text_links" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_text_order_idx" ON "pages_blocks_text" USING btree ("_order");
  CREATE INDEX "pages_blocks_text_parent_id_idx" ON "pages_blocks_text" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_text_path_idx" ON "pages_blocks_text" USING btree ("_path");
  CREATE INDEX "pages_blocks_text_image_idx" ON "pages_blocks_text" USING btree ("image_id");
  CREATE INDEX "pages_blocks_steps_steps_order_idx" ON "pages_blocks_steps_steps" USING btree ("_order");
  CREATE INDEX "pages_blocks_steps_steps_parent_id_idx" ON "pages_blocks_steps_steps" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_steps_order_idx" ON "pages_blocks_steps" USING btree ("_order");
  CREATE INDEX "pages_blocks_steps_parent_id_idx" ON "pages_blocks_steps" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_steps_path_idx" ON "pages_blocks_steps" USING btree ("_path");
  CREATE INDEX "pages_blocks_fact_table_columns_order_idx" ON "pages_blocks_fact_table_columns" USING btree ("_order");
  CREATE INDEX "pages_blocks_fact_table_columns_parent_id_idx" ON "pages_blocks_fact_table_columns" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_fact_table_rows_cells_order_idx" ON "pages_blocks_fact_table_rows_cells" USING btree ("_order");
  CREATE INDEX "pages_blocks_fact_table_rows_cells_parent_id_idx" ON "pages_blocks_fact_table_rows_cells" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_fact_table_rows_order_idx" ON "pages_blocks_fact_table_rows" USING btree ("_order");
  CREATE INDEX "pages_blocks_fact_table_rows_parent_id_idx" ON "pages_blocks_fact_table_rows" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_fact_table_order_idx" ON "pages_blocks_fact_table" USING btree ("_order");
  CREATE INDEX "pages_blocks_fact_table_parent_id_idx" ON "pages_blocks_fact_table" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_fact_table_path_idx" ON "pages_blocks_fact_table" USING btree ("_path");
  CREATE INDEX "pages_blocks_comparison_rows_order_idx" ON "pages_blocks_comparison_rows" USING btree ("_order");
  CREATE INDEX "pages_blocks_comparison_rows_parent_id_idx" ON "pages_blocks_comparison_rows" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_comparison_order_idx" ON "pages_blocks_comparison" USING btree ("_order");
  CREATE INDEX "pages_blocks_comparison_parent_id_idx" ON "pages_blocks_comparison" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_comparison_path_idx" ON "pages_blocks_comparison" USING btree ("_path");
  CREATE INDEX "pages_blocks_cross_links_links_order_idx" ON "pages_blocks_cross_links_links" USING btree ("_order");
  CREATE INDEX "pages_blocks_cross_links_links_parent_id_idx" ON "pages_blocks_cross_links_links" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_cross_links_order_idx" ON "pages_blocks_cross_links" USING btree ("_order");
  CREATE INDEX "pages_blocks_cross_links_parent_id_idx" ON "pages_blocks_cross_links" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_cross_links_path_idx" ON "pages_blocks_cross_links" USING btree ("_path");
  CREATE INDEX "pages_blocks_feature_cards_cards_order_idx" ON "pages_blocks_feature_cards_cards" USING btree ("_order");
  CREATE INDEX "pages_blocks_feature_cards_cards_parent_id_idx" ON "pages_blocks_feature_cards_cards" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_feature_cards_order_idx" ON "pages_blocks_feature_cards" USING btree ("_order");
  CREATE INDEX "pages_blocks_feature_cards_parent_id_idx" ON "pages_blocks_feature_cards" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_feature_cards_path_idx" ON "pages_blocks_feature_cards" USING btree ("_path");
  CREATE INDEX "pages_blocks_note_order_idx" ON "pages_blocks_note" USING btree ("_order");
  CREATE INDEX "pages_blocks_note_parent_id_idx" ON "pages_blocks_note" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_note_path_idx" ON "pages_blocks_note" USING btree ("_path");
  CREATE INDEX "pages_blocks_formats_input_formats_order_idx" ON "pages_blocks_formats_input_formats" USING btree ("_order");
  CREATE INDEX "pages_blocks_formats_input_formats_parent_id_idx" ON "pages_blocks_formats_input_formats" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_formats_output_formats_order_idx" ON "pages_blocks_formats_output_formats" USING btree ("_order");
  CREATE INDEX "pages_blocks_formats_output_formats_parent_id_idx" ON "pages_blocks_formats_output_formats" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_formats_order_idx" ON "pages_blocks_formats" USING btree ("_order");
  CREATE INDEX "pages_blocks_formats_parent_id_idx" ON "pages_blocks_formats" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_formats_path_idx" ON "pages_blocks_formats" USING btree ("_path");
  CREATE INDEX "pages_blocks_code_order_idx" ON "pages_blocks_code" USING btree ("_order");
  CREATE INDEX "pages_blocks_code_parent_id_idx" ON "pages_blocks_code" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_code_path_idx" ON "pages_blocks_code" USING btree ("_path");
  CREATE INDEX "pages_blocks_download_cards_cards_order_idx" ON "pages_blocks_download_cards_cards" USING btree ("_order");
  CREATE INDEX "pages_blocks_download_cards_cards_parent_id_idx" ON "pages_blocks_download_cards_cards" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_download_cards_order_idx" ON "pages_blocks_download_cards" USING btree ("_order");
  CREATE INDEX "pages_blocks_download_cards_parent_id_idx" ON "pages_blocks_download_cards" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_download_cards_path_idx" ON "pages_blocks_download_cards" USING btree ("_path");
  CREATE INDEX "pages_blocks_faq_order_idx" ON "pages_blocks_faq" USING btree ("_order");
  CREATE INDEX "pages_blocks_faq_parent_id_idx" ON "pages_blocks_faq" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_faq_path_idx" ON "pages_blocks_faq" USING btree ("_path");
  CREATE INDEX "pages_blocks_app_section_order_idx" ON "pages_blocks_app_section" USING btree ("_order");
  CREATE INDEX "pages_blocks_app_section_parent_id_idx" ON "pages_blocks_app_section" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_app_section_path_idx" ON "pages_blocks_app_section" USING btree ("_path");
  CREATE INDEX "pages_blocks_roadmap_statuses_order_idx" ON "pages_blocks_roadmap_statuses" USING btree ("order");
  CREATE INDEX "pages_blocks_roadmap_statuses_parent_idx" ON "pages_blocks_roadmap_statuses" USING btree ("parent_id");
  CREATE INDEX "pages_blocks_roadmap_groups_order_idx" ON "pages_blocks_roadmap_groups" USING btree ("_order");
  CREATE INDEX "pages_blocks_roadmap_groups_parent_id_idx" ON "pages_blocks_roadmap_groups" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_roadmap_order_idx" ON "pages_blocks_roadmap" USING btree ("_order");
  CREATE INDEX "pages_blocks_roadmap_parent_id_idx" ON "pages_blocks_roadmap" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_roadmap_path_idx" ON "pages_blocks_roadmap" USING btree ("_path");
  CREATE INDEX "pages_hero_hero_media_idx" ON "pages" USING btree ("hero_media_id");
  CREATE INDEX "pages_hero_form_panel_hero_form_panel_form_idx" ON "pages" USING btree ("hero_form_panel_form_id");
  CREATE INDEX "pages_hero_hero_aside_image_idx" ON "pages" USING btree ("hero_aside_image_id");
  CREATE INDEX "pages_meta_meta_image_idx" ON "pages" USING btree ("meta_image_id");
  CREATE INDEX "pages_slug_idx" ON "pages" USING btree ("slug");
  CREATE UNIQUE INDEX "pages_path_idx" ON "pages" USING btree ("path");
  CREATE INDEX "pages_updated_at_idx" ON "pages" USING btree ("updated_at");
  CREATE INDEX "pages_created_at_idx" ON "pages" USING btree ("created_at");
  CREATE INDEX "pages__status_idx" ON "pages" USING btree ("_status");
  CREATE INDEX "pages_rels_order_idx" ON "pages_rels" USING btree ("order");
  CREATE INDEX "pages_rels_parent_idx" ON "pages_rels" USING btree ("parent_id");
  CREATE INDEX "pages_rels_path_idx" ON "pages_rels" USING btree ("path");
  CREATE INDEX "pages_rels_pages_id_idx" ON "pages_rels" USING btree ("pages_id");
  CREATE INDEX "pages_rels_faqs_id_idx" ON "pages_rels" USING btree ("faqs_id");
  CREATE INDEX "_pages_v_version_hero_links_order_idx" ON "_pages_v_version_hero_links" USING btree ("_order");
  CREATE INDEX "_pages_v_version_hero_links_parent_id_idx" ON "_pages_v_version_hero_links" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_version_hero_info_order_idx" ON "_pages_v_version_hero_info" USING btree ("_order");
  CREATE INDEX "_pages_v_version_hero_info_parent_id_idx" ON "_pages_v_version_hero_info" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_page_intro_links_order_idx" ON "_pages_v_blocks_page_intro_links" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_page_intro_links_parent_id_idx" ON "_pages_v_blocks_page_intro_links" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_page_intro_order_idx" ON "_pages_v_blocks_page_intro" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_page_intro_parent_id_idx" ON "_pages_v_blocks_page_intro" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_page_intro_path_idx" ON "_pages_v_blocks_page_intro" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_text_links_order_idx" ON "_pages_v_blocks_text_links" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_text_links_parent_id_idx" ON "_pages_v_blocks_text_links" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_text_order_idx" ON "_pages_v_blocks_text" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_text_parent_id_idx" ON "_pages_v_blocks_text" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_text_path_idx" ON "_pages_v_blocks_text" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_text_image_idx" ON "_pages_v_blocks_text" USING btree ("image_id");
  CREATE INDEX "_pages_v_blocks_steps_steps_order_idx" ON "_pages_v_blocks_steps_steps" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_steps_steps_parent_id_idx" ON "_pages_v_blocks_steps_steps" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_steps_order_idx" ON "_pages_v_blocks_steps" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_steps_parent_id_idx" ON "_pages_v_blocks_steps" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_steps_path_idx" ON "_pages_v_blocks_steps" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_fact_table_columns_order_idx" ON "_pages_v_blocks_fact_table_columns" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_fact_table_columns_parent_id_idx" ON "_pages_v_blocks_fact_table_columns" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_fact_table_rows_cells_order_idx" ON "_pages_v_blocks_fact_table_rows_cells" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_fact_table_rows_cells_parent_id_idx" ON "_pages_v_blocks_fact_table_rows_cells" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_fact_table_rows_order_idx" ON "_pages_v_blocks_fact_table_rows" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_fact_table_rows_parent_id_idx" ON "_pages_v_blocks_fact_table_rows" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_fact_table_order_idx" ON "_pages_v_blocks_fact_table" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_fact_table_parent_id_idx" ON "_pages_v_blocks_fact_table" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_fact_table_path_idx" ON "_pages_v_blocks_fact_table" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_comparison_rows_order_idx" ON "_pages_v_blocks_comparison_rows" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_comparison_rows_parent_id_idx" ON "_pages_v_blocks_comparison_rows" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_comparison_order_idx" ON "_pages_v_blocks_comparison" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_comparison_parent_id_idx" ON "_pages_v_blocks_comparison" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_comparison_path_idx" ON "_pages_v_blocks_comparison" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_cross_links_links_order_idx" ON "_pages_v_blocks_cross_links_links" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_cross_links_links_parent_id_idx" ON "_pages_v_blocks_cross_links_links" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_cross_links_order_idx" ON "_pages_v_blocks_cross_links" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_cross_links_parent_id_idx" ON "_pages_v_blocks_cross_links" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_cross_links_path_idx" ON "_pages_v_blocks_cross_links" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_feature_cards_cards_order_idx" ON "_pages_v_blocks_feature_cards_cards" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_feature_cards_cards_parent_id_idx" ON "_pages_v_blocks_feature_cards_cards" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_feature_cards_order_idx" ON "_pages_v_blocks_feature_cards" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_feature_cards_parent_id_idx" ON "_pages_v_blocks_feature_cards" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_feature_cards_path_idx" ON "_pages_v_blocks_feature_cards" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_note_order_idx" ON "_pages_v_blocks_note" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_note_parent_id_idx" ON "_pages_v_blocks_note" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_note_path_idx" ON "_pages_v_blocks_note" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_formats_input_formats_order_idx" ON "_pages_v_blocks_formats_input_formats" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_formats_input_formats_parent_id_idx" ON "_pages_v_blocks_formats_input_formats" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_formats_output_formats_order_idx" ON "_pages_v_blocks_formats_output_formats" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_formats_output_formats_parent_id_idx" ON "_pages_v_blocks_formats_output_formats" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_formats_order_idx" ON "_pages_v_blocks_formats" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_formats_parent_id_idx" ON "_pages_v_blocks_formats" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_formats_path_idx" ON "_pages_v_blocks_formats" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_code_order_idx" ON "_pages_v_blocks_code" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_code_parent_id_idx" ON "_pages_v_blocks_code" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_code_path_idx" ON "_pages_v_blocks_code" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_download_cards_cards_order_idx" ON "_pages_v_blocks_download_cards_cards" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_download_cards_cards_parent_id_idx" ON "_pages_v_blocks_download_cards_cards" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_download_cards_order_idx" ON "_pages_v_blocks_download_cards" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_download_cards_parent_id_idx" ON "_pages_v_blocks_download_cards" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_download_cards_path_idx" ON "_pages_v_blocks_download_cards" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_faq_order_idx" ON "_pages_v_blocks_faq" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_faq_parent_id_idx" ON "_pages_v_blocks_faq" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_faq_path_idx" ON "_pages_v_blocks_faq" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_app_section_order_idx" ON "_pages_v_blocks_app_section" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_app_section_parent_id_idx" ON "_pages_v_blocks_app_section" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_app_section_path_idx" ON "_pages_v_blocks_app_section" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_roadmap_statuses_order_idx" ON "_pages_v_blocks_roadmap_statuses" USING btree ("order");
  CREATE INDEX "_pages_v_blocks_roadmap_statuses_parent_idx" ON "_pages_v_blocks_roadmap_statuses" USING btree ("parent_id");
  CREATE INDEX "_pages_v_blocks_roadmap_groups_order_idx" ON "_pages_v_blocks_roadmap_groups" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_roadmap_groups_parent_id_idx" ON "_pages_v_blocks_roadmap_groups" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_roadmap_order_idx" ON "_pages_v_blocks_roadmap" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_roadmap_parent_id_idx" ON "_pages_v_blocks_roadmap" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_roadmap_path_idx" ON "_pages_v_blocks_roadmap" USING btree ("_path");
  CREATE INDEX "_pages_v_parent_idx" ON "_pages_v" USING btree ("parent_id");
  CREATE INDEX "_pages_v_version_hero_version_hero_media_idx" ON "_pages_v" USING btree ("version_hero_media_id");
  CREATE INDEX "_pages_v_version_hero_form_panel_version_hero_form_panel_idx" ON "_pages_v" USING btree ("version_hero_form_panel_form_id");
  CREATE INDEX "_pages_v_version_hero_version_hero_aside_image_idx" ON "_pages_v" USING btree ("version_hero_aside_image_id");
  CREATE INDEX "_pages_v_version_meta_version_meta_image_idx" ON "_pages_v" USING btree ("version_meta_image_id");
  CREATE INDEX "_pages_v_version_version_slug_idx" ON "_pages_v" USING btree ("version_slug");
  CREATE INDEX "_pages_v_version_version_path_idx" ON "_pages_v" USING btree ("version_path");
  CREATE INDEX "_pages_v_version_version_updated_at_idx" ON "_pages_v" USING btree ("version_updated_at");
  CREATE INDEX "_pages_v_version_version_created_at_idx" ON "_pages_v" USING btree ("version_created_at");
  CREATE INDEX "_pages_v_version_version__status_idx" ON "_pages_v" USING btree ("version__status");
  CREATE INDEX "_pages_v_created_at_idx" ON "_pages_v" USING btree ("created_at");
  CREATE INDEX "_pages_v_updated_at_idx" ON "_pages_v" USING btree ("updated_at");
  CREATE INDEX "_pages_v_latest_idx" ON "_pages_v" USING btree ("latest");
  CREATE INDEX "_pages_v_autosave_idx" ON "_pages_v" USING btree ("autosave");
  CREATE INDEX "_pages_v_rels_order_idx" ON "_pages_v_rels" USING btree ("order");
  CREATE INDEX "_pages_v_rels_parent_idx" ON "_pages_v_rels" USING btree ("parent_id");
  CREATE INDEX "_pages_v_rels_path_idx" ON "_pages_v_rels" USING btree ("path");
  CREATE INDEX "_pages_v_rels_pages_id_idx" ON "_pages_v_rels" USING btree ("pages_id");
  CREATE INDEX "_pages_v_rels_faqs_id_idx" ON "_pages_v_rels" USING btree ("faqs_id");
  CREATE INDEX "faqs__order_idx" ON "faqs" USING btree ("_order");
  CREATE INDEX "faqs_topic_idx" ON "faqs" USING btree ("topic_id");
  CREATE INDEX "faqs_updated_at_idx" ON "faqs" USING btree ("updated_at");
  CREATE INDEX "faqs_created_at_idx" ON "faqs" USING btree ("created_at");
  CREATE INDEX "faqs__status_idx" ON "faqs" USING btree ("_status");
  CREATE INDEX "_faqs_v_parent_idx" ON "_faqs_v" USING btree ("parent_id");
  CREATE INDEX "_faqs_v_version_version__order_idx" ON "_faqs_v" USING btree ("version__order");
  CREATE INDEX "_faqs_v_version_version_topic_idx" ON "_faqs_v" USING btree ("version_topic_id");
  CREATE INDEX "_faqs_v_version_version_updated_at_idx" ON "_faqs_v" USING btree ("version_updated_at");
  CREATE INDEX "_faqs_v_version_version_created_at_idx" ON "_faqs_v" USING btree ("version_created_at");
  CREATE INDEX "_faqs_v_version_version__status_idx" ON "_faqs_v" USING btree ("version__status");
  CREATE INDEX "_faqs_v_created_at_idx" ON "_faqs_v" USING btree ("created_at");
  CREATE INDEX "_faqs_v_updated_at_idx" ON "_faqs_v" USING btree ("updated_at");
  CREATE INDEX "_faqs_v_latest_idx" ON "_faqs_v" USING btree ("latest");
  CREATE INDEX "faq_topics__order_idx" ON "faq_topics" USING btree ("_order");
  CREATE INDEX "faq_topics_updated_at_idx" ON "faq_topics" USING btree ("updated_at");
  CREATE INDEX "faq_topics_created_at_idx" ON "faq_topics" USING btree ("created_at");
  CREATE INDEX "roadmap_items__order_idx" ON "roadmap_items" USING btree ("_order");
  CREATE INDEX "roadmap_items_status_idx" ON "roadmap_items" USING btree ("status");
  CREATE INDEX "roadmap_items_app_idx" ON "roadmap_items" USING btree ("app");
  CREATE INDEX "roadmap_items_updated_at_idx" ON "roadmap_items" USING btree ("updated_at");
  CREATE INDEX "roadmap_items_created_at_idx" ON "roadmap_items" USING btree ("created_at");
  CREATE INDEX "media_folder_idx" ON "media" USING btree ("folder_id");
  CREATE INDEX "media_updated_at_idx" ON "media" USING btree ("updated_at");
  CREATE INDEX "media_created_at_idx" ON "media" USING btree ("created_at");
  CREATE UNIQUE INDEX "media_filename_idx" ON "media" USING btree ("filename");
  CREATE INDEX "media_sizes_thumbnail_sizes_thumbnail_filename_idx" ON "media" USING btree ("sizes_thumbnail_filename");
  CREATE INDEX "media_sizes_square_sizes_square_filename_idx" ON "media" USING btree ("sizes_square_filename");
  CREATE INDEX "media_sizes_small_sizes_small_filename_idx" ON "media" USING btree ("sizes_small_filename");
  CREATE INDEX "media_sizes_medium_sizes_medium_filename_idx" ON "media" USING btree ("sizes_medium_filename");
  CREATE INDEX "media_sizes_large_sizes_large_filename_idx" ON "media" USING btree ("sizes_large_filename");
  CREATE INDEX "media_sizes_xlarge_sizes_xlarge_filename_idx" ON "media" USING btree ("sizes_xlarge_filename");
  CREATE INDEX "media_sizes_og_sizes_og_filename_idx" ON "media" USING btree ("sizes_og_filename");
  CREATE UNIQUE INDEX "subscribers_email_idx" ON "subscribers" USING btree ("email");
  CREATE INDEX "subscribers_updated_at_idx" ON "subscribers" USING btree ("updated_at");
  CREATE INDEX "subscribers_created_at_idx" ON "subscribers" USING btree ("created_at");
  CREATE INDEX "users_sessions_order_idx" ON "users_sessions" USING btree ("_order");
  CREATE INDEX "users_sessions_parent_id_idx" ON "users_sessions" USING btree ("_parent_id");
  CREATE INDEX "users_updated_at_idx" ON "users" USING btree ("updated_at");
  CREATE INDEX "users_created_at_idx" ON "users" USING btree ("created_at");
  CREATE UNIQUE INDEX "users_email_idx" ON "users" USING btree ("email");
  CREATE UNIQUE INDEX "redirects_from_idx" ON "redirects" USING btree ("from");
  CREATE INDEX "redirects_updated_at_idx" ON "redirects" USING btree ("updated_at");
  CREATE INDEX "redirects_created_at_idx" ON "redirects" USING btree ("created_at");
  CREATE INDEX "redirects_rels_order_idx" ON "redirects_rels" USING btree ("order");
  CREATE INDEX "redirects_rels_parent_idx" ON "redirects_rels" USING btree ("parent_id");
  CREATE INDEX "redirects_rels_path_idx" ON "redirects_rels" USING btree ("path");
  CREATE INDEX "redirects_rels_pages_id_idx" ON "redirects_rels" USING btree ("pages_id");
  CREATE INDEX "forms_blocks_checkbox_order_idx" ON "forms_blocks_checkbox" USING btree ("_order");
  CREATE INDEX "forms_blocks_checkbox_parent_id_idx" ON "forms_blocks_checkbox" USING btree ("_parent_id");
  CREATE INDEX "forms_blocks_checkbox_path_idx" ON "forms_blocks_checkbox" USING btree ("_path");
  CREATE INDEX "forms_blocks_email_order_idx" ON "forms_blocks_email" USING btree ("_order");
  CREATE INDEX "forms_blocks_email_parent_id_idx" ON "forms_blocks_email" USING btree ("_parent_id");
  CREATE INDEX "forms_blocks_email_path_idx" ON "forms_blocks_email" USING btree ("_path");
  CREATE INDEX "forms_blocks_message_order_idx" ON "forms_blocks_message" USING btree ("_order");
  CREATE INDEX "forms_blocks_message_parent_id_idx" ON "forms_blocks_message" USING btree ("_parent_id");
  CREATE INDEX "forms_blocks_message_path_idx" ON "forms_blocks_message" USING btree ("_path");
  CREATE INDEX "forms_blocks_select_options_order_idx" ON "forms_blocks_select_options" USING btree ("_order");
  CREATE INDEX "forms_blocks_select_options_parent_id_idx" ON "forms_blocks_select_options" USING btree ("_parent_id");
  CREATE INDEX "forms_blocks_select_order_idx" ON "forms_blocks_select" USING btree ("_order");
  CREATE INDEX "forms_blocks_select_parent_id_idx" ON "forms_blocks_select" USING btree ("_parent_id");
  CREATE INDEX "forms_blocks_select_path_idx" ON "forms_blocks_select" USING btree ("_path");
  CREATE INDEX "forms_blocks_text_order_idx" ON "forms_blocks_text" USING btree ("_order");
  CREATE INDEX "forms_blocks_text_parent_id_idx" ON "forms_blocks_text" USING btree ("_parent_id");
  CREATE INDEX "forms_blocks_text_path_idx" ON "forms_blocks_text" USING btree ("_path");
  CREATE INDEX "forms_blocks_textarea_order_idx" ON "forms_blocks_textarea" USING btree ("_order");
  CREATE INDEX "forms_blocks_textarea_parent_id_idx" ON "forms_blocks_textarea" USING btree ("_parent_id");
  CREATE INDEX "forms_blocks_textarea_path_idx" ON "forms_blocks_textarea" USING btree ("_path");
  CREATE INDEX "forms_blocks_select_many_options_order_idx" ON "forms_blocks_select_many_options" USING btree ("_order");
  CREATE INDEX "forms_blocks_select_many_options_parent_id_idx" ON "forms_blocks_select_many_options" USING btree ("_parent_id");
  CREATE INDEX "forms_blocks_select_many_order_idx" ON "forms_blocks_select_many" USING btree ("_order");
  CREATE INDEX "forms_blocks_select_many_parent_id_idx" ON "forms_blocks_select_many" USING btree ("_parent_id");
  CREATE INDEX "forms_blocks_select_many_path_idx" ON "forms_blocks_select_many" USING btree ("_path");
  CREATE INDEX "forms_emails_order_idx" ON "forms_emails" USING btree ("_order");
  CREATE INDEX "forms_emails_parent_id_idx" ON "forms_emails" USING btree ("_parent_id");
  CREATE INDEX "forms_updated_at_idx" ON "forms" USING btree ("updated_at");
  CREATE INDEX "forms_created_at_idx" ON "forms" USING btree ("created_at");
  CREATE INDEX "form_submissions_submission_data_order_idx" ON "form_submissions_submission_data" USING btree ("_order");
  CREATE INDEX "form_submissions_submission_data_parent_id_idx" ON "form_submissions_submission_data" USING btree ("_parent_id");
  CREATE INDEX "form_submissions_form_idx" ON "form_submissions" USING btree ("form_id");
  CREATE INDEX "form_submissions_sender_idx" ON "form_submissions" USING btree ("sender");
  CREATE INDEX "form_submissions_updated_at_idx" ON "form_submissions" USING btree ("updated_at");
  CREATE INDEX "form_submissions_created_at_idx" ON "form_submissions" USING btree ("created_at");
  CREATE UNIQUE INDEX "two_factor_user_idx" ON "two_factor" USING btree ("user_id");
  CREATE INDEX "two_factor_updated_at_idx" ON "two_factor" USING btree ("updated_at");
  CREATE INDEX "two_factor_created_at_idx" ON "two_factor" USING btree ("created_at");
  CREATE UNIQUE INDEX "payload_kv_key_idx" ON "payload_kv" USING btree ("key");
  CREATE INDEX "payload_jobs_log_order_idx" ON "payload_jobs_log" USING btree ("_order");
  CREATE INDEX "payload_jobs_log_parent_id_idx" ON "payload_jobs_log" USING btree ("_parent_id");
  CREATE INDEX "payload_jobs_completed_at_idx" ON "payload_jobs" USING btree ("completed_at");
  CREATE INDEX "payload_jobs_total_tried_idx" ON "payload_jobs" USING btree ("total_tried");
  CREATE INDEX "payload_jobs_has_error_idx" ON "payload_jobs" USING btree ("has_error");
  CREATE INDEX "payload_jobs_task_slug_idx" ON "payload_jobs" USING btree ("task_slug");
  CREATE INDEX "payload_jobs_queue_idx" ON "payload_jobs" USING btree ("queue");
  CREATE INDEX "payload_jobs_wait_until_idx" ON "payload_jobs" USING btree ("wait_until");
  CREATE INDEX "payload_jobs_processing_idx" ON "payload_jobs" USING btree ("processing");
  CREATE INDEX "payload_jobs_updated_at_idx" ON "payload_jobs" USING btree ("updated_at");
  CREATE INDEX "payload_jobs_created_at_idx" ON "payload_jobs" USING btree ("created_at");
  CREATE INDEX "payload_folders_folder_type_order_idx" ON "payload_folders_folder_type" USING btree ("order");
  CREATE INDEX "payload_folders_folder_type_parent_idx" ON "payload_folders_folder_type" USING btree ("parent_id");
  CREATE INDEX "payload_folders_name_idx" ON "payload_folders" USING btree ("name");
  CREATE INDEX "payload_folders_folder_idx" ON "payload_folders" USING btree ("folder_id");
  CREATE INDEX "payload_folders_updated_at_idx" ON "payload_folders" USING btree ("updated_at");
  CREATE INDEX "payload_folders_created_at_idx" ON "payload_folders" USING btree ("created_at");
  CREATE INDEX "payload_locked_documents_global_slug_idx" ON "payload_locked_documents" USING btree ("global_slug");
  CREATE INDEX "payload_locked_documents_updated_at_idx" ON "payload_locked_documents" USING btree ("updated_at");
  CREATE INDEX "payload_locked_documents_created_at_idx" ON "payload_locked_documents" USING btree ("created_at");
  CREATE INDEX "payload_locked_documents_rels_order_idx" ON "payload_locked_documents_rels" USING btree ("order");
  CREATE INDEX "payload_locked_documents_rels_parent_idx" ON "payload_locked_documents_rels" USING btree ("parent_id");
  CREATE INDEX "payload_locked_documents_rels_path_idx" ON "payload_locked_documents_rels" USING btree ("path");
  CREATE INDEX "payload_locked_documents_rels_pages_id_idx" ON "payload_locked_documents_rels" USING btree ("pages_id");
  CREATE INDEX "payload_locked_documents_rels_faqs_id_idx" ON "payload_locked_documents_rels" USING btree ("faqs_id");
  CREATE INDEX "payload_locked_documents_rels_faq_topics_id_idx" ON "payload_locked_documents_rels" USING btree ("faq_topics_id");
  CREATE INDEX "payload_locked_documents_rels_roadmap_items_id_idx" ON "payload_locked_documents_rels" USING btree ("roadmap_items_id");
  CREATE INDEX "payload_locked_documents_rels_media_id_idx" ON "payload_locked_documents_rels" USING btree ("media_id");
  CREATE INDEX "payload_locked_documents_rels_subscribers_id_idx" ON "payload_locked_documents_rels" USING btree ("subscribers_id");
  CREATE INDEX "payload_locked_documents_rels_users_id_idx" ON "payload_locked_documents_rels" USING btree ("users_id");
  CREATE INDEX "payload_locked_documents_rels_redirects_id_idx" ON "payload_locked_documents_rels" USING btree ("redirects_id");
  CREATE INDEX "payload_locked_documents_rels_forms_id_idx" ON "payload_locked_documents_rels" USING btree ("forms_id");
  CREATE INDEX "payload_locked_documents_rels_form_submissions_id_idx" ON "payload_locked_documents_rels" USING btree ("form_submissions_id");
  CREATE INDEX "payload_locked_documents_rels_two_factor_id_idx" ON "payload_locked_documents_rels" USING btree ("two_factor_id");
  CREATE INDEX "payload_locked_documents_rels_payload_folders_id_idx" ON "payload_locked_documents_rels" USING btree ("payload_folders_id");
  CREATE INDEX "payload_preferences_key_idx" ON "payload_preferences" USING btree ("key");
  CREATE INDEX "payload_preferences_updated_at_idx" ON "payload_preferences" USING btree ("updated_at");
  CREATE INDEX "payload_preferences_created_at_idx" ON "payload_preferences" USING btree ("created_at");
  CREATE INDEX "payload_preferences_rels_order_idx" ON "payload_preferences_rels" USING btree ("order");
  CREATE INDEX "payload_preferences_rels_parent_idx" ON "payload_preferences_rels" USING btree ("parent_id");
  CREATE INDEX "payload_preferences_rels_path_idx" ON "payload_preferences_rels" USING btree ("path");
  CREATE INDEX "payload_preferences_rels_users_id_idx" ON "payload_preferences_rels" USING btree ("users_id");
  CREATE INDEX "payload_migrations_updated_at_idx" ON "payload_migrations" USING btree ("updated_at");
  CREATE INDEX "payload_migrations_created_at_idx" ON "payload_migrations" USING btree ("created_at");
  CREATE INDEX "site_settings_contacts_order_idx" ON "site_settings_contacts" USING btree ("_order");
  CREATE INDEX "site_settings_contacts_parent_id_idx" ON "site_settings_contacts" USING btree ("_parent_id");
  CREATE INDEX "site_settings_socials_order_idx" ON "site_settings_socials" USING btree ("_order");
  CREATE INDEX "site_settings_socials_parent_id_idx" ON "site_settings_socials" USING btree ("_parent_id");
  CREATE INDEX "site_settings_analytics_google_ads_conversions_order_idx" ON "site_settings_analytics_google_ads_conversions" USING btree ("_order");
  CREATE INDEX "site_settings_analytics_google_ads_conversions_parent_id_idx" ON "site_settings_analytics_google_ads_conversions" USING btree ("_parent_id");
  CREATE INDEX "site_settings_logo_idx" ON "site_settings" USING btree ("logo_id");
  CREATE INDEX "site_settings_seo_defaults_seo_defaults_share_image_idx" ON "site_settings" USING btree ("seo_defaults_share_image_id");
  CREATE INDEX "site_settings_seo_organisation_seo_organisation_logo_idx" ON "site_settings" USING btree ("seo_organisation_logo_id");
  CREATE INDEX "site_settings_cookie_consent_banner_cookie_consent_banne_idx" ON "site_settings" USING btree ("cookie_consent_banner_policy_page_id");
  CREATE INDEX "email_settings_notify_emails_order_idx" ON "email_settings_notify_emails" USING btree ("_order");
  CREATE INDEX "email_settings_notify_emails_parent_id_idx" ON "email_settings_notify_emails" USING btree ("_parent_id");
  CREATE INDEX "email_settings_logo_idx" ON "email_settings" USING btree ("logo_id");
  CREATE INDEX "header_nav_items_order_idx" ON "header_nav_items" USING btree ("_order");
  CREATE INDEX "header_nav_items_parent_id_idx" ON "header_nav_items" USING btree ("_parent_id");
  CREATE INDEX "header_rels_order_idx" ON "header_rels" USING btree ("order");
  CREATE INDEX "header_rels_parent_idx" ON "header_rels" USING btree ("parent_id");
  CREATE INDEX "header_rels_path_idx" ON "header_rels" USING btree ("path");
  CREATE INDEX "header_rels_pages_id_idx" ON "header_rels" USING btree ("pages_id");
  CREATE INDEX "footer_columns_links_order_idx" ON "footer_columns_links" USING btree ("_order");
  CREATE INDEX "footer_columns_links_parent_id_idx" ON "footer_columns_links" USING btree ("_parent_id");
  CREATE INDEX "footer_columns_order_idx" ON "footer_columns" USING btree ("_order");
  CREATE INDEX "footer_columns_parent_id_idx" ON "footer_columns" USING btree ("_parent_id");
  CREATE INDEX "footer_rels_order_idx" ON "footer_rels" USING btree ("order");
  CREATE INDEX "footer_rels_parent_idx" ON "footer_rels" USING btree ("parent_id");
  CREATE INDEX "footer_rels_path_idx" ON "footer_rels" USING btree ("path");
  CREATE INDEX "footer_rels_pages_id_idx" ON "footer_rels" USING btree ("pages_id");
  CREATE INDEX "llms_intro_key_facts_order_idx" ON "llms_intro_key_facts" USING btree ("_order");
  CREATE INDEX "llms_intro_key_facts_parent_id_idx" ON "llms_intro_key_facts" USING btree ("_parent_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "pages_hero_links" CASCADE;
  DROP TABLE "pages_hero_info" CASCADE;
  DROP TABLE "pages_blocks_page_intro_links" CASCADE;
  DROP TABLE "pages_blocks_page_intro" CASCADE;
  DROP TABLE "pages_blocks_text_links" CASCADE;
  DROP TABLE "pages_blocks_text" CASCADE;
  DROP TABLE "pages_blocks_steps_steps" CASCADE;
  DROP TABLE "pages_blocks_steps" CASCADE;
  DROP TABLE "pages_blocks_fact_table_columns" CASCADE;
  DROP TABLE "pages_blocks_fact_table_rows_cells" CASCADE;
  DROP TABLE "pages_blocks_fact_table_rows" CASCADE;
  DROP TABLE "pages_blocks_fact_table" CASCADE;
  DROP TABLE "pages_blocks_comparison_rows" CASCADE;
  DROP TABLE "pages_blocks_comparison" CASCADE;
  DROP TABLE "pages_blocks_cross_links_links" CASCADE;
  DROP TABLE "pages_blocks_cross_links" CASCADE;
  DROP TABLE "pages_blocks_feature_cards_cards" CASCADE;
  DROP TABLE "pages_blocks_feature_cards" CASCADE;
  DROP TABLE "pages_blocks_note" CASCADE;
  DROP TABLE "pages_blocks_formats_input_formats" CASCADE;
  DROP TABLE "pages_blocks_formats_output_formats" CASCADE;
  DROP TABLE "pages_blocks_formats" CASCADE;
  DROP TABLE "pages_blocks_code" CASCADE;
  DROP TABLE "pages_blocks_download_cards_cards" CASCADE;
  DROP TABLE "pages_blocks_download_cards" CASCADE;
  DROP TABLE "pages_blocks_faq" CASCADE;
  DROP TABLE "pages_blocks_app_section" CASCADE;
  DROP TABLE "pages_blocks_roadmap_statuses" CASCADE;
  DROP TABLE "pages_blocks_roadmap_groups" CASCADE;
  DROP TABLE "pages_blocks_roadmap" CASCADE;
  DROP TABLE "pages" CASCADE;
  DROP TABLE "pages_rels" CASCADE;
  DROP TABLE "_pages_v_version_hero_links" CASCADE;
  DROP TABLE "_pages_v_version_hero_info" CASCADE;
  DROP TABLE "_pages_v_blocks_page_intro_links" CASCADE;
  DROP TABLE "_pages_v_blocks_page_intro" CASCADE;
  DROP TABLE "_pages_v_blocks_text_links" CASCADE;
  DROP TABLE "_pages_v_blocks_text" CASCADE;
  DROP TABLE "_pages_v_blocks_steps_steps" CASCADE;
  DROP TABLE "_pages_v_blocks_steps" CASCADE;
  DROP TABLE "_pages_v_blocks_fact_table_columns" CASCADE;
  DROP TABLE "_pages_v_blocks_fact_table_rows_cells" CASCADE;
  DROP TABLE "_pages_v_blocks_fact_table_rows" CASCADE;
  DROP TABLE "_pages_v_blocks_fact_table" CASCADE;
  DROP TABLE "_pages_v_blocks_comparison_rows" CASCADE;
  DROP TABLE "_pages_v_blocks_comparison" CASCADE;
  DROP TABLE "_pages_v_blocks_cross_links_links" CASCADE;
  DROP TABLE "_pages_v_blocks_cross_links" CASCADE;
  DROP TABLE "_pages_v_blocks_feature_cards_cards" CASCADE;
  DROP TABLE "_pages_v_blocks_feature_cards" CASCADE;
  DROP TABLE "_pages_v_blocks_note" CASCADE;
  DROP TABLE "_pages_v_blocks_formats_input_formats" CASCADE;
  DROP TABLE "_pages_v_blocks_formats_output_formats" CASCADE;
  DROP TABLE "_pages_v_blocks_formats" CASCADE;
  DROP TABLE "_pages_v_blocks_code" CASCADE;
  DROP TABLE "_pages_v_blocks_download_cards_cards" CASCADE;
  DROP TABLE "_pages_v_blocks_download_cards" CASCADE;
  DROP TABLE "_pages_v_blocks_faq" CASCADE;
  DROP TABLE "_pages_v_blocks_app_section" CASCADE;
  DROP TABLE "_pages_v_blocks_roadmap_statuses" CASCADE;
  DROP TABLE "_pages_v_blocks_roadmap_groups" CASCADE;
  DROP TABLE "_pages_v_blocks_roadmap" CASCADE;
  DROP TABLE "_pages_v" CASCADE;
  DROP TABLE "_pages_v_rels" CASCADE;
  DROP TABLE "faqs" CASCADE;
  DROP TABLE "_faqs_v" CASCADE;
  DROP TABLE "faq_topics" CASCADE;
  DROP TABLE "roadmap_items" CASCADE;
  DROP TABLE "media" CASCADE;
  DROP TABLE "subscribers" CASCADE;
  DROP TABLE "users_sessions" CASCADE;
  DROP TABLE "users" CASCADE;
  DROP TABLE "redirects" CASCADE;
  DROP TABLE "redirects_rels" CASCADE;
  DROP TABLE "forms_blocks_checkbox" CASCADE;
  DROP TABLE "forms_blocks_email" CASCADE;
  DROP TABLE "forms_blocks_message" CASCADE;
  DROP TABLE "forms_blocks_select_options" CASCADE;
  DROP TABLE "forms_blocks_select" CASCADE;
  DROP TABLE "forms_blocks_text" CASCADE;
  DROP TABLE "forms_blocks_textarea" CASCADE;
  DROP TABLE "forms_blocks_select_many_options" CASCADE;
  DROP TABLE "forms_blocks_select_many" CASCADE;
  DROP TABLE "forms_emails" CASCADE;
  DROP TABLE "forms" CASCADE;
  DROP TABLE "form_submissions_submission_data" CASCADE;
  DROP TABLE "form_submissions" CASCADE;
  DROP TABLE "two_factor" CASCADE;
  DROP TABLE "payload_kv" CASCADE;
  DROP TABLE "payload_jobs_log" CASCADE;
  DROP TABLE "payload_jobs" CASCADE;
  DROP TABLE "payload_folders_folder_type" CASCADE;
  DROP TABLE "payload_folders" CASCADE;
  DROP TABLE "payload_locked_documents" CASCADE;
  DROP TABLE "payload_locked_documents_rels" CASCADE;
  DROP TABLE "payload_preferences" CASCADE;
  DROP TABLE "payload_preferences_rels" CASCADE;
  DROP TABLE "payload_migrations" CASCADE;
  DROP TABLE "site_settings_contacts" CASCADE;
  DROP TABLE "site_settings_socials" CASCADE;
  DROP TABLE "site_settings_analytics_google_ads_conversions" CASCADE;
  DROP TABLE "site_settings" CASCADE;
  DROP TABLE "email_settings_notify_emails" CASCADE;
  DROP TABLE "email_settings" CASCADE;
  DROP TABLE "coming_soon" CASCADE;
  DROP TABLE "header_nav_items" CASCADE;
  DROP TABLE "header" CASCADE;
  DROP TABLE "header_rels" CASCADE;
  DROP TABLE "footer_columns_links" CASCADE;
  DROP TABLE "footer_columns" CASCADE;
  DROP TABLE "footer" CASCADE;
  DROP TABLE "footer_rels" CASCADE;
  DROP TABLE "not_found" CASCADE;
  DROP TABLE "llms_intro_key_facts" CASCADE;
  DROP TABLE "llms_intro" CASCADE;
  DROP TYPE "public"."enum_pages_hero_links_link_type";
  DROP TYPE "public"."enum_pages_hero_links_link_appearance";
  DROP TYPE "public"."enum_pages_hero_info_icon";
  DROP TYPE "public"."enum_pages_blocks_page_intro_links_link_type";
  DROP TYPE "public"."enum_pages_blocks_page_intro_links_style";
  DROP TYPE "public"."enum_pages_blocks_page_intro_heading_size";
  DROP TYPE "public"."enum_pages_blocks_text_links_link_type";
  DROP TYPE "public"."enum_pages_blocks_text_links_style";
  DROP TYPE "public"."enum_pages_blocks_text_image_side";
  DROP TYPE "public"."enum_pages_blocks_cross_links_links_link_type";
  DROP TYPE "public"."enum_pages_blocks_feature_cards_cards_icon";
  DROP TYPE "public"."enum_pages_blocks_note_tone";
  DROP TYPE "public"."enum_pages_blocks_download_cards_cards_link_type";
  DROP TYPE "public"."enum_pages_blocks_app_section_app";
  DROP TYPE "public"."enum_pages_blocks_app_section_goal";
  DROP TYPE "public"."enum_pages_blocks_app_section_format";
  DROP TYPE "public"."enum_pages_blocks_roadmap_statuses";
  DROP TYPE "public"."enum_pages_blocks_roadmap_groups_status";
  DROP TYPE "public"."enum_pages_blocks_roadmap_app";
  DROP TYPE "public"."enum_pages_hero_type";
  DROP TYPE "public"."enum_pages_hero_icon";
  DROP TYPE "public"."enum_pages_hero_aside_type";
  DROP TYPE "public"."enum_pages_folder";
  DROP TYPE "public"."enum_pages_status";
  DROP TYPE "public"."enum__pages_v_version_hero_links_link_type";
  DROP TYPE "public"."enum__pages_v_version_hero_links_link_appearance";
  DROP TYPE "public"."enum__pages_v_version_hero_info_icon";
  DROP TYPE "public"."enum__pages_v_blocks_page_intro_links_link_type";
  DROP TYPE "public"."enum__pages_v_blocks_page_intro_links_style";
  DROP TYPE "public"."enum__pages_v_blocks_page_intro_heading_size";
  DROP TYPE "public"."enum__pages_v_blocks_text_links_link_type";
  DROP TYPE "public"."enum__pages_v_blocks_text_links_style";
  DROP TYPE "public"."enum__pages_v_blocks_text_image_side";
  DROP TYPE "public"."enum__pages_v_blocks_cross_links_links_link_type";
  DROP TYPE "public"."enum__pages_v_blocks_feature_cards_cards_icon";
  DROP TYPE "public"."enum__pages_v_blocks_note_tone";
  DROP TYPE "public"."enum__pages_v_blocks_download_cards_cards_link_type";
  DROP TYPE "public"."enum__pages_v_blocks_app_section_app";
  DROP TYPE "public"."enum__pages_v_blocks_app_section_goal";
  DROP TYPE "public"."enum__pages_v_blocks_app_section_format";
  DROP TYPE "public"."enum__pages_v_blocks_roadmap_statuses";
  DROP TYPE "public"."enum__pages_v_blocks_roadmap_groups_status";
  DROP TYPE "public"."enum__pages_v_blocks_roadmap_app";
  DROP TYPE "public"."enum__pages_v_version_hero_type";
  DROP TYPE "public"."enum__pages_v_version_hero_icon";
  DROP TYPE "public"."enum__pages_v_version_hero_aside_type";
  DROP TYPE "public"."enum__pages_v_version_folder";
  DROP TYPE "public"."enum__pages_v_version_status";
  DROP TYPE "public"."enum_faqs_status";
  DROP TYPE "public"."enum__faqs_v_version_status";
  DROP TYPE "public"."enum_roadmap_items_status";
  DROP TYPE "public"."enum_roadmap_items_app";
  DROP TYPE "public"."enum_subscribers_source";
  DROP TYPE "public"."enum_redirects_to_type";
  DROP TYPE "public"."enum_forms_confirmation_type";
  DROP TYPE "public"."enum_payload_jobs_log_task_slug";
  DROP TYPE "public"."enum_payload_jobs_log_state";
  DROP TYPE "public"."enum_payload_jobs_task_slug";
  DROP TYPE "public"."enum_payload_folders_folder_type";
  DROP TYPE "public"."enum_site_settings_contacts_icon";
  DROP TYPE "public"."enum_site_settings_socials_platform";
  DROP TYPE "public"."enum_site_settings_analytics_google_ads_conversions_event";
  DROP TYPE "public"."enum_site_settings_registered_in";
  DROP TYPE "public"."enum_site_settings_spam_protection_provider";
  DROP TYPE "public"."enum_email_settings_header_align";
  DROP TYPE "public"."enum_email_settings_footer_align";
  DROP TYPE "public"."enum_email_settings_background";
  DROP TYPE "public"."enum_email_settings_panel";
  DROP TYPE "public"."enum_email_settings_text";
  DROP TYPE "public"."enum_email_settings_muted";
  DROP TYPE "public"."enum_email_settings_heading";
  DROP TYPE "public"."enum_email_settings_accent";
  DROP TYPE "public"."enum_email_settings_button";
  DROP TYPE "public"."enum_email_settings_button_text";
  DROP TYPE "public"."enum_email_settings_provider";
  DROP TYPE "public"."enum_header_nav_items_link_type";
  DROP TYPE "public"."enum_header_cta_link_type";
  DROP TYPE "public"."enum_header_cta_link_appearance";
  DROP TYPE "public"."enum_footer_columns_links_link_type";`)
}
