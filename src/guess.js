/**
 * A first guess at dark colors (or light ones, for a dark site) from the
 * site's palette, for the custom palette when the theme has no palette to start
 * from. It works in OKLCH, where lightness looks even:
 *
 * - Neutral colors (grays, off-whites, near-blacks) move along a line that
 *   takes the site's background to a dark background and its text to a light
 *   text (or the other way round), so the steps between them stay in order.
 *   Grays that read as text on the site (3:1 or more) keep their contrast
 *   against the new background, up to 7:1.
 * - Accents keep their hue, lose a little chroma (saturated colors vibrate on
 *   dark backgrounds) and get a lightness that reads on the new background:
 *   in a band that suits the direction, then moved further until they reach
 *   4.5:1, since accents are often links.
 *
 * It's a starting point to adjust, not a finished palette.
 */

// Lightness targets: the new background and text, and the band accents are
// kept in, for each direction.
const TO_DARK = { background: 0.19, text: 0.93, accent: [ 0.7, 0.84 ] };
const TO_LIGHT = { background: 0.985, text: 0.22, accent: [ 0.42, 0.58 ] };
const NEUTRAL = 0.03; // Chroma below this counts as gray.
const CALMER = 0.85; // Chroma kept on accents.

const toLinear = ( c ) =>
	c <= 0.04045 ? c / 12.92 : Math.pow( ( c + 0.055 ) / 1.055, 2.4 );
const toGamma = ( c ) =>
	c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow( c, 1 / 2.4 ) - 0.055;

/**
 * Reads a hex color.
 *
 * @param {string} color `#rgb`, `#rgba`, `#rrggbb` or `#rrggbbaa`.
 * @return {{rgb: number[], alpha: string}|null} Linear sRGB and any alpha.
 */
function parse( color ) {
	const hex = /^#([0-9a-f]{3,8})$/i.exec( color ?? '' )?.[ 1 ];
	if ( ! hex || ! [ 3, 4, 6, 8 ].includes( hex.length ) ) {
		return null;
	}
	const full = hex.length < 6 ? hex.replace( /./g, '$&$&' ) : hex;
	return {
		rgb: [ 0, 2, 4 ].map( ( i ) =>
			toLinear( parseInt( full.slice( i, i + 2 ), 16 ) / 255 )
		),
		alpha: full.slice( 6 ),
	};
}

/**
 * Linear sRGB to OKLCH.
 *
 * @param {number[]} rgb Linear sRGB.
 * @return {number[]} Lightness, chroma, hue (degrees).
 */
function toOklch( [ r, g, b ] ) {
	const l = Math.cbrt(
		0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b
	);
	const m = Math.cbrt(
		0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b
	);
	const s = Math.cbrt(
		0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b
	);
	const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
	const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
	const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
	return [ L, Math.hypot( A, B ), ( Math.atan2( B, A ) * 180 ) / Math.PI ];
}

/**
 * OKLCH to linear sRGB (may be out of gamut).
 *
 * @param {number[]} lch Lightness, chroma, hue.
 * @return {number[]} Linear sRGB.
 */
function fromOklch( [ L, C, h ] ) {
	const A = C * Math.cos( ( h * Math.PI ) / 180 );
	const B = C * Math.sin( ( h * Math.PI ) / 180 );
	const l = Math.pow( L + 0.3963377774 * A + 0.2158037573 * B, 3 );
	const m = Math.pow( L - 0.1055613458 * A - 0.0638541728 * B, 3 );
	const s = Math.pow( L - 0.0894841775 * A - 1.291485548 * B, 3 );
	return [
		4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
		-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
		-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
	];
}

/**
 * OKLCH to hex, lowering chroma until the color fits in sRGB.
 *
 * @param {number[]} lch   Lightness, chroma, hue.
 * @param {string}   alpha Alpha to keep, as hex digits.
 * @return {string} Hex color.
 */
function toHex( [ L, C, h ], alpha ) {
	let rgb = fromOklch( [ L, C, h ] );
	for (
		let c = C;
		c > 0 && rgb.some( ( v ) => v < -0.0001 || v > 1.0001 );
	) {
		c = Math.max( 0, c - 0.005 );
		rgb = fromOklch( [ L, c, h ] );
	}
	return (
		'#' +
		rgb
			.map( ( v ) =>
				Math.round( toGamma( Math.min( 1, Math.max( 0, v ) ) ) * 255 )
					.toString( 16 )
					.padStart( 2, '0' )
			)
			.join( '' ) +
		alpha
	);
}

/**
 * WCAG contrast between two linear sRGB colors.
 *
 * @param {number[]} a Color.
 * @param {number[]} b Color.
 * @return {number} Ratio, 1 to 21.
 */
function contrast( a, b ) {
	const [ x, y ] = [ a, b ].map(
		( [ r, g, bl ] ) => 0.2126 * r + 0.7152 * g + 0.0722 * bl
	);
	return ( Math.max( x, y ) + 0.05 ) / ( Math.min( x, y ) + 0.05 );
}

/**
 * Guesses the other side's colors for a palette.
 *
 * @param {Object<string, string>} colors     The site's colors by slug.
 * @param {string}                 background The site's background color.
 * @param {string}                 text       The site's text color.
 * @return {Object<string, string>} Guessed colors by slug; colors that
 *                                  aren't hex are left as they are.
 */
export default function guess( colors, background, text ) {
	const bg = parse( background );
	const fg = parse( text );
	const lb = bg ? toOklch( bg.rgb )[ 0 ] : 1;
	const lt = fg ? toOklch( fg.rgb )[ 0 ] : 0;
	const target = lb >= 0.5 ? TO_DARK : TO_LIGHT;
	// Maps the site's lightness onto the new one: background to background,
	// text to text, everything between in proportion.
	const span = lt - lb || ( lb >= 0.5 ? -1 : 1 );
	const neutral = ( L ) =>
		Math.min(
			1,
			Math.max(
				0,
				target.background +
					( ( L - lb ) * ( target.text - target.background ) ) / span
			)
		);
	const [ low, high ] = target.accent;
	const newBackground = fromOklch( [ neutral( lb ), 0, 0 ] );
	const step = target.text > target.background ? 0.005 : -0.005;
	// A gray's new lightness, moved toward the text until it has the contrast
	// it had on the site (when it was used as text there).
	const gray = ( L, C, h, rgb ) => {
		let next = neutral( L );
		const wanted = bg ? Math.min( 7, contrast( rgb, bg.rgb ) ) : 0;
		if ( wanted >= 3 ) {
			while (
				contrast( fromOklch( [ next, C, h ] ), newBackground ) <
					wanted &&
				( step > 0 ? next < target.text : next > target.text )
			) {
				next += step;
			}
		}
		return next;
	};
	// An accent's new lightness: in the band, then toward the text until it
	// reads as a link (4.5:1).
	const accent = ( L, C, h ) => {
		let next = Math.min( high, Math.max( low, L ) );
		while (
			contrast( fromOklch( [ next, C, h ] ), newBackground ) < 4.5 &&
			( step > 0 ? next < target.text : next > target.text )
		) {
			next += step;
		}
		return next;
	};

	return Object.fromEntries(
		Object.entries( colors ).map( ( [ slug, color ] ) => {
			const parsed = parse( color );
			if ( ! parsed ) {
				return [ slug, color ];
			}
			const [ L, C, h ] = toOklch( parsed.rgb );
			const next =
				C < NEUTRAL
					? [ gray( L, C, h, parsed.rgb ), C, h ]
					: [ accent( L, C * CALMER, h ), C * CALMER, h ];
			return [ slug, toHex( next, parsed.alpha ) ];
		} )
	);
}
