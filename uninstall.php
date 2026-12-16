<?php
/**
 * Removes the plugin's setting and its cached copy of the theme's palettes when
 * the plugin is deleted. Visitors' choices live in their own browsers and are
 * left there.
 *
 * @package Lamplighter
 */

defined( 'WP_UNINSTALL_PLUGIN' ) || exit;

delete_option( 'lamplighter' );
delete_transient( 'lamplighter_palettes' );
