<?php
/**
 * What the block editor gets from PHP: the palettes with their preview CSS,
 * the site's colors and the icon sets.
 *
 * @package Lamplighter
 */

defined( 'ABSPATH' ) || exit;

/**
 * Gives the editor the palettes, with the CSS for the preview.
 *
 * @param array $settings Editor settings.
 * @return array
 */
function lamplighter_editor_settings( $settings ) {
	$current = lamplighter_get_state( 'current' );
	$applied = $current && lamplighter_variation_applied( $current );
	foreach ( array( 'current' => array( 'title' => __( 'Current site colors', 'lamplighter' ) ) ) + lamplighter_get_palettes() as $id => $palette ) {
		$state                     = lamplighter_get_state( $id );
		$settings['lamplighter'][] = array(
			'id'        => $id,
			'title'     => $palette['title'],
			'colors'    => array_slice( array_column( $palette['data']['settings']['color']['palette'] ?? wp_get_global_settings( array( 'color', 'palette', 'theme' ) ), 'color' ), 0, 4 ),
			'luminance' => $state['luminance'],
			// The automatic pick in the editor is the lowest score.
			'score'     => 'current' === $id || ! $current ? null : lamplighter_score( $id, $state, $current, $applied ),
			// Palettes with the site's colors now are left out of the choices.
			'same'      => 'current' !== $id && lamplighter_is_current( $state, $current ),
			// For the preview in the editor.
			'css'       => lamplighter_get_css( $state, ':root[data-lamplighter-preview]' ),
			// All its colors by slug, to start a custom palette from.
			'palette'   => $state['colors'] ?? array(),
			// What its styles use, for a custom palette copied from it.
			'roles'     => 'current' === $id ? null : lamplighter_color_roles( $palette['data']['styles'] ?? array() ),
		);
	}
	// For the custom palette: the site's palette by origin, which colors the
	// background, text, links, headings and buttons use, and which are fixed.
	$lists = (array) wp_get_global_settings( array( 'color', 'palette' ) );

	$settings['lamplighterColors'] = array(
		'stylesheet' => get_stylesheet(),
		'blockTheme' => wp_is_block_theme(),
		'theme'      => array_values( (array) ( $lists['theme'] ?? array() ) ),
		'custom'     => array_values( (array) ( $lists['custom'] ?? array() ) ),
		'fixed'      => lamplighter_fixed_colors(),
	) + lamplighter_color_roles();
	// For users who can't read the site settings through the REST API.
	$settings['lamplighterOptions'] = lamplighter_get_options();
	// The icon sets, as the CSS the front end uses.
	foreach ( lamplighter_get_icons() as $id => $set ) {
		$settings['lamplighterIcons'][] = array(
			'id'    => $id,
			'label' => $set['label'],
			'light' => lamplighter_icon_url( $set['light'] ),
			'dark'  => lamplighter_icon_url( $set['dark'] ),
		);
	}
	return $settings;
}
