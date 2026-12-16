/**
 * Your own colors: the palette the site owner makes for the toggle to switch
 * to, edited in the Palettes panel.
 *
 * Core's palette editor (`__experimentalPaletteEdit`, the one under Styles →
 * Colors → Palette) is used here and nowhere else, so a change to it in core
 * means fixing this file. If it isn't there, the panel shows a note instead,
 * and colors already saved keep working on the front end.
 */
import { __ } from '@wordpress/i18n';
import { ContrastChecker } from '@wordpress/block-editor';
import * as components from '@wordpress/components';

import guess from './guess';

/**
 * A hex color's relative luminance (0–1), or null for anything else.
 *
 * @param {string} color Color.
 * @return {number|null} Luminance.
 */
export function luminance( color ) {
	const hex = /^#([0-9a-f]{3,8})$/i.exec( color ?? '' )?.[ 1 ];
	if ( ! hex ) {
		return null;
	}
	const full =
		hex.length < 6 ? hex.slice( 0, 3 ).replace( /./g, '$&$&' ) : hex;
	const [ r, g, b ] = [ 0, 2, 4 ].map( ( i ) => {
		const c = parseInt( full.slice( i, i + 2 ), 16 ) / 255;
		return c <= 0.04045
			? c / 12.92
			: Math.pow( ( c + 0.055 ) / 1.055, 2.4 );
	} );
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * The site's colors in palette order (theme, then custom), each with the
 * saved value where there is one.
 *
 * @param {Object} own  Saved colors for this theme.
 * @param {Object} info The site's palette and color roles, from PHP.
 * @return {Object[]} Colors.
 */
function merged( own, info ) {
	return [ ...info.theme, ...info.custom ].map( ( color ) => ( {
		...color,
		color: own?.colors?.[ color.slug ] ?? color.color,
	} ) );
}

/**
 * Your own colors as a palette for the picker and the preview, built in the
 * editor so changes show at once. Null when nothing is saved for the theme.
 *
 * @param {Object|undefined} own  Saved colors for this theme.
 * @param {Object}           info The site's palette and color roles.
 * @return {Object|null} Palette.
 */
export function ownPalette( own, info ) {
	const list = merged( own, info );
	if ( ! own || ! list.length ) {
		return null;
	}
	const map = Object.fromEntries(
		list.map( ( color ) => [ color.slug, color.color ] )
	);
	const value = ( role ) =>
		info[ role ].raw
			? ( own[ role ] ?? info[ role ].raw )
			: map[ info[ role ].slug ];
	const background = value( 'background' );
	const lightness = luminance( background );
	const scope = ':root[data-lamplighter-preview]';
	let css = `${ scope }{color-scheme:${
		lightness !== null && lightness < 0.2 ? 'dark' : 'light'
	};${ list
		.map(
			( color ) => `--wp--preset--color--${ color.slug }:${ color.color }`
		)
		.join( ';' ) }}`;
	[ 'background', 'text' ].forEach( ( role ) => {
		if ( info[ role ].raw ) {
			css += `${ scope } body{${
				role === 'text' ? 'color' : 'background-color'
			}:${ value( role ) }}`;
		}
	} );
	return {
		id: 'own',
		title: __( 'Your own colors', 'lamplighter' ),
		colors: list.slice( 0, 6 ).map( ( color ) => color.color ),
		palette: map,
		luminance: lightness,
		css,
		background,
		text: value( 'text' ),
		accent: info.accent.raw ?? map[ info.accent.slug ],
	};
}

/**
 * Where your own colors start: a copy of the palette chosen now, if it's one
 * of the theme's, otherwise a guess at the other side from the site's colors.
 *
 * @param {Object|undefined} from The palette chosen now.
 * @param {Object}           info The site's palette and color roles.
 * @return {Object} Colors to save.
 */
export function startingPoint( from, info ) {
	const site = Object.fromEntries(
		[ ...info.theme, ...info.custom ].map( ( color ) => [
			color.slug,
			color.color,
		] )
	);
	if ( from?.palette ) {
		return {
			colors: Object.fromEntries(
				Object.keys( site ).map( ( slug ) => [
					slug,
					from.palette[ slug ] ?? site[ slug ],
				] )
			),
			background: null,
			text: null,
		};
	}
	const role = ( name ) => info[ name ].raw ?? site[ info[ name ].slug ];
	const guessed = guess(
		{
			...site,
			'lamplighter-background': role( 'background' ),
			'lamplighter-text': role( 'text' ),
		},
		role( 'background' ),
		role( 'text' )
	);
	return {
		colors: Object.fromEntries(
			Object.keys( site ).map( ( slug ) => [ slug, guessed[ slug ] ] )
		),
		background: info.background.raw
			? guessed[ 'lamplighter-background' ]
			: null,
		text: info.text.raw ? guessed[ 'lamplighter-text' ] : null,
	};
}

/**
 * The color settings, one group per origin as under Styles, plus the
 * background and text where the theme sets them as raw values, and core's
 * contrast warning.
 *
 * @param {Object}                   props
 * @param {Object}                   props.info     The site's palette and color roles.
 * @param {Object}                   props.own      Saved colors for this theme.
 * @param {Object}                   props.start    Where Reset colors goes back to.
 * @param {Object}                   props.palette  The palette built from them.
 * @param {(colors: Object) => void} props.onChange Called with the colors to save.
 */
export default function OwnColors( { info, own, start, palette, onChange } ) {
	const PaletteEdit = components.__experimentalPaletteEdit;
	if ( ! PaletteEdit ) {
		return (
			<p className="components-base-control__help">
				{ __(
					'Your own colors can’t be edited in this version of WordPress.',
					'lamplighter'
				) }
			</p>
		);
	}
	const popoverProps = { placement: 'left-start', offset: 36, shift: true };
	const groups = [
		{ key: 'theme', label: __( 'Theme', 'lamplighter' ), list: info.theme },
		{
			key: 'custom',
			label: __( 'Custom', 'lamplighter' ),
			list: info.custom,
		},
	].filter( ( group ) => group.list.length );
	const raw = [
		{ slug: 'background', name: __( 'Background', 'lamplighter' ) },
		{ slug: 'text', name: __( 'Text', 'lamplighter' ) },
	].filter( ( role ) => info[ role.slug ].raw );

	return (
		<>
			{ groups.map( ( group ) => (
				<PaletteEdit
					key={ group.key }
					paletteLabel={ group.label }
					paletteLabelHeadingLevel={ 3 }
					canOnlyChangeValues
					canReset
					popoverProps={ popoverProps }
					colors={ group.list.map( ( color ) => ( {
						name: color.name,
						slug: color.slug,
						color: own.colors[ color.slug ] ?? color.color,
					} ) ) }
					onChange={ ( next ) => {
						const colors = { ...own.colors };
						group.list.forEach( ( color ) => {
							colors[ color.slug ] =
								next?.find(
									( item ) => item.slug === color.slug
								)?.color ?? start.colors[ color.slug ];
						} );
						onChange( { ...own, colors } );
					} }
				/>
			) ) }
			{ !! raw.length && (
				<PaletteEdit
					paletteLabel={ __( 'Background and text', 'lamplighter' ) }
					paletteLabelHeadingLevel={ 3 }
					canOnlyChangeValues
					canReset
					popoverProps={ popoverProps }
					colors={ raw.map( ( role ) => ( {
						...role,
						color: own[ role.slug ] ?? info[ role.slug ].raw,
					} ) ) }
					onChange={ ( next ) => {
						const changes = {};
						raw.forEach( ( role ) => {
							changes[ role.slug ] =
								next?.find(
									( item ) => item.slug === role.slug
								)?.color ?? null;
						} );
						onChange( { ...own, ...changes } );
					} }
				/>
			) }
			<ContrastChecker
				backgroundColor={ palette.background }
				textColor={ palette.text }
				linkColor={ palette.accent }
			/>
		</>
	);
}
