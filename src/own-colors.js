/**
 * The custom palette: the one the site owner makes for the toggle to switch
 * to, edited in the Palettes panel.
 *
 * Built from core's components as Styles → Colors lists the elements: rows
 * with a color indicator that open core's color picker.
 */
import { __, isRTL, sprintf } from '@wordpress/i18n';
// Experimental, as in edit.js: the rows core's Styles → Colors uses.
/* eslint-disable @wordpress/no-unsafe-wp-apis */
import {
	BaseControl,
	ColorIndicator,
	Notice,
	ColorPicker,
	Dropdown,
	DropdownMenu,
	FlexItem,
	Icon,
	__experimentalHStack as HStack,
	__experimentalItem as Item,
	__experimentalItemGroup as ItemGroup,
} from '@wordpress/components';
/* eslint-enable @wordpress/no-unsafe-wp-apis */
import { useId } from '@wordpress/element';
import { arrowLeft, arrowRight, moreVertical } from '@wordpress/icons';

import { contrastOn, luminanceOf } from './color';
import guess from './guess';

const POPOVER = { placement: 'left-start', offset: 36, shift: true };

/**
 * The site's colors in palette order: the theme's, then the ones added under
 * Styles.
 *
 * @param {Object} info The site's palette and color roles, from PHP.
 * @return {Object[]} Colors.
 */
function siteColors( info ) {
	return [ ...info.theme, ...info.custom ];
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
	return siteColors( info ).map( ( color ) => ( {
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
	// Fixed colors (not palette colors) don't switch, so they stay as they are.
	const value = ( role ) => info[ role ].raw ?? map[ info[ role ].slug ];
	const background = value( 'background' );
	const lightness = luminanceOf( background );
	const scope = ':root[data-lamplighter-preview]';
	const css = `${ scope }{color-scheme:${
		lightness !== null && lightness < 0.2 ? 'dark' : 'light'
	};${ list
		.map(
			( color ) => `--wp--preset--color--${ color.slug }:${ color.color }`
		)
		.join( ';' ) }}`;
	return {
		id: 'own',
		title: __( 'Custom palette', 'lamplighter' ),
		colors: list.slice( 0, 4 ).map( ( color ) => color.color ),
		palette: map,
		luminance: lightness,
		css,
		background,
		text: value( 'text' ),
		accent: value( 'accent' ),
		heading: value( 'heading' ),
		buttonText: value( 'buttonText' ),
		buttonBack: value( 'buttonBack' ),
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
		siteColors( info ).map( ( color ) => [ color.slug, color.color ] )
	);
	if ( from?.palette ) {
		return {
			colors: Object.fromEntries(
				Object.keys( site ).map( ( slug ) => [
					slug,
					from.palette[ slug ] ?? site[ slug ],
				] )
			),
		};
	}
	const role = ( name ) => info[ name ].raw ?? site[ info[ name ].slug ];
	const guessed = guess( site, role( 'background' ), role( 'text' ) );
	return {
		colors: Object.fromEntries(
			Object.keys( site ).map( ( slug ) => [ slug, guessed[ slug ] ] )
		),
	};
}

/**
 * One color as a row, as under Styles → Colors → Elements: the site's color
 * now and the custom palette's (core's color indicators), the name and the
 * value, opening core's color picker.
 *
 * @param {Object}                  props
 * @param {string}                  props.name     The color's name.
 * @param {string}                  props.color    The custom palette's color.
 * @param {string}                  props.was      The site's color now, which it replaces.
 * @param {(color: string) => void} props.onChange Called with a new color.
 */
function ColorRow( { name, color, was, onChange } ) {
	return (
		<Dropdown
			popoverProps={ POPOVER }
			className="lamplighter-color"
			renderToggle={ ( { isOpen, onToggle } ) => (
				<Item
					onClick={ onToggle }
					aria-expanded={ isOpen }
					aria-label={ sprintf(
						/* translators: 1: A color's name, such as Contrast. 2: Its value in the custom palette. 3: The site's value now. */
						__( '%1$s, %2$s, replaces %3$s', 'lamplighter' ),
						name,
						color,
						was
					) }
					className="lamplighter-item"
				>
					<HStack justify="flex-start">
						<HStack
							spacing={ 1 }
							expanded={ false }
							className="lamplighter-color__swatches"
						>
							<ColorIndicator colorValue={ was } />
							<Icon
								icon={ isRTL() ? arrowLeft : arrowRight }
								size={ 16 }
								className="lamplighter-color__arrow"
							/>
							<ColorIndicator colorValue={ color } />
						</HStack>
						<FlexItem isBlock className="lamplighter-item__title">
							{ name }
						</FlexItem>
						<span className="lamplighter-color__value">
							{ color }
						</span>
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
 * The color rows with their heading and a menu to reset them.
 *
 * @param {Object}                                                     props
 * @param {string}                                                     props.label    Heading.
 * @param {{slug: string, name: string, color: string, was: string}[]} props.colors   Colors, each with the site's color now.
 * @param {(slug: string, color: string) => void}                      props.onChange Called with a changed color.
 * @param {() => void}                                                 props.onReset  Resets the colors.
 * @param {boolean}                                                    props.changed  Whether it differs from where it started.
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
					label={
						/* translators: The name of the menu with options for the custom palette's colors. */
						__( 'Color options', 'lamplighter' )
					}
					toggleProps={ { size: 'small' } }
					controls={ [
						{
							/* translators: Menu item that puts the custom palette's colors back to the palette it was made from. */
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
						was={ color.was }
						onChange={ ( value ) => onChange( color.slug, value ) }
					/>
				) ) }
			</ItemGroup>
		</div>
	);
}

/**
 * A contrast ratio with one decimal, written the way the editor's language
 * writes numbers: 4.5 in English, 4,5 in Swedish.
 *
 * @param {number} ratio The contrast ratio.
 * @return {string} The ratio as text.
 */
const formatRatio = ( ratio ) => {
	const digits = { minimumFractionDigits: 1, maximumFractionDigits: 1 };
	try {
		return ratio.toLocaleString(
			document.documentElement.lang || undefined,
			digits
		);
	} catch {
		return ratio.toFixed( 1 );
	}
};

/**
 * The color settings, one list as under Styles → Colors, and a warning
 * for what the theme's styles would make hard to read.
 *
 * @param {Object}                   props
 * @param {Object}                   props.info     The site's palette and color roles.
 * @param {Object}                   props.own      Saved colors for this theme.
 * @param {Object}                   props.start    Where Reset colors goes back to.
 * @param {Object}                   props.palette  The palette built from them.
 * @param {(colors: Object) => void} props.onChange Called with the colors to save.
 */
export default function OwnColors( { info, own, start, palette, onChange } ) {
	// One list, the theme's colors then the ones added under Styles, as Styles
	// orders them: here they're edited the same way.
	const list = siteColors( info );
	// A role's color by name (Contrast), or its value when it's a fixed color.
	const colorName = ( role ) =>
		list.find( ( color ) => color.slug === info[ role ].slug )?.name ??
		info[ role ].raw ??
		'';
	// What the theme's styles put on what, with the WCAG AA minimum for each
	// (3:1 for headings, as large text).
	const hard = [
		{
			/* translators: A part of a site with colors of its own, as named under Styles in the Site Editor. */
			name: __( 'Text', 'lamplighter' ),
			color: palette.text,
			on: palette.background,
			roles: [ 'text', 'background' ],
			min: 4.5,
		},
		{
			/* translators: A part of a site with colors of its own, as named under Styles in the Site Editor. */
			name: __( 'Links', 'lamplighter' ),
			color: palette.accent,
			on: palette.background,
			roles: [ 'accent', 'background' ],
			min: 4.5,
		},
		{
			/* translators: A part of a site with colors of its own, as named under Styles in the Site Editor. */
			name: __( 'Headings', 'lamplighter' ),
			color: palette.heading,
			on: palette.background,
			roles: [ 'heading', 'background' ],
			min: 3,
		},
		{
			/* translators: A part of a site with colors of its own, as named under Styles in the Site Editor. */
			name: __( 'Buttons', 'lamplighter' ),
			color: palette.buttonText,
			on: palette.buttonBack,
			roles: [ 'buttonText', 'buttonBack' ],
			min: 4.5,
		},
	]
		.map( ( item ) => ( {
			...item,
			front: colorName( item.roles[ 0 ] ),
			back: colorName( item.roles[ 1 ] ),
			ratio:
				item.color && item.on
					? contrastOn( item.color, item.on )
					: null,
		} ) )
		.filter( ( item ) => item.ratio !== null && item.ratio < item.min );
	const same = ( a, b ) =>
		( a ?? '' ).toLowerCase() === ( b ?? '' ).toLowerCase();
	return (
		<>
			{ !! list.length && (
				<ColorGroup
					label={
						/* translators: Heading for the list of the custom palette's colors. */
						__( 'Colors', 'lamplighter' )
					}
					colors={ list.map( ( color ) => ( {
						name: color.name,
						slug: color.slug,
						color: own.colors[ color.slug ] ?? color.color,
						was: color.color,
					} ) ) }
					onChange={ ( slug, color ) =>
						onChange( {
							...own,
							colors: { ...own.colors, [ slug ]: color },
						} )
					}
					changed={ list.some(
						( color ) =>
							! same(
								own.colors[ color.slug ] ?? color.color,
								start.colors[ color.slug ] ?? color.color
							)
					) }
					onReset={ () => {
						const colors = { ...own.colors };
						list.forEach( ( color ) => {
							colors[ color.slug ] = start.colors[ color.slug ];
						} );
						onChange( { ...own, colors } );
					} }
				/>
			) }
			{ !! hard.length && (
				<Notice
					status="warning"
					isDismissible={ false }
					className="lamplighter-contrast"
				>
					<p>
						{ __(
							'These may be hard to read with the custom palette:',
							'lamplighter'
						) }
					</p>
					<ul>
						{ hard.map( ( item ) => (
							<li key={ item.name }>
								{ sprintf(
									/* translators: 1: What's hard to read, such as Links. 2: The color it's in, such as Contrast. 3: The color it's on, such as Base. 4: Their contrast ratio, already written the way the language writes numbers, such as 2.1. */
									__(
										'%1$s: “%2$s” on “%3$s” (%4$s:1)',
										'lamplighter'
									),
									item.name,
									item.front,
									item.back,
									formatRatio( item.ratio )
								) }
							</li>
						) ) }
					</ul>
				</Notice>
			) }
		</>
	);
}
