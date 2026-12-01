const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { parseOutline } = require("../dist/outline.js");

test("demo contains nested groups and a leaf without an id in source order", () => {
  const source = fs.readFileSync(path.join(__dirname, "../demo/example.svg"), "utf8");
  const [root] = parseOutline(source);
  assert.equal(root.label, "svg");
  const [flow] = root.children;
  assert.equal(flow.label, "g#flow");
  assert.deepEqual(flow.children.map(node => node.label), ["rect#start", "g#caption", "circle#end"]);
  assert.equal(flow.children[1].children[0].label, "text");
  const rect = flow.children[0];
  assert.equal(source.slice(0, rect.start).split("\n").length, 3);
  assert.match(source.slice(rect.start, rect.end), /^<rect .*\/>$/);
  assert.ok(source.slice(flow.start, flow.end).endsWith("</g>"));
});

test("positions are UTF-16 offsets including namespace prefixes, CRLF and markup in text", () => {
  const source = '<?xml version="1.0"?>\r\n<!--🟢 <rect/>--><s:svg xmlns:s="http://www.w3.org/2000/svg">\r\n' +
    '<s:g\r\n id="x&amp;y" data-x=">"><![CDATA[<ignored/>]]><s:text>🟢</s:text></s:g></s:svg>';
  const [root] = parseOutline(source);
  const [group] = root.children;
  assert.equal(group.label, "s:g#x&y");
  assert.equal(group.start, source.indexOf("<s:g"));
  assert.equal(root.end, source.length);
  assert.equal(source.slice(group.children[0].start, group.children[0].end), "<s:text>🟢</s:text>");
});

test("an unfinished edit clears all symbols and the corrected buffer gives fresh names and positions", () => {
  const before = "<svg><circle id='first'/></svg>";
  const partial = before.replace("/></svg>", ">");
  const after = "<svg>\n  <circle id='second'/>\n</svg>";
  assert.equal(parseOutline(before)[0].children[0].label, "circle#first");
  assert.deepEqual(parseOutline(partial), []);
  const circle = parseOutline(after)[0].children[0];
  assert.equal(circle.label, "circle#second");
  assert.equal(circle.start, after.indexOf("<circle"));
});

test("reject malformed documents, extra roots and non-SVG roots", () => {
  for (const source of ["", "<svg", "<svg><g></svg>", "<svg/><svg/>", "<html/>", "<svg xmlns='urn:other'/>"]) {
    assert.deepEqual(parseOutline(source), [], source);
  }
});
