WITH legacy AS MATERIALIZED (
  SELECT
    t.id,
    t.user_id,
    t.import_key,
    concat_ws(
      E'\x1f',
      to_char(t.date, 'YYYY-MM-DD'),
      COALESCE(parent.name, category.name),
      CASE WHEN parent.id IS NULL THEN '' ELSE category.name END,
      t.type::text,
      t.amount::text,
      t.currency
    ) AS content
  FROM transactions t
  JOIN transaction_categories category ON category.id = t.category_id
  LEFT JOIN transaction_categories parent ON parent.id = category.parent_id
  WHERE t.import_key ~ '^[0-9a-f]{64}$'
),
proven AS (
  SELECT legacy.id, legacy.user_id, legacy.content, found.position
  FROM legacy
  CROSS JOIN LATERAL (
    SELECT candidate.position
    FROM generate_series(0, 2999) AS candidate (position)
    WHERE encode(
      sha256(convert_to(legacy.content || E'\x1f' || candidate.position::text, 'UTF8')),
      'hex'
    ) = legacy.import_key
    LIMIT 1
  ) AS found
),
converted AS (
  SELECT
    id,
    'v2:' || encode(sha256(convert_to(content, 'UTF8')), 'hex') || ':'
      || (row_number() OVER (PARTITION BY user_id, content ORDER BY position) - 1)::text AS import_key
  FROM proven
)
UPDATE transactions
SET import_key = converted.import_key
FROM converted
WHERE transactions.id = converted.id;
