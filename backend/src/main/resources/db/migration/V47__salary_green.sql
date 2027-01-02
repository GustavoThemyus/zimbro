-- The salary category's old green (#7fc46b) sat next to the standard green of income and read as a wrong green.
-- Only rows still on that exact colour change (the default, or the same swatch picked from the old palette).
update finance_categories set color = '#34d683' where color = '#7fc46b';
