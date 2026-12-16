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
// toggle's icon, the lines for its text. Icon only is core's Icon block icon.
const displayIcon = (
	<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
		<path d="M6 9.5H9.5V6H6V9.5ZM11 10C11 10.25 10.91 10.49 10.74 10.67C10.58 10.85 10.35 10.97 10.1 10.99L10 11H5.5L5.4 10.99C5.17 10.97 4.95 10.87 4.79 10.71C4.63 10.54 4.53 10.33 4.5 10.1L4.5 10V5.5C4.5 5.23 4.61 4.98 4.79 4.79C4.98 4.61 5.23 4.5 5.5 4.5H10C10.27 4.5 10.52 4.61 10.71 4.79C10.89 4.98 11 5.23 11 5.5V10ZM18.25 7.75C18.25 7.22 18.04 6.71 17.66 6.34C17.29 5.96 16.78 5.75 16.25 5.75C15.72 5.75 15.21 5.96 14.84 6.34C14.46 6.71 14.25 7.22 14.25 7.75C14.25 8.28 14.46 8.79 14.84 9.16C15.21 9.54 15.72 9.75 16.25 9.75C16.78 9.75 17.29 9.54 17.66 9.16C18.04 8.79 18.25 8.28 18.25 7.75ZM19.75 7.75C19.75 8.21 19.66 8.66 19.48 9.09C19.31 9.51 19.05 9.9 18.72 10.22C18.4 10.55 18.01 10.81 17.59 10.98C17.16 11.16 16.71 11.25 16.25 11.25C15.79 11.25 15.34 11.16 14.91 10.98C14.49 10.81 14.1 10.55 13.78 10.22C13.45 9.9 13.19 9.51 13.02 9.09C12.84 8.66 12.75 8.21 12.75 7.75C12.75 6.82 13.12 5.93 13.78 5.28C14.43 4.62 15.32 4.25 16.25 4.25C17.18 4.25 18.07 4.62 18.72 5.28C19.38 5.93 19.75 6.82 19.75 7.75ZM6.88 13.54C6.97 13.38 7.09 13.25 7.25 13.16C7.4 13.07 7.57 13.03 7.75 13.03C7.93 13.03 8.1 13.07 8.25 13.16C8.41 13.25 8.53 13.38 8.62 13.54L11.15 18.01C11.24 18.16 11.29 18.33 11.28 18.51C11.28 18.68 11.24 18.85 11.15 19C11.06 19.15 10.93 19.28 10.78 19.37C10.63 19.45 10.46 19.5 10.28 19.5H5.22C5.04 19.5 4.87 19.45 4.72 19.37C4.57 19.28 4.44 19.15 4.35 19C4.26 18.85 4.22 18.68 4.22 18.51C4.21 18.33 4.26 18.16 4.35 18.01L6.88 13.54ZM6.07 18H9.43L7.75 15.04L6.07 18ZM14.95 13H17.55C17.72 13 17.9 13.05 18.05 13.13C18.2 13.22 18.33 13.35 18.41 13.5L19.71 15.75C19.8 15.9 19.85 16.07 19.85 16.25C19.85 16.43 19.8 16.6 19.71 16.75L18.41 19L18.34 19.11C18.25 19.23 18.13 19.33 17.99 19.4C17.85 19.46 17.7 19.5 17.55 19.5H14.95C14.8 19.5 14.65 19.46 14.51 19.4C14.37 19.33 14.25 19.23 14.16 19.11L14.09 19L12.79 16.75C12.7 16.6 12.65 16.43 12.65 16.25C12.65 16.07 12.7 15.9 12.79 15.75L14.09 13.5C14.17 13.35 14.3 13.22 14.45 13.13C14.6 13.05 14.78 13 14.95 13ZM14.23 16.25L15.24 18H17.26L18.27 16.25L17.26 14.5H15.24L14.23 16.25H14.23Z" />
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
