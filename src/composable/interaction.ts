import type { BaseProps } from "./baseFrame";
import { createStore, merge } from "solid-js";
import { onCleanup } from "solid-js";
import { isServer, type JSX } from "@solidjs/web";

/**
 * `onClick` in config only trigger within element
 */
export function createInteractionState<P extends BaseProps<T>, T extends HTMLElement>(
	options?: { draggable?: boolean },
	props?: P,
) {
	const [state, setState] = createStore({
		hovered: false,
		pressed: false,
	});

	const setHovered = (hovered: boolean, el: T) => {
		if (state.hovered === hovered) return;
		setState((s) => void (s.hovered = hovered));
		if (hovered) props?.onHover?.(el);
		else props?.onLeave?.(el);
	};
	const handlers = merge(
		() => ({
			"aria-disabled": props?.disabled ? "true" : "false",
		}),
		{
			tabindex: 0,
			"data-isolated": true,
			onPointerEnter: (e) => {
				setHovered(true, e.currentTarget);
			},
			onPointerLeave: (e) => {
				setHovered(false, e.currentTarget);
			},
			onPointerOver: (e) => {
				setHovered(!isIsolatedEvent(e), e.currentTarget);
			},
			onPointerDown: (e) => {
				if (e.button !== 0 || isIsolatedEvent(e)) return;
				e.currentTarget.setPointerCapture(e.pointerId);
				setState((s) => void (s.pressed = true));
				props?.onPress?.(e.currentTarget);
			},
			onPointerUp: (e) => {
				if (e.button !== 0) return;
				if (isIsolatedEvent(e)) {
					setState((s) => void (s.pressed = false));
					return;
				}
				e.currentTarget.releasePointerCapture(e.pointerId);
				setState((s) => void (s.pressed = false));
				props?.onRelease?.(e.currentTarget);
			},
			onTouchStart: (e) => {
				if (isIsolatedEvent(e)) return;
				setState((state) => {
					state.hovered = true;
					state.pressed = true;
				});
			},
			onTouchEnd: (e) => {
				if (isIsolatedEvent(e)) {
					setState((s) => void (s.pressed = false));
					return;
				}
				setState((state) => {
					state.hovered = false;
					state.pressed = false;
				});
			},
			onPointerMove: (e) => {
				if (!options?.draggable && !isIsolatedEvent(e)) e.preventDefault();
			},
			onClick: (e) => {
				const pointedElement = document.elementFromPoint(e.x, e.y);
				const focusThis =
					e.currentTarget.contains(pointedElement) &&
					!isIsolatedEvent({ target: pointedElement, currentTarget: e.currentTarget });
				if (props?.onCall && focusThis) {
					props.onCall(e.currentTarget);
				}
			},
			onKeyDown: (e) => {
				const focusThis = document.activeElement === e.target;
				if (e.key === "Enter" && focusThis) {
					setState((state) => {
						state.hovered = true;
						state.pressed = true;
					});
				}
			},
			onKeyUp: (e) => {
				const focusThis = document.activeElement === e.target;
				if (e.key === "Enter" && focusThis) {
					handleWindowBlur();
					if (props?.onCall) props.onCall(e.currentTarget);
				}
			},
		} satisfies JSX.HTMLAttributes<T>,
	);
	const classList = (): {
		[k: string]: boolean | undefined;
	} => ({
		interactive: true,
		hover: state.hovered || state.pressed,
		press: state.hovered && state.pressed,
		disable: props?.disabled,
	});

	const handleWindowBlur = () => {
		setState((state) => {
			state.hovered = false;
			state.pressed = false;
		});
	};

	if (!isServer) {
		window.addEventListener("blur", handleWindowBlur);
		onCleanup(() => {
			window.removeEventListener("blur", handleWindowBlur);
		});
	}

	return {
		get hovered() {
			return state.hovered;
		},
		get pressed() {
			return state.pressed;
		},
		handlers,
		classList,
		enter: () => setState((s) => void (s.hovered = true)),
		leave: () => setState((s) => void (s.hovered = false)),
		press: () => setState((s) => void (s.pressed = true)),
		release: () => setState((s) => void (s.pressed = false)),
	};
}

function isIsolatedEvent(e: { target: EventTarget | null; currentTarget: HTMLElement }) {
	const target = e.target as Element | null;
	const boundary = target?.closest?.("[data-isolated]");
	return !!boundary && boundary !== e.currentTarget && e.currentTarget.contains(boundary);
}
