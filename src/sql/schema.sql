CREATE TABLE IF NOT EXISTS admins (
    id serial PRIMARY KEY,
    full_name character varying(100) NOT NULL,
    email character varying(150) UNIQUE NOT NULL,
    password_hash text NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS analytics (
    id serial PRIMARY KEY,
    record_date date UNIQUE DEFAULT CURRENT_DATE NOT NULL,
    total_visitors integer DEFAULT 0,
    property_views integer DEFAULT 0,
    inquiries_received integer DEFAULT 0,
    daily_profit numeric(12,2) DEFAULT 0,
    CONSTRAINT analytics_daily_profit_check CHECK ((daily_profit >= (0)::numeric)),
    CONSTRAINT analytics_inquiries_received_check CHECK ((inquiries_received >= 0)),
    CONSTRAINT analytics_property_views_check CHECK ((property_views >= 0)),
    CONSTRAINT analytics_total_visitors_check CHECK ((total_visitors >= 0))
);
CREATE TABLE IF NOT EXISTS properties (
    id serial PRIMARY KEY,
    title character varying(200) NOT NULL,
    description text NOT NULL,
    listing_type character varying(10) NOT NULL,
    rent_period character varying(15),
    property_category character varying(30) NOT NULL,
    price numeric(12,2) NOT NULL,
    profit_amount numeric(12,2) DEFAULT 0,
    bedrooms integer DEFAULT 0,
    bathrooms integer DEFAULT 0,
    area_sqm numeric(10,2) NOT NULL,
    location character varying(120) NOT NULL,
    images text[] DEFAULT '{}'::text[],
    features text[] DEFAULT '{}'::text[],
    status character varying(20) DEFAULT 'available'::character varying,
    CONSTRAINT chk_listing_rent_period CHECK (((((listing_type)::text = 'sale'::text) AND (rent_period IS NULL)) OR (((listing_type)::text = 'rent'::text) AND (rent_period IS NOT NULL)))),
    CONSTRAINT properties_area_sqm_check CHECK ((area_sqm > (0)::numeric)),
    CONSTRAINT properties_bathrooms_check CHECK ((bathrooms >= 0)),
    CONSTRAINT properties_bedrooms_check CHECK ((bedrooms >= 0)),
    CONSTRAINT properties_listing_type_check CHECK (((listing_type)::text = ANY ((ARRAY['sale'::character varying, 'rent'::character varying])::text[]))),
    CONSTRAINT properties_price_check CHECK ((price >= (0)::numeric)),
    CONSTRAINT properties_profit_amount_check CHECK ((profit_amount >= (0)::numeric)),
    CONSTRAINT properties_property_category_check CHECK (((property_category)::text = ANY ((ARRAY['house'::character varying, 'apartment'::character varying, 'villa'::character varying, 'land'::character varying, 'commercial'::character varying])::text[]))),
    CONSTRAINT properties_rent_period_check CHECK ((((rent_period)::text = ANY ((ARRAY['daily'::character varying, 'monthly'::character varying, 'yearly'::character varying])::text[])) OR (rent_period IS NULL))),
    CONSTRAINT properties_status_check CHECK (((status)::text = ANY ((ARRAY['available'::character varying, 'pending'::character varying, 'sold'::character varying, 'rented'::character varying])::text[])))
);
CREATE TABLE IF NOT EXISTS inquiries (
    id serial PRIMARY KEY,
    property_id integer REFERENCES properties(id) ON DELETE RESTRICT,
    client_name character varying(100) NOT NULL,
    client_email character varying(150) NOT NULL,
    client_phone character varying(30) NOT NULL,
    inquiry_type character varying(20) NOT NULL,
    preferred_date date,
    message text NOT NULL,
    status character varying(20) DEFAULT 'new'::character varying,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_inquiry_property CHECK (((((inquiry_type)::text = 'general'::text) AND (property_id IS NULL)) OR (((inquiry_type)::text = ANY ((ARRAY['visit'::character varying, 'info'::character varying])::text[])) AND (property_id IS NOT NULL)))),
    CONSTRAINT inquiries_inquiry_type_check CHECK (((inquiry_type)::text = ANY ((ARRAY['visit'::character varying, 'info'::character varying, 'general'::character varying])::text[]))),
    CONSTRAINT inquiries_status_check CHECK (((status)::text = ANY ((ARRAY['new'::character varying, 'contacted'::character varying, 'closed'::character varying])::text[])))
);
CREATE INDEX IF NOT EXISTS idx_inquiries_property ON public.inquiries USING btree (property_id);
CREATE INDEX IF NOT EXISTS idx_inquiries_status ON public.inquiries USING btree (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_properties_filter ON public.properties USING btree (status, listing_type, property_category, location);
CREATE INDEX IF NOT EXISTS idx_properties_price ON public.properties USING btree (price);