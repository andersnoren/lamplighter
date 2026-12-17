/**
 * The block in the editor: the button as visitors first see it, and the
 * sidebar with the site's palette, the palette to switch to and the system
 * option. The toolbar sets the text label's position and previews the switch;
 * the text is typed on the canvas.
 */
import { __, sprintf } from '@wordpress/i18n';
import {
	BlockControls,
	InspectorControls,
	RichText,
	useBlockProps,
	// Core's Button block uses these to put border and padding on its inner
	// element.
	// eslint-disable-next-line @wordpress/no-unsafe-wp-apis
	__experimentalUseBorderProps as useBorderProps,
	// eslint-disable-next-line @wordpress/no-unsafe-wp-apis
	__experimentalGetSpacingClassesAndStyles as getSpacingClassesAndStyles,
} from '@wordpress/block-editor';
import {
	useCallback,
	useEffect,
	useMemo,
	useState,
	useSyncExternalStore,
} from '@wordpress/element';
// The experimental components are the ones core's own sidebars use (ItemGroup
// for the rows in Styles → Colors, the stacks and text around them), so
// the block looks like the rest of the editor. Recheck them on each release.
/* eslint-disable @wordpress/no-unsafe-wp-apis */
import {
	BaseControl,
	Button,
	ExternalLink,
	Dropdown,
	FlexItem,
	Icon,
	MenuGroup,
	MenuItem,
	NavigableMenu,
	PanelBody,
	Placeholder,
	SelectControl,
	ToggleControl,
	ToolbarButton,
	ToolbarGroup,
	Tooltip,
	VisuallyHidden,
	__experimentalHStack as HStack,
	__experimentalItem as Item,
	__experimentalItemGroup as ItemGroup,
	__experimentalToggleGroupControl as ToggleGroupControl,
	__experimentalToggleGroupControlOptionIcon as ToggleGroupControlOptionIcon,
	__experimentalVStack as VStack,
} from '@wordpress/components';
/* eslint-enable @wordpress/no-unsafe-wp-apis */
import { useDispatch, useSelect } from '@wordpress/data';
import { arrowUpRight, check } from '@wordpress/icons';

import blockIcon from './icon';
import OwnColors, { ownPalette, startingPoint } from './own-colors';

// Styles → Colors in the Site Editor.
const STYLES_URL = 'site-editor.php?p=%2Fstyles&section=%2Fcolors';

// An empty list that stays the same one between renders.
const NONE = [];

// Preview is shared by every toggle in the editor, as the palettes are: the
// canvas has one set of colors, so they all show the same state. It goes
// back to off when the last toggle is gone.
const previewStore = {
	value: false,
	listeners: new Set(),
	get: () => previewStore.value,
	set( value ) {
		previewStore.value = value;
		previewStore.listeners.forEach( ( listener ) => listener() );
	},
	subscribe( listener ) {
		previewStore.listeners.add( listener );
		return () => {
			previewStore.listeners.delete( listener );
			if ( ! previewStore.listeners.size ) {
				previewStore.value = false;
			}
		};
	},
};

/**
 * The icon set a toggle shows, as lamplighter_resolve_icon(): the one it was
 * given if it still exists, otherwise sun and moon, otherwise the first set.
 *
 * @param {Object[]} sets Icon sets from the editor settings.
 * @param {string}   id   The toggle's icon set.
 * @return {Object|undefined} The set.
 */
function resolveIcon( sets, id ) {
	return (
		sets.find( ( set ) => set.id === id ) ??
		sets.find( ( set ) => set.id === 'sun-moon' ) ??
		sets[ 0 ]
	);
}

/**
 * An icon set's icons as the CSS variables the block's stylesheet masks with.
 *
 * @param {Object|undefined} set Icon set.
 * @return {Object} Style.
 */
function iconStyle( set ) {
	return set
		? {
				'--lamplighter-icon-light': set.light,
				'--lamplighter-icon-dark': set.dark,
			}
		: {};
}

/**
 * An icon set's light icon for the Icon control, drawn as the front end
 * draws it: a mask in the text color.
 *
 * @param {Object} set Icon set.
 * @return {Element} Icon.
 */
function iconPreview( set ) {
	const mask = `${ set.light } center / contain no-repeat`;
	return (
		<span
			className="lamplighter-icon-preview"
			style={ { WebkitMask: mask, mask } }
		/>
	);
}

/**
 * The alternate the front end will use when none is chosen: the palette with
 * the lowest score from lamplighter_score(), as lamplighter_get_config().
 *
 * @param {Object[]} palettes Palettes from the editor settings.
 * @return {Object|undefined} The palette.
 */
function getAutomatic( palettes ) {
	let best;
	palettes.forEach( ( palette ) => {
		if (
			palette.id !== 'current' &&
			palette.score !== null &&
			( ! best || palette.score < best.score )
		) {
			best = palette;
		}
	} );
	return best;
}

/**
 * Whether the palette switched to is the dark one, as the PHP decides it: by
 * comparing the two backgrounds, or, if one can't be read, by the other one
 * against mid-gray.
 *
 * @param {Object|undefined} alternate The palette switched to.
 * @param {Object|undefined} current   The site's current colors.
 * @return {boolean} Whether it's the dark one.
 */
function isDarkAlternate( alternate, current ) {
	const site = current?.luminance ?? null;
	const other = alternate?.luminance ?? null;
	if ( site === null ) {
		return other !== null && other < 0.5;
	}
	return other === null ? site >= 0.5 : other < site;
}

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
			label: __( 'Dark', 'lamplighter' ),
			palettes: options.filter( isDark ),
		},
		{
			label: __( 'Light', 'lamplighter' ),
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
 * Turns a preset value such as `var:preset|spacing|30` into CSS.
 *
 * @param {string} value Value from the block's style attribute.
 * @return {string|undefined} CSS value.
 */
function toCSS( value ) {
	return typeof value === 'string'
		? value.replace(
				/^var:preset\|([\w-]+)\|([\w-]+)$/,
				'var(--wp--preset--$1--$2)'
			)
		: undefined;
}

export default function Edit( { attributes, isSelected, setAttributes } ) {
	const { alternateLabel, display, icon, label, labelPosition, style } =
		attributes;
	const preview = useSyncExternalStore(
		previewStore.subscribe,
		previewStore.get
	);
	const setPreview = previewStore.set;
	const [ canvas, setCanvas ] = useState();

	// The palettes come from PHP through the editor settings (core/editor,
	// since the block editor store only keeps the settings it knows).
	// The palette to switch to and the follow setting are site-wide (a site
	// setting, as the Site Title block edits the title), so every toggle
	// agrees. Saved with the editor's Save button; administrators only.
	// Only values that stay the same between store changes are returned, so
	// the block doesn't render again on every edit elsewhere in the editor.
	const { all, canEditStyles, canManage, iconSets, info, saved, edited } =
		useSelect( ( select ) => {
			const core = select( 'core' );
			const stylesId = core.__experimentalGetCurrentGlobalStylesId?.();
			const editorSettings =
				select( 'core/editor' )?.getEditorSettings?.() ?? {};
			const manage = !! core.canUser( 'update', {
				kind: 'root',
				name: 'site',
			} );
			return {
				all: editorSettings.lamplighter ?? NONE,
				info: editorSettings.lamplighterColors,
				iconSets: editorSettings.lamplighterIcons ?? NONE,
				canManage: manage,
				saved: editorSettings.lamplighterOptions,
				edited:
					manage &&
					core.getEditedEntityRecord( 'root', 'site' )?.lamplighter,
				canEditStyles:
					!! stylesId &&
					!! core.canUser( 'update', {
						kind: 'root',
						name: 'globalStyles',
						id: stylesId,
					} ),
			};
		}, [] );
	const options = useMemo(
		() => ( { alternate: '', system: true, ...saved, ...edited } ),
		[ saved, edited ]
	);
	const { editEntityRecord } = useDispatch( 'core' );
	const setOptions = ( changes ) =>
		editEntityRecord( 'root', 'site', undefined, {
			lamplighter: { ...options, ...changes },
		} );
	const { alternate: alternatePalette, system: followSystem } = options;

	const current = all.find( ( palette ) => palette.id === 'current' );
	// A palette with the site's colors now is nothing to switch to. Your own
	// colors are built here instead of taken from PHP, so changes show at once.
	const choices = useMemo(
		() =>
			all.filter(
				( palette ) =>
					palette.id !== 'current' &&
					palette.id !== 'own' &&
					! palette.same
			),
		[ all ]
	);
	const automatic = current && getAutomatic( choices );
	const own = info && options.own?.[ info.stylesheet ];
	// A custom palette copied from one of the theme's palettes uses that
	// palette's styles, so what its links and buttons use comes from there.
	const ownRoles = all.find(
		( palette ) => own?.from && palette.id === own.from
	)?.roles;
	const ownInfo = useMemo(
		() => info && { ...info, ...ownRoles },
		[ info, ownRoles ]
	);
	const ownItem = useMemo(
		() => ownInfo && ownPalette( own, ownInfo ),
		[ own, ownInfo ]
	);
	// Where Reset colors goes back to: the palette it was made from, or the
	// guess. Worked out once, not on every change of a color.
	const hasOwn = !! own;
	const ownFrom = own?.from;
	const ownStart = useMemo(
		() =>
			hasOwn && info
				? startingPoint(
						choices.find( ( palette ) => palette.id === ownFrom ),
						info
					)
				: null,
		[ hasOwn, ownFrom, choices, info ]
	);
	const themeItem = choices.find(
		( palette ) => palette.id === alternatePalette
	);
	const alternateItem =
		( alternatePalette === 'own' && ownItem ) || themeItem || automatic;
	const canMakeOwn =
		canManage &&
		!! info?.blockTheme &&
		info.theme.length + info.custom.length > 0;
	const setOwn = ( colors ) =>
		setOptions( {
			alternate: 'own',
			own: { ...options.own, [ info.stylesheet ]: colors },
		} );
	// Choosing it the first time makes it from the palette chosen now
	// (remembered for Reset colors) and turns on the preview, since it's about
	// to be edited.
	const chooseOwn = () => {
		setOwn(
			own ?? {
				...startingPoint( alternateItem, info ),
				from: alternateItem?.id ?? null,
			}
		);
		if ( ! own ) {
			setPreview( true );
		}
	};

	// Preview: the alternate palette's CSS in the editor canvas, scoped to an
	// attribute on its root, while the toggle is on. Each toggle adds its own
	// copy, and the attribute goes when the last copy does.
	useEffect( () => {
		if ( ! preview || ! canvas || ! alternateItem ) {
			return;
		}
		const root = canvas.documentElement;
		const styleTag = canvas.createElement( 'style' );
		styleTag.className = 'lamplighter-preview';
		styleTag.textContent = alternateItem.css;
		canvas.head.appendChild( styleTag );
		root.setAttribute( 'data-lamplighter-preview', '' );
		return () => {
			styleTag.remove();
			if ( ! canvas.querySelector( 'style.lamplighter-preview' ) ) {
				root.removeAttribute( 'data-lamplighter-preview' );
			}
		};
	}, [ preview, canvas, alternateItem ] );

	const isDark =
		!! alternateItem &&
		! isDarkAlternate( alternateItem, current ) !== preview;
	const canvasRef = useCallback( ( node ) => {
		if ( node ) {
			setCanvas( node.ownerDocument );
		}
	}, [] );
	const blockProps = useBlockProps( { ref: canvasRef } );
	const borderProps = useBorderProps( attributes );
	const spacingStyle = getSpacingClassesAndStyles( attributes ).style ?? {};
	const buttonStyle = {
		...borderProps.style,
		gap: toCSS( style?.spacing?.blockGap ),
	};
	// Only the padding: the margin stays on the wrapper.
	Object.keys( spacingStyle )
		.filter( ( key ) => key.startsWith( 'padding' ) )
		.forEach( ( key ) => ( buttonStyle[ key ] = spacingStyle[ key ] ) );

	// Shown in the placeholder to users who can't make a palette themselves.
	const askAdministrator = __(
		'There’s no palette to switch to yet. An administrator can create a custom palette in this block’s settings.',
		'lamplighter'
	);
	if ( ! current || ( ! choices.length && ! ownItem && ! canMakeOwn ) ) {
		return (
			<div { ...blockProps }>
				<Placeholder
					icon={ blockIcon }
					label={ __( 'Dark Mode Toggle', 'lamplighter' ) }
					instructions={
						( ! info?.blockTheme &&
							__(
								'Lamplighter needs a block theme, so the toggle won’t show on your site.',
								'lamplighter'
							) ) ||
						( canManage &&
							__(
								'Lamplighter can’t read your theme’s colors, so there’s no palette to switch to.',
								'lamplighter'
							) ) ||
						askAdministrator
					}
				/>
			</div>
		);
	}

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
			: __( 'Edited', 'lamplighter' ) );
	const inSiteEditor = window.location.pathname.endsWith( 'site-editor.php' );
	// Colors set to fixed values under Styles, which the custom palette can't
	// switch, as lamplighter_fixed_colors() lists them.
	const fixedLabels = {
		background: __( 'Background', 'lamplighter' ),
		text: __( 'Text', 'lamplighter' ),
		link: __( 'Links', 'lamplighter' ),
		button: __( 'Buttons', 'lamplighter' ),
		heading: __( 'Headings', 'lamplighter' ),
		caption: __( 'Captions', 'lamplighter' ),
		cite: __( 'Citations', 'lamplighter' ),
	};
	const fixedNames = ( info?.fixed ?? [] )
		.map( ( id ) => fixedLabels[ id ] )
		.filter( Boolean );
	// Typed on the canvas, as the Search block's label and button text. With
	// Preview on it's the text for the palette switched to; left empty, the
	// first text shows there too (as the placeholder).
	const labelText = display !== 'icon' && (
		<RichText
			key={ preview ? 'alternate' : 'default' }
			tagName="span"
			className="wp-block-lamplighter-dark-mode-toggle__label"
			aria-label={
				preview
					? __( 'Text label while switched', 'lamplighter' )
					: __( 'Text label', 'lamplighter' )
			}
			placeholder={
				preview && label.trim()
					? label
					: __( 'Add text…', 'lamplighter' )
			}
			value={ preview ? alternateLabel : label }
			onChange={ ( value ) =>
				setAttributes(
					preview ? { alternateLabel: value } : { label: value }
				)
			}
			allowedFormats={ [] }
			withoutInteractiveFormatting
		/>
	);
	// Display, one select as the Search block's button position: icon only,
	// text only, or text before or after the icon (stored as display “both”
	// plus labelPosition; before and after follow the reading direction, as
	// the markup does). The first time there's
	// text it says what clicking does: “Dark mode” on the light colors (the
	// second text, for Text only, “Light mode”), the other way round for dark
	// sites.
	const toDark = ! alternateItem || isDarkAlternate( alternateItem, current );
	const dark = __( 'Dark mode', 'lamplighter' );
	const light = __( 'Light mode', 'lamplighter' );
	const setDisplay = ( value ) => {
		const changes =
			value === 'before' || value === 'after'
				? { display: 'both', labelPosition: value }
				: { display: value };
		if ( value !== 'icon' && ! label.trim() ) {
			changes.label = toDark ? dark : light;
		}
		if ( value === 'text' && ! alternateLabel.trim() ) {
			changes.alternateLabel = toDark ? light : dark;
		}
		setAttributes( changes );
	};
	const currentDisplay = display === 'both' ? labelPosition : display;
	const displays = [
		{ value: 'icon', label: __( 'Icon only', 'lamplighter' ) },
		{ value: 'text', label: __( 'Text only', 'lamplighter' ) },
		{ value: 'before', label: __( 'Text before the icon', 'lamplighter' ) },
		{ value: 'after', label: __( 'Text after the icon', 'lamplighter' ) },
	];

	const iconSet = resolveIcon( iconSets, icon );

	return (
		<>
			{ /* Preview is a view state, so it stays in the toolbar, as the
			Custom HTML block's; the settings are in the sidebar, as the Search
			block's in 7.2. */ }
			{ alternateItem && (
				<BlockControls group="other">
					<ToolbarGroup>
						<ToolbarButton
							isPressed={ preview }
							onClick={ () => setPreview( ! preview ) }
							label={ __(
								'Preview the palette to switch to',
								'lamplighter'
							) }
							showTooltip
						>
							{ __( 'Preview', 'lamplighter' ) }
						</ToolbarButton>
					</ToolbarGroup>
				</BlockControls>
			) }
			<InspectorControls group="content">
				<PanelBody title={ __( 'Settings', 'lamplighter' ) }>
					<VStack spacing={ 4 } className="lamplighter-stack">
						<SelectControl
							__next40pxDefaultSize
							__nextHasNoMarginBottom
							label={ __( 'Display', 'lamplighter' ) }
							value={ currentDisplay }
							options={ displays }
							onChange={ setDisplay }
						/>
						{ /* Icon buttons for up to three sets, as now; more
						(added by a theme or plugin) get a menu. */ }
						{ display !== 'text' &&
							iconSets.length > 1 &&
							iconSets.length <= 3 && (
								<ToggleGroupControl
									__next40pxDefaultSize
									__nextHasNoMarginBottom
									isBlock
									label={ __( 'Icon', 'lamplighter' ) }
									value={ iconSet?.id }
									onChange={ ( value ) =>
										setAttributes( { icon: value } )
									}
								>
									{ iconSets.map( ( set ) => (
										<ToggleGroupControlOptionIcon
											key={ set.id }
											value={ set.id }
											icon={ iconPreview( set ) }
											label={ set.label }
										/>
									) ) }
								</ToggleGroupControl>
							) }
						{ display !== 'text' && iconSets.length > 3 && (
							<SelectControl
								__next40pxDefaultSize
								__nextHasNoMarginBottom
								label={ __( 'Icon', 'lamplighter' ) }
								value={ iconSet?.id }
								options={ iconSets.map( ( set ) => ( {
									value: set.id,
									label: set.label,
								} ) ) }
								onChange={ ( value ) =>
									setAttributes( { icon: value } )
								}
							/>
						) }
					</VStack>
				</PanelBody>
			</InspectorControls>
			{ /* Site-wide, so only for administrators, as core's site
			blocks. */ }
			{ canManage && (
				<InspectorControls group="content">
					<PanelBody title={ __( 'Palettes', 'lamplighter' ) }>
						<VStack spacing={ 4 } className="lamplighter-stack">
							<fieldset className="lamplighter-group">
								<BaseControl.VisualLabel as="legend">
									{ __( 'Site palette', 'lamplighter' ) }
								</BaseControl.VisualLabel>
								<ItemGroup isBordered isSeparated>
									{ canEditStyles && ! inSiteEditor && (
										<Tooltip
											text={ __(
												'View in the Site Editor',
												'lamplighter'
											) }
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
															icon={
																arrowUpRight
															}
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
									{ __(
										'Palette to switch to',
										'lamplighter'
									) }
								</BaseControl.VisualLabel>
								<PaletteDropdown
									options={ choices }
									value={ alternateItem }
									current={ current }
									own={ ownItem }
									onChooseOwn={
										canMakeOwn ? chooseOwn : null
									}
									onChange={ ( id ) =>
										setOptions( { alternate: id } )
									}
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
									onChange={ setOwn }
								/>
							) }

							<ToggleControl
								label={ __(
									'Follow the visitor’s light or dark mode system setting',
									'lamplighter'
								) }
								checked={ followSystem }
								onChange={ ( value ) =>
									setOptions( { system: value } )
								}
								__nextHasNoMarginBottom
							/>
							{ alternateItem?.id === 'own' &&
								!! fixedNames.length && (
									<div className="lamplighter-fixed components-base-control__help">
										<p>
											{ __(
												'These are set to fixed colors under Styles, so they won’t switch:',
												'lamplighter'
											) }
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
											{ canEditStyles &&
												! inSiteEditor && (
													<>
														{ ' ' }
														<ExternalLink
															href={ STYLES_URL }
														>
															{ __(
																'Open Styles',
																'lamplighter'
															) }
														</ExternalLink>
													</>
												) }
										</p>
									</div>
								) }
						</VStack>
					</PanelBody>
				</InspectorControls>
			) }
			{ ! alternateItem && (
				// Nothing to switch to yet, so nothing on the site either: core's
				// placeholder, as blocks that need setting up show (Navigation
				// with no menu), with the way to set it up.
				<div { ...blockProps }>
					<Placeholder
						icon={ blockIcon }
						label={ __( 'Dark Mode Toggle', 'lamplighter' ) }
						// An outline until selected, as core's Image block.
						withIllustration={ ! isSelected }
						instructions={
							( ! canMakeOwn && askAdministrator ) ||
							( choices.length &&
								__(
									'Choose a palette to switch to in this block’s settings, or create a custom palette. Until then, the toggle isn’t shown on your site.',
									'lamplighter'
								) ) ||
							__(
								'Your theme has no palette to switch to. Create a custom palette, and the toggle shows on your site.',
								'lamplighter'
							)
						}
					>
						{ canMakeOwn && (
							<Button
								__next40pxDefaultSize
								variant="primary"
								onClick={ chooseOwn }
							>
								{ __( 'Create custom palette', 'lamplighter' ) }
							</Button>
						) }
					</Placeholder>
				</div>
			) }
			{ alternateItem && (
				<div { ...blockProps }>
					<span
						className={ [
							'wp-block-lamplighter-dark-mode-toggle__button',
							// The Button style: the theme's button element styles.
							attributes.className?.includes(
								'is-style-button'
							) && 'wp-element-button',
							borderProps.className,
							display !== 'icon' && 'has-text',
							isDark && 'is-dark',
						]
							.filter( Boolean )
							.join( ' ' ) }
						style={ buttonStyle }
					>
						{ display === 'both' &&
							labelPosition === 'before' &&
							labelText }
						{ display !== 'text' && (
							<span
								className="wp-block-lamplighter-dark-mode-toggle__icon"
								style={ iconStyle( iconSet ) }
								aria-hidden="true"
							/>
						) }
						{ ( display === 'text' ||
							( display === 'both' &&
								labelPosition === 'after' ) ) &&
							labelText }
					</span>
				</div>
			) }
		</>
	);
}
