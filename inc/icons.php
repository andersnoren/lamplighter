<?php
/**
 * The toggle's icon sets, which themes and plugins can change or add to.
 *
 * @package Lamplighter
 */

defined( 'ABSPATH' ) || exit;

/**
 * Returns the icon sets by id. Each has a label and two SVGs: `light`, shown
 * on the light colors (what pressing does: the moon), and `dark`, shown on
 * the dark colors (the sun). The icons are drawn as masks in the text color,
 * so only their shapes count, not the colors inside them.
 *
 * @return array
 */
function lamplighter_get_icons() {
	static $icons = null;
	if ( null !== $icons ) {
		return $icons;
	}
	// Sun and moon are Anders's (Figma “Lamplighter”, 16px grid, 1px lines);
	// contrast is core's “styles” icon from @wordpress/icons, mirrored for
	// the dark colors and cropped to a 20px box so it's the moon's size.
	$builtin = array(
		'sun-moon' => array(
			'label' => _x( 'Sun and moon', 'icon set', 'lamplighter' ),
			'light' => "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none' stroke='#000' stroke-width='1' stroke-linecap='round' stroke-linejoin='round'><path d='M6.76 1.76C6.44 2.8 6.42 3.9 6.68 4.96C6.95 6.01 7.49 6.97 8.26 7.74C9.03 8.51 9.99 9.05 11.04 9.32C12.1 9.58 13.2 9.56 14.24 9.24C13.94 10.23 13.39 11.13 12.64 11.85C11.89 12.56 10.96 13.07 9.96 13.32C8.95 13.57 7.9 13.56 6.9 13.28C5.9 13 4.99 12.47 4.26 11.74C3.53 11.01 3 10.1 2.72 9.1C2.44 8.1 2.43 7.05 2.68 6.04C2.93 5.04 3.44 4.11 4.16 3.36C4.87 2.61 5.77 2.06 6.76 1.76Z' fill='#000'/></svg>",
			'dark'  => "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none' stroke='#000' stroke-width='1' stroke-linecap='round' stroke-linejoin='round'><path d='M8 2.5V1M8 13.5V15M2.5 8H1M13.5 8H15M4 4 3 3M4 12l-1 1M12 4l1-1M12 12l1 1'/><circle cx='8' cy='8' r='3.5' fill='#000'/></svg>",
		),
		'contrast' => array(
			'label' => _x( 'Contrast', 'icon set', 'lamplighter' ),
			'light' => "<svg xmlns='http://www.w3.org/2000/svg' viewBox='2 2 20 20' fill='none'><path d='M12 4.75C8 4.75 4.75 8 4.75 12S8 19.25 12 19.25z' fill='#000'/><path d='M12 19.25c4 0 7.25-3.25 7.25-7.25S16 4.75 12 4.75 4.75 8 4.75 12 8 19.25 12 19.25z' stroke='#000' stroke-width='1.5' stroke-linejoin='round'/></svg>",
			'dark'  => "<svg xmlns='http://www.w3.org/2000/svg' viewBox='2 2 20 20' fill='none'><path d='M12 4.75c4 0 7.25 3.25 7.25 7.25S16 19.25 12 19.25z' fill='#000'/><path d='M12 19.25c4 0 7.25-3.25 7.25-7.25S16 4.75 12 4.75 4.75 8 4.75 12 8 19.25 12 19.25z' stroke='#000' stroke-width='1.5' stroke-linejoin='round'/></svg>",
		),
	);

	/**
	 * Filters the toggle's icon sets: change or remove the built-in ones
	 * (`sun-moon` and `contrast`), or add your own.
	 *
	 * Each set is keyed by id and has `label`, `light` (an SVG for the light
	 * colors) and `dark` (an SVG for the dark colors). Sets missing any of
	 * them are left out; with none left, the built-in sets are used.
	 *
	 * @param array $icons Icon sets by id.
	 */
	$icons = array_filter(
		(array) apply_filters( 'lamplighter_icons', $builtin ),
		fn( $set ) => is_array( $set ) && is_string( $set['label'] ?? null ) && is_string( $set['light'] ?? null ) && is_string( $set['dark'] ?? null )
	);
	$icons = $icons ? $icons : $builtin;
	return $icons;
}

/**
 * Returns the icon set a toggle shows: the one it was given if it still
 * exists, otherwise `sun-moon`, otherwise the first set.
 *
 * @param string $id Icon set id.
 * @return string
 */
function lamplighter_resolve_icon( $id ) {
	$icons = lamplighter_get_icons();
	if ( isset( $icons[ $id ] ) ) {
		return $id;
	}
	return isset( $icons['sun-moon'] ) ? 'sun-moon' : array_key_first( $icons );
}

/**
 * Returns an SVG as a CSS `url()` value, for use as a mask image.
 *
 * @param string $svg SVG markup.
 * @return string
 */
function lamplighter_icon_url( $svg ) {
	return 'url("data:image/svg+xml,' . rawurlencode( $svg ) . '")';
}

/**
 * Returns an icon set's two icons as CSS variables, which the block's
 * stylesheet uses as masks.
 *
 * @param string $id Icon set id.
 * @return string
 */
function lamplighter_icon_style( $id ) {
	$set = lamplighter_get_icons()[ lamplighter_resolve_icon( $id ) ];
	return '--lamplighter-icon-light:' . lamplighter_icon_url( $set['light'] ) . ';--lamplighter-icon-dark:' . lamplighter_icon_url( $set['dark'] );
}
