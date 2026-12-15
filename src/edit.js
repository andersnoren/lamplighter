/**
 * The block in the editor: the button as visitors first see it, and the
 * sidebar with the site's current colors, the colors to switch to (with a
 * preview), the system option and the text label.
 */
import { __ } from '@wordpress/i18n';
import {
	InspectorControls,
	useBlockProps,
	// Core's Button block uses these to put border and padding on its inner
	// element.
	// eslint-disable-next-line @wordpress/no-unsafe-wp-apis
	__experimentalUseBorderProps as useBorderProps,
	// eslint-disable-next-line @wordpress/no-unsafe-wp-apis
	__experimentalGetSpacingClassesAndStyles as getSpacingClassesAndStyles,
} from '@wordpress/block-editor';
import { useCallback, useEffect, useState } from '@wordpress/element';
// The experimental components are the ones core's own sidebars use (ToolsPanel
// for block settings, ItemGroup for the rows in Styles → Colors), so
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
	Placeholder,
	TextControl,
	ToggleControl,
	VisuallyHidden,
	__experimentalHStack as HStack,
	__experimentalItem as Item,
	__experimentalItemGroup as ItemGroup,
	__experimentalText as Text,
	__experimentalToggleGroupControl as ToggleGroupControl,
	__experimentalToggleGroupControlOption as ToggleGroupControlOption,
	__experimentalToolsPanel as ToolsPanel,
	__experimentalToolsPanelItem as ToolsPanelItem,
	__experimentalVStack as VStack,
} from '@wordpress/components';
/* eslint-enable @wordpress/no-unsafe-wp-apis */
import { useSelect } from '@wordpress/data';
import { check, external } from '@wordpress/icons';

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
 * @param {Object}   props
 * @param {string[]} props.colors Colors.
 * @param {boolean}  props.fill   Whether the stripes take the row's width.
 */
function Swatches( { colors, fill } ) {
	return (
		<span
			className={
				'lamplighter-swatches' +
				( fill ? ' lamplighter-swatches--fill' : '' )
			}
			aria-hidden="true"
		>
			{ colors.slice( 0, 4 ).map( ( color, index ) => (
				<span key={ index } style={ { background: color } } />
			) ) }
		</span>
	);
}

/**
 * A palette as a row in a bordered item group, as core lists them.
 *
 * @param {Object}  props
 * @param {Object}  props.palette Palette.
 * @param {string}  props.title   Title to show instead of the palette's.
 * @param {Object}  props.end     What goes at the end of the row.
 * @param {boolean} props.fill    Stripes across the row, name for screen readers only.
 */
function PaletteItem( { palette, title, end, fill, ...props } ) {
	const name = title ?? palette.title;
	return (
		<Item { ...props } className="lamplighter-item">
			<HStack justify="flex-start">
				<Swatches colors={ palette.colors } fill={ fill } />
				{ fill ? (
					<VisuallyHidden>{ name }</VisuallyHidden>
				) : (
					<FlexItem isBlock className="lamplighter-item__title">
						{ name }
					</FlexItem>
				) }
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
					aria-label={ __( 'Colors to switch to', 'lamplighter' ) }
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
	const { alternatePalette, followSystem, label, labelPosition, style } =
		attributes;
	const [ preview, setPreview ] = useState( false );
	const [ canvas, setCanvas ] = useState();

	// The palettes come from PHP through the editor settings (core/editor,
	// since the block editor store only keeps the settings it knows).
	const { all, canEditStyles } = useSelect( ( select ) => {
		const core = select( 'core' );
		const stylesId = core.__experimentalGetCurrentGlobalStylesId?.();
		return {
			all:
				select( 'core/editor' )?.getEditorSettings?.().lamplighter ??
				[],
			canEditStyles:
				!! stylesId &&
				!! core.canUser( 'update', {
					kind: 'root',
					name: 'globalStyles',
					id: stylesId,
				} ),
		};
	}, [] );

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
	const resetAll = () =>
		setAttributes( {
			alternatePalette: '',
			followSystem: true,
			labelPosition: 'none',
		} );
	const labelText = labelPosition !== 'none' && label.trim() && (
		<span className="wp-block-lamplighter-dark-mode-toggle__label">
			{ label }
		</span>
	);

	return (
		<>
			<InspectorControls>
				<ToolsPanel
					label={ __( 'Settings', 'lamplighter' ) }
					resetAll={ resetAll }
				>
					<ToolsPanelItem
						label={ __( 'Colors', 'lamplighter' ) }
						hasValue={ () => !! alternatePalette }
						onDeselect={ () =>
							setAttributes( { alternatePalette: '' } )
						}
						isShownByDefault
					>
						<VStack spacing={ 4 }>
							<fieldset className="lamplighter-group">
								<BaseControl.VisualLabel as="legend">
									{ __( 'Default colors', 'lamplighter' ) }
								</BaseControl.VisualLabel>
								<ItemGroup isBordered isSeparated>
									{ canEditStyles && ! inSiteEditor ? (
										<PaletteItem
											as="a"
											href="site-editor.php?p=%2Fstyles&section=%2Fcolors"
											target="_blank"
											rel="noreferrer"
											palette={ current }
											title={ currentName }
											fill
											end={
												<>
													<Icon icon={ external } />
													<VisuallyHidden>
														{ __(
															'Change in the Site Editor (opens in a new tab)',
															'lamplighter'
														) }
													</VisuallyHidden>
												</>
											}
										/>
									) : (
										<PaletteItem
											palette={ current }
											title={ currentName }
											fill
										/>
									) }
								</ItemGroup>
								{ canEditStyles && inSiteEditor && (
									<Text variant="muted" as="p">
										{ __(
											'Change them under Styles → Colors.',
											'lamplighter'
										) }
									</Text>
								) }
							</fieldset>
							<fieldset className="lamplighter-group">
								<BaseControl.VisualLabel as="legend">
									{ __(
										'Colors to switch to',
										'lamplighter'
									) }
								</BaseControl.VisualLabel>
								<VStack spacing={ 3 }>
									{ choices.length > 1 ? (
										<PaletteDropdown
											options={ choices }
											value={ alternateItem }
											onChange={ ( id ) =>
												setAttributes( {
													alternatePalette: id,
												} )
											}
										/>
									) : (
										<ItemGroup isBordered isSeparated>
											<PaletteItem
												palette={ alternateItem }
											/>
										</ItemGroup>
									) }
									<ToggleControl
										label={ __(
											'Preview in the editor',
											'lamplighter'
										) }
										checked={ preview }
										onChange={ setPreview }
										__nextHasNoMarginBottom
									/>
								</VStack>
							</fieldset>
						</VStack>
					</ToolsPanelItem>
					<ToolsPanelItem
						label={ __( 'Follow system setting', 'lamplighter' ) }
						hasValue={ () => ! followSystem }
						onDeselect={ () =>
							setAttributes( { followSystem: true } )
						}
						isShownByDefault
					>
						<ToggleControl
							label={ __(
								'Follow the visitor’s system setting',
								'lamplighter'
							) }
							help={ __(
								'Matches the visitor’s device until they use the toggle.',
								'lamplighter'
							) }
							checked={ followSystem }
							onChange={ ( value ) =>
								setAttributes( { followSystem: value } )
							}
							__nextHasNoMarginBottom
						/>
					</ToolsPanelItem>
					<ToolsPanelItem
						label={ __( 'Text label', 'lamplighter' ) }
						hasValue={ () => labelPosition !== 'none' }
						onDeselect={ () =>
							setAttributes( { labelPosition: 'none' } )
						}
						isShownByDefault
					>
						<VStack spacing={ 3 }>
							<ToggleGroupControl
								label={ __( 'Text label', 'lamplighter' ) }
								value={ labelPosition }
								onChange={ ( value ) =>
									setAttributes( {
										labelPosition: value,
										// A starting text for the first time.
										label:
											value !== 'none' && ! label.trim()
												? __(
														'Dark mode',
														'lamplighter'
													)
												: label,
									} )
								}
								isBlock
								__next40pxDefaultSize
								__nextHasNoMarginBottom
							>
								<ToggleGroupControlOption
									value="none"
									label={ __( 'None', 'lamplighter' ) }
								/>
								<ToggleGroupControlOption
									value="before"
									label={ __( 'Before', 'lamplighter' ) }
								/>
								<ToggleGroupControlOption
									value="after"
									label={ __( 'After', 'lamplighter' ) }
								/>
							</ToggleGroupControl>
							{ labelPosition !== 'none' && (
								<TextControl
									label={ __( 'Text', 'lamplighter' ) }
									value={ label }
									onChange={ ( value ) =>
										setAttributes( { label: value } )
									}
									__next40pxDefaultSize
									__nextHasNoMarginBottom
								/>
							) }
						</VStack>
					</ToolsPanelItem>
				</ToolsPanel>
			</InspectorControls>
			<div { ...blockProps }>
				<span
					className={ [
						'wp-block-lamplighter-dark-mode-toggle__button',
						borderProps.className,
						isDark && 'is-dark',
					]
						.filter( Boolean )
						.join( ' ' ) }
					style={ buttonStyle }
				>
					{ labelPosition === 'before' && labelText }
					<span
						className="wp-block-lamplighter-dark-mode-toggle__icon"
						aria-hidden="true"
					/>
					{ labelPosition === 'after' && labelText }
				</span>
			</div>
		</>
	);
}
