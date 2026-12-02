import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { ScriptError } from "./ast.ts";
import type { Input } from "./config.ts";
import {
	CSS_FILE,
	CONFIG_FILE,
	ICON_TAG,
	ID_ATTR,
	VARIANT_ATTR,
	type Variant,
} from "./constants.ts";
import { GENERATED_HEADER, planFonts, renderConfig, renderCss } from "./render.ts";
import { collectIconUsage } from "./usage.ts";

export interface RefreshResult {
	/** Source files scanned under `srcDir`. */
	readonly files: number;
	/** `<tagName>` elements found across those files. */
	readonly icons: number;
	/** Distinct ligatures, counted once per font variant. */
	readonly ligatures: number;
	readonly variants: readonly Variant[];
	readonly cssFile: string;
	readonly configFile: string;
	/** False when the file on disk already held this exact content. */
	readonly cssChanged: boolean;
	readonly configChanged: boolean;
}

function requireDirectory(path: string, label: string): void {
	const stats = statSync(path, { throwIfNoEntry: false });
	if (!stats) throw new ScriptError(`${label} does not exist: ${path}`);
	if (!stats.isDirectory()) throw new ScriptError(`${label} is not a directory: ${path}`);
}

/**
 * Writes text only when it differs, and never replaces a file this generator
 * did not write: the output paths belong to the consumer, so an unrelated file
 * at the same name is a mistake to report.
 */
function writeGenerated(file: string, text: string): boolean {
	const exists = statSync(file, { throwIfNoEntry: false });
	if (exists && !exists.isFile()) {
		throw new ScriptError(`output path is not a regular file: ${file}`);
	}
	if (exists) {
		const current = readFileSync(file, "utf8");
		if (current === text) return false;
		if (!current.includes(GENERATED_HEADER)) {
			throw new ScriptError(`refusing to overwrite a file this generator did not write: ${file}`);
		}
	}
	mkdirSync(dirname(file), { recursive: true });
	writeFileSync(file, text);
	return true;
}

/**
 * Reads `<Icon>` usage under `srcDir` and generates the font import stylesheet
 * and the font extractor config from it.
 *
 * Both outputs are rewritten in place, so calling this on every build keeps
 * them equal to the glyphs the source actually uses.
 */
export function refreshFontConfig(input: Input): RefreshResult {
	const {
		srcDir,
		tagName = ICON_TAG,
		variantAttr = VARIANT_ATTR,
		idAttr = ID_ATTR,
		output,
	} = input;

	requireDirectory(srcDir, "srcDir");

	const usage = collectIconUsage({ srcDir, tagName, idAttr, variantAttr });
	const fonts = planFonts(usage);

	const cssFile = join(output.cssDir, CSS_FILE);
	const configFile = join(output.configDir, CONFIG_FILE);
	const cssChanged = writeGenerated(cssFile, renderCss(fonts));
	const configChanged = writeGenerated(configFile, renderConfig(fonts));

	return {
		files: usage.files,
		icons: usage.icons,
		ligatures: fonts.reduce((total, font) => total + font.ligatures.length, 0),
		variants: fonts.map((font) => font.variant),
		cssFile,
		configFile,
		cssChanged,
		configChanged,
	};
}
