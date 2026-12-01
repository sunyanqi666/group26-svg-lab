import { SaxesParser } from "saxes";

export interface OutlineElement {
  tagName: string;
  label: string;
  start: number;
  end: number;
  children: OutlineElement[];
}

export function parseOutline(source: string): OutlineElement[] {
  const parser = new SaxesParser({ xmlns: true });
  const roots: OutlineElement[] = [];
  const ancestors: OutlineElement[] = [];
  let start = 0;
  let svgRoot = false;

  parser.on("opentagstart", () => {
    // At this event the parser has consumed the tag name and its first delimiter.
    // Looking back to '<' also handles CRLF delimiters and astral tag names.
    start = source.lastIndexOf("<", parser.position - 1);
  });
  parser.on("opentag", (tag) => {
    if (ancestors.length === 0) {
      svgRoot = tag.local === "svg" && (tag.uri === "" || tag.uri === "http://www.w3.org/2000/svg");
    }
    const id = tag.attributes.id?.value;
    const element: OutlineElement = {
      tagName: tag.name,
      label: id ? tag.name + "#" + id : tag.name,
      start, end: parser.position,
      children: [],
    };
    const parent = ancestors.at(-1);
    (parent ? parent.children : roots).push(element);
    ancestors.push(element);
  });
  parser.on("closetag", () => {
    // Saxes emits a matching close event even for a self-closing element.
    ancestors.pop()!.end = parser.position;
  });
  try {
    parser.write(source).close();
  } catch {
    // An editor buffer can contain half a tag between keystrokes.
    return [];
  }
  return svgRoot ? roots : [];
}
