-- Sincroniza as sequences com o maior id existente, pois a seed inseriu id fixo (1)
SELECT setval(pg_get_serial_sequence('"usuarios"', 'id'), (SELECT MAX(id) FROM "usuarios"));
SELECT setval(pg_get_serial_sequence('"organizacoes"', 'id'), (SELECT MAX(id) FROM "organizacoes"));