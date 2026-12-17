/**
 * The Settings panel in the block's sidebar: what the toggle shows (icon,
 * text or both) and which icon set. Per block, for everyone who can edit it.
 */
import { __ } from '@wordpress/i18n';
import { InspectorControls } from '@wordpress/block-editor';
// Experimental, as in palettes-panel.js: core's own sidebar components.
/* eslint-disable @wordpress/no-unsafe-wp-apis */
import {
	PanelBody,
	SelectControl,
	__experimentalToggleGroupControl as ToggleGroupControl,
	__experimentalToggleGroupControlOptionIcon as ToggleGroupControlOptionIcon,
	__experimentalVStack as VStack,
} from '@wordpress/components';
/* eslint-enable @wordpress/no-unsafe-wp-apis */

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
 * The Settings panel.
 *
 * @param {Object}                    props
 * @param {Object}                    props.attributes    The block's attributes.
 * @param {(changes: Object) => void} props.setAttributes Changes them.
 * @param {Object[]}                  props.iconSets      Icon sets from the editor settings.
 * @param {Object|undefined}          props.iconSet       The set the toggle shows.
 * @param {boolean}                   props.toDark        Whether the toggle switches to the dark palette.
 */
export default function SettingsPanel( {
	attributes,
	setAttributes,
	iconSets,
	iconSet,
	toDark,
} ) {
	const { alternateLabel, display, label, labelPosition } = attributes;
	// Display, one select as the Search block's button position: icon only,
	// text only, or text before or after the icon (stored as display “both”
	// plus labelPosition; before and after follow the reading direction, as
	// the markup does). The first time there's
	// text it says what clicking does: “Dark mode” on the light colors (the
	// second text, for Text only, “Light mode”), the other way round for dark
	// sites.
	const dark =
		/* translators: The toggle's text for visitors when none has been typed. It says what pressing the toggle switches to. */
		__( 'Dark mode', 'lamplighter' );
	const light =
		/* translators: The toggle's text for visitors when none has been typed. It says what pressing the toggle switches to. */
		__( 'Light mode', 'lamplighter' );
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

	return (
		<InspectorControls group="content">
			<PanelBody title={ __( 'Settings', 'lamplighter' ) }>
				<VStack spacing={ 4 } className="lamplighter-stack">
					<SelectControl
						__next40pxDefaultSize
						__nextHasNoMarginBottom
						label={
							/* translators: Setting for what the toggle shows: an icon, text, or both. */
							__( 'Display', 'lamplighter' )
						}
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
								label={
									/* translators: Setting for which icons the toggle uses. */
									__( 'Icon', 'lamplighter' )
								}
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
							label={
								/* translators: Setting for which icons the toggle uses. */
								__( 'Icon', 'lamplighter' )
							}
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
	);
}
