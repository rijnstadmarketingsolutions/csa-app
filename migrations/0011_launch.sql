-- Livegang 1 januari 2027: pre-signups (aangemeld vóór de launch) krijgen bij hun eerste bezoek na de launch 10 dagen Ultimate gratis
ALTER TABLE users ADD COLUMN presignup INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN promo_until INTEGER;
ALTER TABLE users ADD COLUMN promo_prev TEXT;
-- wie al een account had (zonder staffrol) telt ook als pre-signup
UPDATE users SET presignup=1 WHERE role IS NULL;
