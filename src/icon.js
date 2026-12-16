/**
 * The block's icon: a lantern with two panes, Anders's drawing (Figma
 * “Lamplighter”, frame “Block icon – Lamplighter (lantern, two panes)”, 24px
 * grid). Built with core's primitives, as core's icons are; currentColor, so
 * it follows the editor's icon color. 1.5px strokes with flat ends and round
 * joins; the roof and the bottom drop are filled. `fill: none` is set inline,
 * as in core's stroke icons, so the editor's `svg { fill: currentColor }`
 * doesn't fill the outlines.
 */
import { SVG, Path, G } from '@wordpress/primitives';

export default (
	<SVG
		xmlns="http://www.w3.org/2000/svg"
		viewBox="0 0 24 24"
		style={ { fill: 'none' } }
	>
		<G stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
			<Path d="M12 2v2.5" />
			<Path d="M6.25 8 12 4.5 17.75 8Z" fill="currentColor" />
			<Path d="M5.25 8h13.5" />
			<Path d="M6.5 8l2 9.5h7l2-9.5" />
			<Path d="M9.5 8l1 9.5" />
			<Path d="M14.5 8l-1 9.5" />
			<Path d="M8.5 17.5 12 20l3.5-2.5Z" fill="currentColor" />
		</G>
	</SVG>
);
