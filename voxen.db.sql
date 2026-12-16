BEGIN TRANSACTION;
CREATE TABLE IF NOT EXISTS "attachments" (
	"id"	INTEGER,
	"message_id"	INTEGER NOT NULL,
	"filename"	TEXT NOT NULL,
	"original_name"	TEXT NOT NULL,
	"file_type"	TEXT NOT NULL,
	"file_size"	INTEGER NOT NULL,
	"mime_type"	TEXT NOT NULL,
	"file_path"	TEXT NOT NULL,
	"thumbnail_path"	TEXT,
	"created_at"	TEXT NOT NULL,
	PRIMARY KEY("id" AUTOINCREMENT),
	FOREIGN KEY("message_id") REFERENCES "messages"("id") ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS "channel_bookmarks" (
	"id"	INTEGER,
	"channel_id"	INTEGER NOT NULL,
	"user_name"	TEXT NOT NULL COLLATE NOCASE,
	"created_at"	TEXT NOT NULL,
	UNIQUE("channel_id","user_name"),
	PRIMARY KEY("id" AUTOINCREMENT),
	FOREIGN KEY("channel_id") REFERENCES "channels"("id") ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS "channel_categories" (
	"id"	INTEGER,
	"server_id"	INTEGER NOT NULL,
	"name"	TEXT NOT NULL,
	"position"	INTEGER DEFAULT 0,
	"collapsed"	INTEGER DEFAULT 0,
	"created_at"	TEXT NOT NULL,
	PRIMARY KEY("id" AUTOINCREMENT),
	UNIQUE("server_id","name"),
	FOREIGN KEY("server_id") REFERENCES "servers"("id") ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS "channel_permissions" (
	"id"	INTEGER,
	"channel_id"	INTEGER NOT NULL,
	"role"	TEXT NOT NULL,
	"permission"	TEXT NOT NULL,
	"allowed"	INTEGER NOT NULL DEFAULT 1,
	UNIQUE("channel_id","role","permission"),
	PRIMARY KEY("id" AUTOINCREMENT),
	FOREIGN KEY("channel_id") REFERENCES "channels"("id") ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS "channels" (
	"id"	INTEGER,
	"server_id"	INTEGER NOT NULL,
	"name"	TEXT NOT NULL,
	"topic"	TEXT DEFAULT '',
	"channel_type"	TEXT DEFAULT 'text',
	"position"	INTEGER DEFAULT 0,
	"created_at"	TEXT NOT NULL,
	"category_id"	INTEGER,
	PRIMARY KEY("id" AUTOINCREMENT),
	UNIQUE("server_id","name"),
	FOREIGN KEY("category_id") REFERENCES "channel_categories"("id") ON DELETE SET NULL,
	FOREIGN KEY("server_id") REFERENCES "servers"("id") ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS "member_activity_logs" (
	"id"	INTEGER,
	"server_id"	INTEGER NOT NULL,
	"actor_id"	INTEGER,
	"target_user_id"	INTEGER,
	"action"	TEXT NOT NULL,
	"details"	TEXT NOT NULL DEFAULT '',
	"created_at"	TEXT NOT NULL,
	PRIMARY KEY("id" AUTOINCREMENT),
	FOREIGN KEY("server_id") REFERENCES "servers"("id") ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS "member_timeouts" (
	"id"	INTEGER,
	"server_id"	INTEGER NOT NULL,
	"user_id"	INTEGER NOT NULL,
	"expires_at"	TEXT NOT NULL,
	"created_at"	TEXT NOT NULL,
	PRIMARY KEY("id" AUTOINCREMENT),
	UNIQUE("server_id","user_id"),
	FOREIGN KEY("server_id") REFERENCES "servers"("id") ON DELETE CASCADE,
	FOREIGN KEY("user_id") REFERENCES "users"("id") ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS "message_reactions" (
	"id"	INTEGER,
	"message_id"	INTEGER NOT NULL,
	"user_name"	TEXT NOT NULL COLLATE NOCASE,
	"emoji"	TEXT NOT NULL,
	"created_at"	TEXT NOT NULL,
	PRIMARY KEY("id" AUTOINCREMENT),
	UNIQUE("message_id","user_name","emoji"),
	FOREIGN KEY("message_id") REFERENCES "messages"("id") ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS "messages" (
	"id"	INTEGER,
	"packet_id"	TEXT UNIQUE,
	"sender"	TEXT NOT NULL COLLATE NOCASE,
	"target"	TEXT NOT NULL COLLATE NOCASE,
	"content"	TEXT NOT NULL,
	"timestamp"	TEXT NOT NULL,
	"is_dm"	INTEGER DEFAULT 1,
	"created_at"	TEXT NOT NULL,
	"is_read"	INTEGER DEFAULT 1,
	"reply_to_message_id"	INTEGER,
	PRIMARY KEY("id" AUTOINCREMENT),
	FOREIGN KEY("reply_to_message_id") REFERENCES "messages"("id") ON DELETE SET NULL
);
CREATE TABLE IF NOT EXISTS "pinned_messages" (
	"id"	INTEGER,
	"message_id"	INTEGER NOT NULL UNIQUE,
	"conversation"	TEXT NOT NULL,
	"pinned_by"	TEXT NOT NULL,
	"created_at"	TEXT NOT NULL,
	PRIMARY KEY("id" AUTOINCREMENT),
	FOREIGN KEY("message_id") REFERENCES "messages"("id") ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS "server_members" (
	"id"	INTEGER,
	"server_id"	INTEGER NOT NULL,
	"user_id"	INTEGER NOT NULL,
	"role"	TEXT NOT NULL DEFAULT 'member',
	"created_at"	TEXT NOT NULL,
	PRIMARY KEY("id" AUTOINCREMENT),
	UNIQUE("server_id","user_id"),
	FOREIGN KEY("server_id") REFERENCES "servers"("id") ON DELETE CASCADE,
	FOREIGN KEY("user_id") REFERENCES "users"("id") ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS "server_roles" (
	"id"	INTEGER,
	"server_id"	INTEGER NOT NULL,
	"name"	TEXT NOT NULL,
	"priority"	INTEGER NOT NULL DEFAULT 0,
	"color"	TEXT NOT NULL DEFAULT '#5865f2',
	"is_rgb"	INTEGER NOT NULL DEFAULT 0,
	"rgb_interval_ms"	INTEGER NOT NULL DEFAULT 5000,
	"created_at"	TEXT NOT NULL,
	PRIMARY KEY("id" AUTOINCREMENT),
	UNIQUE("server_id","name"),
	FOREIGN KEY("server_id") REFERENCES "servers"("id") ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS "server_webhooks" (
	"id"	INTEGER,
	"server_id"	INTEGER NOT NULL,
	"name"	TEXT NOT NULL,
	"url"	TEXT NOT NULL,
	"secret"	TEXT NOT NULL DEFAULT '',
	"events"	TEXT NOT NULL DEFAULT '*',
	"is_active"	INTEGER DEFAULT 1,
	"created_at"	TEXT NOT NULL,
	PRIMARY KEY("id" AUTOINCREMENT),
	FOREIGN KEY("server_id") REFERENCES "servers"("id") ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS "servers" (
	"id"	INTEGER,
	"name"	TEXT NOT NULL UNIQUE,
	"icon"	TEXT NOT NULL,
	"owner_id"	INTEGER DEFAULT 1,
	"created_at"	TEXT NOT NULL,
	PRIMARY KEY("id" AUTOINCREMENT)
);
CREATE TABLE IF NOT EXISTS "sessions" (
	"id"	INTEGER,
	"token"	TEXT NOT NULL UNIQUE,
	"user_id"	INTEGER NOT NULL,
	"created_at"	TEXT NOT NULL,
	"expires_at"	TEXT NOT NULL,
	"is_active"	INTEGER DEFAULT 1,
	PRIMARY KEY("id" AUTOINCREMENT),
	FOREIGN KEY("user_id") REFERENCES "users"("id") ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS "users" (
	"id"	INTEGER,
	"email"	TEXT NOT NULL UNIQUE COLLATE NOCASE,
	"username"	TEXT NOT NULL,
	"password_hash"	TEXT NOT NULL,
	"security"	INTEGER DEFAULT 1,
	"created_at"	TEXT NOT NULL,
	"last_login"	TEXT,
	"status"	TEXT DEFAULT 'online',
	"custom_status"	TEXT DEFAULT '',
	PRIMARY KEY("id" AUTOINCREMENT)
);
CREATE TABLE IF NOT EXISTS "voice_participants" (
	"id"	INTEGER,
	"channel_id"	INTEGER NOT NULL,
	"user_name"	TEXT NOT NULL COLLATE NOCASE,
	"muted"	INTEGER DEFAULT 0,
	"deafened"	INTEGER DEFAULT 0,
	"connected_at"	TEXT NOT NULL,
	UNIQUE("channel_id","user_name"),
	PRIMARY KEY("id" AUTOINCREMENT),
	FOREIGN KEY("channel_id") REFERENCES "channels"("id") ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS "webhook_deliveries" (
	"id"	INTEGER,
	"webhook_id"	INTEGER NOT NULL,
	"event_type"	TEXT NOT NULL,
	"payload"	TEXT NOT NULL,
	"signature"	TEXT NOT NULL DEFAULT '',
	"status"	TEXT NOT NULL DEFAULT 'queued',
	"created_at"	TEXT NOT NULL,
	PRIMARY KEY("id" AUTOINCREMENT),
	FOREIGN KEY("webhook_id") REFERENCES "server_webhooks"("id") ON DELETE CASCADE
);
INSERT INTO "attachments" VALUES (1,23,'2dc51bf0152443bfa2fa2befe964cd55.png','image (2).png','image',51295,'image/png','voxen_attachments\2dc51bf0152443bfa2fa2befe964cd55.png','voxen_attachments\2dc51bf0152443bfa2fa2befe964cd55_thumb.png','2026-11-25 21:38:50');
INSERT INTO "attachments" VALUES (2,39,'a3595bd0d6df489389ca3ab8b49bd835.png','image (2).png','image',51295,'image/png','voxen_attachments\a3595bd0d6df489389ca3ab8b49bd835.png','voxen_attachments\a3595bd0d6df489389ca3ab8b49bd835_thumb.png','2026-11-25 23:18:22');
INSERT INTO "channel_bookmarks" VALUES (2,1,'MaxPowerPL','2026-11-26 19:00:53');
INSERT INTO "channels" VALUES (1,1,'ogólny','Główny kanał społeczności Voxen','text',0,'2026-11-23 21:36:55',NULL);
INSERT INTO "channels" VALUES (2,1,'ogłoszenia','Ważne aktualizacje i roadmapa projektu','text',1,'2026-11-23 21:36:55',NULL);
INSERT INTO "channels" VALUES (3,1,'pomoc','Wsparcie techniczne i feedback','text',2,'2026-11-23 21:36:55',NULL);
INSERT INTO "channels" VALUES (4,2,'gry-pc','Rozmowy o grach komputerowych','text',0,'2026-11-23 21:36:55',NULL);
INSERT INTO "channels" VALUES (5,2,'konsole','PlayStation, Xbox, Nintendo','text',1,'2026-11-23 21:36:55',NULL);
INSERT INTO "channels" VALUES (6,2,'szukam-ekipy','Znajdź graczy do wspólnej gry','text',2,'2026-11-23 21:36:55',NULL);
INSERT INTO "channels" VALUES (7,3,'python','Architektura aplikacji i biblioteki','text',0,'2026-11-23 21:36:55',NULL);
INSERT INTO "channels" VALUES (8,3,'cpp-engine','Optymalizacja silnika i sieci','text',1,'2026-11-23 21:36:55',NULL);
INSERT INTO "channels" VALUES (9,3,'projekty','Prezentacja własnych projektów','text',2,'2026-11-23 21:36:55',NULL);
INSERT INTO "channels" VALUES (10,4,'ulubione-kawałki','Podziel się dobrą muzyką','text',0,'2026-11-23 21:36:55',NULL);
INSERT INTO "channels" VALUES (11,4,'twórczość','Produkcja muzyczna i bity','text',1,'2026-11-23 21:36:55',NULL);
INSERT INTO "channels" VALUES (12,5,'grafika','Design UI/UX i concept art','text',0,'2026-11-23 21:36:55',NULL);
INSERT INTO "channels" VALUES (13,5,'animacje','Showcase animacji','text',1,'2026-11-23 21:36:55',NULL);
INSERT INTO "channels" VALUES (14,6,'ogólny','Główny kanał serwera','text',0,'2026-11-23 22:13:27',NULL);
INSERT INTO "channels" VALUES (15,6,'xd-test','to jest teamt','text',99,'2026-11-23 22:13:41',NULL);
INSERT INTO "member_activity_logs" VALUES (1,1,NULL,1,'member_added','Role set to admin','2026-11-25 23:16:35');
INSERT INTO "member_activity_logs" VALUES (2,1,1,1,'member_added','Role set to admin','2026-11-25 23:16:35');
INSERT INTO "member_activity_logs" VALUES (3,2,1,NULL,'message_pinned','Message 39 pinned','2026-11-25 23:18:29');
INSERT INTO "member_activity_logs" VALUES (4,1,1,NULL,'message_deleted','Message 40 deleted','2026-11-25 23:20:19');
INSERT INTO "message_reactions" VALUES (2,52,'MaxPowerPL','😂','2026-11-26 19:52:44');
INSERT INTO "message_reactions" VALUES (3,52,'MaxPowerPL','👎','2026-11-26 19:52:47');
INSERT INTO "messages" VALUES (1,NULL,'Unity Bot','Direct Messages','Witaj w Voxen! Silnik sieciowy i baza SQLite działają poprawnie. Napisz cokolwiek!','23:43',1,'2026-11-22 23:43:47',1,NULL);
INSERT INTO "messages" VALUES (2,NULL,'Unity Bot','admin','Siema! Wszystkie pakiety są zapisywane trwale w SQLite w trybie WAL.','23:43',1,'2026-11-22 23:43:47',1,NULL);
INSERT INTO "messages" VALUES (3,NULL,'Wincekk','admin','Siemanko! Sprawdzałeś już nowy Virtual Scrolling? Przewijanie jest niesamowicie płynne!','23:43',1,'2026-11-22 23:43:47',1,NULL);
INSERT INTO "messages" VALUES (4,NULL,'Nemeczek','admin','Cześć! Kiedy odpalamy serwer gier?','23:43',1,'2026-11-22 23:43:47',1,NULL);
INSERT INTO "messages" VALUES (17,NULL,'LocalArchitect','Unity Bot','Cześć!','22:00',1,'2026-11-23 22:00:22',1,NULL);
INSERT INTO "messages" VALUES (18,NULL,'LocalArchitect','Unity Bot','Cześć!','22:00',1,'2026-11-23 22:00:46',1,NULL);
INSERT INTO "messages" VALUES (19,NULL,'LocalArchitect','Unity Bot','Cześć!','22:08',1,'2026-11-23 22:08:29',1,NULL);
INSERT INTO "messages" VALUES (20,NULL,'MaxPowerPL','Wincekk','siema','22:14',1,'2026-11-23 22:14:29',1,NULL);
INSERT INTO "messages" VALUES (21,'00f9dc69-1e02-41f9-9e7c-5cb55480b6e0','Wincekk','MaxPowerPL','Siema MaxPowerPL! Odebrałem Twoją wiadomość przez nowy Network Engine: ''siema''','22:14',1,'2026-11-23 22:14:30',1,NULL);
INSERT INTO "messages" VALUES (22,NULL,'LocalArchitect','Unity Bot','Cześć!','21:37',1,'2026-11-25 21:37:29',1,NULL);
INSERT INTO "messages" VALUES (23,NULL,'MaxPowerPL','Unity Bot','Załącznik: image (2).png','21:38',1,'2026-11-25 21:38:50',1,NULL);
INSERT INTO "messages" VALUES (24,'6fc3d4e4-c696-43ab-9654-84ff20300920','Unity Bot','MaxPowerPL','🤖 [System Voxen Engine]: Pakiet odebrany pomyślnie. Latencja stabilna. Echo: ''Załącznik: image (2).png''','21:38',1,'2026-11-25 21:38:51',1,NULL);
INSERT INTO "messages" VALUES (25,NULL,'LocalArchitect','Unity Bot','Cześć!','21:49',1,'2026-11-25 21:49:42',1,NULL);
INSERT INTO "messages" VALUES (26,NULL,'LocalArchitect','Unity Bot','Cześć!','21:50',1,'2026-11-25 21:50:39',1,NULL);
INSERT INTO "messages" VALUES (27,NULL,'LocalArchitect','Unity Bot','Cześć!','21:52',1,'2026-11-25 21:52:03',1,NULL);
INSERT INTO "messages" VALUES (28,NULL,'LocalArchitect','Unity Bot','Cześć!','22:11',1,'2026-11-25 22:11:58',1,NULL);
INSERT INTO "messages" VALUES (29,NULL,'LocalArchitect','Unity Bot','Cześć!','22:22',1,'2026-11-25 22:22:36',1,NULL);
INSERT INTO "messages" VALUES (30,NULL,'LocalArchitect','Unity Bot','Cześć!','22:27',1,'2026-11-25 22:27:04',1,NULL);
INSERT INTO "messages" VALUES (31,NULL,'LocalArchitect','Unity Bot','Cześć!','22:32',1,'2026-11-25 22:32:45',1,NULL);
INSERT INTO "messages" VALUES (32,NULL,'LocalArchitect','Unity Bot','Cześć!','22:38',1,'2026-11-25 22:38:22',1,NULL);
INSERT INTO "messages" VALUES (33,NULL,'LocalArchitect','Unity Bot','Cześć!','22:49',1,'2026-11-25 22:49:47',1,NULL);
INSERT INTO "messages" VALUES (34,NULL,'LocalArchitect','Unity Bot','Cześć!','22:53',1,'2026-11-25 22:53:09',1,NULL);
INSERT INTO "messages" VALUES (35,NULL,'LocalArchitect','Unity Bot','Cześć!','22:56',1,'2026-11-25 22:56:47',1,NULL);
INSERT INTO "messages" VALUES (36,NULL,'LocalArchitect','Unity Bot','Cześć!','23:11',1,'2026-11-25 23:11:15',1,NULL);
INSERT INTO "messages" VALUES (37,NULL,'MaxPowerPL','Unity Bot','😍','23:15',1,'2026-11-25 23:15:32',1,NULL);
INSERT INTO "messages" VALUES (38,'47bd7662-0f41-4266-8303-71f8ddf40457','Unity Bot','MaxPowerPL','🤖 [System Voxen Engine]: Pakiet odebrany pomyślnie. Latencja stabilna. Echo: ''😍''','23:15',1,'2026-11-25 23:15:33',1,NULL);
INSERT INTO "messages" VALUES (39,NULL,'MaxPowerPL','Gaming#gry-pc','Załącznik: image (2).png','23:18',0,'2026-11-25 23:18:22',1,NULL);
INSERT INTO "messages" VALUES (41,NULL,'LocalArchitect','Unity Bot','Cześć!','23:24',1,'2026-11-25 23:24:41',1,NULL);
INSERT INTO "messages" VALUES (42,NULL,'LocalArchitect','Unity Bot','Cześć!','23:30',1,'2026-11-25 23:30:15',1,NULL);
INSERT INTO "messages" VALUES (43,NULL,'LocalArchitect','Unity Bot','Cześć!','23:35',1,'2026-11-25 23:35:06',1,NULL);
INSERT INTO "messages" VALUES (44,NULL,'LocalArchitect','Unity Bot','Cześć!','23:46',1,'2026-11-25 23:46:52',1,NULL);
INSERT INTO "messages" VALUES (45,NULL,'LocalArchitect','Unity Bot','Cześć!','23:55',1,'2026-11-25 23:55:05',1,NULL);
INSERT INTO "messages" VALUES (46,NULL,'LocalArchitect','Unity Bot','Cześć!','00:16',1,'2026-11-26 00:16:07',1,NULL);
INSERT INTO "messages" VALUES (47,NULL,'MaxPowerPL','Wincekk','test odpowiedzi','00:20',1,'2026-11-26 00:20:10',1,21);
INSERT INTO "messages" VALUES (48,'26b07387-fc12-4063-9b65-fb4a262e7b96','Wincekk','MaxPowerPL','Siema MaxPowerPL! Odebrałem Twoją wiadomość przez nowy Network Engine: ''test odpowiedzi''','00:20',1,'2026-11-26 00:20:11',1,NULL);
INSERT INTO "messages" VALUES (50,NULL,'MaxPowerPL','Wincekk','test','00:27',1,'2026-11-26 00:27:38',1,48);
INSERT INTO "messages" VALUES (51,'8d9934e9-a78b-41f3-9513-30337a429eae','Wincekk','MaxPowerPL','Siema MaxPowerPL! Odebrałem Twoją wiadomość przez nowy Network Engine: ''test''','00:27',1,'2026-11-26 00:27:39',1,NULL);
INSERT INTO "messages" VALUES (52,NULL,'MaxPowerPL','Unity Bot','siema','19:00',1,'2026-11-26 19:00:05',1,NULL);
INSERT INTO "messages" VALUES (53,'c88c32db-cd9f-4227-b416-7c96026e6ee7','Unity Bot','MaxPowerPL','🤖 [System Voxen Engine]: Pakiet odebrany pomyślnie. Latencja stabilna. Echo: ''siema''','19:00',1,'2026-11-26 19:00:06',1,NULL);
INSERT INTO "messages" VALUES (54,NULL,'MaxPowerPL','Voxen Official#ogólny','test','19:01',0,'2026-11-26 19:01:04',1,NULL);
INSERT INTO "messages" VALUES (55,NULL,'LocalArchitect','Unity Bot','Cześć!','19:44',1,'2026-11-26 19:44:24',1,NULL);
INSERT INTO "messages" VALUES (56,NULL,'LocalArchitect','Unity Bot','Cześć!','19:48',1,'2026-11-26 19:48:31',1,NULL);
INSERT INTO "messages" VALUES (57,NULL,'MaxPowerPL','Unity Bot','test odpowiedzi','19:52',1,'2026-11-26 19:52:57',1,52);
INSERT INTO "messages" VALUES (58,'7cbfdfcd-fd83-4a59-aef7-9bb13f5f40b7','Unity Bot','MaxPowerPL','🤖 [System Voxen Engine]: Pakiet odebrany pomyślnie. Latencja stabilna. Echo: ''test odpowiedzi''','19:52',1,'2026-11-26 19:52:58',1,NULL);
INSERT INTO "pinned_messages" VALUES (1,39,'Gaming#gry-pc','MaxPowerPL','2026-11-25 23:18:29');
INSERT INTO "pinned_messages" VALUES (2,52,'Unity Bot','MaxPowerPL','2026-11-26 19:52:49');
INSERT INTO "server_members" VALUES (1,1,1,'admin','2026-11-25 23:16:35');
INSERT INTO "server_roles" VALUES (1,5,'owner',100,'#f23f43',0,5000,'2026-11-26 00:16:04');
INSERT INTO "server_roles" VALUES (2,5,'rgb',95,'#5865f2',1,5000,'2026-11-26 00:16:04');
INSERT INTO "server_roles" VALUES (3,5,'admin',80,'#5865f2',0,5000,'2026-11-26 00:16:04');
INSERT INTO "server_roles" VALUES (4,5,'moderator',60,'#23a55a',0,5000,'2026-11-26 00:16:04');
INSERT INTO "server_roles" VALUES (5,5,'member',10,'#b5bac1',0,5000,'2026-11-26 00:16:04');
INSERT INTO "server_roles" VALUES (6,3,'owner',100,'#f23f43',0,5000,'2026-11-26 00:16:04');
INSERT INTO "server_roles" VALUES (7,3,'rgb',95,'#5865f2',1,5000,'2026-11-26 00:16:04');
INSERT INTO "server_roles" VALUES (8,3,'admin',80,'#5865f2',0,5000,'2026-11-26 00:16:04');
INSERT INTO "server_roles" VALUES (9,3,'moderator',60,'#23a55a',0,5000,'2026-11-26 00:16:04');
INSERT INTO "server_roles" VALUES (10,3,'member',10,'#b5bac1',0,5000,'2026-11-26 00:16:04');
INSERT INTO "server_roles" VALUES (11,2,'owner',100,'#f23f43',0,5000,'2026-11-26 00:16:04');
INSERT INTO "server_roles" VALUES (12,2,'rgb',95,'#5865f2',1,5000,'2026-11-26 00:16:04');
INSERT INTO "server_roles" VALUES (13,2,'admin',80,'#5865f2',0,5000,'2026-11-26 00:16:04');
INSERT INTO "server_roles" VALUES (14,2,'moderator',60,'#23a55a',0,5000,'2026-11-26 00:16:04');
INSERT INTO "server_roles" VALUES (15,2,'member',10,'#b5bac1',0,5000,'2026-11-26 00:16:04');
INSERT INTO "server_roles" VALUES (16,4,'owner',100,'#f23f43',0,5000,'2026-11-26 00:16:04');
INSERT INTO "server_roles" VALUES (17,4,'rgb',95,'#5865f2',1,5000,'2026-11-26 00:16:04');
INSERT INTO "server_roles" VALUES (18,4,'admin',80,'#5865f2',0,5000,'2026-11-26 00:16:04');
INSERT INTO "server_roles" VALUES (19,4,'moderator',60,'#23a55a',0,5000,'2026-11-26 00:16:04');
INSERT INTO "server_roles" VALUES (20,4,'member',10,'#b5bac1',0,5000,'2026-11-26 00:16:04');
INSERT INTO "server_roles" VALUES (21,6,'owner',100,'#f23f43',0,5000,'2026-11-26 00:16:04');
INSERT INTO "server_roles" VALUES (22,6,'rgb',95,'#5865f2',1,5000,'2026-11-26 00:16:04');
INSERT INTO "server_roles" VALUES (23,6,'admin',80,'#5865f2',0,5000,'2026-11-26 00:16:04');
INSERT INTO "server_roles" VALUES (24,6,'moderator',60,'#23a55a',0,5000,'2026-11-26 00:16:04');
INSERT INTO "server_roles" VALUES (25,6,'member',10,'#b5bac1',0,5000,'2026-11-26 00:16:04');
INSERT INTO "server_roles" VALUES (26,1,'owner',100,'#f23f43',1,5000,'2026-11-26 00:16:04');
INSERT INTO "server_roles" VALUES (27,1,'rgb',95,'#5865f2',0,5000,'2026-11-26 00:16:04');
INSERT INTO "server_roles" VALUES (28,1,'admin',80,'#5865f2',1,5000,'2026-11-26 00:16:04');
INSERT INTO "server_roles" VALUES (29,1,'moderator',60,'#23a55a',0,5000,'2026-11-26 00:16:04');
INSERT INTO "server_roles" VALUES (30,1,'member',10,'#b5bac1',0,5000,'2026-11-26 00:16:04');
INSERT INTO "servers" VALUES (1,'Voxen Official','assets/images/logo.ico',1,'2026-11-23 21:36:55');
INSERT INTO "servers" VALUES (2,'Gaming','🎮',1,'2026-11-23 21:36:55');
INSERT INTO "servers" VALUES (3,'Coding','💻',1,'2026-11-23 21:36:55');
INSERT INTO "servers" VALUES (4,'Music','🎵',1,'2026-11-23 21:36:55');
INSERT INTO "servers" VALUES (5,'Art','🎨',1,'2026-11-23 21:36:55');
INSERT INTO "servers" VALUES (6,'Testowy serwer','🚀',1,'2026-11-23 22:13:27');
INSERT INTO "sessions" VALUES (1,'1C0JwYuPQ-ZxB0r-zWU08cPmOYLZLQZiasgMynGuw23vbBBM5VQ-YXcXoYQXsCN_',1,'2026-11-22 23:47:55','2026-12-22 23:47:55',0);
INSERT INTO "sessions" VALUES (2,'6dueJI0N6gb_qVGSkZgWWwNfoU43kq5QyWSZoip1HYLaF65rraVwUbGBNQNaG6Sy',1,'2026-11-22 23:48:45','2026-12-22 23:48:45',1);
INSERT INTO "sessions" VALUES (3,'TfHrTJWvhSfXfWe61s4GtAVxSIiqB8wAQECaGh5u8LZAjoWZjodv6y2spWr8kq9J',1,'2026-11-23 22:12:20','2026-12-23 22:12:20',1);
INSERT INTO "sessions" VALUES (4,'hD3PEelH7BeB2Roit_bYy9RnKiXu9Bd_XIZzYrHDJQTlJqlWwT0ybQdBIwrBqKd7',1,'2026-11-25 21:38:36','2026-12-25 21:38:36',1);
INSERT INTO "sessions" VALUES (5,'X_TWVe22sPJoEN5Ort7Wycq9TwqB5NaAUjnQrALslvyj-kkG990GTEFFbQYfRyzY',1,'2026-11-25 23:15:06','2026-12-25 23:15:06',0);
INSERT INTO "sessions" VALUES (6,'tMzgavdFJXmtbqjMkBB5mejRDAjcgwxfnWqsY1EF8tbJ-5pShcoGvXXdwa83C7Cy',1,'2026-11-25 23:18:53','2026-12-25 23:18:53',1);
INSERT INTO "sessions" VALUES (7,'stmEhfEqrsYQLXUCYXXAS6sO_WVuzBtyvmPSKOKNJc-mzCmF8PN5gylpNtp-mY_4',1,'2026-11-26 00:18:21','2026-12-26 00:18:21',0);
INSERT INTO "sessions" VALUES (8,'fmGxEcge0oZY1sp7-1bYbmpWslpX3i1mE52maFk9U600DrPT5k4sVm5cFZm0FbPS',1,'2026-11-26 00:19:49','2026-12-26 00:19:49',1);
INSERT INTO "sessions" VALUES (9,'nNSDOmvYIyrY2CoHGbC_AKW7dHfAwAZ1D7CmKS4mc4ykMAVWzejnbQxcH3glekvz',1,'2026-11-26 19:52:17','2026-12-26 19:52:17',1);
INSERT INTO "users" VALUES (1,'admin@admin.com','MaxPowerPL','$scrypt$N=16384,r=8,p=1$R/VdKx3O9x2PSzRhceJwQied6ogf9B7Wa0XF719OBGU=$gnFpvWidiQ41xZEJ0KIpiwX/nrR6m/J7Ch+LhQR8tz0eESfRkWKDvGPUFTYRdlbepPnf+0jo4e0ylA1EvVoIFg==',5,'2026-11-22 23:47:55','2026-11-26 19:52:17','online','testowy status');
CREATE INDEX IF NOT EXISTS "idx_attachments_message" ON "attachments" (
	"message_id"
);
CREATE INDEX IF NOT EXISTS "idx_channel_bookmarks_user" ON "channel_bookmarks" (
	"user_name"
);
CREATE INDEX IF NOT EXISTS "idx_channel_categories_server" ON "channel_categories" (
	"server_id"
);
CREATE INDEX IF NOT EXISTS "idx_channel_permissions_channel" ON "channel_permissions" (
	"channel_id"
);
CREATE INDEX IF NOT EXISTS "idx_channels_category" ON "channels" (
	"category_id"
);
CREATE INDEX IF NOT EXISTS "idx_channels_server" ON "channels" (
	"server_id"
);
CREATE INDEX IF NOT EXISTS "idx_member_activity_created" ON "member_activity_logs" (
	"created_at"
);
CREATE INDEX IF NOT EXISTS "idx_member_activity_server" ON "member_activity_logs" (
	"server_id"
);
CREATE INDEX IF NOT EXISTS "idx_message_reactions_message" ON "message_reactions" (
	"message_id"
);
CREATE INDEX IF NOT EXISTS "idx_messages_created" ON "messages" (
	"created_at"
);
CREATE INDEX IF NOT EXISTS "idx_messages_pair" ON "messages" (
	"sender",
	"target"
);
CREATE INDEX IF NOT EXISTS "idx_messages_target" ON "messages" (
	"target"
);
CREATE INDEX IF NOT EXISTS "idx_messages_unread" ON "messages" (
	"target",
	"is_read"
);
CREATE INDEX IF NOT EXISTS "idx_pinned_messages_conversation" ON "pinned_messages" (
	"conversation"
);
CREATE INDEX IF NOT EXISTS "idx_server_members_server" ON "server_members" (
	"server_id"
);
CREATE INDEX IF NOT EXISTS "idx_server_members_user" ON "server_members" (
	"user_id"
);
CREATE INDEX IF NOT EXISTS "idx_server_roles_server" ON "server_roles" (
	"server_id"
);
CREATE INDEX IF NOT EXISTS "idx_server_webhooks_server" ON "server_webhooks" (
	"server_id"
);
CREATE INDEX IF NOT EXISTS "idx_sessions_token" ON "sessions" (
	"token"
);
CREATE INDEX IF NOT EXISTS "idx_sessions_user_id" ON "sessions" (
	"user_id"
);
CREATE INDEX IF NOT EXISTS "idx_users_email" ON "users" (
	"email"
);
CREATE INDEX IF NOT EXISTS "idx_voice_participants_channel" ON "voice_participants" (
	"channel_id"
);
CREATE INDEX IF NOT EXISTS "idx_webhook_deliveries_webhook" ON "webhook_deliveries" (
	"webhook_id"
);
COMMIT;