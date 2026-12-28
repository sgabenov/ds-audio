function run({album}) {
  const query = encodeURIComponent(album.artist + " " + album.album);
  return {type: "link", url: "https://musicbrainz.org/search?type=release_group&query=" + query};
}
