export const ICON_TAG = "Icon";
export const ID_ATTR = "id";
export const VARIANT_ATTR = "variant";

export const VARIANTS = ["outlined", "rounded", "sharp"] as const;
export type Variant = (typeof VARIANTS)[number];

export function isVariant(value: string): value is Variant {
	return (VARIANTS as readonly string[]).includes(value);
}

// Families declared by material-symbols/<variant>.css.
export const FONT_FAMILY: Record<Variant, string> = {
	outlined: "Material Symbols Outlined",
	rounded: "Material Symbols Rounded",
	sharp: "Material Symbols Sharp",
};

/** Stylesheet imported by the generated CSS, one per used font. */
export const STYLE_IMPORT: Record<Variant, string> = {
	outlined: "material-symbols/outlined",
	rounded: "material-symbols/rounded",
	sharp: "material-symbols/sharp",
};

export const CSS_FILE = "icon-font.css";
export const CONFIG_FILE = "font-config.ts";

export const MAX_LINE_WIDTH = 100;
