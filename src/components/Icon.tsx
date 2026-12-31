import { Component, createMemo, omit } from "solid-js";
import { BaseProps } from "../composable/baseFrame";
import { IconName } from "material-symbols-baseline";

interface Props extends BaseProps<HTMLSpanElement> {
	variant?: "outlined" | "rounded" | "sharp";
	id: IconName;
}
const Icon: Component<Props> = (props) => {
	const restProps = omit(props, "class", "variant", "id");
	const style = createMemo(() => `material-symbols-${props.variant ?? "outlined"}`);
	return (
		<span
			aria-hidden="true"
			{...restProps}
			class={[props.class, style(), "icon"]}
			data-icon={props.id}
		/>
	);
};

export default Icon;
