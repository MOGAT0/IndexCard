import type { Icon, IconProps } from '@phosphor-icons/react';

/**
 * Decorative Phosphor icon: hidden from screen readers because it always sits
 * beside visible text or inside a control that has its own accessible name.
 * Controls use weight "bold" (from IconContext); feature anchors pass "duotone".
 */
export default function Ico({ as: Comp, ...props }: IconProps & { as: Icon }) {
  return <Comp aria-hidden="true" focusable="false" {...props} />;
}
