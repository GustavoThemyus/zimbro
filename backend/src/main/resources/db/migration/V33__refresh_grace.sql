-- When a refresh token was swapped for a new one. Another tab presenting it moments later is a race, not theft.
ALTER TABLE refresh_tokens ADD COLUMN rotated_at TIMESTAMPTZ;
