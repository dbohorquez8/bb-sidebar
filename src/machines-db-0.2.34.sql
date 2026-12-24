-- bb-sidebar 0.2.34's database, dumped before WS-497: two chosen icons and a chosen default.
CREATE TABLE _bb_migrations (id INTEGER PRIMARY KEY, applied_at INTEGER NOT NULL, statement_hash TEXT);
CREATE TABLE thread_lifecycle (
     thread_id      TEXT PRIMARY KEY,
     settled_at     INTEGER,
     snoozed_until  INTEGER,
     snoozed_at     INTEGER
   , settled_override TEXT
     CHECK (settled_override IN ('active', 'settled') OR settled_override IS NULL), parked_at INTEGER);
CREATE TABLE inbox_order (
     thread_id   TEXT PRIMARY KEY,
     sort_index  INTEGER NOT NULL
   );
CREATE TABLE project_icons (
     project_id  TEXT PRIMARY KEY,
     path        TEXT NOT NULL,
     updated_at  INTEGER NOT NULL
   );
CREATE TABLE sidebar_settings (
     id                         INTEGER PRIMARY KEY CHECK (id = 1),
     snooze_presets             TEXT NOT NULL,
     inactive_threads_enabled   INTEGER NOT NULL,
     inactive_after_hours       INTEGER NOT NULL,
     auto_settle_inactive       INTEGER NOT NULL,
     auto_settle_after_days     INTEGER NOT NULL,
     auto_settle_on_merge       INTEGER NOT NULL
   , show_running_children_when_collapsed INTEGER NOT NULL DEFAULT 1, child_sort_field TEXT NOT NULL DEFAULT 'created', child_sort_direction TEXT NOT NULL DEFAULT 'ascending', child_icon_style TEXT NOT NULL DEFAULT 'disc', compact_working_threads INTEGER NOT NULL DEFAULT 0, working_shelf INTEGER NOT NULL DEFAULT 0, dock_shelves INTEGER NOT NULL DEFAULT 0, project_colors_enabled INTEGER NOT NULL DEFAULT 0, archived_shelf_enabled INTEGER NOT NULL DEFAULT 0, project_color_display TEXT NOT NULL DEFAULT 'all', silence_threshold_minutes INTEGER NOT NULL DEFAULT 15, machine_icon TEXT NOT NULL DEFAULT 'Computer');
CREATE TABLE project_icon_uploads (
     project_id       TEXT PRIMARY KEY,
     filename         TEXT NOT NULL,
     mime_type        TEXT NOT NULL,
     content_base64   TEXT NOT NULL,
     size_bytes       INTEGER NOT NULL,
     updated_at       INTEGER NOT NULL
   );
CREATE TABLE title_recovery_attempts (
  thread_id TEXT PRIMARY KEY
);
CREATE TABLE project_colors (
     project_id TEXT PRIMARY KEY,
     color TEXT NOT NULL
   );
CREATE TABLE project_attention (
  project_id      TEXT PRIMARY KEY,
  presets         TEXT NOT NULL DEFAULT '[]',
  ticket_prefixes TEXT NOT NULL DEFAULT '[]'
);
CREATE TABLE thread_attention (
  thread_id TEXT PRIMARY KEY,
  record    TEXT NOT NULL
);
CREATE TABLE sound_settings (
  id    INTEGER PRIMARY KEY CHECK (id = 1),
  value TEXT NOT NULL
);
CREATE TABLE thread_put_away (
  thread_id     TEXT PRIMARY KEY,
  kind          TEXT NOT NULL CHECK (kind IN ('parked', 'snoozed', 'settled')),
  since         INTEGER NOT NULL,
  snoozed_until INTEGER
);
CREATE TABLE attention_rules_active (
  id       INTEGER PRIMARY KEY CHECK (id = 1),
  document TEXT NOT NULL
);
CREATE TABLE attention_global_selection (
  id        INTEGER PRIMARY KEY CHECK (id = 1),
  selection TEXT NOT NULL
);
CREATE TABLE clear_retitle_handled (
  clear_key TEXT PRIMARY KEY
);
CREATE TABLE machine_icons (
     host_id TEXT PRIMARY KEY,
     icon    TEXT NOT NULL
   );
CREATE TABLE thread_status_memory (
  thread_id    TEXT PRIMARY KEY,
  end_word     TEXT,
  end_word_at  INTEGER,
  needs_you_at INTEGER,
  card_key     TEXT,
  card_since   INTEGER
);
CREATE TABLE archive_settings (
     id         INTEGER PRIMARY KEY CHECK (id = 1),
     after_days INTEGER NOT NULL
   );
CREATE TABLE archive_holds (
     root_id   TEXT PRIMARY KEY,
     thread_id TEXT NOT NULL,
     reason    TEXT NOT NULL,
     since     INTEGER NOT NULL
   );
INSERT INTO "_bb_migrations" VALUES (0, 1798146651091, 'acbf655d5b136efc5cf04ac5c1c46fcb89f4c5e7b76bf55c45d7aef226ce8059');
INSERT INTO "_bb_migrations" VALUES (1, 1798146651091, '64cfdb50f50fc9deac1dc4d4fd1b3bee8fec12a38bf44d9c0aceb1e8241b8f65');
INSERT INTO "_bb_migrations" VALUES (2, 1798146651091, '9a5accee8d60cc6b5013ec26fa07802d89e34aa1281e34a5001cc8e6305ef2a6');
INSERT INTO "_bb_migrations" VALUES (3, 1798146651091, 'a50be4ce62bb563f77e00f8dd3f6ebf2a0020b68b915aa321ab68a45ec9f9d0e');
INSERT INTO "_bb_migrations" VALUES (4, 1798146651091, '2ee4064863046b005e4e90f39f111466e708cd1175abee02279cfb99375193c3');
INSERT INTO "_bb_migrations" VALUES (5, 1798146651091, '1a9310a1b4febf81d41346c2ea51976bc729d13623cd02e7158f152832357018');
INSERT INTO "_bb_migrations" VALUES (6, 1798146651091, '4e5348158914b91a12b063a5a36f6ca1447edbc0578c21df49aab57b07b7b51e');
INSERT INTO "_bb_migrations" VALUES (7, 1798146651091, '5d41e32aacec1854a8ca279ce0420d85863ee61329c1fc17b2bb475e56495909');
INSERT INTO "_bb_migrations" VALUES (8, 1798146651091, '91131757ddf3ac3d1c96a4cbbfc5b0c2b63c4af05d54b8844c386c57cc44b5ef');
INSERT INTO "_bb_migrations" VALUES (9, 1798146651091, 'cc979fae8aa10ea4d4a40440015c0a3d49544eeabd64209e8068e62570219290');
INSERT INTO "_bb_migrations" VALUES (10, 1798146651091, '0879958e4f7c0444577e4180f8de388acd6bd2e9eb1cb3f1fa3f369fe2b17947');
INSERT INTO "_bb_migrations" VALUES (11, 1798146651091, 'e51d45cfa83adbf03e8e7755fd916acbfd34f1462aaa5f20e92e72d6197afebe');
INSERT INTO "_bb_migrations" VALUES (12, 1798146651091, 'd9b204fce0124e3dd3d87d3e7ca8a04312e9ea2c986fbe8cfd024f10e8b59f87');
INSERT INTO "_bb_migrations" VALUES (13, 1798146651091, 'f155e4a7586e881f6d77a867935c142097314f4ae6d2e2100c0cb64e6cf32abe');
INSERT INTO "_bb_migrations" VALUES (14, 1798146651091, '8ec5ed6eaae6df4a3d93d58991c6e95d33983b9b7d2d76f3f97ec5fdfe1355e3');
INSERT INTO "_bb_migrations" VALUES (15, 1798146651091, '8ab6feba61819c8123a19f90060a17e028e29268b2c5072a0f8a69e86fe5571b');
INSERT INTO "_bb_migrations" VALUES (16, 1798146651091, 'eab96c4804bd8fdffd55434362ff8dfc588e347d7e6f13e398925119da507319');
INSERT INTO "_bb_migrations" VALUES (17, 1798146651091, '1135e71d36fccc8462de5421ac7fd8465c46b68bc66df8daaaca4b986c8821b5');
INSERT INTO "_bb_migrations" VALUES (18, 1798146651091, 'fd7417a181a1e2b4f2fbb304592552c9b8c2ed4fed06fa414ffb213cc7df6608');
INSERT INTO "_bb_migrations" VALUES (19, 1798146651091, '1f2a04633817fc476994e571c7f478cfe26a62b147b374b0f1e3a64e309451fe');
INSERT INTO "_bb_migrations" VALUES (20, 1798146651092, 'eb02f45d03f376a8c58d15f86054ac6bb81e27576ce8c38a1a94377a7917f33e');
INSERT INTO "_bb_migrations" VALUES (21, 1798146651092, 'fd414c1af188139135a5fb8b582d8ef20fa6e7a764be4e2aef3732b8e2a87bf7');
INSERT INTO "_bb_migrations" VALUES (22, 1798146651092, '1aac74ae2ec767b347b5021e8719d034c6021afcc101d08e4ad72fa1af684188');
INSERT INTO "_bb_migrations" VALUES (23, 1798146651092, '63213767f54bf61b65208c2edc12493ffa29bc65600f848db6fc6b60ae201d3c');
INSERT INTO "_bb_migrations" VALUES (24, 1798146651092, '2ba5d8244633e1c0f28566e9a3449d52c2dbf823d209ad21ff4836abf266c074');
INSERT INTO "_bb_migrations" VALUES (25, 1798146651092, '29219bce57ca3662dacf19843f484d40e1ad83cdd32d518e1a6d1d2011780bd1');
INSERT INTO "_bb_migrations" VALUES (26, 1798146651092, '43fa04c38aa96beae2cb47c21fa1493efddc90b41cbf279cca6565fd56c1c07a');
INSERT INTO "_bb_migrations" VALUES (27, 1798146651092, 'c4897063be61c4b8841d0735d337479d6a6441f15c09be609c67c9a1ad393963');
INSERT INTO "_bb_migrations" VALUES (28, 1798146651092, '7e66e2d1855118cde349313c1c073be58369a09e878cc1a38b71696730699e54');
INSERT INTO "_bb_migrations" VALUES (29, 1798146651092, 'c9e7bc2183f6a2053a688fd006dcfcbfba19c89e631ca1f284e863866c4027e2');
INSERT INTO "_bb_migrations" VALUES (30, 1798146651092, '65de245793abce695410c9f137e094204095199bde0f67525954f334b62a744b');
INSERT INTO "_bb_migrations" VALUES (31, 1798146651092, 'eeb02881e7fb1d4f6cd5fcc6c3073f3dfae0df529de898080b9af3d016e20d80');
INSERT INTO "_bb_migrations" VALUES (32, 1798146651092, '15b8b5e13d0e9a5531db2e2f30fa498b16914d810762d8c9ae33811049a8c2c6');
INSERT INTO "_bb_migrations" VALUES (33, 1798146651092, 'b26dbaf71676fb878397b55369b1efbeb50b60290deb41c0b975c5c568730276');
INSERT INTO "_bb_migrations" VALUES (34, 1798146651092, '1e03199656c9ae56791ee45b48a5fcc084873dc0426f6426a630291847a2f658');
INSERT INTO "_bb_migrations" VALUES (35, 1798146651092, '7d08017903123e2fdce74208d2bf20fdeb9c53c35c86c2a4acec030659be8f4f');
INSERT INTO "_bb_migrations" VALUES (36, 1798146651092, '2b685f948fca811a34ed7d1fdb1af64ab0be349b55aa3dd221f33edfa741cf1e');
INSERT INTO "sidebar_settings" VALUES (1, '1h, Wait refresh (5 hours)=5h, evening@18:00, tomorrow@09:00, next-week@09:00', 1, 6, 1, 3, 1, 1, 'created', 'descending', 'disc', 0, 0, 0, 0, 0, 'all', 40, 'Home');
INSERT INTO "attention_global_selection" VALUES (1, '{"ruleSetIds":[],"ticketPrefixes":[]}');
INSERT INTO "machine_icons" VALUES ('host_old1', 'Laptop');
INSERT INTO "machine_icons" VALUES ('host_old2', 'Cloud');
INSERT INTO "archive_settings" VALUES (1, 7);
