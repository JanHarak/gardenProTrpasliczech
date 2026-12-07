


SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;


CREATE SCHEMA IF NOT EXISTS "encyclopedia";


ALTER SCHEMA "encyclopedia" OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "encyclopedia"."parse_measurement"("raw" "text") RETURNS "jsonb"
    LANGUAGE "plpgsql" IMMUTABLE
    SET "search_path" TO ''
    AS $_$ declare s text:=btrim(raw); m text[]; a numeric; b numeric; begin if s is null or s='' then return jsonb_build_object('status','missing'); end if; s:=replace(s,'−','-'); m:=regexp_match(s,'^(cca[ ]+|asi[ ]+|~[ ]+)?([+-]?[0-9]+(?:[.,][0-9]+)?)$','i'); if m is not null then a:=replace(m[2],',','.')::numeric; return jsonb_build_object('status','parsed','kind',case when m[1] is null then 'exact' else 'approximate' end,'lower',a,'upper',a,'lower_inclusive',true,'upper_inclusive',true); end if; m:=regexp_match(s,'^([+-]?[0-9]+(?:[.,][0-9]+)?)[ ]*(?:–|—|-|až)[ ]*([+-]?[0-9]+(?:[.,][0-9]+)?)$','i'); if m is not null then a:=replace(m[1],',','.')::numeric;b:=replace(m[2],',','.')::numeric; if a>b then return jsonb_build_object('status','invalid_range'); end if; return jsonb_build_object('status','parsed','kind','range','lower',a,'upper',b,'lower_inclusive',true,'upper_inclusive',true); end if; m:=regexp_match(s,'^(>=|<=|>|<|≥|≤)[ ]*([+-]?[0-9]+(?:[.,][0-9]+)?)$'); if m is not null then a:=replace(m[2],',','.')::numeric; return jsonb_build_object('status','parsed','kind','bound','lower',case when m[1] in ('>','>=','≥') then a end,'upper',case when m[1] in ('<','<=','≤') then a end,'lower_inclusive',case when m[1] in ('>','>=','≥') then m[1]<>'>' end,'upper_inclusive',case when m[1] in ('<','<=','≤') then m[1]<>'<' end); end if; return jsonb_build_object('status','review'); end $_$;


ALTER FUNCTION "encyclopedia"."parse_measurement"("raw" "text") OWNER TO "postgres";

SET default_tablespace = '';

SET default_table_access_method = "heap";


CREATE TABLE IF NOT EXISTS "encyclopedia"."crops" (
    "crop_pk" bigint NOT NULL,
    "source_row" integer NOT NULL,
    "legacy_id" "text" NOT NULL,
    "czech_name" "text",
    "scientific_name" "text",
    "family" "text",
    "category" "text",
    "edible_part" "text",
    "status" "text",
    "canonical_crop_pk" bigint,
    CONSTRAINT "crop_not_self_alias" CHECK (("canonical_crop_pk" IS DISTINCT FROM "crop_pk"))
);


ALTER TABLE "encyclopedia"."crops" OWNER TO "postgres";


CREATE OR REPLACE VIEW "encyclopedia"."active_crops" WITH ("security_invoker"='true') AS
 SELECT "crop_pk",
    "source_row",
    "legacy_id",
    "czech_name",
    "scientific_name",
    "family",
    "category",
    "edible_part",
    "status",
    "canonical_crop_pk"
   FROM "encyclopedia"."crops"
  WHERE ("canonical_crop_pk" IS NULL);


ALTER VIEW "encyclopedia"."active_crops" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "encyclopedia"."additional_facts" (
    "id" bigint NOT NULL,
    "source_row" integer NOT NULL,
    "legacy_id" "text" NOT NULL,
    "crop_pk" bigint,
    "topic" "text",
    "parameter" "text",
    "value" "text",
    "source_url" "text",
    "reliability_note" "text"
);


ALTER TABLE "encyclopedia"."additional_facts" OWNER TO "postgres";


ALTER TABLE "encyclopedia"."additional_facts" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "encyclopedia"."additional_facts_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "encyclopedia"."agent_inbox" (
    "id" bigint NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "crop_pk" bigint NOT NULL,
    "payload" "jsonb" NOT NULL,
    "status" "text" DEFAULT 'pending'::"text" NOT NULL,
    CONSTRAINT "agent_inbox_payload_check" CHECK ((("jsonb_typeof"("payload") = 'object'::"text") AND ("octet_length"(("payload")::"text") <= 16000)))
);


ALTER TABLE "encyclopedia"."agent_inbox" OWNER TO "postgres";


ALTER TABLE "encyclopedia"."agent_inbox" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "encyclopedia"."agent_inbox_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



ALTER TABLE "encyclopedia"."crops" ALTER COLUMN "crop_pk" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "encyclopedia"."crops_crop_pk_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "encyclopedia"."cultivation" (
    "id" bigint NOT NULL,
    "source_row" integer NOT NULL,
    "legacy_id" "text" NOT NULL,
    "crop_pk" bigint,
    "ph_min" "text",
    "ph_max" "text",
    "site" "text",
    "temperature_c" "text",
    "soil" "text",
    "watering" "text",
    "sowing_cz" "text",
    "germination_days" "text",
    "harvest_days" "text",
    "source_url" "text",
    "extra_value" "text"
);


ALTER TABLE "encyclopedia"."cultivation" OWNER TO "postgres";


ALTER TABLE "encyclopedia"."cultivation" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "encyclopedia"."cultivation_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE OR REPLACE VIEW "encyclopedia"."cultivation_measurements" WITH ("security_invoker"='true') AS
 SELECT "t"."id",
    "t"."crop_pk",
    "t"."source_row",
    "v"."field",
    "v"."unit",
    "v"."raw",
    ("p"."result" ->> 'status'::"text") AS "parse_status",
    ("p"."result" ->> 'kind'::"text") AS "measurement_kind",
    (("p"."result" ->> 'lower'::"text"))::numeric AS "lower_value",
    (("p"."result" ->> 'upper'::"text"))::numeric AS "upper_value",
    (("p"."result" ->> 'lower_inclusive'::"text"))::boolean AS "lower_inclusive",
    (("p"."result" ->> 'upper_inclusive'::"text"))::boolean AS "upper_inclusive"
   FROM (("encyclopedia"."cultivation" "t"
     CROSS JOIN LATERAL ( VALUES ('ph_min'::"text",'pH'::"text","t"."ph_min"), ('ph_max'::"text",'pH'::"text","t"."ph_max"), ('temperature_c'::"text",'°C'::"text","t"."temperature_c"), ('germination_days'::"text",'d'::"text","t"."germination_days"), ('harvest_days'::"text",'d'::"text","t"."harvest_days")) "v"("field", "unit", "raw"))
     CROSS JOIN LATERAL ( SELECT "encyclopedia"."parse_measurement"("v"."raw") AS "result") "p");


ALTER VIEW "encyclopedia"."cultivation_measurements" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "encyclopedia"."import_batches" (
    "sheet_name" "text" NOT NULL,
    "source_rows" integer NOT NULL,
    "imported_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "source_id" "text" NOT NULL
);


ALTER TABLE "encyclopedia"."import_batches" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "encyclopedia"."import_rows" (
    "sheet_name" "text" NOT NULL,
    "source_row" integer NOT NULL,
    "cells" "jsonb" NOT NULL,
    CONSTRAINT "import_rows_source_row_check" CHECK (("source_row" > 0))
);


ALTER TABLE "encyclopedia"."import_rows" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "encyclopedia"."methodology" (
    "id" bigint NOT NULL,
    "source_row" integer NOT NULL,
    "rule" "text",
    "description" "text"
);


ALTER TABLE "encyclopedia"."methodology" OWNER TO "postgres";


ALTER TABLE "encyclopedia"."methodology" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "encyclopedia"."methodology_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "encyclopedia"."migration_issues" (
    "id" bigint NOT NULL,
    "legacy_id" "text",
    "issue_type" "text",
    "details" "text",
    "status" "text" DEFAULT 'open'::"text" NOT NULL
);


ALTER TABLE "encyclopedia"."migration_issues" OWNER TO "postgres";


ALTER TABLE "encyclopedia"."migration_issues" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "encyclopedia"."migration_issues_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "encyclopedia"."nutrition" (
    "id" bigint NOT NULL,
    "source_row" integer NOT NULL,
    "legacy_id" "text" NOT NULL,
    "crop_pk" bigint,
    "food_form" "text",
    "serving_g" "text",
    "kcal" "text",
    "carbohydrates_g" "text",
    "fiber_g" "text",
    "protein_g" "text",
    "vitamin_a_ug_rae" "text",
    "vitamin_c_mg" "text",
    "potassium_mg" "text",
    "source_url" "text"
);


ALTER TABLE "encyclopedia"."nutrition" OWNER TO "postgres";


ALTER TABLE "encyclopedia"."nutrition" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "encyclopedia"."nutrition_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE OR REPLACE VIEW "encyclopedia"."nutrition_measurements" WITH ("security_invoker"='true') AS
 SELECT "t"."id",
    "t"."crop_pk",
    "t"."source_row",
    "v"."field",
    "v"."unit",
    "v"."raw",
    ("p"."result" ->> 'status'::"text") AS "parse_status",
    ("p"."result" ->> 'kind'::"text") AS "measurement_kind",
    (("p"."result" ->> 'lower'::"text"))::numeric AS "lower_value",
    (("p"."result" ->> 'upper'::"text"))::numeric AS "upper_value",
    (("p"."result" ->> 'lower_inclusive'::"text"))::boolean AS "lower_inclusive",
    (("p"."result" ->> 'upper_inclusive'::"text"))::boolean AS "upper_inclusive"
   FROM (("encyclopedia"."nutrition" "t"
     CROSS JOIN LATERAL ( VALUES ('serving_g'::"text",'g'::"text","t"."serving_g"), ('kcal'::"text",'kcal'::"text","t"."kcal"), ('carbohydrates_g'::"text",'g'::"text","t"."carbohydrates_g"), ('fiber_g'::"text",'g'::"text","t"."fiber_g"), ('protein_g'::"text",'g'::"text","t"."protein_g"), ('vitamin_a_ug_rae'::"text",'µg RAE'::"text","t"."vitamin_a_ug_rae"), ('vitamin_c_mg'::"text",'mg'::"text","t"."vitamin_c_mg"), ('potassium_mg'::"text",'mg'::"text","t"."potassium_mg")) "v"("field", "unit", "raw"))
     CROSS JOIN LATERAL ( SELECT "encyclopedia"."parse_measurement"("v"."raw") AS "result") "p");


ALTER VIEW "encyclopedia"."nutrition_measurements" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "encyclopedia"."protection" (
    "id" bigint NOT NULL,
    "source_row" integer NOT NULL,
    "legacy_id" "text" NOT NULL,
    "crop_pk" bigint,
    "problem" "text",
    "symptoms" "text",
    "prevention" "text",
    "source_url" "text"
);


ALTER TABLE "encyclopedia"."protection" OWNER TO "postgres";


ALTER TABLE "encyclopedia"."protection" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "encyclopedia"."protection_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "encyclopedia"."quality_checks" (
    "id" bigint NOT NULL,
    "source_row" integer NOT NULL,
    "topic" "text",
    "check_name" "text",
    "verification" "text",
    "priority" "text",
    "status" "text",
    "note" "text"
);


ALTER TABLE "encyclopedia"."quality_checks" OWNER TO "postgres";


ALTER TABLE "encyclopedia"."quality_checks" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "encyclopedia"."quality_checks_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "encyclopedia"."research_overview" (
    "source_row" integer NOT NULL,
    "cells" "jsonb" NOT NULL
);


ALTER TABLE "encyclopedia"."research_overview" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "encyclopedia"."research_queue" (
    "id" bigint NOT NULL,
    "source_row" integer NOT NULL,
    "queue_position" "text",
    "czech_name" "text",
    "status" "text",
    "crop_pk" bigint
);


ALTER TABLE "encyclopedia"."research_queue" OWNER TO "postgres";


ALTER TABLE "encyclopedia"."research_queue" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "encyclopedia"."research_queue_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "encyclopedia"."run_history" (
    "id" bigint NOT NULL,
    "source_row" integer NOT NULL,
    "run_code" "text",
    "run_time" "text",
    "agent_role" "text",
    "processed_ids" "text",
    "new_crops" "text",
    "verified_writes" "text",
    "conflicts" "text",
    "duplicates" "text",
    "open_gaps" "text",
    "result" "text",
    "sources" "text",
    "note" "text"
);


ALTER TABLE "encyclopedia"."run_history" OWNER TO "postgres";


ALTER TABLE "encyclopedia"."run_history" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "encyclopedia"."run_history_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "encyclopedia"."sources" (
    "id" bigint NOT NULL,
    "source_row" integer NOT NULL,
    "legacy_id" "text" NOT NULL,
    "crop_pk" bigint,
    "topic" "text",
    "organization" "text",
    "url" "text",
    "status" "text"
);


ALTER TABLE "encyclopedia"."sources" OWNER TO "postgres";


ALTER TABLE "encyclopedia"."sources" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "encyclopedia"."sources_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "encyclopedia"."storage" (
    "id" bigint NOT NULL,
    "source_row" integer NOT NULL,
    "legacy_id" "text" NOT NULL,
    "crop_pk" bigint,
    "temperature_c" "text",
    "relative_humidity_pct" "text",
    "shelf_life" "text",
    "usage" "text",
    "source_url" "text"
);


ALTER TABLE "encyclopedia"."storage" OWNER TO "postgres";


ALTER TABLE "encyclopedia"."storage" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "encyclopedia"."storage_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE OR REPLACE VIEW "encyclopedia"."storage_measurements" WITH ("security_invoker"='true') AS
 SELECT "t"."id",
    "t"."crop_pk",
    "t"."source_row",
    "v"."field",
    "v"."unit",
    "v"."raw",
    ("p"."result" ->> 'status'::"text") AS "parse_status",
    ("p"."result" ->> 'kind'::"text") AS "measurement_kind",
    (("p"."result" ->> 'lower'::"text"))::numeric AS "lower_value",
    (("p"."result" ->> 'upper'::"text"))::numeric AS "upper_value",
    (("p"."result" ->> 'lower_inclusive'::"text"))::boolean AS "lower_inclusive",
    (("p"."result" ->> 'upper_inclusive'::"text"))::boolean AS "upper_inclusive"
   FROM (("encyclopedia"."storage" "t"
     CROSS JOIN LATERAL ( VALUES ('temperature_c'::"text",'°C'::"text","t"."temperature_c"), ('relative_humidity_pct'::"text",'%'::"text","t"."relative_humidity_pct"), ('shelf_life'::"text",'unspecified'::"text","t"."shelf_life")) "v"("field", "unit", "raw"))
     CROSS JOIN LATERAL ( SELECT "encyclopedia"."parse_measurement"("v"."raw") AS "result") "p");


ALTER VIEW "encyclopedia"."storage_measurements" OWNER TO "postgres";


ALTER TABLE ONLY "encyclopedia"."additional_facts"
    ADD CONSTRAINT "additional_facts_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "encyclopedia"."additional_facts"
    ADD CONSTRAINT "additional_facts_source_row_key" UNIQUE ("source_row");



ALTER TABLE ONLY "encyclopedia"."agent_inbox"
    ADD CONSTRAINT "agent_inbox_crop_pk_payload_key" UNIQUE ("crop_pk", "payload");



ALTER TABLE ONLY "encyclopedia"."agent_inbox"
    ADD CONSTRAINT "agent_inbox_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "encyclopedia"."crops"
    ADD CONSTRAINT "crops_pkey" PRIMARY KEY ("crop_pk");



ALTER TABLE ONLY "encyclopedia"."crops"
    ADD CONSTRAINT "crops_source_row_key" UNIQUE ("source_row");



ALTER TABLE ONLY "encyclopedia"."cultivation"
    ADD CONSTRAINT "cultivation_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "encyclopedia"."cultivation"
    ADD CONSTRAINT "cultivation_source_row_key" UNIQUE ("source_row");



ALTER TABLE ONLY "encyclopedia"."import_batches"
    ADD CONSTRAINT "import_batches_pkey" PRIMARY KEY ("sheet_name");



ALTER TABLE ONLY "encyclopedia"."import_rows"
    ADD CONSTRAINT "import_rows_pkey" PRIMARY KEY ("sheet_name", "source_row");



ALTER TABLE ONLY "encyclopedia"."methodology"
    ADD CONSTRAINT "methodology_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "encyclopedia"."methodology"
    ADD CONSTRAINT "methodology_source_row_key" UNIQUE ("source_row");



ALTER TABLE ONLY "encyclopedia"."migration_issues"
    ADD CONSTRAINT "migration_issues_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "encyclopedia"."nutrition"
    ADD CONSTRAINT "nutrition_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "encyclopedia"."nutrition"
    ADD CONSTRAINT "nutrition_source_row_key" UNIQUE ("source_row");



ALTER TABLE ONLY "encyclopedia"."protection"
    ADD CONSTRAINT "protection_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "encyclopedia"."protection"
    ADD CONSTRAINT "protection_source_row_key" UNIQUE ("source_row");



ALTER TABLE ONLY "encyclopedia"."quality_checks"
    ADD CONSTRAINT "quality_checks_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "encyclopedia"."quality_checks"
    ADD CONSTRAINT "quality_checks_source_row_key" UNIQUE ("source_row");



ALTER TABLE ONLY "encyclopedia"."research_overview"
    ADD CONSTRAINT "research_overview_pkey" PRIMARY KEY ("source_row");



ALTER TABLE ONLY "encyclopedia"."research_queue"
    ADD CONSTRAINT "research_queue_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "encyclopedia"."research_queue"
    ADD CONSTRAINT "research_queue_source_row_key" UNIQUE ("source_row");



ALTER TABLE ONLY "encyclopedia"."run_history"
    ADD CONSTRAINT "run_history_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "encyclopedia"."run_history"
    ADD CONSTRAINT "run_history_source_row_key" UNIQUE ("source_row");



ALTER TABLE ONLY "encyclopedia"."sources"
    ADD CONSTRAINT "sources_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "encyclopedia"."sources"
    ADD CONSTRAINT "sources_source_row_key" UNIQUE ("source_row");



ALTER TABLE ONLY "encyclopedia"."storage"
    ADD CONSTRAINT "storage_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "encyclopedia"."storage"
    ADD CONSTRAINT "storage_source_row_key" UNIQUE ("source_row");



CREATE INDEX "additional_facts_crop_idx" ON "encyclopedia"."additional_facts" USING "btree" ("crop_pk");



CREATE UNIQUE INDEX "crops_active_legacy_id_unique" ON "encyclopedia"."crops" USING "btree" ("legacy_id") WHERE ("canonical_crop_pk" IS NULL);



CREATE INDEX "crops_czech_name_idx" ON "encyclopedia"."crops" USING "btree" ("czech_name");



CREATE INDEX "crops_legacy_id_idx" ON "encyclopedia"."crops" USING "btree" ("legacy_id");



CREATE INDEX "cultivation_crop_idx" ON "encyclopedia"."cultivation" USING "btree" ("crop_pk");



CREATE INDEX "nutrition_crop_idx" ON "encyclopedia"."nutrition" USING "btree" ("crop_pk");



CREATE INDEX "protection_crop_idx" ON "encyclopedia"."protection" USING "btree" ("crop_pk");



CREATE INDEX "research_queue_crop_idx" ON "encyclopedia"."research_queue" USING "btree" ("crop_pk");



CREATE INDEX "sources_crop_idx" ON "encyclopedia"."sources" USING "btree" ("crop_pk");



CREATE INDEX "storage_crop_idx" ON "encyclopedia"."storage" USING "btree" ("crop_pk");



ALTER TABLE ONLY "encyclopedia"."additional_facts"
    ADD CONSTRAINT "additional_facts_crop_pk_fkey" FOREIGN KEY ("crop_pk") REFERENCES "encyclopedia"."crops"("crop_pk");



ALTER TABLE ONLY "encyclopedia"."agent_inbox"
    ADD CONSTRAINT "agent_inbox_crop_pk_fkey" FOREIGN KEY ("crop_pk") REFERENCES "encyclopedia"."crops"("crop_pk");



ALTER TABLE ONLY "encyclopedia"."crops"
    ADD CONSTRAINT "crops_canonical_crop_pk_fkey" FOREIGN KEY ("canonical_crop_pk") REFERENCES "encyclopedia"."crops"("crop_pk");



ALTER TABLE ONLY "encyclopedia"."cultivation"
    ADD CONSTRAINT "cultivation_crop_pk_fkey" FOREIGN KEY ("crop_pk") REFERENCES "encyclopedia"."crops"("crop_pk");



ALTER TABLE ONLY "encyclopedia"."nutrition"
    ADD CONSTRAINT "nutrition_crop_pk_fkey" FOREIGN KEY ("crop_pk") REFERENCES "encyclopedia"."crops"("crop_pk");



ALTER TABLE ONLY "encyclopedia"."protection"
    ADD CONSTRAINT "protection_crop_pk_fkey" FOREIGN KEY ("crop_pk") REFERENCES "encyclopedia"."crops"("crop_pk");



ALTER TABLE ONLY "encyclopedia"."research_queue"
    ADD CONSTRAINT "research_queue_crop_pk_fkey" FOREIGN KEY ("crop_pk") REFERENCES "encyclopedia"."crops"("crop_pk");



ALTER TABLE ONLY "encyclopedia"."sources"
    ADD CONSTRAINT "sources_crop_pk_fkey" FOREIGN KEY ("crop_pk") REFERENCES "encyclopedia"."crops"("crop_pk");



ALTER TABLE ONLY "encyclopedia"."storage"
    ADD CONSTRAINT "storage_crop_pk_fkey" FOREIGN KEY ("crop_pk") REFERENCES "encyclopedia"."crops"("crop_pk");



ALTER TABLE "encyclopedia"."additional_facts" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "encyclopedia"."agent_inbox" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "encyclopedia"."crops" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "encyclopedia"."cultivation" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "encyclopedia"."import_batches" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "encyclopedia"."import_rows" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "encyclopedia"."methodology" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "encyclopedia"."migration_issues" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "encyclopedia"."nutrition" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "encyclopedia"."protection" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "encyclopedia"."quality_checks" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "encyclopedia"."research_overview" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "encyclopedia"."research_queue" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "encyclopedia"."run_history" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "encyclopedia"."sources" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "encyclopedia"."storage" ENABLE ROW LEVEL SECURITY;


GRANT USAGE ON SCHEMA "encyclopedia" TO "service_role";



REVOKE ALL ON FUNCTION "encyclopedia"."parse_measurement"("raw" "text") FROM PUBLIC;



GRANT SELECT ON TABLE "encyclopedia"."crops" TO "service_role";



GRANT SELECT ON TABLE "encyclopedia"."active_crops" TO "service_role";



GRANT SELECT,INSERT ON TABLE "encyclopedia"."agent_inbox" TO "service_role";




