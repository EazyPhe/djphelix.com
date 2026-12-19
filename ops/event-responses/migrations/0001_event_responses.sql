CREATE TABLE event_responses (
  event_id TEXT NOT NULL CHECK (length(event_id) BETWEEN 1 AND 128),
  token_digest TEXT NOT NULL CHECK (length(token_digest) = 64 AND token_digest NOT GLOB '*[^0-9a-f]*'),
  response TEXT NOT NULL CHECK (response IN ('interested', 'going')),
  PRIMARY KEY (event_id, token_digest)
) STRICT, WITHOUT ROWID;

CREATE INDEX event_response_counts ON event_responses (event_id, response);
