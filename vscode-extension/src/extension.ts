import * as vscode from "vscode";
import { parseOutline, OutlineElement } from "./outline";

const svgPattern = "**/*.[sS][vV][gG]";

export class SvgOutlineProvider implements vscode.DocumentSymbolProvider {
  provideDocumentSymbols(document: vscode.TextDocument): vscode.DocumentSymbol[] {
    const result: vscode.DocumentSymbol[] = [];
    const pending: Array<{ elements: OutlineElement[], symbols: vscode.DocumentSymbol[] }> = [
      { elements: parseOutline(document.getText()), symbols: result },
    ];
    while (pending.length > 0) {
      const { elements, symbols } = pending.pop()!;
      for (const element of elements) {
        const tagOffset = element.start + 1;
        const symbol = new vscode.DocumentSymbol(
          element.label, "",
          element.children.length ? vscode.SymbolKind.Object : vscode.SymbolKind.Field,
          new vscode.Range(document.positionAt(element.start), document.positionAt(element.end)),
          new vscode.Range(document.positionAt(tagOffset), document.positionAt(tagOffset + element.tagName.length)),
        );
        symbols.push(symbol);
        if (element.children.length) pending.push({ elements: element.children, symbols: symbol.children });
      }
    }
    return result;
  }
}

export class SvgBadgeProvider implements vscode.FileDecorationProvider {
  constructor(readonly onDidChangeFileDecorations: vscode.Event<vscode.Uri>) {}

  async provideFileDecoration(uri: vscode.Uri): Promise<vscode.FileDecoration | undefined> {
    if (!uri.path.toLowerCase().endsWith(".svg")) return undefined;
    try {
      const stat = await vscode.workspace.fs.stat(uri);
      if (stat.type & vscode.FileType.File) return new vscode.FileDecoration("[]", "SVG 文件");
    } catch {
      // A resource may have been removed while the Explorer was refreshing.
    }
    return undefined;
  }
}

export function activate(context: vscode.ExtensionContext): void {
  const changes = new vscode.EventEmitter<vscode.Uri>();
  const watcher = vscode.workspace.createFileSystemWatcher(svgPattern, false, true, false);
  context.subscriptions.push(
    changes, watcher,
    watcher.onDidCreate(uri => changes.fire(uri)),
    watcher.onDidDelete(uri => changes.fire(uri)),
    vscode.window.registerFileDecorationProvider(new SvgBadgeProvider(changes.event)),
    vscode.languages.registerDocumentSymbolProvider({ pattern: svgPattern }, new SvgOutlineProvider()),
  );
}
