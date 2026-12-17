<?php
/**
 * Reads the theme's palettes and adds the CSS and script that switch them.
 *
 * @package Lamplighter
 */

defined( 'ABSPATH' ) || exit;

/**
 * Keeps keys named `color` at any depth, as the Site Editor does.
 *
 * @param array $data Theme.json data.
 * @return array
 */
function lamplighter_extract_colors( $data ) {
	$out = array();
	foreach ( $data as $key => $value ) {
		if ( 'color' === $key ) {
			$out[ $key ] = is_array( $value ) ? array_diff_key( $value, array( 'duotone' => 0 ) ) : $value;
		} elseif ( is_array( $value ) ) {
			$colors = lamplighter_extract_colors( $value );
			if ( $colors ) {
				$out[ $key ] = $colors;
			}
		}
	}
	return $out;
}

/**
 * Returns the theme's palettes by slug: its own, then its variations.
 *
 * @return array
 */
function lamplighter_get_palettes() {
	static $palettes = null;
	if ( null !== $palettes ) {
		return $palettes;
	}
	// Reading every style variation takes a few milliseconds on themes with
	// many, so the result is kept for a day, per theme and theme version. As
	// core's own theme.json caches, not in development mode, so edits to a
	// theme's files show at once. The cached titles are untranslated, so one
	// copy serves every language.
	$theme_dirs = array_unique( array( get_stylesheet_directory(), get_template_directory() ) );
	$key        = md5(
		wp_json_encode(
			array(
				get_stylesheet(),
				wp_get_theme()->get( 'Version' ),
				wp_get_theme( get_template() )->get( 'Version' ),
				array_map( fn( $dir ) => file_exists( "$dir/theme.json" ) ? filemtime( "$dir/theme.json" ) : 0, $theme_dirs ),
				get_bloginfo( 'version' ),
				filemtime( __FILE__ ),
			)
		)
	);
	$develop    = in_array( wp_get_development_mode(), array( 'theme', 'all' ), true );
	$cached     = $develop ? false : get_transient( 'lamplighter_palettes' );
	if ( is_array( $cached ) && ( $cached['key'] ?? '' ) === $key ) {
		$palettes = $cached['palettes'];
	} else {
		$palettes = lamplighter_read_palettes();
		if ( ! $develop ) {
			set_transient(
				'lamplighter_palettes',
				array(
					'key'      => $key,
					'palettes' => $palettes,
				),
				DAY_IN_SECONDS
			);
		}
	}
	// Titles in the language of this request, translated with the function
	// and context core uses for a variation's title.
	$domain = wp_get_theme()->get( 'TextDomain' );
	foreach ( $palettes as $slug => $palette ) {
		$palettes[ $slug ]['title'] = 'default' === $slug ? _x( 'Default', 'palette name', 'lamplighter' ) : translate_settings_using_i18n_schema( 'Style variation name', $palette['title'], $domain );
	}
	/**
	 * Filters the theme's palettes Lamplighter can switch between, before the
	 * site owner's own colors are added.
	 *
	 * Each palette is keyed by slug and has a title and its colors as
	 * theme.json data: `settings.color.palette` (a list of slug, name and
	 * color) and, optionally, `styles.color`. Palettes without colors are
	 * left out. The slugs `current` and `own` are reserved.
	 *
	 * @param array $palettes Palettes by slug, each with `title` and `data`.
	 */
	$palettes = array_filter(
		(array) apply_filters( 'lamplighter_palettes', $palettes ),
		fn( $palette, $slug ) => ! in_array( $slug, array( 'current', 'own' ), true ) && isset( $palette['title'] ) && ! empty( $palette['data']['settings']['color']['palette'] ),
		ARRAY_FILTER_USE_BOTH
	);

	$own = lamplighter_get_own_palette( $palettes );
	if ( $own ) {
		$palettes['own'] = array(
			'title' => __( 'Custom palette', 'lamplighter' ),
			'data'  => $own,
		);
	}
	return $palettes;
}

/**
 * Reads the theme's own palette and its style variations' palettes.
 *
 * Titles are left untranslated: a palette's slug comes from its title, and
 * the saved choice must keep matching when the site's language (or an
 * administrator's own) is another one. lamplighter_get_palettes() translates
 * them for display.
 *
 * @return array Palettes by slug, each with `title` (untranslated) and `data`.
 */
function lamplighter_read_palettes() {
	$palettes = array();
	$theme    = WP_Theme_JSON_Resolver::get_theme_data( array(), array( 'with_supports' => false ) )->get_raw_data();
	$theme    = array(
		'slug'  => 'default',
		'title' => 'Default',
	) + $theme;
	// Core translates the variations' titles as it reads them; this keeps the
	// originals for that one call.
	$original   = fn( $translation, $text, $context ) => 'Style variation name' === $context ? $text : $translation;
	add_filter( 'gettext_with_context', $original, 10, 3 );
	$variations = WP_Theme_JSON_Resolver::get_style_variations();
	remove_filter( 'gettext_with_context', $original, 10 );
	foreach ( array_merge( array( $theme ), $variations ) as $variation ) {
		// Variations with no palette (fonts only, say) have nothing to switch.
		if ( empty( $variation['settings']['color']['palette'] ) ) {
			continue;
		}
		$data = lamplighter_extract_colors(
			array(
				'settings' => $variation['settings'] ?? array(),
				'styles'   => $variation['styles'] ?? array(),
			)
		);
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
		// Titles in other scripts give slugs the setting can't hold.
		if ( '' === $slug || sanitize_key( $slug ) !== $slug ) {
			$slug = 'palette-' . substr( md5( $variation['title'] ), 0, 8 );
		}
		while ( isset( $palettes[ $slug ] ) || in_array( $slug, array( 'current', 'own' ), true ) ) {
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
 * Returns the site's palette as a list of colors: the theme's, then the ones
 * added under Styles, as Styles orders them.
 *
 * @return array[] Colors, each with `slug`, `name` and `color`.
 */
function lamplighter_site_palette() {
	$lists = (array) wp_get_global_settings( array( 'color', 'palette' ) );
	return array_merge( (array) ( $lists['theme'] ?? array() ), (array) ( $lists['custom'] ?? array() ) );
}

/**
 * Returns the slug of the palette color a value refers to, in either form
 * theme.json uses (`var:preset|color|slug` or the CSS variable).
 *
 * @param mixed $value A color value.
 * @return string|null The slug, or null for anything else.
 */
function lamplighter_preset_slug( $value ) {
	return is_string( $value ) && preg_match( '/^var(?::preset\|color\||\(--wp--preset--color--)([\w-]+)/', $value, $m ) ? $m[1] : null;
}

/**
 * Returns the owner's own colors for the active theme as palette data: the
 * site's palette (theme colors, then custom colors) with the saved values put
 * in. Colors with no saved value keep the one they have now, and colors set to
 * fixed values under Styles (not palette colors) aren't switched.
 *
 * A custom palette made from one of the theme's palettes keeps that palette's
 * styles (what its links, buttons and headings use), with its own colors put
 * in, so it works as the palette it was copied from did. If that palette is
 * gone, it's colors only.
 *
 * @param array $palettes The theme's palettes, to find the one it was made from.
 * @return array|null
 */
function lamplighter_get_own_palette( $palettes = array() ) {
	$own = lamplighter_get_options()['own'][ get_stylesheet() ] ?? null;
	if ( ! $own ) {
		return null;
	}
	$palette = array();
	foreach ( lamplighter_site_palette() as $color ) {
		if ( isset( $color['slug'], $color['color'] ) ) {
			$color['color'] = $own['colors'][ $color['slug'] ] ?? $color['color'];
			$palette[]      = $color;
		}
	}
	if ( ! $palette ) {
		return null;
	}
	$data                                 = $palettes[ $own['from'] ?? '' ]['data'] ?? array( 'version' => 3 );
	$data['settings']['color']['palette'] = $palette;
	return $data;
}

/**
 * Which colors the background, text, links, headings and buttons use: a
 * palette slug, or the raw value when it's a fixed color. A palette's own
 * styles come first, then the site's, as on the page.
 *
 * @param array $styles A palette's styles, as theme.json data.
 * @return array
 */
function lamplighter_color_roles( $styles = array() ) {
	$slugs = array_column( lamplighter_site_palette(), 'slug' );
	$get   = fn( $path ) => _wp_array_get( $styles, $path ) ?? wp_get_global_styles( $path );
	$use   = function ( $value, $fallbacks = array() ) use ( $slugs ) {
		$slug = lamplighter_preset_slug( $value );
		return array(
			'slug' => $slug ?? ( array_values( array_intersect( $fallbacks, $slugs ) )[0] ?? null ),
			'raw'  => ! $slug && is_string( $value ) && lamplighter_rgb( $value, array() ) ? $value : null,
		);
	};
	$text  = $use( $get( array( 'color', 'text' ) ), array( 'contrast', 'foreground' ) );
	$link  = $get( array( 'elements', 'link', 'color', 'text' ) );
	// A gradient set for buttons by the palette replaces the background color.
	$back = _wp_array_get( $styles, array( 'elements', 'button', 'color', 'gradient' ) ) && ! _wp_array_get( $styles, array( 'elements', 'button', 'color', 'background' ) ) ? null : $get( array( 'elements', 'button', 'color', 'background' ) );
	return array(
		'background' => $use( $get( array( 'color', 'background' ) ), array( 'base', 'background' ) ),
		'text'       => $text,
		// Links: the text color when they inherit it, nothing when unset.
		'accent'     => is_string( $link ) && preg_match( '/^\s*(?:inherit|currentcolor)\s*$/i', $link ) ? $text : $use( $link ),
		// For the contrast check: what headings and buttons use, where set.
		'heading'    => $use( $get( array( 'elements', 'heading', 'color', 'text' ) ) ),
		'buttonText' => $use( $get( array( 'elements', 'button', 'color', 'text' ) ) ),
		'buttonBack' => $use( $back ),
	);
}

/**
 * Returns a color as linear sRGB (0–1 each), following preset references
 * into the palette. Reads hex, rgb(), hsl(), white and black; alpha is
 * ignored.
 *
 * @param string $value   Color.
 * @param array  $palette Colors by slug.
 * @return float[]|null
 */
function lamplighter_rgb( $value, $palette ) {
	// A palette color can itself refer to another one; three steps at most.
	for ( $step = 0; $step < 3; $step++ ) {
		$slug = lamplighter_preset_slug( $value );
		if ( null === $slug ) {
			break;
		}
		$value = $palette[ $slug ] ?? null;
	}
	if ( ! is_string( $value ) ) {
		return null;
	}
	$value = strtolower( trim( $value ) );
	$value = array(
		'white' => '#fff',
		'black' => '#000',
	)[ $value ] ?? $value;
	if ( preg_match( '/^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/', $value, $m ) ) {
		$hex  = strlen( $m[1] ) < 6 ? preg_replace( '/(.)/', '$1$1', substr( $m[1], 0, 3 ) ) : $m[1];
		$srgb = array_map( fn( $at ) => hexdec( substr( $hex, $at, 2 ) ) / 255, array( 0, 2, 4 ) );
	} elseif ( preg_match( '/^(rgb|hsl)a?\(\s*([\d.]+)(%|deg)?[\s,]+([\d.]+)(%?)[\s,]+([\d.]+)(%?)/', $value, $m ) ) {
		if ( 'rgb' === $m[1] ) {
			$srgb = array_map( fn( $n, $p ) => min( 1, $n / ( $p ? 100 : 255 ) ), array( $m[2], $m[4], $m[6] ), array( $m[3], $m[5], $m[7] ) );
		} else {
			$s    = min( 1, $m[4] / 100 ) * min( $m[6] / 100, 1 - $m[6] / 100 );
			$srgb = array_map(
				function ( $n ) use ( $m, $s ) {
					$k = fmod( $n + $m[2] / 30, 12 );
					return $m[6] / 100 - $s * max( -1, min( $k - 3, 9 - $k, 1 ) );
				},
				array( 0, 8, 4 )
			);
		}
	} else {
		return null;
	}
	return array_map( fn( $c ) => $c <= 0.04045 ? $c / 12.92 : pow( ( $c + 0.055 ) / 1.055, 2.4 ), $srgb );
}

/**
 * Returns a color's relative luminance (0–1).
 *
 * @param float[]|null $rgb Linear sRGB.
 * @return float|null
 */
function lamplighter_luminance( $rgb ) {
	return $rgb ? 0.2126 * $rgb[0] + 0.7152 * $rgb[1] + 0.0722 * $rgb[2] : null;
}

/**
 * Returns a color as a hex code.
 *
 * @param float[] $rgb Linear sRGB.
 * @return string
 */
function lamplighter_hex( $rgb ) {
	return '#' . implode( '', array_map( fn( $c ) => sprintf( '%02x', round( 255 * ( $c <= 0.0031308 ? 12.92 * $c : 1.055 * pow( $c, 1 / 2.4 ) - 0.055 ) ) ), $rgb ) );
}

/**
 * Returns a color in OKLab.
 *
 * @param float[] $rgb Linear sRGB.
 * @return float[]
 */
function lamplighter_oklab( $rgb ) {
	list( $r, $g, $b ) = $rgb;
	$l                 = pow( 0.4122214708 * $r + 0.5363325363 * $g + 0.0514459929 * $b, 1 / 3 );
	$m                 = pow( 0.2119034982 * $r + 0.6806995451 * $g + 0.1073969566 * $b, 1 / 3 );
	$s                 = pow( 0.0883024619 * $r + 0.2817188376 * $g + 0.6299787005 * $b, 1 / 3 );
	return array(
		0.2104542553 * $l + 0.7936177850 * $m - 0.0040720468 * $s,
		1.9779984951 * $l - 2.4285922050 * $m + 0.4505937099 * $s,
		0.0259040371 * $l + 0.7827717662 * $m - 0.8086757660 * $s,
	);
}

/**
 * Returns a palette's data, its background luminance and hex code, its
 * background and text in OKLab (null where they can't be read), and its own
 * colors by slug.
 *
 * @param string $id `current` or a slug.
 * @return array|null
 */
function lamplighter_get_state( $id ) {
	static $cache = array();
	if ( array_key_exists( $id, $cache ) ) {
		return $cache[ $id ];
	}
	$cache[ $id ] = lamplighter_read_state( $id );
	return $cache[ $id ];
}

/**
 * Works out a palette's state for lamplighter_get_state().
 *
 * @param string $id `current` or a slug.
 * @return array|null
 */
function lamplighter_read_state( $id ) {
	$lists      = (array) wp_get_global_settings( array( 'color', 'palette' ) );
	$background = wp_get_global_styles( array( 'color', 'background' ) );
	$text       = wp_get_global_styles( array( 'color', 'text' ) );
	$data       = null;
	if ( 'current' !== $id ) {
		$data = lamplighter_get_palettes()[ $id ]['data'] ?? null;
		if ( ! $data ) {
			return null;
		}
		$lists[]    = $data['settings']['color']['palette'];
		$background = $data['styles']['color']['background'] ?? $background;
		$text       = $data['styles']['color']['text'] ?? $text;
	}
	$palette = array();
	foreach ( $lists as $list ) {
		$palette = array_merge( $palette, array_column( (array) $list, 'color', 'slug' ) );
	}
	$own        = array_map( 'strtolower', array_column( (array) ( $data ? end( $lists ) : ( $lists['theme'] ?? array() ) ), 'color', 'slug' ) );
	$background = lamplighter_rgb( $background, $palette ) ?? lamplighter_rgb( $palette['base'] ?? $palette['background'] ?? '', $palette );
	$text       = lamplighter_rgb( $text, $palette ) ?? lamplighter_rgb( $palette['contrast'] ?? $palette['foreground'] ?? '', $palette );
	return array(
		'data'       => $data,
		'luminance'  => lamplighter_luminance( $background ),
		'hex'        => $background ? lamplighter_hex( $background ) : null,
		'background' => $background ? lamplighter_oklab( $background ) : null,
		'text'       => $text ? lamplighter_oklab( $text ) : null,
		'colors'     => $own,
	);
}

/**
 * Whether a palette has the same colors as the site has now, which makes it
 * nothing to switch to.
 *
 * @param array|null $state The palette's state.
 * @param array|null $site  The site's current colors.
 * @return bool
 */
function lamplighter_is_current( $state, $site ) {
	return $state && $site && $state['colors'] === $site['colors'] && $state['background'] === $site['background'] && $state['text'] === $site['text'];
}

/**
 * Scores a palette as the automatic alternate to the site's colors; lowest
 * wins, null for none. Only palettes on the other side of light and dark
 * count (a luminance difference of 0.5 or more), never one identical to the
 * site's colors. The theme's own colors come first, but only while the site
 * uses one of the theme's variations: after changes under Styles, switching
 * back to them would undo the changes. Then the calmest first: least
 * colorful (OKLCH chroma of background and text) and closest to the site's
 * colors swapped (OKLab distance from the palette's background to the site's
 * text and back).
 *
 * @param string $id      Palette slug.
 * @param array  $state   The palette's state.
 * @param array  $site    The site's current colors.
 * @param bool   $applied Whether the site uses one of the theme's variations.
 * @return float|null
 */
function lamplighter_score( $id, $state, $site, $applied ) {
	if ( null === $state['luminance'] || null === $site['luminance'] || lamplighter_is_current( $state, $site ) ) {
		return null;
	}
	$diff = abs( $state['luminance'] - $site['luminance'] );
	if ( $diff < 0.5 ) {
		return null;
	}
	if ( 'default' === $id ) {
		return $applied ? -1 : null;
	}
	if ( 'own' === $id ) {
		return null;
	}
	if ( ! $state['background'] || ! $state['text'] || ! $site['background'] || ! $site['text'] ) {
		return 2 - $diff;
	}
	$chroma = hypot( $state['background'][1], $state['background'][2] ) + hypot( $state['text'][1], $state['text'][2] );
	$swap   = ( lamplighter_distance( $state['background'], $site['text'] ) + lamplighter_distance( $state['text'], $site['background'] ) ) / 2;
	return $chroma + $swap;
}

/**
 * Whether the site's colors are one of the theme's variations as it comes.
 *
 * @param array|null $site The site's current colors.
 * @return bool
 */
function lamplighter_variation_applied( $site ) {
	foreach ( array_keys( lamplighter_get_palettes() ) as $id ) {
		if ( 'default' !== $id && lamplighter_is_current( lamplighter_get_state( $id ), $site ) ) {
			return true;
		}
	}
	return false;
}

/**
 * Returns the distance between two OKLab colors.
 *
 * @param float[] $a Color.
 * @param float[] $b Color.
 * @return float
 */
function lamplighter_distance( $a, $b ) {
	return sqrt( pow( $a[0] - $b[0], 2 ) + pow( $a[1] - $b[1], 2 ) + pow( $a[2] - $b[2], 2 ) );
}

/**
 * Returns the site's current colors and the alternate, the darker named
 * “dark”. With none chosen, the alternate is the palette with the lowest
 * score, and without one there's no toggle.
 *
 * If one background can't be read, the other one decides: the alternate is
 * dark when its background is darker than mid-gray, or when the site's is
 * lighter. With neither, or no site background and no chosen palette,
 * there's no toggle.
 *
 * @return array|null
 */
function lamplighter_get_config() {
	$options   = lamplighter_get_options();
	$default   = lamplighter_get_state( 'current' );
	$alternate = $options['alternate'] ? lamplighter_get_state( $options['alternate'] ) : null;
	$alternate = lamplighter_is_current( $alternate, $default ) ? null : $alternate;
	// With none chosen (or the chosen one gone), the automatic pick: the
	// palette with the lowest score. It needs the site's background to
	// compare with.
	if ( ! $alternate && null !== ( $default['luminance'] ?? null ) ) {
		$best    = INF;
		$applied = lamplighter_variation_applied( $default );
		foreach ( array_keys( lamplighter_get_palettes() ) as $id ) {
			$state = lamplighter_get_state( $id );
			$score = lamplighter_score( $id, $state, $default, $applied ) ?? INF;
			if ( $score < $best ) {
				$alternate = $state;
				$best      = $score;
			}
		}
	}
	$site  = $default['luminance'] ?? null;
	$other = $alternate['luminance'] ?? null;
	if ( ! $default || ! $alternate || ( null === $site && null === $other ) ) {
		return null;
	}
	$dark                = null === $site ? $other < 0.5 : ( null === $other ? $site >= 0.5 : $other < $site );
	$default['scheme']   = $dark ? 'light' : 'dark';
	$alternate['scheme'] = $dark ? 'dark' : 'light';
	return array(
		'default'   => $default,
		'alternate' => $alternate,
		'system'    => $options['system'],
	);
}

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
			// Shown in the editor's save panel.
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

/**
 * Which of the site's main colors are set to fixed values instead of palette
 * colors, so the custom palette can't switch them: the body's background and
 * text, then elements, as listed in the Palettes panel.
 *
 * @return string[] Background, text, link, button, heading, caption, cite.
 */
function lamplighter_fixed_colors() {
	$styles = (array) wp_get_global_styles();
	// A value that uses no palette color (or other variable) and isn't a keyword.
	$fixed  = fn( $value ) => is_string( $value ) && '' !== trim( $value ) && ! preg_match( '/var\b|^\s*(?:inherit|initial|unset|currentcolor|transparent)\s*$/i', $value );
	$checks = array(
		'background' => array( array( 'color', 'background' ) ),
		'text'       => array( array( 'color', 'text' ) ),
		'link'       => array( array( 'elements', 'link', 'color', 'text' ), array( 'elements', 'link', ':hover', 'color', 'text' ) ),
		'button'     => array( array( 'elements', 'button', 'color', 'text' ), array( 'elements', 'button', 'color', 'background' ) ),
		'heading'    => array(),
		'caption'    => array( array( 'elements', 'caption', 'color', 'text' ), array( 'elements', 'caption', 'color', 'background' ) ),
		'cite'       => array( array( 'elements', 'cite', 'color', 'text' ) ),
	);
	foreach ( array( 'heading', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6' ) as $element ) {
		$checks['heading'][] = array( 'elements', $element, 'color', 'text' );
		$checks['heading'][] = array( 'elements', $element, 'color', 'background' );
	}
	$found = array();
	foreach ( $checks as $id => $paths ) {
		foreach ( $paths as $path ) {
			if ( $fixed( _wp_array_get( $styles, $path ) ) ) {
				$found[] = $id;
				break;
			}
		}
	}
	return $found;
}
