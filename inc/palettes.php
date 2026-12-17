<?php
/**
 * Reads the theme's palettes and the custom palette, and picks the one to
 * switch to.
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
