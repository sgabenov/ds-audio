-- Initial schema. Keep user-owned data separate from disposable provider data.
CREATE TABLE metadata (id INTEGER PRIMARY KEY CHECK(id=1), updated_at INTEGER NOT NULL);
INSERT INTO metadata VALUES (1,0);
CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
-- Only new databases opt in. Existing profiles can still use the original implicit layout.
INSERT INTO settings VALUES ('station.home.preset', 'albums-history');
CREATE TABLE profiles (
 id TEXT PRIMARY KEY, pos INTEGER NOT NULL UNIQUE, provider TEXT NOT NULL, name TEXT NOT NULL,
 scheme TEXT, host TEXT, port INTEGER, username TEXT, library_id TEXT, quick_connect_id TEXT,
 quick_connect INTEGER, ignore_invalid_certificate INTEGER, folder TEXT, base_path TEXT
);
CREATE TABLE signed_out (pos INTEGER PRIMARY KEY, profile_id TEXT NOT NULL UNIQUE);
CREATE TABLE podcasts (id TEXT PRIMARY KEY, pos INTEGER NOT NULL UNIQUE, title TEXT, author TEXT, feed_url TEXT, artwork_url TEXT);
CREATE TABLE favorites (pos INTEGER PRIMARY KEY, track_id TEXT NOT NULL UNIQUE);
CREATE TABLE lyrics (track_id TEXT PRIMARY KEY, text TEXT NOT NULL);
CREATE TABLE stats (track_id TEXT PRIMARY KEY, rating INTEGER, rating_origin TEXT, play_count INTEGER, last_played INTEGER);

-- Preserve the exact tag strings, including multi-artist credits.
CREATE TABLE artists (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE);
CREATE TABLE genres (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE);
CREATE TABLE composers (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE);
CREATE TABLE albums (
 id INTEGER PRIMARY KEY, name TEXT NOT NULL, artist_id INTEGER NOT NULL REFERENCES artists,
 year INTEGER NOT NULL, UNIQUE(artist_id,name,year)
);
CREATE INDEX album_title ON albums(name COLLATE NOCASE);

-- A revision is immutable. Playlists, history and offline queues can reference
-- earlier metadata even after changing or removing a server connection.
CREATE TABLE tracks (
 id INTEGER PRIMARY KEY, revision BLOB NOT NULL UNIQUE, track_id TEXT NOT NULL, profile_id TEXT NOT NULL,
 title TEXT NOT NULL, artist_id INTEGER NOT NULL REFERENCES artists, album_id INTEGER NOT NULL REFERENCES albums,
 has_album_artist INTEGER NOT NULL, genre_id INTEGER NOT NULL REFERENCES genres,
 composer_id INTEGER NOT NULL REFERENCES composers, station_rating INTEGER, library_path TEXT,
 file_size INTEGER, duration REAL, track_no INTEGER, codec TEXT, artwork TEXT, path TEXT,
 disc INTEGER, bitrate INTEGER, sample_rate INTEGER, track_gain REAL, album_gain REAL,
 track_peak REAL, album_peak REAL, added_at INTEGER
);
CREATE INDEX track_identity ON tracks(track_id);
CREATE INDEX track_artist ON tracks(artist_id);
CREATE INDEX track_album ON tracks(album_id,disc,track_no);
CREATE INDEX track_title ON tracks(title COLLATE NOCASE);
CREATE INDEX track_genre ON tracks(genre_id);
CREATE INDEX track_composer ON tracks(composer_id);
CREATE VIEW song_details AS SELECT t.id AS revision_id,t.track_id,t.profile_id,t.title,
 ar.name AS artist,al.name AS album,g.name AS genre,c.name AS composer,t.station_rating,
 t.library_path,t.file_size,t.duration,t.track_no,t.codec,t.artwork,t.path,
 CASE WHEN t.has_album_artist THEN aa.name ELSE '' END AS album_artist,al.year,t.disc,
 t.bitrate,t.sample_rate,t.track_gain,t.album_gain,t.track_peak,t.album_peak,t.added_at
 FROM tracks t JOIN artists ar ON ar.id=t.artist_id JOIN albums al ON al.id=t.album_id
 JOIN artists aa ON aa.id=al.artist_id JOIN genres g ON g.id=t.genre_id JOIN composers c ON c.id=t.composer_id;

CREATE TABLE sources (profile_id TEXT PRIMARY KEY, refreshed_at INTEGER NOT NULL);
CREATE TABLE library_tracks (owner TEXT REFERENCES sources ON DELETE CASCADE,
 pos INTEGER NOT NULL, track INTEGER NOT NULL REFERENCES tracks, PRIMARY KEY(owner,pos)) WITHOUT ROWID;
CREATE TABLE user_tracks (owner TEXT CHECK(owner IN ('stations','downloads','history','imports','favorites')),
 pos INTEGER NOT NULL, track INTEGER NOT NULL REFERENCES tracks, PRIMARY KEY(owner,pos)) WITHOUT ROWID;
CREATE TABLE radio_feeds (id TEXT PRIMARY KEY, pos INTEGER UNIQUE, name TEXT, kind TEXT, value TEXT, updated INTEGER);
CREATE TABLE feed_stations (owner TEXT REFERENCES radio_feeds ON DELETE CASCADE,
 pos INTEGER NOT NULL, track INTEGER NOT NULL REFERENCES tracks, PRIMARY KEY(owner,pos)) WITHOUT ROWID;
CREATE TABLE playlists (id TEXT PRIMARY KEY, pos INTEGER UNIQUE, name TEXT NOT NULL);
CREATE TABLE playlist_tracks (owner TEXT REFERENCES playlists ON DELETE CASCADE,
 pos INTEGER NOT NULL, track INTEGER NOT NULL REFERENCES tracks, PRIMARY KEY(owner,pos)) WITHOUT ROWID;
CREATE TABLE smart_playlists (id TEXT PRIMARY KEY REFERENCES playlists ON DELETE CASCADE,
 source_id TEXT NOT NULL, match_mode TEXT, sort_by TEXT, descending INTEGER, max_tracks INTEGER);
CREATE TABLE playlist_rules (playlist_id TEXT REFERENCES smart_playlists ON DELETE CASCADE,
 pos INTEGER NOT NULL, field TEXT, operator TEXT, value TEXT, PRIMARY KEY(playlist_id,pos)) WITHOUT ROWID;
-- slot -1 holds current playback. Nonnegative slots are archived queues.
CREATE TABLE queues (queue_key TEXT PRIMARY KEY, slot INTEGER NOT NULL CHECK(slot>=-1), id TEXT NOT NULL, title TEXT,
 created_at INTEGER, current_track INTEGER, position REAL, track_count INTEGER, duration REAL, order_hash TEXT);
CREATE TABLE queue_tracks (owner TEXT REFERENCES queues ON DELETE CASCADE,
 pos INTEGER NOT NULL, track INTEGER NOT NULL REFERENCES tracks, PRIMARY KEY(owner,pos)) WITHOUT ROWID;
CREATE INDEX library_revision ON library_tracks(track);
CREATE INDEX user_revision ON user_tracks(track);
CREATE INDEX feed_revision ON feed_stations(track);
CREATE INDEX playlist_revision ON playlist_tracks(track);
CREATE INDEX queue_revision ON queue_tracks(track);

CREATE TABLE cover_index (
 scope TEXT NOT NULL, track_key TEXT NOT NULL, blob TEXT NOT NULL, etag TEXT NOT NULL,
 checked INTEGER NOT NULL, PRIMARY KEY(scope,track_key)
) WITHOUT ROWID;
-- Only short-lived provider responses are kept as JSON. Images live on disk.
CREATE TABLE catalog_cache (cache_key TEXT PRIMARY KEY, response TEXT,
 image_hash TEXT, fetched_at INTEGER NOT NULL, retry_after INTEGER NOT NULL DEFAULT 0,
 CHECK(response IS NULL OR (json_valid(response) AND image_hash IS NULL)));
CREATE INDEX catalog_age ON catalog_cache(fetched_at);
CREATE TABLE online_artists (
 provider TEXT NOT NULL, artist_id TEXT NOT NULL, name TEXT NOT NULL,
 portrait_key TEXT, description TEXT, annotation TEXT, updated_at INTEGER NOT NULL,
 PRIMARY KEY(provider,artist_id)
);
CREATE INDEX online_artists_by_name ON online_artists(name COLLATE NOCASE);
CREATE TABLE online_albums (
 provider TEXT NOT NULL, artist_id TEXT NOT NULL, release_id TEXT NOT NULL,
 title TEXT NOT NULL, year INTEGER, kind TEXT, artwork_key TEXT, link TEXT, updated_at INTEGER NOT NULL,
 PRIMARY KEY(provider,artist_id,release_id),
 FOREIGN KEY(provider,artist_id) REFERENCES online_artists ON DELETE CASCADE
);
