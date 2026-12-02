export interface Input {
	srcDir: string;
	/** Default: "Icon" */
	tagName?: string;
	/** Default: "variant" */
	variantAttr?: string;
	/** Default: "id" */
	idAttr?: string;
	/** Specify the font importation stylesheet and font extractor config generated directories */
	output: {
		cssDir: string;
		configDir: string;
	};
}

export interface ExtractorConfig {
	type: "manual";
	targets: {
		fontName: "Material Symbols Outlined" | "Material Symbols Rounded" | "Material Symbols Sharp";
		ligatures: string[];
	}[];
}
