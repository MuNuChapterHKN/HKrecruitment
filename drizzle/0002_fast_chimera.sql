-- Guard: abort before any conversion if existing rows hold values outside the allowed lists.
DO $$
DECLARE
  problems text := '';
  n bigint;
BEGIN
  SELECT count(*) INTO n FROM "applicant" WHERE "degree" NOT IN ('bsc', 'msc', 'phd');
  IF n > 0 THEN problems := problems || format(' applicant.degree=%s', n); END IF;
  SELECT count(*) INTO n FROM "applicant" WHERE "italian_level" NOT IN ('a1', 'a2', 'b1', 'b2', 'c1', 'c2', 'native');
  IF n > 0 THEN problems := problems || format(' applicant.italian_level=%s', n); END IF;
  SELECT count(*) INTO n FROM "applicant" WHERE "stage" NOT IN ('a', 'b', 'c', 'd', 'e', 'f', 'z', 's', 'r');
  IF n > 0 THEN problems := problems || format(' applicant.stage=%s', n); END IF;
  SELECT count(*) INTO n FROM "applicant" WHERE "chosen_area" NOT IN ('it', 'hr', 'tutoring', 'comms', 'training', 'events');
  IF n > 0 THEN problems := problems || format(' applicant.chosen_area=%s', n); END IF;
  SELECT count(*) INTO n FROM "stage_status" WHERE "stage" NOT IN ('a', 'b', 'c', 'd', 'e', 'f', 'z', 's', 'r');
  IF n > 0 THEN problems := problems || format(' stage_status.stage=%s', n); END IF;
  SELECT count(*) INTO n FROM "applicant" WHERE "gpa" NOT BETWEEN 0 AND 30;
  IF n > 0 THEN problems := problems || format(' applicant.gpa=%s', n); END IF;
  SELECT count(*) INTO n FROM "users_to_recruiting_sessions" WHERE "role" NOT BETWEEN 0 AND 3;
  IF n > 0 THEN problems := problems || format(' users_to_recruiting_sessions.role=%s', n); END IF;
  IF problems <> '' THEN
    RAISE EXCEPTION 'Migration 0002 aborted, rows with invalid values (column=count):%', problems;
  END IF;
END $$;--> statement-breakpoint
CREATE TYPE "public"."applicant_stage" AS ENUM('a', 'b', 'c', 'd', 'e', 'f', 'z', 's', 'r');--> statement-breakpoint
CREATE TYPE "public"."area" AS ENUM('it', 'hr', 'tutoring', 'comms', 'training', 'events');--> statement-breakpoint
CREATE TYPE "public"."degree_level" AS ENUM('bsc', 'msc', 'phd');--> statement-breakpoint
CREATE TYPE "public"."language_level" AS ENUM('a1', 'a2', 'b1', 'b2', 'c1', 'c2', 'native');--> statement-breakpoint
ALTER TABLE "applicant" ALTER COLUMN "degree" SET DATA TYPE "public"."degree_level" USING "degree"::"public"."degree_level";--> statement-breakpoint
ALTER TABLE "applicant" ALTER COLUMN "italian_level" SET DATA TYPE "public"."language_level" USING "italian_level"::"public"."language_level";--> statement-breakpoint
ALTER TABLE "applicant" ALTER COLUMN "stage" SET DATA TYPE "public"."applicant_stage" USING "stage"::"public"."applicant_stage";--> statement-breakpoint
ALTER TABLE "applicant" ALTER COLUMN "chosen_area" SET DATA TYPE "public"."area" USING "chosen_area"::"public"."area";--> statement-breakpoint
ALTER TABLE "stage_status" ALTER COLUMN "stage" SET DATA TYPE "public"."applicant_stage" USING "stage"::"public"."applicant_stage";--> statement-breakpoint
ALTER TABLE "applicant" ADD CONSTRAINT "applicant_gpa_range" CHECK ("applicant"."gpa" BETWEEN 0 AND 30);--> statement-breakpoint
ALTER TABLE "users_to_recruiting_sessions" ADD CONSTRAINT "users_to_recruiting_sessions_role_range" CHECK ("users_to_recruiting_sessions"."role" BETWEEN 0 AND 3);