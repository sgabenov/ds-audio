import test from "node:test";
import assert from "node:assert/strict";
import { initialSource, librarySongs, combinedSource } from "../src/library-sources.ts";
import { folderLocation, folderView } from "../src/folders.ts";
import { smartSongs } from "../src/collection.ts";

const remote = { id: "nas-a", profileID: "nas", title: "First Light" };
const local = { id: "local-a", profileID: "local", title: "First Light" };

test("restore the NAS after a legacy local import, respecting sign-out and other saved servers", () => {
  const profiles = ["nas", "other"].map(id => ({ id, providerType: "synologyAudioStation" }));
  const state = { profiles, settings: { source: "local" } };
  assert.equal(initialSource(state, true), "nas");
  assert.equal(initialSource(state, false), "local");
  assert.equal(initialSource({ ...state, signedOut: ["nas", "other"] }, true), "local");
  assert.equal(initialSource({ ...state, settings: { source: "other" } }, true), "other");
});

test("matching titles keep both playback IDs and existing smart playlists keep their scope", () => {
  const songs = librarySongs([remote], [local], "nas", true);
  const playlist = sourceID => smartSongs(songs, { sourceID, rules: [], sort: "title" }, {}, [], new Set());
  assert.deepEqual(playlist(combinedSource), [remote, local]);
  assert.deepEqual(playlist("local"), [local]);
  assert.deepEqual(playlist("nas"), [remote]);
  assert.deepEqual(librarySongs([], [local], "local", true), [local]);
  assert.deepEqual(librarySongs([remote], [local], "nas", false), [remote]);
});

test("virtual roots stay out of provider paths and old folder pins still work", () => {
  const folder = { id: "server", name: "server" };
  for (const root of ["local", "server"]) {
    assert.deepEqual(folderLocation(folderView([{ id: root, name: root, root }, folder])), { root, parts: [folder] });
  }
  assert.deepEqual(folderLocation(folderView([folder])), { root: undefined, parts: [folder] });
});
