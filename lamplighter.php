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

require __DIR__ . '/inc/palettes.php';
require __DIR__ . '/inc/icons.php';

add_action( 'init', fn() => register_block_type( __DIR__ . '/build' ) );
add_action( 'init', 'lamplighter_register_setting' );
add_action( 'add_option_lamplighter', 'lamplighter_clear_caches' );
add_action( 'update_option_lamplighter', 'lamplighter_clear_caches' );
// Where core clears its own theme.json caches.
add_action( 'switch_theme', fn() => delete_transient( 'lamplighter_palettes' ) );
add_action( 'start_previewing_theme', fn() => delete_transient( 'lamplighter_palettes' ) );
add_filter( 'block_editor_settings_all', 'lamplighter_editor_settings' );
add_action( 'admin_notices', 'lamplighter_theme_notice' );

add_filter( 'block_core_navigation_listable_blocks', fn( $blocks ) => array_merge( $blocks, array( 'lamplighter/dark-mode-toggle' ) ) );
