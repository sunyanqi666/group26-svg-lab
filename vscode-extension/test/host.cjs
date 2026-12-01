// Run with VS Code's --extensionDevelopmentPath and --extensionTestsPath flags.
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const vscode = require("vscode");
const { SvgBadgeProvider } = require("../dist/extension");

exports.run = async function () {
  const extension = vscode.extensions.getExtension("svg-lab.lab-svg-outline");
  await extension.activate();
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "lab-svg-extension-"));
  const uri = name => vscode.Uri.file(path.join(directory, name));
  const svg = uri("sample.svg");
  const changes = new vscode.EventEmitter();
  let document;
  try {
    await fs.copyFile(path.join(__dirname, "../demo/example.svg"), svg.fsPath);
    await fs.mkdir(uri("folder.svg").fsPath);
    await fs.writeFile(uri("notes.txt").fsPath, "");
    const badges = new SvgBadgeProvider(changes.event);
    assert.equal((await badges.provideFileDecoration(svg)).badge, "[]");
    for (const name of ["folder.svg", "notes.txt", "missing.svg"]) {
      assert.equal(await badges.provideFileDecoration(uri(name)), undefined);
    }

    document = await vscode.workspace.openTextDocument(svg);
    await vscode.window.showTextDocument(document);
    const symbols = async () => (await vscode.commands.executeCommand("vscode.executeDocumentSymbolProvider", svg)) ?? [];
    const findTree = nodes => nodes.find(node => node.name === "svg" && node.children?.[0]?.name === "g#flow");
    const root = findTree(await symbols());
    assert.ok(root);
    const [rect, group] = root.children[0].children;
    assert.equal(rect.name, "rect#start");
    assert.equal(rect.selectionRange.start.line, 2);
    assert.equal(document.getText(rect.selectionRange), "rect");
    assert.equal(group.children[0].name, "text");

    const replaceBuffer = async text => {
      const edit = new vscode.WorkspaceEdit();
      edit.replace(svg, new vscode.Range(document.positionAt(0), document.positionAt(document.getText().length)), text);
      assert.equal(await vscode.workspace.applyEdit(edit), true);
    };
    await replaceBuffer("<svg><g");
    assert.deepEqual(await symbols(), []);
    await replaceBuffer('<svg>\n<g id="updated"/></svg>');
    const updated = (await symbols()).find(node => node.children?.[0]?.name === "g#updated");
    assert.ok(updated);
    assert.equal(updated.children[0].selectionRange.start.line, 1);
    console.log("SVG extension host checks passed: file badges, nested outline, navigation, incomplete edit and recovery.");
  } finally {
    changes.dispose();
    if (document?.isDirty) await document.save();
    await fs.rm(directory, { recursive: true, force: true });
  }
};
