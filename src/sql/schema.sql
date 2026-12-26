--
-- PostgreSQL database dump
--

\restrict ycp75djfDaZP836AvuwKd5RlAwEhgpidKiez2IvQ7MUyCTTdwngWyHYgDdG6Ykj

-- Dumped from database version 18.6
-- Dumped by pg_dump version 18.6

-- Started on 2026-12-19 19:00:46

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- TOC entry 220 (class 1259 OID 24624)
-- Name: admins; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.admins (
    id integer NOT NULL,
    full_name character varying(100) NOT NULL,
    email character varying(150) NOT NULL,
    password_hash text NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


ALTER TABLE public.admins OWNER TO postgres;

--
-- TOC entry 219 (class 1259 OID 24623)
-- Name: admins_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.admins_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.admins_id_seq OWNER TO postgres;

--
-- TOC entry 4974 (class 0 OID 0)
-- Dependencies: 219
-- Name: admins_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.admins_id_seq OWNED BY public.admins.id;


--
-- TOC entry 226 (class 1259 OID 24702)
-- Name: analytics; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.analytics (
    id integer NOT NULL,
    record_date date DEFAULT CURRENT_DATE NOT NULL,
    total_visitors integer DEFAULT 0,
    property_views integer DEFAULT 0,
    inquiries_received integer DEFAULT 0,
    daily_profit numeric(12,2) DEFAULT 0,
    CONSTRAINT analytics_daily_profit_check CHECK ((daily_profit >= (0)::numeric)),
    CONSTRAINT analytics_inquiries_received_check CHECK ((inquiries_received >= 0)),
    CONSTRAINT analytics_property_views_check CHECK ((property_views >= 0)),
    CONSTRAINT analytics_total_visitors_check CHECK ((total_visitors >= 0))
);


ALTER TABLE public.analytics OWNER TO postgres;

--
-- TOC entry 225 (class 1259 OID 24701)
-- Name: analytics_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.analytics_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.analytics_id_seq OWNER TO postgres;

--
-- TOC entry 4975 (class 0 OID 0)
-- Dependencies: 225
-- Name: analytics_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.analytics_id_seq OWNED BY public.analytics.id;


--
-- TOC entry 224 (class 1259 OID 24675)
-- Name: inquiries; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.inquiries (
    id integer NOT NULL,
    property_id integer,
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


ALTER TABLE public.inquiries OWNER TO postgres;

--
-- TOC entry 223 (class 1259 OID 24674)
-- Name: inquiries_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.inquiries_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.inquiries_id_seq OWNER TO postgres;

--
-- TOC entry 4976 (class 0 OID 0)
-- Dependencies: 223
-- Name: inquiries_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.inquiries_id_seq OWNED BY public.inquiries.id;


--
-- TOC entry 222 (class 1259 OID 24640)
-- Name: properties; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.properties (
    id integer NOT NULL,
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


ALTER TABLE public.properties OWNER TO postgres;

--
-- TOC entry 221 (class 1259 OID 24639)
-- Name: properties_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.properties_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.properties_id_seq OWNER TO postgres;

--
-- TOC entry 4977 (class 0 OID 0)
-- Dependencies: 221
-- Name: properties_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.properties_id_seq OWNED BY public.properties.id;


--
-- TOC entry 4770 (class 2604 OID 24627)
-- Name: admins id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.admins ALTER COLUMN id SET DEFAULT nextval('public.admins_id_seq'::regclass);


--
-- TOC entry 4782 (class 2604 OID 24705)
-- Name: analytics id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.analytics ALTER COLUMN id SET DEFAULT nextval('public.analytics_id_seq'::regclass);


--
-- TOC entry 4779 (class 2604 OID 24678)
-- Name: inquiries id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.inquiries ALTER COLUMN id SET DEFAULT nextval('public.inquiries_id_seq'::regclass);


--
-- TOC entry 4772 (class 2604 OID 24643)
-- Name: properties id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.properties ALTER COLUMN id SET DEFAULT nextval('public.properties_id_seq'::regclass);


--
-- TOC entry 4806 (class 2606 OID 24638)
-- Name: admins admins_email_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.admins
    ADD CONSTRAINT admins_email_key UNIQUE (email);


--
-- TOC entry 4808 (class 2606 OID 24636)
-- Name: admins admins_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.admins
    ADD CONSTRAINT admins_pkey PRIMARY KEY (id);


--
-- TOC entry 4818 (class 2606 OID 24718)
-- Name: analytics analytics_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.analytics
    ADD CONSTRAINT analytics_pkey PRIMARY KEY (id);


--
-- TOC entry 4820 (class 2606 OID 24720)
-- Name: analytics analytics_record_date_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.analytics
    ADD CONSTRAINT analytics_record_date_key UNIQUE (record_date);


--
-- TOC entry 4816 (class 2606 OID 24693)
-- Name: inquiries inquiries_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.inquiries
    ADD CONSTRAINT inquiries_pkey PRIMARY KEY (id);


--
-- TOC entry 4812 (class 2606 OID 24671)
-- Name: properties properties_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.properties
    ADD CONSTRAINT properties_pkey PRIMARY KEY (id);


--
-- TOC entry 4813 (class 1259 OID 24700)
-- Name: idx_inquiries_property; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_inquiries_property ON public.inquiries USING btree (property_id);


--
-- TOC entry 4814 (class 1259 OID 24699)
-- Name: idx_inquiries_status; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_inquiries_status ON public.inquiries USING btree (status, created_at DESC);


--
-- TOC entry 4809 (class 1259 OID 24672)
-- Name: idx_properties_filter; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_properties_filter ON public.properties USING btree (status, listing_type, property_category, location);


--
-- TOC entry 4810 (class 1259 OID 24673)
-- Name: idx_properties_price; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_properties_price ON public.properties USING btree (price);


--
-- TOC entry 4821 (class 2606 OID 24694)
-- Name: inquiries inquiries_property_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.inquiries
    ADD CONSTRAINT inquiries_property_id_fkey FOREIGN KEY (property_id) REFERENCES public.properties(id) ON DELETE CASCADE;


-- Completed on 2026-12-19 19:00:46

--
-- PostgreSQL database dump complete
--

\unrestrict ycp75djfDaZP836AvuwKd5RlAwEhgpidKiez2IvQ7MUyCTTdwngWyHYgDdG6Ykj

