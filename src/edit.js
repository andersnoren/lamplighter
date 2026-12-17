/**
 * The block in the editor: the button as visitors first see it, with the
 * text typed on the canvas and Preview in the toolbar. The sidebar's panels
 * are in settings-panel.js (per block) and palettes-panel.js (site-wide).
 */
import { __ } from '@wordpress/i18n';
import {
	BlockControls,
	RichText,
	useBlockProps,
	// Core's Button block uses these to put colors, border and padding on its
	// inner element.
	// eslint-disable-next-line @wordpress/no-unsafe-wp-apis
	__experimentalUseColorProps as useColorProps,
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
import {
	Button,
	Placeholder,
	ToolbarButton,
	ToolbarGroup,
} from '@wordpress/components';
import { useDispatch, useSelect } from '@wordpress/data';

import blockIcon from './icon';
import { ownPalette, startingPoint } from './own-colors';
import PalettesPanel from './palettes-panel';
import SettingsPanel from './settings-panel';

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
	const colorProps = useColorProps( attributes );
	const borderProps = useBorderProps( attributes );
	const spacingStyle = getSpacingClassesAndStyles( attributes ).style ?? {};
	const buttonStyle = {
		...colorProps.style,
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
					? /* translators: The name of the field for the toggle's text while the palette to switch to is showing. */
						__( 'Text label while switched', 'lamplighter' )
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
	const toDark = ! alternateItem || isDarkAlternate( alternateItem, current );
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
							{
								/* translators: Toolbar button that shows the palette to switch to in the editor, and hides it again. A verb. */
								__( 'Preview', 'lamplighter' )
							}
						</ToolbarButton>
					</ToolbarGroup>
				</BlockControls>
			) }
			<SettingsPanel
				attributes={ attributes }
				setAttributes={ setAttributes }
				iconSets={ iconSets }
				iconSet={ iconSet }
				toDark={ toDark }
			/>
			{ /* Site-wide, so only for administrators, as core's site
			blocks. */ }
			{ canManage && (
				<PalettesPanel
					all={ all }
					current={ current }
					info={ info }
					choices={ choices }
					alternateItem={ alternateItem }
					own={ own }
					ownItem={ ownItem }
					ownInfo={ ownInfo }
					ownStart={ ownStart }
					canEditStyles={ canEditStyles }
					canMakeOwn={ canMakeOwn }
					followSystem={ followSystem }
					onChooseOwn={ chooseOwn }
					onSetOwn={ setOwn }
					onChange={ setOptions }
				/>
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
							colorProps.className,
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
