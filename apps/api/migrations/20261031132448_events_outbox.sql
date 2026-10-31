-- Events outbox (component/events): domain events stored in the publishing transaction and
-- relayed into one queue job per listener (ENG-91, ENG-474). Owned by the component; no column is a
-- member id (module/users/registry.go lists it as none).

-- +goose Up
CREATE TABLE outbox_events (
    id uuid PRIMARY KEY,
    topic text NOT NULL,
    payload jsonb NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    relayed_at timestamptz,
    attempts integer NOT NULL DEFAULT 0,
    last_error text
);

-- The relay's claim: the oldest unrelayed events.
CREATE INDEX outbox_events_unrelayed_idx ON outbox_events (created_at, id) WHERE relayed_at IS NULL;

-- The retention sweep: relayed events by age.
CREATE INDEX outbox_events_relayed_at_idx ON outbox_events (relayed_at) WHERE relayed_at IS NOT NULL;

-- +goose Down
DROP TABLE outbox_events;
