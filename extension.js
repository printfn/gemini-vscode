import * as vscode from "vscode";

export function activate(context) {
  const provider = new GeminiDocumentSymbolProvider();
  const disposable = vscode.languages.registerDocumentSymbolProvider(
    [
      { language: "gemini", scheme: "file" },
      { language: "gemini", scheme: "untitled" }
    ],
    provider,
    { label: "Headings" }
  );
  context.subscriptions.push(disposable);
  console.log("Gemini extension activated: DocumentSymbolProvider registered");
}

export function deactivate() {}

class GeminiDocumentSymbolProvider {
  provideDocumentSymbols(document) {
    const symbols = [];
    const headingStack = [];
    let inFence = false;

    for (let lineIndex = 0; lineIndex < document.lineCount; lineIndex += 1) {
      const lineText = document.lineAt(lineIndex).text;

      if (lineText.startsWith("```")) {
        inFence = !inFence;
        continue;
      }
      if (inFence) {
        continue;
      }

      const match = lineText.match(/^(#{1,3})\s+(.*\S)\s*$/);
      if (!match) {
        continue;
      }

      const headingLevel = match[1].length; // 1..3
      const headingName = match[2].trim();
      const headingHashes = match[1];
      const displayName = `${headingHashes} ${headingName}`;

      // Close any open headings at this level or deeper
      while (headingStack.length >= headingLevel) {
        const finished = headingStack.pop();
        if (finished) {
          const endLine = Math.max(0, lineIndex - 1);
          const endChar = document.lineAt(endLine).text.length;
          finished.range = new vscode.Range(
            finished.range.start,
            new vscode.Position(endLine, endChar)
          );
        }
      }

      const startPosition = new vscode.Position(lineIndex, 0);
      const lineEndPosition = new vscode.Position(lineIndex, lineText.length);
      const nameColumn = Math.max(lineText.indexOf(headingName, match[1].length), match[1].length + 1);
      const selectionRange = new vscode.Range(
        new vscode.Position(lineIndex, nameColumn),
        lineEndPosition
      );

      const symbol = new vscode.DocumentSymbol(
        displayName,
        "",
        vscode.SymbolKind.String,
        new vscode.Range(startPosition, lineEndPosition),
        selectionRange
      );

      const parent = headingStack[headingStack.length - 1];
      if (parent) {
        parent.children.push(symbol);
      } else {
        symbols.push(symbol);
      }

      headingStack.push(symbol);
    }

    // Close remaining headings to EOF
    if (document.lineCount > 0) {
      const lastLineIndex = document.lineCount - 1;
      const lastChar = document.lineAt(lastLineIndex).text.length;
      for (const openSymbol of headingStack) {
        openSymbol.range = new vscode.Range(
          openSymbol.range.start,
          new vscode.Position(lastLineIndex, lastChar)
        );
      }
    }

    return symbols;
  }
}
