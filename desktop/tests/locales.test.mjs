import assert from "node:assert/strict";
import {readFileSync, readdirSync} from "node:fs";
import test from "node:test";

const directory = new URL("../locales/", import.meta.url);
const read = name => JSON.parse(readFileSync(new URL(name, directory), "utf8"));
const template = read("en.json");

test("language packs use valid locale tags and known message keys", () => {
  const tags = new Set();
  for (const file of readdirSync(directory).filter(name => name.endsWith(".json"))) {
    const tag = new Intl.Locale(file.slice(0, -5)).toString();
    assert(!tags.has(tag), file);
    tags.add(tag);
    const {name, messages, plurals = {}} = read(file);
    assert(name.trim(), file);
    for (const [key, value] of Object.entries(messages)) {
      assert(Object.hasOwn(template.messages, key) && value.trim(), file+" / "+key);
    }
    for (const [key, forms] of Object.entries(plurals)) {
      assert(Object.hasOwn(messages, key) && forms.other?.trim(), file+" / "+key);
    }
  }
});

// Keep existing translation work visible without allowing new English-only
// messages to slip into a release. Every new language starts with full coverage.
test("missing translations stay within the reviewed set", () => {
  const backlog = JSON.parse(readFileSync(new URL("./untranslated.json", import.meta.url), "utf8"));
  for (const file of readdirSync(directory).filter(name => name.endsWith(".json"))) {
    const {messages} = read(file);
    const missing = Object.keys(template.messages).filter(key => !Object.hasOwn(messages,key));
    const allowed = new Set(backlog.filter(entry => entry.locales.includes(file.slice(0,-5))).flatMap(entry=>entry.keys));
    if (missing.length) console.info(file, missing.length, "untranslated messages");
    assert.deepEqual(missing.filter(key=>!allowed.has(key)), [], file+" has new translation gaps");
  }
});
