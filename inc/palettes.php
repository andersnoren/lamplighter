<?php
/**
 * The engine: reads the theme's palettes and adds the CSS and the pre-paint
 * script that switch between two of them. A palette is `current` (the site's
 * colors now, Global Styles included) or a style variation's slug.
 *
 * @package Lamplighter
 */

defined( 'ABSPATH' ) || exit;

/**
 * Keeps the keys named `color` at any depth, as the Site Editor does. Drops
 * duotone, whose variables point to SVG filters only core prints.
 *
 * @param array $data Theme.json data.
 * @return array
 */
function lamplighter_extract_colors( $data ) {
	$out = array();
	foreach ( $data as $key => $value ) {
		if ( 'color' === $key ) {
			$out[ $key ] = is_array( $value ) ? array_diff_key( $value, array( 'duotone' => 0 ) ) : $value;
		} elseif ( is_array( $value ) && lamplighter_extract_colors( $value ) ) {
			$out[ $key ] = lamplighter_extract_colors( $value );
		}
	}
	return $out;
}

/**
 * Returns the theme's palettes, keyed by slug, without duplicates.
 *
 * @return array
 */
function lamplighter_get_palettes() {
	static $palettes = null;
	if ( null !== $palettes ) {
		return $palettes;
	}
	$palettes = array();
	// The theme's own colors come first, as in the Site Editor.
	$theme = WP_Theme_JSON_Resolver::get_theme_data( array(), array( 'with_supports' => false ) )->get_raw_data();
	$theme = array(
		'slug'  => 'default',
		'title' => __( 'Theme default', 'lamplighter' ),
	) + $theme;
	foreach ( array_merge( array( $theme ), WP_Theme_JSON_Resolver::get_style_variations() ) as $variation ) {
		$data = lamplighter_extract_colors(
			array(
				'settings' => $variation['settings'] ?? array(),
				'styles'   => $variation['styles'] ?? array(),
			)
		);
		// Block palettes print outside :root, so they can't be scoped.
		unset( $data['settings']['blocks'] );
		foreach ( array( 'palette', 'gradients' ) as $preset ) {
			if ( isset( $data['settings']['color'][ $preset ]['theme'] ) ) {
				$data['settings']['color'][ $preset ] = $data['settings']['color'][ $preset ]['theme'];
			}
		}
		$data += array( 'version' => $variation['version'] ?? 3 );
		if ( empty( $data['settings']['color']['palette'] ) || in_array( $data, array_column( $palettes, 'data' ), true ) ) {
			continue;
		}
		$slug = sanitize_title( $variation['slug'] ?? $variation['title'] );
		while ( isset( $palettes[ $slug ] ) || 'current' === $slug ) {
			$slug .= '-2';
		}
		$palettes[ $slug ] = array(
			'title' => $variation['title'],
			'data'  => $data,
		);
	}
	return $palettes;
}

/**
 * Returns a color's relative luminance (0–1), following preset references.
 *
 * @param string $value   Color value.
 * @param array  $palette Colors by slug.
 * @return float|null Null if it can't be read.
 */
function lamplighter_luminance( $value, $palette ) {
	$i = 0;
	while ( $i++ < 3 && is_string( $value ) && preg_match( '/^var(?::preset\|color\||\(--wp--preset--color--)([\w-]+)/', $value, $m ) ) {
		$value = $palette[ $m[1] ] ?? null;
	}
	if ( ! is_string( $value ) || ! preg_match( '/^#([0-9a-f]{3,8})$/i', trim( $value ), $m ) ) {
		return null;
	}
	$hex = strlen( $m[1] ) < 6 ? preg_replace( '/(.)/', '$1$1', substr( $m[1], 0, 3 ) ) : $m[1];
	$lum = 0;
	foreach ( array( 0.2126, 0.7152, 0.0722 ) as $i => $weight ) {
		$c    = hexdec( substr( $hex, $i * 2, 2 ) ) / 255;
		$lum += $weight * ( $c <= 0.04045 ? $c / 12.92 : pow( ( $c + 0.055 ) / 1.055, 2.4 ) );
	}
	return $lum;
}

/**
 * Returns a palette's data and its background's luminance.
 *
 * @param string $id `current` or a slug.
 * @return array|null
 */
function lamplighter_get_state( $id ) {
	$lists      = (array) wp_get_global_settings( array( 'color', 'palette' ) );
	$background = wp_get_global_styles( array( 'color', 'background' ) );
	$data       = null;
	if ( 'current' !== $id ) {
		$data = lamplighter_get_palettes()[ $id ]['data'] ?? null;
		if ( ! $data ) {
			return null;
		}
		$lists[]    = $data['settings']['color']['palette'];
		$background = $data['styles']['color']['background'] ?? $background;
	}
	$palette = array();
	foreach ( $lists as $list ) {
		$palette = array_merge( $palette, array_column( (array) $list, 'color', 'slug' ) );
	}
	return array(
		'data'      => $data,
		'luminance' => lamplighter_luminance( $background, $palette ) ?? lamplighter_luminance( $palette['base'] ?? $palette['background'] ?? '', $palette ),
	);
}

/**
 * Returns the two states for the block's settings, the darker one named
 * “dark”. With no alternate chosen, takes the theme's default if it's on the
 * other side of light and dark, else the one that differs most.
 *
 * @param array $attributes Block attributes.
 * @return array|null
 */
function lamplighter_get_config( $attributes ) {
	$default   = lamplighter_get_state( $attributes['defaultPalette'] ?? 'current' );
	$alternate = empty( $attributes['alternatePalette'] ) ? null : lamplighter_get_state( $attributes['alternatePalette'] );
	$best      = -1;
	foreach ( $alternate || ! $default ? array() : array_keys( lamplighter_get_palettes() ) as $id ) {
		$state = lamplighter_get_state( $id );
		$diff  = abs( $state['luminance'] - $default['luminance'] );
		$diff  = 'default' === $id && $diff >= 0.5 ? 2 : $diff;
		if ( $diff > $best ) {
			$alternate = $state;
			$best      = $diff;
		}
	}
	if ( ! $default || ! $alternate ) {
		return null;
	}
	$dark                = $alternate['luminance'] < $default['luminance'];
	$default['scheme']   = $dark ? 'light' : 'dark';
	$alternate['scheme'] = $dark ? 'dark' : 'light';
	return array(
		'default'    => $default,
		'alternate'  => $alternate,
		'system'     => ! empty( $attributes['followSystem'] ),
		'difference' => abs( $alternate['luminance'] - $default['luminance'] ),
	);
}

/**
 * Returns a state's CSS: color-scheme plus the rules that set colors, every
 * selector scoped to $scope on <html>.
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
			// Selectors in the list; commas inside parentheses don't split.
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
 * Adds the CSS and the pre-paint script to <head>. Called from the block's
 * render, which in a block theme runs before wp_head. The first block wins;
 * in a classic theme it's too late and nothing is added.
 *
 * @param array $attributes Block attributes.
 * @return bool Whether anything was added.
 */
function lamplighter_enqueue( $attributes ) {
	static $done = false;
	$config      = $done || did_action( 'wp_head' ) ? null : lamplighter_get_config( $attributes );
	if ( ! $config ) {
		return false;
	}
	$done  = true;
	$other = $config['alternate']['scheme'];
	$css   = lamplighter_get_css( $config['default'], ":root:not([data-lamplighter=\"$other\"])" ) . lamplighter_get_css( $config['alternate'], ":root[data-lamplighter=\"$other\"]" );
	if ( $config['system'] ) {
		// For when the script is late or blocked.
		$css .= "@media (prefers-color-scheme:$other){" . lamplighter_get_css( $config['alternate'], ':root:not([data-lamplighter])' ) . '}';
	}
	wp_register_style( 'lamplighter', false, array(), null ); // phpcs:ignore WordPress.WP.EnqueuedResourceParameters.MissingVersion -- Inline only.
	wp_add_inline_style( 'lamplighter', $css );
	wp_enqueue_style( 'lamplighter' );
	$args = wp_json_encode(
		array(
			'default' => $config['default']['scheme'],
			'system'  => $config['system'],
		)
	);
	add_action(
		'wp_head',
		function () use ( $args ) {
			wp_print_inline_script_tag(
				// phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents -- Local file.
				rtrim( file_get_contents( __DIR__ . '/../assets/head.min.js' ), ";\n" ) . "($args);",
				// Asks Cloudflare Rocket Loader, WP Rocket and LiteSpeed Cache not to delay it.
				array(
					'id'               => 'lamplighter-js',
					'data-cfasync'     => 'false',
					'nowprocket'       => true,
					'data-no-optimize' => '1',
				)
			);
		},
		1
	);
	return true;
}
