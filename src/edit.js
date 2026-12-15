/**
 * The block in the editor: the button as visitors first see it, and the
 * sidebar with the site's current colors, the colors to switch to, the
 * system option and the label.
 */
import { __ } from '@wordpress/i18n';
import { InspectorControls, useBlockProps } from '@wordpress/block-editor';
// The experimental components are the ones core's own sidebars use (ToolsPanel
// for block settings, ItemGroup and ZStack for Styles → Colors → Palette), so
// the block looks like the rest of the editor. Recheck them on each release.
/* eslint-disable @wordpress/no-unsafe-wp-apis */
import {
	BaseControl,
	ColorIndicator,
	FlexItem,
	Icon,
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
	__experimentalZStack as ZStack,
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
 * Overlapping color circles, as in Styles → Colors → Palette. Each circle has
 * a white base, so semitransparent colors don't blend into their neighbors.
 *
 * @param {Object}   props
 * @param {string[]} props.colors Colors.
 */
function Swatches( { colors } ) {
	return (
		<ZStack isLayered={ false } offset={ -8 }>
			{ colors.slice( 0, 5 ).map( ( color, index ) => (
				<span key={ index } className="lamplighter-swatch">
					<ColorIndicator colorValue={ color } />
				</span>
			) ) }
		</ZStack>
	);
}

/**
 * A palette as a row in a bordered item group, as core lists them.
 *
 * @param {Object}     props
 * @param {Object}     props.palette Palette.
 * @param {string}     props.title   Title to show.
 * @param {Object}     props.end     What goes at the end of the row.
 * @param {() => void} props.onClick Makes the row a button.
 * @param {boolean}    props.pressed Whether the row is the selected one.
 * @param {string}     props.href    Makes the row a link.
 */
function PaletteItem( { palette, title, end, onClick, pressed, href } ) {
	const props = href
		? { as: 'a', href, target: '_blank', rel: 'noreferrer' }
		: { onClick, 'aria-pressed': onClick ? pressed : undefined };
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

export default function Edit( { attributes, setAttributes } ) {
	const { alternatePalette, followSystem, label, labelPosition } = attributes;
	const blockProps = useBlockProps();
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
	const palettes = all.filter(
		( palette ) => palette.id !== 'default' || ! sameAsCurrent( palette )
	);

	if ( ! current || palettes.length < 2 ) {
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

	const find = ( id ) => palettes.find( ( palette ) => palette.id === id );
	const automatic = getAutomatic( palettes, current );
	const alternateItem = find( alternatePalette ) ?? automatic;
	const currentIsDark = alternateItem.luminance > current.luminance;
	const currentName =
		all.find( sameAsCurrent )?.title ?? __( 'Custom', 'lamplighter' );
	const inSiteEditor = window.location.pathname.endsWith( 'site-editor.php' );

	// Without a choice, the automatic pick shows as selected and follows the
	// site's colors; resetting the panel item goes back to it.
	const isAutomatic = ! find( alternatePalette );
	const choices = palettes.filter( ( palette ) => palette.id !== 'current' );
	const resetAll = () =>
		setAttributes( {
			alternatePalette: '',
			followSystem: true,
			labelPosition: 'none',
		} );

	const labelText = label.trim() && (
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
						hasValue={ () => ! isAutomatic }
						onDeselect={ () =>
							setAttributes( { alternatePalette: '' } )
						}
						isShownByDefault
					>
						<VStack spacing={ 4 }>
							<fieldset className="lamplighter-group">
								<BaseControl.VisualLabel as="legend">
									{ __( 'Current colors', 'lamplighter' ) }
								</BaseControl.VisualLabel>
								<ItemGroup isBordered isSeparated>
									<PaletteItem
										palette={ current }
										title={ currentName }
										href={
											canEditStyles && ! inSiteEditor
												? 'site-editor.php?p=%2Fstyles&section=%2Fcolors'
												: undefined
										}
										end={
											canEditStyles &&
											! inSiteEditor && (
												<>
													<Icon icon={ external } />
													<VisuallyHidden>
														{ __(
															'Change in the Site Editor (opens in a new tab)',
															'lamplighter'
														) }
													</VisuallyHidden>
												</>
											)
										}
									/>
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
								<ItemGroup isBordered isSeparated>
									{ choices.map( ( palette ) => (
										<PaletteItem
											key={ palette.id }
											palette={ palette }
											pressed={
												palette.id === alternateItem.id
											}
											onClick={ () =>
												setAttributes( {
													alternatePalette:
														palette.id,
												} )
											}
											end={
												palette.id ===
													alternateItem.id && (
													<Icon icon={ check } />
												)
											}
										/>
									) ) }
								</ItemGroup>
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
						label={ __( 'Label', 'lamplighter' ) }
						hasValue={ () => labelPosition !== 'none' }
						onDeselect={ () =>
							setAttributes( { labelPosition: 'none' } )
						}
						isShownByDefault
					>
						<VStack spacing={ 3 }>
							<ToggleGroupControl
								label={ __( 'Label', 'lamplighter' ) }
								help={ __(
									'Text before or after the icon, in the reading direction of the site’s language.',
									'lamplighter'
								) }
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
									label={ __( 'Label text', 'lamplighter' ) }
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
					className={
						'wp-block-lamplighter-dark-mode-toggle__button' +
						( currentIsDark ? ' is-dark' : '' )
					}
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
