/**
 * The custom palette: the one the site owner makes for the toggle to switch
 * to, edited in the Palettes panel.
 *
 * Built from core's components as Styles → Colors lists the elements: rows
 * with a color indicator that open core's color picker.
 */
import { __, sprintf } from '@wordpress/i18n';
import { ContrastChecker } from '@wordpress/block-editor';
// Experimental, as in edit.js: the rows core's Styles → Colors uses.
/* eslint-disable @wordpress/no-unsafe-wp-apis */
import {
	BaseControl,
	ColorIndicator,
	ColorPicker,
	Dropdown,
	DropdownMenu,
	FlexItem,
	__experimentalHStack as HStack,
	__experimentalItem as Item,
	__experimentalItemGroup as ItemGroup,
} from '@wordpress/components';
/* eslint-enable @wordpress/no-unsafe-wp-apis */
import { useId } from '@wordpress/element';
import { moreVertical } from '@wordpress/icons';

import guess from './guess';

const POPOVER = { placement: 'left-start', offset: 36, shift: true };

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
 * The custom palette for the picker and the preview, built in the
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
		title: __( 'Custom palette', 'lamplighter' ),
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
 * Where the custom palette starts: a copy of the palette chosen now, if it's one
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
 * One color as a row, as under Styles → Colors → Elements: core's color
 * indicator and the color's name, opening core's color picker.
 *
 * @param {Object}                  props
 * @param {string}                  props.name     The color's name.
 * @param {string}                  props.color    The color.
 * @param {(color: string) => void} props.onChange Called with a new color.
 */
function ColorRow( { name, color, onChange } ) {
	return (
		<Dropdown
			popoverProps={ POPOVER }
			className="lamplighter-color"
			renderToggle={ ( { isOpen, onToggle } ) => (
				<Item
					onClick={ onToggle }
					aria-expanded={ isOpen }
					className="lamplighter-item"
				>
					<HStack justify="flex-start">
						<ColorIndicator colorValue={ color } />
						<FlexItem isBlock className="lamplighter-item__title">
							{ name }
						</FlexItem>
					</HStack>
				</Item>
			) }
			renderContent={ () => (
				<div className="lamplighter-color__picker">
					<ColorPicker
						color={ color }
						onChange={ onChange }
						enableAlpha
					/>
				</div>
			) }
		/>
	);
}

/**
 * A group of color rows with a heading and a menu to reset them.
 *
 * @param {Object}                                        props
 * @param {string}                                        props.label    Heading.
 * @param {{slug: string, name: string, color: string}[]} props.colors   Colors.
 * @param {(slug: string, color: string) => void}         props.onChange Called with a changed color.
 * @param {() => void}                                    props.onReset  Resets the group.
 * @param {boolean}                                       props.changed  Whether it differs from where it started.
 */
function ColorGroup( { label, colors, onChange, onReset, changed } ) {
	const id = useId();
	return (
		<div role="group" aria-labelledby={ id } className="lamplighter-group">
			<HStack className="lamplighter-colors__header">
				<BaseControl.VisualLabel id={ id }>
					{ label }
				</BaseControl.VisualLabel>
				<DropdownMenu
					icon={ moreVertical }
					label={ sprintf(
						/* translators: %s: A group of colors, such as Theme. */
						__( '%s color options', 'lamplighter' ),
						label
					) }
					toggleProps={ { size: 'small' } }
					controls={ [
						{
							title: __( 'Reset colors', 'lamplighter' ),
							onClick: onReset,
							isDisabled: ! changed,
						},
					] }
				/>
			</HStack>
			<ItemGroup isBordered isSeparated>
				{ colors.map( ( color ) => (
					<ColorRow
						key={ color.slug }
						name={ color.name }
						color={ color.color }
						onChange={ ( value ) => onChange( color.slug, value ) }
					/>
				) ) }
			</ItemGroup>
		</div>
	);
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
	const groups = [
		{ key: 'theme', label: __( 'Theme', 'lamplighter' ), list: info.theme },
		{
			key: 'custom',
			label: __( 'Custom', 'lamplighter' ),
			list: info.custom,
		},
	].filter( ( group ) => group.list.length );
	const same = ( a, b ) =>
		( a ?? '' ).toLowerCase() === ( b ?? '' ).toLowerCase();
	const raw = [
		{ slug: 'background', name: __( 'Background', 'lamplighter' ) },
		{ slug: 'text', name: __( 'Text', 'lamplighter' ) },
	].filter( ( role ) => info[ role.slug ].raw );

	return (
		<>
			{ groups.map( ( group ) => (
				<ColorGroup
					key={ group.key }
					label={ group.label }
					colors={ group.list.map( ( color ) => ( {
						name: color.name,
						slug: color.slug,
						color: own.colors[ color.slug ] ?? color.color,
					} ) ) }
					onChange={ ( slug, color ) =>
						onChange( {
							...own,
							colors: { ...own.colors, [ slug ]: color },
						} )
					}
					changed={ group.list.some(
						( color ) =>
							! same(
								own.colors[ color.slug ] ?? color.color,
								start.colors[ color.slug ] ?? color.color
							)
					) }
					onReset={ () => {
						const colors = { ...own.colors };
						group.list.forEach( ( color ) => {
							colors[ color.slug ] = start.colors[ color.slug ];
						} );
						onChange( { ...own, colors } );
					} }
				/>
			) ) }
			{ !! raw.length && (
				<ColorGroup
					label={ __( 'Background and text', 'lamplighter' ) }
					colors={ raw.map( ( role ) => ( {
						...role,
						color: own[ role.slug ] ?? info[ role.slug ].raw,
					} ) ) }
					onChange={ ( slug, color ) =>
						onChange( { ...own, [ slug ]: color } )
					}
					changed={ raw.some(
						( role ) =>
							! same(
								own[ role.slug ] ?? info[ role.slug ].raw,
								start[ role.slug ] ?? info[ role.slug ].raw
							)
					) }
					onReset={ () => {
						const changes = {};
						raw.forEach( ( role ) => {
							changes[ role.slug ] = start[ role.slug ] ?? null;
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
