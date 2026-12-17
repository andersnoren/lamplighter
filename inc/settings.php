<?php
/**
 * The site-wide settings, and clearing page caches when they change.
 *
 * @package Lamplighter
 */

defined( 'ABSPATH' ) || exit;

/**
 * Registers the site-wide settings, edited in the block's sidebar through the
 * REST API: the palette to switch to ('' for the automatic pick) and whether
 * to follow the visitor's light or dark mode.
 */
function lamplighter_register_setting() {
	register_setting(
		'lamplighter',
		'lamplighter',
		array(
			'type'              => 'object',
			/* translators: The name of the plugin's settings in the editor's save panel, under Site. */
			'label'             => __( 'Dark mode toggle', 'lamplighter' ),
			'default'           => array(
				'alternate' => '',
				'system'    => true,
				'own'       => array(),
			),
			'sanitize_callback' => 'lamplighter_sanitize_options',
			'show_in_rest'      => array(
				'schema' => array(
					'type'                 => 'object',
					'properties'           => array(
						'alternate' => array( 'type' => 'string' ),
						'system'    => array( 'type' => 'boolean' ),
						// The owner's own colors, by theme (stylesheet).
						'own'       => array(
							'type'                 => 'object',
							'additionalProperties' => array(
								'type'                 => 'object',
								'properties'           => array(
									'colors' => array(
										'type' => 'object',
										'additionalProperties' => array( 'type' => 'string' ),
									),
									// The palette it was made from, for Reset colors.
									'from'   => array( 'type' => array( 'string', 'null' ) ),
								),
								'additionalProperties' => false,
							),
						),
					),
					'additionalProperties' => false,
				),
			),
		)
	);
}

/**
 * Cleans the site-wide settings: hex colors only, and slugs and theme names
 * as WordPress writes them.
 *
 * @param mixed $options Settings.
 * @return array
 */
function lamplighter_sanitize_options( $options ) {
	$options = (array) $options;
	$hex     = fn( $color ) => is_string( $color ) && preg_match( '/^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i', $color ) ? strtolower( $color ) : null;
	$own     = array();
	foreach ( (array) ( $options['own'] ?? array() ) as $theme => $colors ) {
		if ( ! preg_match( '/^[\w.-]+$/', $theme ) || ! is_array( $colors ) ) {
			continue;
		}
		$own[ $theme ] = array(
			'colors' => array(),
			'from'   => is_string( $colors['from'] ?? null ) && preg_match( '/^[\w-]+$/', $colors['from'] ) ? $colors['from'] : null,
		);
		foreach ( (array) ( $colors['colors'] ?? array() ) as $slug => $color ) {
			$color = $hex( $color );
			if ( $color && preg_match( '/^[\w-]+$/', $slug ) ) {
				$own[ $theme ]['colors'][ $slug ] = $color;
			}
		}
	}
	return array(
		'alternate' => sanitize_key( $options['alternate'] ?? '' ),
		'system'    => (bool) ( $options['system'] ?? true ),
		'own'       => $own,
	);
}

/**
 * Returns the site-wide settings with their defaults. Read and cleaned once
 * per request; lamplighter_clear_caches() asks for a fresh copy when they
 * change.
 *
 * @param bool $fresh Whether to read them again.
 * @return array
 */
function lamplighter_get_options( $fresh = false ) {
	static $options = null;
	if ( null === $options || $fresh ) {
		$options = lamplighter_sanitize_options( get_option( 'lamplighter', array() ) );
	}
	return $options;
}

/**
 * Clears page caches when the site-wide settings change, since cached pages
 * carry the colors' CSS inline. WordPress has no shared signal for this, so it
 * calls the purge of each common cache plugin and host that is present (the
 * calls The Cache Purger plugin also uses; edge_cache_purge_domain is
 * WordPress.com's). Other hosts can hook in through the
 * lamplighter_clear_caches action.
 */
function lamplighter_clear_caches() {
	// The settings just changed: drop this request's copy of them.
	lamplighter_get_options( true );
	$functions = array( 'wp_cache_clear_cache', 'w3tc_flush_all', 'rocket_clean_domain', 'sg_cachepress_purge_cache', 'wpo_cache_flush', 'pantheon_wp_clear_edge_all', 'WpeCommon::purge_memcached', 'WpeCommon::purge_varnish_cache' );
	foreach ( $functions as $function ) {
		if ( is_callable( $function ) ) {
			call_user_func( $function );
		}
	}
	if ( class_exists( 'autoptimizeCache' ) ) {
		autoptimizeCache::clearall();
	}
	if ( class_exists( '\SpeedyCache\Delete' ) ) {
		\SpeedyCache\Delete::run( array() );
	}
	global $kinsta_cache;
	if ( isset( $kinsta_cache->kinsta_cache_purge ) && method_exists( $kinsta_cache->kinsta_cache_purge, 'purge_complete_caches' ) ) {
		$kinsta_cache->kinsta_cache_purge->purge_complete_caches();
	}
	if ( class_exists( '\WPaaS\Cache' ) ) {
		add_action( 'shutdown', array( '\WPaaS\Cache', 'ban' ), PHP_INT_MAX ); // GoDaddy.
	}
	$actions = array( 'litespeed_purge_all', 'wpfc_clear_all_cache', 'cache_enabler_clear_complete_cache', 'breeze_clear_all_cache', 'wphb_clear_page_cache', 'rt_nginx_helper_purge_all', 'jetpack_boost_clear_page_cache_all', 'epc_purge', 'edge_cache_purge_domain', 'lamplighter_clear_caches' );
	foreach ( $actions as $action ) {
		do_action( $action ); // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.DynamicHooknameFound
	}
}
