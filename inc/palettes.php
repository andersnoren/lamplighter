<?php
/**
 * The engine: reads the theme's color palettes and prints the CSS and the
 * pre-paint script that switch between two of them.
 *
 * A palette is `current` (the site's colors now, Global Styles included) or
 * the slug of a theme style variation.
 *
 * @package Lamplighter
 */

defined( 'ABSPATH' ) || exit;

/**
 * Keeps the keys named `color` at any depth, as the Site Editor does, so
 * color-only files and full style variations count alike. Duotone is left
 * out: its variables point to SVG filters only core prints.
 *
 * @param array $data Theme.json data, or part of it.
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
 * Returns the theme's palettes without duplicates.
 *
 * @return array Keyed by slug: `title` and `data` (color keys only).
 */
function lamplighter_get_palettes() {
	static $palettes = null;
	if ( null !== $palettes ) {
		return $palettes;
	}
	$palettes = array();
	foreach ( WP_Theme_JSON_Resolver::get_style_variations() as $variation ) {
		$data = lamplighter_extract_colors( array_intersect_key( $variation, array( 'settings' => 0, 'styles' => 0 ) ) );
		// Block-level palettes print outside :root, where they can't be scoped.
		unset( $data['settings']['blocks'] );
		// Core keys presets by origin; turn them back into lists.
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
 * Returns the relative luminance (0–1) of a color, following preset
 * references into the palette. Values it can't read give null.
 *
 * @param string $value   A color value from theme.json.
 * @param array  $palette Colors keyed by slug.
 * @return float|null
 */
function lamplighter_luminance( $value, $palette ) {
	for ( $i = 0; $i < 3 && is_string( $value ) && preg_match( '/^var(?::preset\|color\||\(--wp--preset--color--)([\w-]+)/', $value, $m ); $i++ ) {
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
 * Describes one palette: its data and its background's luminance.
 *
 * @param string $id `current` or a palette slug.
 * @return array|null Null if the palette doesn't exist.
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
 * Works out what to print for the block's settings. Without a chosen
 * alternate, takes the palette whose background differs most from the
 * default's. The darker of the two is “dark”.
 *
 * @param array $attributes The block's attributes.
 * @return array|null Null if there's nothing to switch to.
 */
function lamplighter_get_config( $attributes ) {
	$default   = lamplighter_get_state( $attributes['defaultPalette'] ?? 'current' );
	$alternate = empty( $attributes['alternatePalette'] ) ? null : lamplighter_get_state( $attributes['alternatePalette'] );
	foreach ( $alternate || ! $default ? array() : array_keys( lamplighter_get_palettes() ) as $id ) {
		$state = lamplighter_get_state( $id );
		if ( ! $alternate || abs( $state['luminance'] - $default['luminance'] ) > abs( $alternate['luminance'] - $default['luminance'] ) ) {
			$alternate = $state;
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
 * Returns one palette's CSS, scoped to a selector on <html>. Keeps only the
 * rules that set colors, which drops the layout rules core adds.
 *
 * @param array  $state A state from lamplighter_get_config().
 * @param string $scope The selector for <html>.
 * @return string
 */
function lamplighter_get_css( $state, $scope ) {
	$dark = null !== $state['luminance'] && $state['luminance'] < 0.2;
	$out  = $scope . '{color-scheme:' . ( $dark ? 'dark' : 'light' ) . '}';
	if ( ! $state['data'] ) {
		return $out;
	}
	// Core drops block styles from global styles while it loads them per block.
	$filtered = remove_filter( 'wp_theme_json_get_style_nodes', 'wp_filter_out_block_nodes' );
	$css      = ( new WP_Theme_JSON( $state['data'], 'theme' ) )->get_stylesheet( array( 'variables', 'styles' ), array( 'theme' ) );
	if ( $filtered ) {
		add_filter( 'wp_theme_json_get_style_nodes', 'wp_filter_out_block_nodes' );
	}
	preg_match_all( '/([^{}]+)\{([^{}]*)\}/', $css, $rules, PREG_SET_ORDER );
	foreach ( $rules as $rule ) {
		if ( preg_match( '/(^|;)\s*(--|color|background|border|outline|fill|stroke|min-height)/', $rule[2] ) ) {
			// Each selector in the list; commas inside parentheses don't split.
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
 * Prints the scoped CSS and the pre-paint script in <head>. Called from the
 * block's render: in a block theme the template renders before wp_head. Only
 * the first block on a page counts. In a classic theme it's too late, and
 * nothing is printed.
 *
 * @param array $attributes The block's attributes.
 * @return bool Whether the output was added.
 */
function lamplighter_enqueue( $attributes ) {
	static $done = false;
	$config      = $done || did_action( 'wp_head' ) ? null : lamplighter_get_config( $attributes );
	if ( ! $config ) {
		return false;
	}
	$done = true;
	add_action(
		'wp_head',
		function () use ( $config ) {
			$other = $config['alternate']['scheme'];
			$css   = lamplighter_get_css( $config['default'], ":root:not([data-lamplighter=\"$other\"])" ) . lamplighter_get_css( $config['alternate'], ":root[data-lamplighter=\"$other\"]" );
			if ( $config['system'] ) {
				// Follows the system before the script runs, or if it's delayed or blocked.
				$css .= "@media (prefers-color-scheme:$other){" . lamplighter_get_css( $config['alternate'], ':root:not([data-lamplighter])' ) . '}';
			}
			echo '<style id="lamplighter-css">' . wp_strip_all_tags( $css ) . "</style>\n";
			$args = wp_json_encode(
				array(
					'default' => $config['default']['scheme'],
					'system'  => $config['system'],
				)
			);
			wp_print_inline_script_tag(
				// phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents -- Local file.
				file_get_contents( __DIR__ . '/../assets/head.js' ) . "($args);",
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
