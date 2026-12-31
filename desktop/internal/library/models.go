package library

// Profile 与手机端导入导出的服务器配置保持相同字段。
type Profile struct {
	ID                       string `json:"id"`
	Provider                 string `json:"providerType"`
	Name                     string `json:"name"`
	Scheme                   string `json:"scheme"`
	Host                     string `json:"host"`
	Port                     int    `json:"port"`
	Username                 string `json:"username"`
	LibraryID                string `json:"musicLibraryID,omitempty"`
	QuickConnectID           string `json:"quickConnectID,omitempty"`
	IsQuickConnect           bool   `json:"isQuickConnect"`
	IgnoreInvalidCertificate bool   `json:"ignoreInvalidCertificate"`
	Folder                   string `json:"folder,omitempty"`
	BasePath                 string `json:"basePath,omitempty"`
}

// Song 统一服务器、本地文件、电台及播客的可播放条目。
type Song struct {
	ID            string   `json:"id"`
	ProfileID     string   `json:"profileID"`
	Title         string   `json:"title"`
	Artist        string   `json:"artist"`
	Album         string   `json:"album"`
	Genre         string   `json:"genre"`
	Composer      string   `json:"composer,omitempty"`
	Comment       string   `json:"comment,omitempty"`
	BPM           int      `json:"bpm,omitempty"`
	StationRating *int     `json:"stationRating,omitempty"`
	LibraryPath   string   `json:"libraryPath,omitempty"`
	FileSize      int64    `json:"fileSize,omitempty"`
	Duration      float64  `json:"duration"`
	Track         int      `json:"trackNumber"`
	Codec         string   `json:"codec"`
	Artwork       string   `json:"artwork"`
	Path          string   `json:"path,omitempty"`
	AlbumArtist   string   `json:"albumArtist,omitempty"`
	Year          int      `json:"year,omitempty"`
	Disc          int      `json:"discNumber,omitempty"`
	Bitrate       int      `json:"bitrate,omitempty"`
	SampleRate    int      `json:"sampleRate,omitempty"`
	TrackGain     *float64 `json:"trackGain,omitempty"`
	AlbumGain     *float64 `json:"albumGain,omitempty"`
	TrackPeak     float64  `json:"trackPeak,omitempty"`
	AlbumPeak     float64  `json:"albumPeak,omitempty"`
	PublishedAt   int64    `json:"publishedAt,omitempty"`
	AddedAt       int64    `json:"addedAt,omitempty"`
}

// Playlist 保存不受数量限制的本地歌单。
type Playlist struct {
	Artwork string         `json:"artwork,omitempty"`
	ID      string         `json:"id"`
	Name    string         `json:"name"`
	Songs   []Song         `json:"songs"`
	Smart   *SmartPlaylist `json:"smart,omitempty"`
}

// State 保存无需远端账号的用户资料，凭证单独存入钥匙串。
type State struct {
	RadioFeeds    []RadioFeed          `json:"radioFeeds,omitempty"`
	RadioStations []Song               `json:"radioStations,omitempty"`
	SignedOut     []string             `json:"signedOut,omitempty"`
	UpdatedAt     int64                `json:"updatedAt"`
	Cached        []Song               `json:"cached"`
	Profiles      []Profile            `json:"profiles"`
	Playlists     []Playlist           `json:"playlists"`
	History       []Song               `json:"history"`
	Imports       []Song               `json:"imports"`
	Favorites     []string             `json:"favorites"`
	FavoriteSongs []Song               `json:"favoriteSongs"`
	Settings      map[string]string    `json:"settings"`
	Lyrics        map[string]string    `json:"lyrics"`
	Podcasts      []Podcast            `json:"podcasts"`
	Stats         map[string]SongStats `json:"stats"`
	QueueHistory  []QueueSnapshot      `json:"queueHistory"`
}

// SongStats 保存本机评分、有效播放次数与最近播放时间。
type SongStats struct {
	Rating       int    `json:"rating"`
	RatingOrigin string `json:"ratingOrigin,omitempty"`
	PlayCount    int    `json:"playCount"`
	LastPlayed   int64  `json:"lastPlayed"`
}

// QueueSnapshot 保存被替换的队列与当时歌曲，恢复时由用户决定开始播放。
type QueueSnapshot struct {
	ID         string  `json:"id"`
	Title      string  `json:"title"`
	CreatedAt  int64   `json:"createdAt"`
	Songs      []Song  `json:"songs"`
	Current    int     `json:"current"`
	Position   float64 `json:"position"`
	TrackCount int     `json:"trackCount,omitempty"`
	Duration   float64 `json:"duration,omitempty"`
	Order      string  `json:"order,omitempty"`
}

// PlaylistRule 表示智能歌单的一条可编辑筛选规则。
type PlaylistRule struct {
	Field    string `json:"field"`
	Operator string `json:"operator"`
	Value    string `json:"value"`
	Upper    string `json:"upper,omitempty"`
}

// SmartPlaylist 在指定音乐源中动态计算歌单，不复制或修改音频文件。
type SmartPlaylist struct {
	SourceID   string         `json:"sourceID"`
	Match      string         `json:"match"`
	Rules      []PlaylistRule `json:"rules"`
	Sort       string         `json:"sort"`
	Descending bool           `json:"descending"`
	Limit      int            `json:"limit"`
}

// Podcast 保存公开 RSS 节目的订阅信息。
type Podcast struct {
	Language    string `json:"language,omitempty"`
	Category    string `json:"category,omitempty"`
	Description string `json:"description,omitempty"`
	Rank        int    `json:"rank,omitempty"` // Directory chart position, never persisted.
	ID          string `json:"id"`
	Title       string `json:"title"`
	Author      string `json:"author"`
	FeedURL     string `json:"feedURL"`
	ArtworkURL  string `json:"artworkURL"`
}

type RadioFeed struct {
	ID       string `json:"id"`
	Name     string `json:"name"`
	Kind     string `json:"kind"`
	Value    string `json:"value"`
	Updated  int64  `json:"updated"`
	Stations []Song `json:"stations"`
}
