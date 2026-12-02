import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import type { ESTree } from "vite";
import { fail, parse, walk, type Source } from "./ast.ts";
import { ICON_TAG, ID_ATTR, VARIANT_ATTR, VARIANTS, isVariant, type Variant } from "./constants.ts";

export interface IconUsage {
	/** Icon ligatures grouped by the font variant that renders them. */
	readonly ligatures: Map<Variant, Set<string>>;
	readonly files: number;
	readonly icons: number;
}

export interface IconUse {
	readonly ligature: string;
	readonly variant: Variant;
}

export interface CollectOptions {
	readonly srcDir: string;
	readonly tagName?: string;
	readonly idAttr?: string;
	readonly variantAttr?: string;
}

/** A JSX attribute value this generator can read without evaluating code. */
function staticString(value: ESTree.JSXAttributeValue | null): string | undefined {
	if (!value) return undefined;
	if (value.type === "Literal") {
		return typeof value.value === "string" ? value.value : undefined;
	}
	if (value.type === "JSXExpressionContainer") {
		const expression = value.expression;
		if (expression.type === "Literal" && typeof expression.value === "string") {
			return expression.value;
		}
		if (expression.type === "TemplateLiteral" && expression.expressions.length === 0) {
			return expression.quasis[0]?.value.cooked ?? undefined;
		}
	}
	return undefined;
}

export function jsxTagName(name: ESTree.JSXOpeningElement["name"]): string {
	if (name.type === "JSXIdentifier") return name.name;
	if (name.type === "JSXNamespacedName") return `${name.namespace.name}:${name.name.name}`;
	return `${jsxTagName(name.object)}.${name.property.name}`;
}

export function readIconElement(
	source: Source,
	opening: ESTree.JSXOpeningElement,
	tagName = ICON_TAG,
	idAttr = ID_ATTR,
	variantAttr = VARIANT_ATTR,
): IconUse | null {
	if (jsxTagName(opening.name) !== tagName) return null;

	let ligature: string | undefined;
	let variant: Variant = "outlined";

	for (const attribute of opening.attributes) {
		if (attribute.type === "JSXSpreadAttribute") {
			fail(
				source,
				attribute.start,
				`<${tagName}> has a spread attribute; its ${idAttr} and ${variantAttr} cannot be read statically`,
			);
		}
		if (attribute.name.type !== "JSXIdentifier") continue;

		if (attribute.name.name === idAttr) {
			const value = staticString(attribute.value);
			if (value === undefined) {
				fail(
					source,
					attribute.start,
					`<${tagName} ${idAttr}> must be a string literal so the glyph can be tree-shaken`,
				);
			}
			ligature = value;
		} else if (attribute.name.name === variantAttr) {
			const value = staticString(attribute.value);
			if (value === undefined) {
				fail(
					source,
					attribute.start,
					`<${tagName} ${variantAttr}> must be a string literal so the font can be tree-shaken`,
				);
			}
			if (!isVariant(value)) {
				fail(
					source,
					attribute.start,
					`unknown ${variantAttr} "${value}"; expected ${VARIANTS.join(", ")}`,
				);
			}
			variant = value;
		}
	}

	if (ligature === undefined) {
		fail(source, opening.start, `<${tagName}> is missing the ${idAttr} attribute`);
	}
	return { ligature, variant };
}

const SOURCE_EXTENSIONS = [".tsx", ".jsx"];

export function findSourceFiles(dir: string): string[] {
	const files: string[] = [];
	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		const path = join(dir, entry.name);
		if (entry.isDirectory()) files.push(...findSourceFiles(path));
		else if (entry.isFile() && SOURCE_EXTENSIONS.some((ext) => entry.name.endsWith(ext))) {
			files.push(path);
		}
	}
	return files.sort();
}

export function collectIconUsage(options: CollectOptions): IconUsage {
	const { srcDir, tagName, idAttr, variantAttr } = options;
	const files = findSourceFiles(srcDir);
	const ligatures = new Map<Variant, Set<string>>(
		VARIANTS.map((variant) => [variant, new Set<string>()]),
	);
	let icons = 0;

	for (const file of files) {
		const source: Source = { file: relative(srcDir, file), text: readFileSync(file, "utf8") };
		const program = parse(source);

		walk(program, (node) => {
			if (node.type !== "JSXElement") return;
			const use = readIconElement(source, node.openingElement, tagName, idAttr, variantAttr);
			if (!use) return;
			icons += 1;
			ligatures.get(use.variant)?.add(use.ligature);
		});
	}

	return { ligatures, files: files.length, icons };
}

/** Variants in declaration order, so the generated files are stable. */
export function usedVariants(usage: IconUsage): Variant[] {
	return VARIANTS.filter((variant) => (usage.ligatures.get(variant)?.size ?? 0) > 0);
}
