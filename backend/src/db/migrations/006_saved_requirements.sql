-- 006_saved_requirements.sql
-- Requirements a business has bookmarked from the feed or a detail page. Private to the
-- saving business: only GET /requirements/saved reads it, and nothing tells the requirement's
-- owner that it was saved.

CREATE TABLE saved_requirements (
  business_id     TEXT NOT NULL REFERENCES businesses(id),
  requirement_id  TEXT NOT NULL REFERENCES requirements(id),
  saved_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (business_id, requirement_id)
);
