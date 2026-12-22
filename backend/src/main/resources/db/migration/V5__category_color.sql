-- Colour of a category: used for its icon and its slice/dot in the spending chart.
ALTER TABLE finance_categories ADD COLUMN color VARCHAR(7) NOT NULL DEFAULT '#8a8380';
