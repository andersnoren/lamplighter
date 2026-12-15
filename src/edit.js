/**
 * The block in the editor: the button as visitors first see it, and the
 * sidebar with the two palettes, the system option and the label.
 */
import { __, sprintf } from '@wordpress/i18n';
import { InspectorControls, useBlockProps } from '@wordpress/block-editor';
import {
	Button,
	ColorIndicator,
	Notice,
	PanelBody,
	Placeholder,
	TextControl,
	ToggleControl,
} from '@wordpress/components';
import { useSelect } from '@wordpress/data';

// Below this difference in background luminance, a switch is hard to notice.
const MIN_DIFFERENCE = 0.25;

/**
 * The alternate the front end will use when none is chosen: the theme's
 * default if it's on the other side of light and dark, else the palette that
 * differs most. Mirrors lamplighter_get_config().
 *
 * @param {Object[]} palettes    Palettes from the editor settings.
 * @param {Object}   defaultItem The default palette.
 * @return {Object|undefined} The palette.
 */
function getAutomatic( palettes, defaultItem ) {
	let best;
	let bestDiff = -1;
	palettes
		.filter( ( palette ) => palette.id !== 'current' )
		.forEach( ( palette ) => {
			let diff = Math.abs( palette.luminance - defaultItem.luminance );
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

function Swatches( { colors } ) {
	return (
		<span className="lamplighter-palette__swatches" aria-hidden="true">
			{ colors.map( ( color, index ) => (
				<ColorIndicator key={ index } colorValue={ color } />
			) ) }
		</span>
	);
}

function PalettePicker( { legend, options, value, onChange } ) {
	return (
		<fieldset className="lamplighter-picker">
			<legend className="lamplighter-picker__legend">{ legend }</legend>
			{ options.map( ( option ) => (
				<Button
					key={ option.id }
					className="lamplighter-palette"
					isPressed={ value === option.id }
					onClick={ () => onChange( option.id ) }
					__next40pxDefaultSize
				>
					<Swatches colors={ option.colors } />
					<span className="lamplighter-palette__title">
						{ option.title }
					</span>
				</Button>
			) ) }
		</fieldset>
	);
}

export default function Edit( { attributes, setAttributes } ) {
	const { defaultPalette, alternatePalette, followSystem, label } =
		attributes;
	const blockProps = useBlockProps();
	// The palettes come from PHP through the editor settings (core/editor,
	// since the block editor store only keeps the settings it knows).
	const palettes = useSelect( ( select ) => {
		const all =
			select( 'core/editor' )?.getEditorSettings?.().lamplighter ?? [];
		const current = all.find( ( palette ) => palette.id === 'current' );
		// Hide the theme's own colors while they're also the site's colors.
		return all.filter(
			( palette ) =>
				palette.id !== 'default' ||
				palette.colors.join() !== current?.colors.join()
		);
	}, [] );

	if ( palettes.length < 2 ) {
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
	const defaultItem = find( defaultPalette ) ?? find( 'current' );
	const automatic = getAutomatic( palettes, defaultItem );
	const alternateItem = find( alternatePalette ) ?? automatic;
	const defaultIsDark = alternateItem.luminance > defaultItem.luminance;
	const difference = Math.abs(
		alternateItem.luminance - defaultItem.luminance
	);

	const alternateOptions = [
		{
			...automatic,
			id: '',
			title: sprintf(
				/* translators: %s: Name of a color palette. */
				__( 'Automatic (%s)', 'lamplighter' ),
				automatic.title
			),
		},
		...palettes.filter( ( palette ) => palette.id !== 'current' ),
	];

	return (
		<>
			<InspectorControls>
				<PanelBody title={ __( 'Colors', 'lamplighter' ) }>
					{ difference < MIN_DIFFERENCE && (
						<Notice
							status="warning"
							isDismissible={ false }
							className="lamplighter-notice"
						>
							{ __(
								'These two palettes are close in lightness, so visitors may hardly notice the switch. Choose one with a light background and one with a dark background.',
								'lamplighter'
							) }
						</Notice>
					) }
					<PalettePicker
						legend={ __( 'Default colors', 'lamplighter' ) }
						options={ palettes }
						value={ defaultItem.id }
						onChange={ ( id ) =>
							setAttributes( { defaultPalette: id } )
						}
					/>
					<PalettePicker
						legend={ __( 'Colors to switch to', 'lamplighter' ) }
						options={ alternateOptions }
						value={
							find( alternatePalette ) ? alternatePalette : ''
						}
						onChange={ ( id ) =>
							setAttributes( { alternatePalette: id } )
						}
					/>
				</PanelBody>
				<PanelBody title={ __( 'Settings', 'lamplighter' ) }>
					<ToggleControl
						label={ __(
							'Follow the visitor’s system setting',
							'lamplighter'
						) }
						help={ __(
							'Shows dark colors to visitors whose device is set to dark mode, until they use the toggle.',
							'lamplighter'
						) }
						checked={ followSystem }
						onChange={ ( value ) =>
							setAttributes( { followSystem: value } )
						}
						__nextHasNoMarginBottom
					/>
					<TextControl
						label={ __( 'Label', 'lamplighter' ) }
						help={ __(
							'Optional text next to the icon. Without it, the button is icon only.',
							'lamplighter'
						) }
						value={ label }
						onChange={ ( value ) =>
							setAttributes( { label: value } )
						}
						__next40pxDefaultSize
						__nextHasNoMarginBottom
					/>
				</PanelBody>
			</InspectorControls>
			<div { ...blockProps }>
				<span
					className={
						'wp-block-lamplighter-dark-mode-toggle__button' +
						( defaultIsDark ? ' is-dark' : '' )
					}
				>
					<span
						className="wp-block-lamplighter-dark-mode-toggle__icon"
						aria-hidden="true"
					/>
					{ label && (
						<span className="wp-block-lamplighter-dark-mode-toggle__label">
							{ label }
						</span>
					) }
				</span>
			</div>
		</>
	);
}
