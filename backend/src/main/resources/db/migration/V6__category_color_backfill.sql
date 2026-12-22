-- Categories created before colours existed keep the neutral default; give the standard ones their palette colour.
UPDATE finance_categories SET color = CASE icon
    WHEN 'house' THEN '#6c8ebf' WHEN 'fork-knife' THEN '#e8a33d' WHEN 'car' THEN '#9b7fd1' WHEN 'heartbeat' THEN '#e0607e'
    WHEN 'film-strip' THEN '#4fb3a9' WHEN 'graduation-cap' THEN '#d9d36a' WHEN 'briefcase' THEN '#7fc46b' ELSE color END
 WHERE color = '#8a8380';
UPDATE finance_categories SET color = '#5bb5d6' WHERE color = '#8a8380' AND kind = 'INCOME' AND icon = 'tag';
