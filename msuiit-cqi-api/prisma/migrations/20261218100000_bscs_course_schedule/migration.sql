-- Gives the BSCS courses their year level and semester where none is set yet.
-- Values that were already entered are left alone.
UPDATE "curriculum_courses" cc
SET "year_level" = COALESCE(cc."year_level", v."year_level"),
    "term" = COALESCE(cc."term", v."term")
FROM "courses" c, "programs" p,
  (VALUES
    ('CCC100', 1, '1st Sem'),
    ('CCC101', 1, '1st Sem'),
    ('CCC102', 1, '2nd Sem'),
    ('CCC121', 2, '1st Sem'),
    ('CSC130', 2, '1st Sem'),
    ('CSC142', 2, '1st Sem'),
    ('CCC151', 2, '2nd Sem'),
    ('CSC112', 2, '2nd Sem'),
    ('CSC124', 2, '2nd Sem'),
    ('CSC186', 2, '2nd Sem'),
    ('CCC181', 3, '1st Sem'),
    ('CSC145', 3, '1st Sem'),
    ('CSC155', 3, '1st Sem'),
    ('CSC171', 3, '1st Sem'),
    ('CSC181', 3, '1st Sem'),
    ('CSC113', 3, '2nd Sem'),
    ('CSC133', 3, '2nd Sem'),
    ('CSC161', 3, '2nd Sem'),
    ('CSC175', 3, '2nd Sem'),
    ('CSC194', 3, '2nd Sem'),
    ('CSC197', 3, 'Summer'),
    ('CSC153', 4, '1st Sem'),
    ('CSC172', 4, '1st Sem'),
    ('CSC193', 4, '1st Sem'),
    ('CSC198', 4, '1st Sem'),
    ('CSC109', 4, '2nd Sem'),
    ('CSC173', 4, '2nd Sem'),
    ('CSC199', 4, '2nd Sem')
  ) AS v("code", "year_level", "term")
WHERE cc."course_id" = c."id"
  AND cc."program_id" = p."id"
  AND p."code" = 'BSCS'
  AND c."code" = v."code"
  AND (cc."year_level" IS NULL OR cc."term" IS NULL);
