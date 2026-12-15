import fs from "node:fs";
const src = [
  "core",
  "tracks",
  "game",
  "audio",
  "vehicle",
  "render",
  "panel",
  "main",
];
const template = fs.readFileSync(
  new URL("./index.template.html", import.meta.url),
  "utf8",
);
const scripts = src
  .map((n) =>
    fs.readFileSync(new URL(`./src/${n}.js`, import.meta.url), "utf8"),
  )
  .join("\n");
fs.writeFileSync(
  new URL("./index.html", import.meta.url),
  template.replace("<!-- SCRIPTS -->", `<script>\n${scripts}\n</script>`),
);
console.log("Built index.html");
