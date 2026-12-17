/**
 * The block's icon: a lantern with two panes, Anders's drawing (Figma
 * “Lamplighter”, frame “Block icon – Lamplighter (lantern, two panes)”, 24px
 * grid). 1.5px strokes with flat ends and round joins; the roof and the
 * bottom drop are filled, in currentColor, so it follows the editor's icon
 * color.
 *
 * The drawing lives in block.json's `icon`, as an SVG string, because that's
 * where WordPress.org's Blocks section reads it. The editor treats a string
 * icon as a Dashicon name, so it gets the same markup here as an element.
 * Each outline path has its own `fill="none"`, so neither the editor's nor
 * WordPress.org's `svg { fill: currentColor }` fills them in. The markup is
 * our own, from block.json, never user input.
 */
import { SVG } from '@wordpress/primitives';
import metadata from './block.json';

export default (
	<SVG
		xmlns="http://www.w3.org/2000/svg"
		viewBox="0 0 24 24"
		dangerouslySetInnerHTML={ {
			__html: metadata.icon.replace( /^<svg[^>]*>|<\/svg>$/g, '' ),
		} }
	/>
);
