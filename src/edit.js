/**
 * The block in the editor: the button as visitors first see it, and the
 * sidebar with the site's palette, the palette to switch to and the system
 * option. The toolbar sets the text label's position and previews the switch;
 * the text is typed on the canvas.
 */
import { __, isRTL } from '@wordpress/i18n';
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
import { useCallback, useEffect, useState } from '@wordpress/element';
// The experimental components are the ones core's own sidebars use (ItemGroup
// for the rows in Styles → Colors, the stacks and text around them), so
// the block looks like the rest of the editor. Recheck them on each release.
/* eslint-disable @wordpress/no-unsafe-wp-apis */
import {
	BaseControl,
	Dropdown,
	FlexItem,
	Icon,
	MenuGroup,
	MenuItem,
	NavigableMenu,
	PanelBody,
	Placeholder,
	ToggleControl,
	ToolbarButton,
	ToolbarDropdownMenu,
	ToolbarGroup,
	Tooltip,
	VisuallyHidden,
	__experimentalHStack as HStack,
	__experimentalItem as Item,
	__experimentalItemGroup as ItemGroup,
	__experimentalVStack as VStack,
} from '@wordpress/components';
/* eslint-enable @wordpress/no-unsafe-wp-apis */
import { useDispatch, useSelect } from '@wordpress/data';
import { arrowUpRight, check, styles as iconContrast } from '@wordpress/icons';

// The Display menu's and the text position's icons, Anders's (Figma
// “Lamplighter”): the square (as in core's Icon block) stands for the
// toggle's icon, the lines for its text.
const displayIcon = (
	<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
		<path d="M10.25 13.75H13.75V10.25H10.25V13.75ZM15.25 14.25C15.25 14.5 15.16 14.74 14.99 14.92C14.83 15.1 14.6 15.22 14.35 15.24L14.25 15.25H9.75L9.65 15.24C9.42 15.22 9.2 15.12 9.04 14.96C8.88 14.79 8.78 14.58 8.75 14.35L8.75 14.25V9.75C8.75 9.48 8.86 9.23 9.04 9.04C9.23 8.86 9.48 8.75 9.75 8.75H14.25C14.52 8.75 14.77 8.86 14.96 9.04C15.14 9.23 15.25 9.48 15.25 9.75V14.25Z" />
	</svg>
);
const displayText = (
	<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
		<path d="M8 10h8M8 14h8" stroke="currentColor" strokeWidth="1.5" />
	</svg>
);
const displayBoth = (
	<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
		<path d="M13 10h7M13 14h7" stroke="currentColor" strokeWidth="1.5" />
		<path d="M5.5 13.75H9V10.25H5.5V13.75ZM10.5 14.25C10.5 14.5 10.41 14.74 10.24 14.92C10.08 15.1 9.85 15.22 9.6 15.24L9.5 15.25H5L4.9 15.24C4.67 15.22 4.45 15.12 4.29 14.96C4.13 14.79 4.03 14.58 4 14.35L4 14.25V9.75C4 9.48 4.11 9.23 4.29 9.04C4.48 8.86 4.73 8.75 5 8.75H9.5C9.77 8.75 10.02 8.86 10.21 9.04C10.39 9.23 10.5 9.48 10.5 9.75V14.25Z" />
	</svg>
);
const textBefore = (
	<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
		<path d="M4 10h7M4 14h7" stroke="currentColor" strokeWidth="1.5" />
		<path d="M15 13.75H18.5V10.25H15V13.75ZM20 14.25C20 14.5 19.91 14.74 19.74 14.92C19.58 15.1 19.35 15.22 19.1 15.24L19 15.25H14.5L14.4 15.24C14.17 15.22 13.95 15.12 13.79 14.96C13.63 14.79 13.53 14.58 13.5 14.35L13.5 14.25V9.75C13.5 9.48 13.61 9.23 13.79 9.04C13.98 8.86 14.23 8.75 14.5 8.75H19C19.27 8.75 19.52 8.86 19.71 9.04C19.89 9.23 20 9.48 20 9.75V14.25Z" />
	</svg>
);
const textAfter = (
	<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
		<path d="M13 10h7M13 14h7" stroke="currentColor" strokeWidth="1.5" />
		<path d="M5.5 13.75H9V10.25H5.5V13.75ZM10.5 14.25C10.5 14.5 10.41 14.74 10.24 14.92C10.08 15.1 9.85 15.22 9.6 15.24L9.5 15.25H5L4.9 15.24C4.67 15.22 4.45 15.12 4.29 14.96C4.13 14.79 4.03 14.58 4 14.35L4 14.25V9.75C4 9.48 4.11 9.23 4.29 9.04C4.48 8.86 4.73 8.75 5 8.75H9.5C9.77 8.75 10.02 8.86 10.21 9.04C10.39 9.23 10.5 9.48 10.5 9.75V14.25Z" />
	</svg>
);
// The icon sets in the Icon menu, as their light-colors icon, from Anders's
// drawings (the lamp is still a placeholder).
const iconSunMoon = (
	<svg
		xmlns="http://www.w3.org/2000/svg"
		viewBox="-2 -2 20 20"
		stroke="currentColor"
		strokeWidth="1"
		strokeLinejoin="round"
	>
		<path d="M6.76 1.76C6.44 2.8 6.42 3.9 6.68 4.96C6.95 6.01 7.49 6.97 8.26 7.74C9.03 8.51 9.99 9.05 11.04 9.32C12.1 9.58 13.2 9.56 14.24 9.24C13.94 10.23 13.39 11.13 12.64 11.85C11.89 12.56 10.96 13.07 9.96 13.32C8.95 13.57 7.9 13.56 6.9 13.28C5.9 13 4.99 12.47 4.26 11.74C3.53 11.01 3 10.1 2.72 9.1C2.44 8.1 2.43 7.05 2.68 6.04C2.93 5.04 3.44 4.11 4.16 3.36C4.87 2.61 5.77 2.06 6.76 1.76Z" />
	</svg>
);
const iconLamp = (
	<svg
		xmlns="http://www.w3.org/2000/svg"
		viewBox="0 0 24 24"
		style={ { fill: 'none' } }
		stroke="currentColor"
		strokeWidth="1.5"
		strokeLinecap="round"
		strokeLinejoin="round"
	>
		<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2v.1h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z" />
	</svg>
);

// Icon and text, without a side: the position buttons show the side.

/**
 * The alternate the front end will use when none is chosen: the theme's
 * default if it's on the other side of light and dark, else the palette that
 * differs most. Mirrors lamplighter_get_config().
 *
 * @param {Object[]} palettes Palettes from the editor settings.
 * @param {Object}   current  The site's current colors.
 * @return {Object|undefined} The palette.
 */
function getAutomatic( palettes, current ) {
	let best;
	let bestDiff = -1;
	palettes
		.filter( ( palette ) => palette.id !== 'current' )
		.forEach( ( palette ) => {
			let diff = Math.abs( palette.luminance - current.luminance );
			if ( palette.id === 'default' && diff >= 0.5 ) {
				diff = 2;
			}
			if ( diff > bestDiff ) {
				best = palette;
				bestDiff = diff;
			}
		} );
	return best;
}

/**
 * A palette's first four colors as stripes, as core previews color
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
			{ colors.slice( 0, 4 ).map( ( color, index ) => (
				<span key={ index } style={ { background: color } } />
			) ) }
		</span>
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
				<Swatches colors={ palette.colors } />
				<FlexItem isBlock className="lamplighter-item__title">
					{ title ?? palette.title }
				</FlexItem>
				{ end }
			</HStack>
		</Item>
	);
}

/**
 * The colors to switch to: a row that opens a popover, as core's color
 * controls do, with core's menu inside (arrow keys, radio items).
 *
 * @param {Object}               props
 * @param {Object[]}             props.options  Palettes to choose from.
 * @param {Object}               props.value    The chosen palette.
 * @param {(id: string) => void} props.onChange Called with a palette's id.
 */
function PaletteDropdown( { options, value, onChange } ) {
	return (
		<Dropdown
			className="lamplighter-dropdown"
			popoverProps={ {
				placement: 'left-start',
				offset: 36,
				shift: true,
			} }
			renderToggle={ ( { isOpen, onToggle } ) => (
				<ItemGroup isBordered isSeparated>
					<PaletteItem
						palette={ value }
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
					<MenuGroup>
						{ options.map( ( palette ) => (
							<MenuItem
								key={ palette.id }
								role="menuitemradio"
								isSelected={ palette.id === value.id }
								icon={ palette.id === value.id ? check : null }
								onClick={ () => {
									onChange( palette.id );
									onClose();
								} }
							>
								<HStack justify="flex-start">
									<Swatches colors={ palette.colors } />
									<span className="lamplighter-item__title">
										{ palette.title }
									</span>
								</HStack>
							</MenuItem>
						) ) }
					</MenuGroup>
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

export default function Edit( { attributes, setAttributes } ) {
	const { alternateLabel, display, icon, label, labelPosition, style } =
		attributes;
	const [ preview, setPreview ] = useState( false );
	const [ canvas, setCanvas ] = useState();

	// The palettes come from PHP through the editor settings (core/editor,
	// since the block editor store only keeps the settings it knows).
	// The palette to switch to and the follow setting are site-wide (a site
	// setting, as the Site Title block edits the title), so every toggle
	// agrees. Saved with the editor's Save button; administrators only.
	const { all, canEditStyles, canManage, options } = useSelect(
		( select ) => {
			const core = select( 'core' );
			const stylesId = core.__experimentalGetCurrentGlobalStylesId?.();
			const editorSettings =
				select( 'core/editor' )?.getEditorSettings?.() ?? {};
			const manage = !! core.canUser( 'update', {
				kind: 'root',
				name: 'site',
			} );
			return {
				all: editorSettings.lamplighter ?? [],
				canManage: manage,
				options: {
					alternate: '',
					system: true,
					...editorSettings.lamplighterOptions,
					...( manage &&
						core.getEditedEntityRecord( 'root', 'site' )
							?.lamplighter ),
				},
				canEditStyles:
					!! stylesId &&
					!! core.canUser( 'update', {
						kind: 'root',
						name: 'globalStyles',
						id: stylesId,
					} ),
			};
		},
		[]
	);
	const { editEntityRecord } = useDispatch( 'core' );
	const setOptions = ( changes ) =>
		editEntityRecord( 'root', 'site', undefined, {
			lamplighter: { ...options, ...changes },
		} );
	const { alternate: alternatePalette, system: followSystem } = options;

	const current = all.find( ( palette ) => palette.id === 'current' );
	const sameAsCurrent = ( palette ) =>
		palette.id !== 'current' &&
		palette.colors.join() === current?.colors.join();
	// The theme's own colors are no alternate while they're the site's colors.
	const choices = all.filter(
		( palette ) =>
			palette.id !== 'current' &&
			( palette.id !== 'default' || ! sameAsCurrent( palette ) )
	);
	const automatic = current && getAutomatic( choices, current );
	const alternateItem =
		choices.find( ( palette ) => palette.id === alternatePalette ) ??
		automatic;

	// Preview: the alternate palette's CSS in the editor canvas, scoped to an
	// attribute on its root, while the toggle is on.
	useEffect( () => {
		if ( ! preview || ! canvas || ! alternateItem ) {
			return;
		}
		const root = canvas.documentElement;
		const styleTag = canvas.createElement( 'style' );
		styleTag.id = 'lamplighter-preview';
		styleTag.textContent = alternateItem.css;
		canvas.head.appendChild( styleTag );
		root.setAttribute( 'data-lamplighter-preview', '' );
		return () => {
			styleTag.remove();
			root.removeAttribute( 'data-lamplighter-preview' );
		};
	}, [ preview, canvas, alternateItem ] );

	const isDark =
		!! alternateItem &&
		alternateItem.luminance > current.luminance !== preview;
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

	if ( ! current || ! choices.length ) {
		return (
			<div { ...blockProps }>
				<Placeholder
					icon="lightbulb"
					label={ __( 'Dark Mode Toggle', 'lamplighter' ) }
					instructions={ __(
						'This block needs a block theme with at least two color palettes, such as a light and a dark style variation.',
						'lamplighter'
					) }
				/>
			</div>
		);
	}

	const currentName =
		all.find( sameAsCurrent )?.title ?? __( 'Custom', 'lamplighter' );
	const inSiteEditor = window.location.pathname.endsWith( 'site-editor.php' );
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
	// As Media & Text's media position: the pressed button shows where the
	// text is (with Display set to icon and text). Before and after follow
	// the reading direction, so the icons swap in right-to-left languages. In
	// the icons the square stands for our icon and the lines for the text.
	const positions = [
		{
			value: 'before',
			icon: isRTL() ? textAfter : textBefore,
			title: __( 'Text before the icon', 'lamplighter' ),
		},
		{
			value: 'after',
			icon: isRTL() ? textBefore : textAfter,
			title: __( 'Text after the icon', 'lamplighter' ),
		},
	];

	// Display: icon only, text only, or both. The first time there's text it
	// says what clicking does: “Dark mode” on the light colors (the second
	// text, for Text only, “Light mode”), the other way round for dark sites.
	const toDark = alternateItem.luminance < current.luminance;
	const dark = __( 'Dark mode', 'lamplighter' );
	const light = __( 'Light mode', 'lamplighter' );
	const setDisplay = ( value ) => {
		const changes = { display: value };
		if ( value !== 'icon' && ! label.trim() ) {
			changes.label = toDark ? dark : light;
		}
		if ( value === 'text' && ! alternateLabel.trim() ) {
			changes.alternateLabel = toDark ? light : dark;
		}
		setAttributes( changes );
	};
	const displays = [
		{
			value: 'icon',
			icon: displayIcon,
			title: __( 'Icon only', 'lamplighter' ),
		},
		{
			value: 'text',
			icon: displayText,
			title: __( 'Text only', 'lamplighter' ),
		},
		{
			value: 'both',
			icon: displayBoth,
			title: __( 'Icon and text', 'lamplighter' ),
		},
	];

	const iconSets = [
		{
			value: 'sun-moon',
			icon: iconSunMoon,
			title: __( 'Sun and moon', 'lamplighter' ),
		},
		{
			value: 'lamp',
			icon: iconLamp,
			title: __( 'Lamp', 'lamplighter' ),
		},
		{
			value: 'contrast',
			icon: iconContrast,
			title: __( 'Contrast', 'lamplighter' ),
		},
	];

	return (
		<>
			{ /* The text label's position is a block setting, as in the Search
			block; Preview is a view state in a group of its own, like the
			Custom HTML block's. */ }
			<BlockControls group="block">
				<ToolbarGroup>
					<ToolbarDropdownMenu
						icon={
							displays.find( ( d ) => d.value === display )?.icon
						}
						label={ __( 'Display', 'lamplighter' ) }
						controls={ displays.map( ( option ) => ( {
							title: option.title,
							icon: option.icon,
							role: 'menuitemradio',
							isActive: display === option.value,
							onClick: () => setDisplay( option.value ),
						} ) ) }
					/>
				</ToolbarGroup>
			</BlockControls>
			{ /* The icon set, beside Display. Core puts everything in one
			BlockControls group in a single toolbar group, so this goes in the
			default slot (right after “block”), which keeps its own group and
			so a line between them. There's no icon to choose with Text only. */ }
			{ display !== 'text' && (
				<BlockControls>
					<ToolbarGroup>
						<ToolbarDropdownMenu
							icon={
								iconSets.find( ( set ) => set.value === icon )
									?.icon ?? iconSunMoon
							}
							label={ __( 'Icon', 'lamplighter' ) }
							controls={ iconSets.map( ( option ) => ( {
								title: option.title,
								icon: option.icon,
								role: 'menuitemradio',
								isActive: icon === option.value,
								onClick: () =>
									setAttributes( { icon: option.value } ),
							} ) ) }
						/>
					</ToolbarGroup>
				</BlockControls>
			) }
			{ /* A group of its own, so the toolbar draws a separator; left out
			entirely otherwise, or the empty group leaves a double line. */ }
			{ display === 'both' && (
				<BlockControls group="inline">
					<ToolbarGroup>
						{ positions.map( ( position ) => (
							<ToolbarButton
								key={ position.value }
								icon={ position.icon }
								label={ position.title }
								isPressed={ labelPosition === position.value }
								onClick={ () =>
									setAttributes( {
										labelPosition: position.value,
									} )
								}
							/>
						) ) }
					</ToolbarGroup>
				</BlockControls>
			) }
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
			{ /* Site settings, so only for administrators, as core's site
			blocks; others get the block's own controls in the toolbar. */ }
			{ canManage && (
				<InspectorControls>
					<PanelBody title={ __( 'Settings', 'lamplighter' ) }>
						<VStack spacing={ 4 }>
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
												href="site-editor.php?p=%2Fstyles&section=%2Fcolors"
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
								{ choices.length > 1 ? (
									<PaletteDropdown
										options={ choices }
										value={ alternateItem }
										onChange={ ( id ) =>
											setOptions( { alternate: id } )
										}
									/>
								) : (
									<ItemGroup isBordered isSeparated>
										<PaletteItem
											palette={ alternateItem }
										/>
									</ItemGroup>
								) }
							</fieldset>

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
						</VStack>
					</PanelBody>
				</InspectorControls>
			) }
			<div { ...blockProps }>
				<span
					className={ [
						'wp-block-lamplighter-dark-mode-toggle__button',
						// The Button style: the theme's button element styles.
						attributes.className?.includes( 'is-style-button' ) &&
							'wp-element-button',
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
							className={
								'wp-block-lamplighter-dark-mode-toggle__icon' +
								( icon === 'sun-moon' ? '' : ' is-' + icon )
							}
							aria-hidden="true"
						/>
					) }
					{ ( display === 'text' ||
						( display === 'both' && labelPosition === 'after' ) ) &&
						labelText }
				</span>
			</div>
		</>
	);
}
