-- requirements.quotation_count is the count shown to the buyer while quotations are sealed, so
-- it has to be live quotations only. Withdrawing a quotation never decremented it, which left
-- withdrawn ones counted. Recompute it (and last_quotation_at) from what is actually live.
-- The withdraw route now keeps both in step.
UPDATE requirements r
SET quotation_count = COALESCE(live.n, 0),
    last_quotation_at = live.latest
FROM (
  SELECT r2.id, COUNT(q.id) AS n, MAX(q.submitted_at) AS latest
  FROM requirements r2
  LEFT JOIN quotations q ON q.requirement_id = r2.id AND q.status <> 'WITHDRAWN'
  GROUP BY r2.id
) live
WHERE live.id = r.id;
