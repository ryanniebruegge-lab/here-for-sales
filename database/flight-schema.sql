-- Portable PostgreSQL schema for Flight Deck.
-- Add authentication, tenant isolation, and row-level security appropriate to your host.

CREATE TABLE IF NOT EXISTS flight_items (
  id text PRIMARY KEY,
  role text NOT NULL DEFAULT 'any',
  kind text NOT NULL,
  title text NOT NULL,
  reason text NOT NULL,
  sources jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'open',
  account jsonb,
  person jsonb,
  draft jsonb,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  due_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS flight_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id text REFERENCES flight_items(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'any',
  kind text NOT NULL,
  title text NOT NULL,
  body text NOT NULL DEFAULT '',
  read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS flight_outbound_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  day date NOT NULL DEFAULT current_date,
  outcome text NOT NULL,
  notes text NOT NULL DEFAULT '',
  handoff boolean NOT NULL DEFAULT false,
  sf_task_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (email, day)
);

CREATE INDEX IF NOT EXISTS flight_items_status_role_idx ON flight_items(status, role);
CREATE INDEX IF NOT EXISTS flight_notifications_role_created_idx ON flight_notifications(role, created_at DESC);
CREATE INDEX IF NOT EXISTS flight_outbound_log_day_idx ON flight_outbound_log(day);
