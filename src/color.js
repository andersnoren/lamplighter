/**
 * Color math shared by the guess (guess.js) and the contrast check
 * (own-colors.js). No WordPress dependencies, so it also runs in Node.
 */

export const toLinear = ( c ) =>
	c <= 0.04045 ? c / 12.92 : Math.pow( ( c + 0.055 ) / 1.055, 2.4 );
export const toGamma = ( c ) =>
	c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow( c, 1 / 2.4 ) - 0.055;

/**
 * Reads a hex color.
 *
 * @param {string} color `#rgb`, `#rgba`, `#rrggbb` or `#rrggbbaa`.
 * @return {{rgb: number[], srgb: number[], alpha: string}|null} Linear sRGB,
 *         sRGB as written (0–1 each) and any alpha, as hex digits.
 */
export function parse( color ) {
	const hex = /^#([0-9a-f]{3,8})$/i.exec( color ?? '' )?.[ 1 ];
	if ( ! hex || ! [ 3, 4, 6, 8 ].includes( hex.length ) ) {
		return null;
	}
	const full = hex.length < 6 ? hex.replace( /./g, '$&$&' ) : hex;
	const srgb = [ 0, 2, 4 ].map(
		( i ) => parseInt( full.slice( i, i + 2 ), 16 ) / 255
	);
	return { rgb: srgb.map( toLinear ), srgb, alpha: full.slice( 6 ) };
}

/**
 * Relative luminance (0–1) of a linear sRGB color.
 *
 * @param {number[]} rgb Linear sRGB.
 * @return {number} Luminance.
 */
export function luminance( [ r, g, b ] ) {
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * WCAG contrast between two linear sRGB colors.
 *
 * @param {number[]} a Color.
 * @param {number[]} b Color.
 * @return {number} Ratio, 1 to 21.
 */
export function contrast( a, b ) {
	const [ x, y ] = [ luminance( a ), luminance( b ) ];
	return ( Math.max( x, y ) + 0.05 ) / ( Math.min( x, y ) + 0.05 );
}
