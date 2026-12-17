<?php
/**
 * The front end: the CSS that switches the colors, the theme-color tags and
 * the pre-paint script.
 *
 * @package Lamplighter
 */

defined( 'ABSPATH' ) || exit;

/**
 * Returns a state's color rules, scoped to a selector for <html>.
 *
 * @param array  $state State.
 * @param string $scope Selector for <html>.
 * @return string
 */
function lamplighter_get_css( $state, $scope ) {
	$dark = null !== $state['luminance'] && $state['luminance'] < 0.2;
	$out  = $scope . '{color-scheme:' . ( $dark ? 'dark' : 'light' ) . '}';
	if ( ! $state['data'] ) {
		return $out;
	}
	$css = ( new WP_Theme_JSON( $state['data'], 'theme' ) )->get_stylesheet( array( 'variables', 'styles' ), array( 'theme' ) );
	preg_match_all( '/([^{}]+)\{([^{}]*)\}/', $css, $rules, PREG_SET_ORDER );
	foreach ( $rules as $rule ) {
		if ( preg_match( '/(^|;)\s*(--|color|background|border|outline|fill|stroke|min-height)/', $rule[2] ) ) {
			preg_match_all( '/(?:[^,()]+|(\((?:[^()]++|(?1))*\)))+/', $rule[1], $selectors );
			foreach ( $selectors[0] as $i => $selector ) {
				$selector           = trim( $selector );
				$selectors[0][ $i ] = preg_match( '/^(:root|html)(?![\w-])/', $selector ) ? preg_replace( '/^(:root|html)/', $scope, $selector ) : "$scope $selector";
			}
			$out .= implode( ',', $selectors[0] ) . '{' . trim( $rule[2] ) . '}';
		}
	}
	return $out;
}

/**
 * Adds the CSS and pre-paint script; the block renders before wp_head.
 *
 * @return string The default state ('light' or 'dark'), or '' if the toggle
 *                can't work on this page.
 */
function lamplighter_enqueue() {
	static $done = '';
	$config      = $done || did_action( 'wp_head' ) ? null : lamplighter_get_config();
	if ( ! $config ) {
		return $done;
	}
	$done  = $config['default']['scheme'];
	$other = $config['alternate']['scheme'];
	// The toggle (and its menu item in a Navigation block) shows once the head
	// script has set the attribute, so it's hidden where scripts don't run.
	$scope     = ":root[data-lamplighter=\"$other\"]";
	$alternate = lamplighter_get_css( $config['alternate'], $scope );
	$css       = ':root:not([data-lamplighter]) :is(.wp-block-lamplighter-dark-mode-toggle,.wp-block-navigation-item:has(>.wp-block-lamplighter-dark-mode-toggle)){display:none}' . lamplighter_get_css( $config['default'], ":root:not([data-lamplighter=\"$other\"])" ) . $alternate;
	if ( $config['system'] ) {
		// The same rules for the system setting, until the head script has
		// set the attribute: the alternate's CSS with another scope, rather
		// than generated a second time.
		$css .= "@media (prefers-color-scheme:$other){" . str_replace( $scope, ':root:not([data-lamplighter])', $alternate ) . '}';
	}
	wp_register_style( 'lamplighter', false, array(), '1' );
	wp_add_inline_style( 'lamplighter', $css );
	wp_enqueue_style( 'lamplighter' );
	// The browser's own interface (the address bar, on phones) takes the
	// palette's background through theme-color; the head script keeps it in
	// step with the choice. Printed before anything else in <head>, so it
	// wins over a theme-color tag from the theme.
	$colors = array(
		$done  => $config['default']['hex'],
		$other => $config['alternate']['hex'],
	);
	lamplighter_head_data(
		array(
			'default' => $done,
			'system'  => $config['system'],
			'colors'  => in_array( null, $colors, true ) ? null : $colors,
		)
	);
	add_action( 'wp_head', 'lamplighter_print_head', 1 );
	return $done;
}

/**
 * Keeps what the head needs between the block's render and wp_head: the
 * default state, whether to follow the system, and the two backgrounds.
 *
 * @param array|null $data Data to keep, or null to read it.
 * @return array|null
 */
function lamplighter_head_data( $data = null ) {
	static $stored = null;
	if ( null !== $data ) {
		$stored = $data;
	}
	return $stored;
}

/**
 * Prints the theme-color tags and the pre-paint script, first in <head>.
 */
function lamplighter_print_head() {
	$data = lamplighter_head_data();
	if ( ! $data ) {
		return;
	}
	if ( $data['colors'] && $data['system'] ) {
		foreach ( $data['colors'] as $scheme => $color ) {
			printf( '<meta name="theme-color" content="%s" media="(prefers-color-scheme: %s)">' . "\n", esc_attr( $color ), esc_attr( $scheme ) );
		}
	} elseif ( $data['colors'] ) {
		printf( '<meta name="theme-color" content="%s">' . "\n", esc_attr( $data['colors'][ $data['default'] ] ) );
	}
	wp_print_inline_script_tag(
		// phpcs:ignore WordPress.WP.AlternativeFunctions
		rtrim( file_get_contents( __DIR__ . '/../assets/head.min.js' ), ";\n" ) . '(' . wp_json_encode( $data ) . ');',
		array(
			'id'               => 'lamplighter-js',
			'data-cfasync'     => 'false',
			'nowprocket'       => true,
			'data-no-optimize' => '1',
		)
	);
}
