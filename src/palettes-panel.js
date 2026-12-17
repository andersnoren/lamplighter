/**
 * The Palettes panel in the block's sidebar: the site's palette, the palette
 * to switch to, the custom palette's colors and the system option. Site-wide
 * settings, so only shown to administrators.
 */
import { __, _x, sprintf } from '@wordpress/i18n';
import { InspectorControls } from '@wordpress/block-editor';
// The experimental components are the ones core's own sidebars use (ItemGroup
// for the rows in Styles → Colors, the stacks around them), so the panel
// looks like the rest of the editor. Recheck them on each release.
/* eslint-disable @wordpress/no-unsafe-wp-apis */
import {
	BaseControl,
	Dropdown,
	ExternalLink,
	FlexItem,
	Icon,
	MenuGroup,
	MenuItem,
	NavigableMenu,
	PanelBody,
	ToggleControl,
	Tooltip,
	VisuallyHidden,
	__experimentalHStack as HStack,
	__experimentalItem as Item,
	__experimentalItemGroup as ItemGroup,
	__experimentalVStack as VStack,
} from '@wordpress/components';
/* eslint-enable @wordpress/no-unsafe-wp-apis */
import { arrowUpRight, check } from '@wordpress/icons';

import OwnColors from './own-colors';

// Styles → Colors in the Site Editor.
const STYLES_URL = 'site-editor.php?p=%2Fstyles&section=%2Fcolors';

/**
 * A palette's colors (its first four, from PHP) as stripes, as core previews color
 * variations in Styles → Browse styles. The white base keeps semitransparent
 * colors from showing the sidebar through them.
 *
 * Hidden from screen readers: the row's title names the palette.
 *
 * @param {Object}   props
 * @param {string[]} props.colors Colors.
 */
function Swatches( { colors } ) {
	return (
		<span className="lamplighter-swatches" aria-hidden="true">
			{ colors.map( ( color, index ) => (
				<span key={ index } style={ { background: color } } />
			) ) }
		</span>
	);
}

/**
 * A palette's stripes and name, as a menu item's content.
 *
 * @param {Object} props
 * @param {Object} props.palette Palette.
 */
function PaletteLabel( { palette } ) {
	return (
		<HStack justify="flex-start">
			<Swatches colors={ palette.colors } />
			<span className="lamplighter-item__title">{ palette.title }</span>
		</HStack>
	);
}

/**
 * A palette as a row in a bordered item group, as core lists them.
 *
 * @param {Object} props
 * @param {Object} props.palette Palette.
 * @param {string} props.title   Title to show instead of the palette's.
 * @param {Object} props.end     What goes at the end of the row.
 */
function PaletteItem( { palette, title, end, ...props } ) {
	return (
		<Item { ...props } className="lamplighter-item">
			<HStack justify="flex-start">
				{ palette && <Swatches colors={ palette.colors } /> }
				<FlexItem isBlock className="lamplighter-item__title">
					{ title ?? palette?.title }
				</FlexItem>
				{ end }
			</HStack>
		</Item>
	);
}

/**
 * The colors to switch to: a row that opens a menu under it, with core's
 * menu inside (arrow keys, radio items). The
 * palettes are grouped into dark and light (by background luminance, the
 * same 0.2 that sets `color-scheme` on the front end), the side opposite the
 * site's colors first.
 *
 * @param {Object}               props
 * @param {Object[]}             props.options     Palettes to choose from.
 * @param {Object}               props.value       The chosen palette.
 * @param {Object}               props.current     The site's current colors.
 * @param {Object|null}          props.own         The custom palette, if made.
 * @param {(() => void)|null}    props.onChooseOwn Chooses or makes your own
 *                                                 colors (null: not offered).
 * @param {(id: string) => void} props.onChange    Called with a palette's id.
 */
function PaletteDropdown( {
	options,
	value,
	current,
	own,
	onChooseOwn,
	onChange,
} ) {
	const isDark = ( palette ) =>
		palette.luminance !== null && palette.luminance < 0.2;
	const groups = [
		{
			label: _x( 'Dark', 'group of palettes', 'lamplighter' ),
			palettes: options.filter( isDark ),
		},
		{
			label: _x( 'Light', 'group of palettes', 'lamplighter' ),
			palettes: options.filter( ( palette ) => ! isDark( palette ) ),
		},
	];
	if ( current && isDark( current ) ) {
		groups.reverse();
	}
	const shown = groups.filter( ( group ) => group.palettes.length );
	return (
		<Dropdown
			className="lamplighter-dropdown"
			// A menu, so under its button, as core's menus; the color pickers
			// open to the side, as core's color controls.
			popoverProps={ { placement: 'bottom-start', shift: true } }
			renderToggle={ ( { isOpen, onToggle } ) => (
				<ItemGroup isBordered isSeparated>
					<PaletteItem
						palette={ value }
						title={
							value
								? undefined
								: __( 'Choose a palette', 'lamplighter' )
						}
						onClick={ onToggle }
						aria-expanded={ isOpen }
						aria-haspopup="menu"
					/>
				</ItemGroup>
			) }
			renderContent={ ( { onClose } ) => (
				<NavigableMenu
					role="menu"
					aria-label={ __( 'Palette to switch to', 'lamplighter' ) }
					className="lamplighter-dropdown__content"
				>
					{ shown.map( ( group ) => (
						<MenuGroup
							key={ group.label }
							label={ shown.length > 1 ? group.label : undefined }
						>
							{ group.palettes.map( ( palette ) => (
								<MenuItem
									key={ palette.id }
									role="menuitemradio"
									className="components-menu-items-choice"
									isSelected={ palette.id === value?.id }
									icon={
										palette.id === value?.id ? check : null
									}
									onClick={ () => {
										onChange( palette.id );
										onClose();
									} }
								>
									<PaletteLabel palette={ palette } />
								</MenuItem>
							) ) }
						</MenuGroup>
					) ) }
					{ onChooseOwn && (
						<MenuGroup>
							<MenuItem
								role={ own ? 'menuitemradio' : 'menuitem' }
								className="components-menu-items-choice"
								isSelected={ value?.id === 'own' }
								icon={ value?.id === 'own' ? check : null }
								onClick={ () => {
									onChooseOwn();
									onClose();
								} }
							>
								{ own ? (
									<PaletteLabel palette={ own } />
								) : (
									__( 'Create custom palette', 'lamplighter' )
								) }
							</MenuItem>
						</MenuGroup>
					) }
				</NavigableMenu>
			) }
		/>
	);
}

/**
 * The Palettes panel.
 *
 * @param {Object}                    props
 * @param {Object[]}                  props.all           Every palette, from the editor settings.
 * @param {Object}                    props.current       The site's current colors.
 * @param {Object}                    props.info          The site's palette and color roles.
 * @param {Object[]}                  props.choices       Palettes to choose from.
 * @param {Object|undefined}          props.alternateItem The palette switched to.
 * @param {Object|undefined}          props.own           Saved custom colors for this theme.
 * @param {Object|null}               props.ownItem       The custom palette built from them.
 * @param {Object}                    props.ownInfo       Info with the roles the custom palette uses.
 * @param {Object|null}               props.ownStart      Where Reset colors goes back to.
 * @param {boolean}                   props.canEditStyles Whether the user can edit Styles.
 * @param {boolean}                   props.canMakeOwn    Whether a custom palette can be made.
 * @param {boolean}                   props.followSystem  Whether the system setting is followed.
 * @param {() => void}                props.onChooseOwn   Chooses or makes the custom palette.
 * @param {(colors: Object) => void}  props.onSetOwn      Saves the custom palette's colors.
 * @param {(changes: Object) => void} props.onChange      Changes the site-wide settings.
 */
export default function PalettesPanel( {
	all,
	current,
	info,
	choices,
	alternateItem,
	own,
	ownItem,
	ownInfo,
	ownStart,
	canEditStyles,
	canMakeOwn,
	followSystem,
	onChooseOwn,
	onSetOwn,
	onChange,
} ) {
	// The site's colors by name: a palette they match, or the one they share
	// the most colors with, as edited (changes under Styles).
	const nearest = all
		.filter(
			( palette ) => palette.id !== 'current' && palette.id !== 'own'
		)
		.map( ( palette ) => ( {
			palette,
			shared: Object.keys( current.palette ?? {} ).filter(
				( slug ) =>
					palette.palette?.[ slug ] === current.palette[ slug ]
			).length,
		} ) )
		.sort( ( a, b ) => b.shared - a.shared )[ 0 ];
	const currentName =
		all.find( ( palette ) => palette.same )?.title ??
		( nearest?.shared
			? sprintf(
					/* translators: %s: The name of a palette, such as Default. */
					__( '%s (edited)', 'lamplighter' ),
					nearest.palette.title
				)
			: /* translators: The name shown for the site's palette when its colors match none of the theme's palettes. */
				__( 'Edited', 'lamplighter' ) );
	const inSiteEditor = window.location.pathname.endsWith( 'site-editor.php' );
	// Colors set to fixed values under Styles, which the custom palette can't
	// switch, as lamplighter_fixed_colors() lists them.
	const fixedLabels = {
		/* translators: A part of a site with colors of its own, as named under Styles in the Site Editor. */
		background: __( 'Background', 'lamplighter' ),
		/* translators: A part of a site with colors of its own, as named under Styles in the Site Editor. */
		text: __( 'Text', 'lamplighter' ),
		/* translators: A part of a site with colors of its own, as named under Styles in the Site Editor. */
		link: __( 'Links', 'lamplighter' ),
		/* translators: A part of a site with colors of its own, as named under Styles in the Site Editor. */
		button: __( 'Buttons', 'lamplighter' ),
		/* translators: A part of a site with colors of its own, as named under Styles in the Site Editor. */
		heading: __( 'Headings', 'lamplighter' ),
		/* translators: A part of a site with colors of its own, as named under Styles in the Site Editor. */
		caption: __( 'Captions', 'lamplighter' ),
		/* translators: Part of a site whose color is listed (the Quote block's citation). */
		cite: __( 'Citations', 'lamplighter' ),
	};
	const fixedNames = ( info?.fixed ?? [] )
		.map( ( id ) => fixedLabels[ id ] )
		.filter( Boolean );

	return (
		<InspectorControls group="content">
			<PanelBody title={ __( 'Palettes', 'lamplighter' ) }>
				<VStack spacing={ 4 } className="lamplighter-stack">
					<fieldset className="lamplighter-group">
						<BaseControl.VisualLabel as="legend">
							{
								/* translators: Heading for the palette the site has now, as set under Styles in the Site Editor. */
								__( 'Site palette', 'lamplighter' )
							}
						</BaseControl.VisualLabel>
						<ItemGroup isBordered isSeparated>
							{ canEditStyles && ! inSiteEditor && (
								<Tooltip
									text={
										/* translators: Use WordPress's own translation of “Site Editor”. */
										__(
											'View in the Site Editor',
											'lamplighter'
										)
									}
								>
									<PaletteItem
										as="a"
										href={ STYLES_URL }
										target="_blank"
										rel="noreferrer"
										palette={ current }
										title={ currentName }
										end={
											<>
												<Icon
													icon={ arrowUpRight }
													size={ 20 }
												/>
												<VisuallyHidden>
													{ __(
														'(opens in a new tab)',
														'lamplighter'
													) }
												</VisuallyHidden>
											</>
										}
									/>
								</Tooltip>
							) }
							{ ( ! canEditStyles || inSiteEditor ) && (
								<PaletteItem
									palette={ current }
									title={ currentName }
								/>
							) }
						</ItemGroup>
					</fieldset>
					<fieldset className="lamplighter-group">
						<BaseControl.VisualLabel as="legend">
							{ __( 'Palette to switch to', 'lamplighter' ) }
						</BaseControl.VisualLabel>
						<PaletteDropdown
							options={ choices }
							value={ alternateItem }
							current={ current }
							own={ ownItem }
							onChooseOwn={ canMakeOwn ? onChooseOwn : null }
							onChange={ ( id ) => onChange( { alternate: id } ) }
						/>
						{ ! alternateItem && (
							<p className="components-base-control__help">
								{ __(
									'Choose the palette to switch to. Until you do, the toggle isn’t shown.',
									'lamplighter'
								) }
							</p>
						) }
					</fieldset>
					{ alternateItem?.id === 'own' && (
						<OwnColors
							info={ ownInfo }
							own={ own }
							start={ ownStart }
							palette={ ownItem }
							onChange={ onSetOwn }
						/>
					) }

					<ToggleControl
						label={ __(
							'Follow the visitor’s light or dark mode system setting',
							'lamplighter'
						) }
						checked={ followSystem }
						onChange={ ( value ) => onChange( { system: value } ) }
						__nextHasNoMarginBottom
					/>
					{ alternateItem?.id === 'own' && !! fixedNames.length && (
						<div className="lamplighter-fixed components-base-control__help">
							<p>
								{
									/* translators: “Styles” is the Styles panel of the Site Editor; use WordPress's own translation of it. */
									__(
										'These are set to fixed colors under Styles, so they won’t switch:',
										'lamplighter'
									)
								}
							</p>
							<ul>
								{ fixedNames.map( ( name ) => (
									<li key={ name }>{ name }</li>
								) ) }
							</ul>
							<p>
								{ __(
									'Choose palette colors for them to make them switch.',
									'lamplighter'
								) }
								{ canEditStyles && ! inSiteEditor && (
									<>
										{ ' ' }
										<ExternalLink href={ STYLES_URL }>
											{
												/* translators: “Styles” is the Styles panel of the Site Editor; use WordPress's own translation of it. */
												__(
													'Open Styles',
													'lamplighter'
												)
											}
										</ExternalLink>
									</>
								) }
							</p>
						</div>
					) }
				</VStack>
			</PanelBody>
		</InspectorControls>
	);
}
