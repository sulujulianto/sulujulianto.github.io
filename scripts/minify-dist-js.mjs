import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '../assets/js/dist');

const collectAstSpans = (sourceFile) => {
    const regexSpans = new Map();
    const templateSpans = new Set();

    const visit = (node) => {
        if (ts.isRegularExpressionLiteral(node)) {
            regexSpans.set(node.getStart(sourceFile), node.getEnd());
        } else if (ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) {
            templateSpans.add(node.getStart(sourceFile));
        }
        ts.forEachChild(node, visit);
    };

    visit(sourceFile);
    return { regexSpans, templateSpans };
};

const isWordToken = (kind) =>
    kind === ts.SyntaxKind.Identifier ||
    (kind >= ts.SyntaxKind.FirstKeyword && kind <= ts.SyntaxKind.LastKeyword) ||
    kind === ts.SyntaxKind.NumericLiteral ||
    kind === ts.SyntaxKind.BigIntLiteral ||
    kind === ts.SyntaxKind.PrivateIdentifier;

const isJumpKeyword = (kind) =>
    kind === ts.SyntaxKind.ReturnKeyword ||
    kind === ts.SyntaxKind.ThrowKeyword ||
    kind === ts.SyntaxKind.BreakKeyword ||
    kind === ts.SyntaxKind.ContinueKeyword ||
    kind === ts.SyntaxKind.YieldKeyword;

const canEndStatement = (kind) =>
    kind === ts.SyntaxKind.Identifier ||
    kind === ts.SyntaxKind.NumericLiteral ||
    kind === ts.SyntaxKind.BigIntLiteral ||
    kind === ts.SyntaxKind.StringLiteral ||
    kind === ts.SyntaxKind.NoSubstitutionTemplateLiteral ||
    kind === ts.SyntaxKind.TemplateTail ||
    kind === ts.SyntaxKind.RegularExpressionLiteral ||
    kind === ts.SyntaxKind.TrueKeyword ||
    kind === ts.SyntaxKind.FalseKeyword ||
    kind === ts.SyntaxKind.NullKeyword ||
    kind === ts.SyntaxKind.ThisKeyword ||
    kind === ts.SyntaxKind.CloseParenToken ||
    kind === ts.SyntaxKind.CloseBracketToken ||
    kind === ts.SyntaxKind.CloseBraceToken ||
    kind === ts.SyntaxKind.PlusPlusToken ||
    kind === ts.SyntaxKind.MinusMinusToken ||
    kind === ts.SyntaxKind.BreakKeyword ||
    kind === ts.SyntaxKind.ContinueKeyword ||
    kind === ts.SyntaxKind.ReturnKeyword ||
    kind === ts.SyntaxKind.DebuggerKeyword;

const canContinueWithoutNewline = (next) =>
    next === ts.SyntaxKind.SemicolonToken ||
    next === ts.SyntaxKind.CommaToken ||
    next === ts.SyntaxKind.CloseParenToken ||
    next === ts.SyntaxKind.CloseBracketToken ||
    next === ts.SyntaxKind.CloseBraceToken ||
    next === ts.SyntaxKind.DotToken ||
    next === ts.SyntaxKind.QuestionDotToken ||
    next === ts.SyntaxKind.ColonToken;

const needsSpaceBetween = (prev, next) => {
    if (isWordToken(prev) && isWordToken(next)) return true;
    if (prev === ts.SyntaxKind.PlusToken && (next === ts.SyntaxKind.PlusToken || next === ts.SyntaxKind.PlusPlusToken)) {
        return true;
    }
    if (prev === ts.SyntaxKind.MinusToken && (next === ts.SyntaxKind.MinusToken || next === ts.SyntaxKind.MinusMinusToken)) {
        return true;
    }
    if (prev === ts.SyntaxKind.PlusPlusToken && next === ts.SyntaxKind.PlusToken) return true;
    if (prev === ts.SyntaxKind.MinusMinusToken && next === ts.SyntaxKind.MinusToken) return true;
    if (prev === ts.SyntaxKind.SlashToken && next === ts.SyntaxKind.SlashToken) return true;
    if (isWordToken(prev) && next === ts.SyntaxKind.RegularExpressionLiteral) return true;
    return false;
};

/** Minifies compiled JavaScript while preserving template literals, regexes, and ASI boundaries. */
const minifyJavaScript = (fileName, source) => {
    const sourceFile = ts.createSourceFile(fileName, source, ts.ScriptTarget.ES2019, true, ts.ScriptKind.JS);
    const { regexSpans, templateSpans } = collectAstSpans(sourceFile);
    const scanner = ts.createScanner(ts.ScriptTarget.ES2019, false, ts.LanguageVariant.Standard, source);

    const out = [];
    let prevKind = null;
    let sawNewline = false;

    while (true) {
        let kind = scanner.scan();
        if (kind === ts.SyntaxKind.EndOfFileToken) break;

        if (
            kind === ts.SyntaxKind.WhitespaceTrivia ||
            kind === ts.SyntaxKind.SingleLineCommentTrivia ||
            kind === ts.SyntaxKind.MultiLineCommentTrivia
        ) {
            continue;
        }
        if (kind === ts.SyntaxKind.NewLineTrivia) {
            sawNewline = true;
            continue;
        }

        const start = scanner.getTokenStart();
        if (kind === ts.SyntaxKind.CloseBraceToken && templateSpans.has(start)) {
            kind = scanner.reScanTemplateToken(false);
        }

        let text;
        if ((kind === ts.SyntaxKind.SlashToken || kind === ts.SyntaxKind.SlashEqualsToken) && regexSpans.has(start)) {
            const end = regexSpans.get(start);
            text = source.slice(start, end);
            scanner.setTextPos(end);
            kind = ts.SyntaxKind.RegularExpressionLiteral;
        } else {
            text = scanner.getTokenText();
        }

        if (prevKind !== null) {
            if (sawNewline && (isJumpKeyword(prevKind) || (canEndStatement(prevKind) && !canContinueWithoutNewline(kind)))) {
                out.push('\n');
            } else if (needsSpaceBetween(prevKind, kind)) {
                out.push(' ');
            }
        }

        out.push(text);
        prevKind = kind;
        sawNewline = false;
    }

    const minified = out.join('');
    const checkSf = ts.createSourceFile(fileName, minified, ts.ScriptTarget.ES2019, false, ts.ScriptKind.JS);
    if (checkSf.parseDiagnostics && checkSf.parseDiagnostics.length > 0) {
        throw new Error(`Minification parse error in ${fileName}: ${checkSf.parseDiagnostics[0].messageText}`);
    }
    return minified;
};

for (const entry of readdirSync(DIST_DIR)) {
    if (!entry.endsWith('.js')) continue;
    const fullPath = path.join(DIST_DIR, entry);
    const raw = readFileSync(fullPath, 'utf8');
    const minified = minifyJavaScript(entry, raw);
    writeFileSync(fullPath, minified, 'utf8');
    console.log(`Minified ${entry}: ${raw.length} -> ${minified.length} bytes`);
}
