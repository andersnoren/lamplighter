<?php
/**
 * Plugin Name:       Lamplighter – Dark Mode Toggle for Block Themes
 * Description:       Lets visitors switch between your block theme’s own light and dark color palettes.
 * Version:           1.0.0
 * Requires at least: 6.6
 * Requires PHP:      7.4
 * Author:            Anders Norén
 * Author URI:        https://andersnoren.se
 * License:           GPL-2.0-or-later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       lamplighter
 *
 * @package Lamplighter
 */

defined( 'ABSPATH' ) || exit;

require __DIR__ . '/inc/colors.php';
require __DIR__ . '/inc/palettes.php';
require __DIR__ . '/inc/output.php';
require __DIR__ . '/inc/settings.php';
require __DIR__ . '/inc/editor.php';
require __DIR__ . '/inc/icons.php';

/**
 * Registers the Dark Mode Toggle block.
 */
function lamplighter_register_block() {
	register_block_type( __DIR__ . '/build' );
}

/**
 * Deletes the cached copy of the theme's palettes.
 */
function lamplighter_delete_palette_cache() {
	delete_transient( 'lamplighter_palettes' );
}

/**
 * Lets the toggle sit in a Navigation block's list, as its own list item.
 *
 * @param string[] $blocks Block names the Navigation block wraps in list items.
 * @return string[]
 */
function lamplighter_allow_in_navigation( $blocks ) {
	$blocks[] = 'lamplighter/dark-mode-toggle';
	return $blocks;
}

add_action( 'init', 'lamplighter_register_block' );
add_action( 'init', 'lamplighter_register_setting' );
add_action( 'add_option_lamplighter', 'lamplighter_clear_caches' );
add_action( 'update_option_lamplighter', 'lamplighter_clear_caches' );
// Where core clears its own theme.json caches.
add_action( 'switch_theme', 'lamplighter_delete_palette_cache' );
add_action( 'start_previewing_theme', 'lamplighter_delete_palette_cache' );
add_filter( 'block_editor_settings_all', 'lamplighter_editor_settings' );
add_filter( 'block_core_navigation_listable_blocks', 'lamplighter_allow_in_navigation' );
