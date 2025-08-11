-- Retained.Legal minimal database schema (PostgreSQL)
-- Enable pgcrypto for gen_random_uuid(); if unavailable, replace with uuid_generate_v4() from uuid-ossp
-- CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- USERS
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL,
  name TEXT,
  provider TEXT NOT NULL,          -- e.g., 'google'
  provider_id TEXT NOT NULL,       -- Google 'sub'
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Uniqueness
CREATE UNIQUE INDEX IF NOT EXISTS users_email_unique ON users (lower(email));
CREATE UNIQUE INDEX IF NOT EXISTS users_provider_unique ON users (provider, provider_id);

-- USER LEGAL ASSENT FLAGS
CREATE TABLE IF NOT EXISTS user_legal (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  accepted_tos_at TIMESTAMPTZ,
  accepted_disclaimers_at TIMESTAMPTZ,
  texas_only_confirmed_at TIMESTAMPTZ
);

CREATE UNIQUE INDEX IF NOT EXISTS user_legal_user_unique ON user_legal (user_id);

-- MEMBERSHIP (current tier)
CREATE TABLE IF NOT EXISTS user_membership (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tier TEXT,                       -- 'basic' | 'professional' | 'enterprise'
  since TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS user_membership_user_unique ON user_membership (user_id);

-- EDUCATION CONTENT (gated)
CREATE TABLE IF NOT EXISTS education_articles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  body_md TEXT NOT NULL,
  category TEXT,
  published_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  is_public BOOLEAN NOT NULL DEFAULT false
);

CREATE INDEX IF NOT EXISTS education_articles_category_idx ON education_articles (category);
CREATE INDEX IF NOT EXISTS education_articles_published_idx ON education_articles (published_at);

-- AI ACTION AUDIT
CREATE TABLE IF NOT EXISTS audit_ai_actions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,            -- e.g., 'draft', 'analyze', 'summarize'
  input_hash TEXT,                 -- hash of prompt/context instead of raw content
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  metadata_json JSONB
);

CREATE INDEX IF NOT EXISTS audit_ai_actions_user_idx ON audit_ai_actions (user_id);
CREATE INDEX IF NOT EXISTS audit_ai_actions_created_idx ON audit_ai_actions (created_at);

-- INTEGRATION OUTBOX (event-driven integrations without PII)
CREATE TABLE IF NOT EXISTS integration_outbox (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  topic TEXT NOT NULL,                -- e.g., 'user.onboarded'
  entity_type TEXT NOT NULL,          -- 'user' | 'article' | 'ai_request' | ...
  entity_id TEXT NOT NULL,            -- uuid or slug
  payload_public JSONB,               -- strictly non-PII metadata
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  delivered_at TIMESTAMPTZ,           -- when picked up by integration
  acked_at TIMESTAMPTZ                -- when downstream acknowledged
);

CREATE INDEX IF NOT EXISTS integration_outbox_created_idx ON integration_outbox (created_at);
CREATE INDEX IF NOT EXISTS integration_outbox_topic_idx ON integration_outbox (topic);

-- Optional: redacted views for n8n read-only role
-- Requires pgcrypto for digest(); if unavailable, drop the column or substitute a different hash function
CREATE OR REPLACE VIEW v_users_public AS
  SELECT id,
         name,
         encode(digest(lower(email), 'sha256'), 'hex') AS email_hash,
         created_at
  FROM users;

CREATE OR REPLACE VIEW v_education_articles_public AS
  SELECT id, slug, title, category, updated_at
  FROM education_articles
  WHERE published_at IS NOT NULL;
