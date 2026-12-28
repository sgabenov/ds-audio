function run({command, tracks}) {
  if (command === "reverse") {
    return {type: "queue", mode: "append", indices: tracks.map((_, i) => i).reverse()};
  }
  const lines = [];
  for (const [i, track] of tracks.entries()) {
    const missing = ["title", "artist", "album", "year", "genre"].filter(field => !track[field]);
    if (missing.length) lines.push((track.title || "#" + (i + 1)).slice(0, 100) + " — " + missing.join(", "));
  }
  const summary = lines.length + " of " + tracks.length + " tracks have incomplete tags.";
  return {type: "message", text: [summary, ...lines.slice(0, 100)].join("\n")};
}
