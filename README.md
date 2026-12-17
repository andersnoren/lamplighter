# Lamplighter – Dark Mode Toggle for Block Themes

[![Try it in WordPress Playground](https://img.shields.io/badge/Try_it_in-WordPress_Playground-3858e9?logo=wordpress&logoColor=white)](https://playground.wordpress.net/?blueprint-url=https://raw.githubusercontent.com/andersnoren/lamplighter/main/blueprints/blueprint-github.json)
[![License: GPL v2 or later](https://img.shields.io/badge/license-GPL--2.0--or--later-blue)](https://www.gnu.org/licenses/gpl-2.0.html)
[![WordPress 6.6+](https://img.shields.io/badge/WordPress-6.6%2B-3858e9?logo=wordpress&logoColor=white)](https://wordpress.org/download/)
[![PHP 7.4+](https://img.shields.io/badge/PHP-7.4%2B-777bb4?logo=php&logoColor=white)](https://www.php.net/)

![Lamplighter: a dark mode toggle for block themes](.wordpress-org/banner-1544x500.gif)

Lets visitors switch between your block theme’s own light and dark color palettes.

Dark mode that looks like your theme, because it is your theme.

Most dark mode plugins make a dark version of your site by inverting it with filters or by painting it in colors of their own. Lamplighter switches to a dark palette your block theme already comes with, such as one of its style variations, so dark mode looks the way the theme’s designer meant it to: the theme’s own colors, just after dark. Only the colors change. Your fonts, spacing and layout stay as they are, and every block, pattern and template follows along.

Add the Dark Mode Toggle block to your header and you’re done, with no CSS to write and nothing to set up. It works with any block theme, and if yours has no dark palette, or none you like, you can make your own in the block’s settings.

The lamplighters lit the street lamps at dusk and put them out again at dawn. This plugin does the same for your site’s colors.

<p>
	<img src=".wordpress-org/screenshot-1.png" width="49%" alt="A site using the Ipsum theme in its default light colors, with the toggle in the header">
	<img src=".wordpress-org/screenshot-2.png" width="49%" alt="The same site in Ipsum’s dark Evening palette">
</p>

## How it works

- **Light and fast.** About 2.5 KB on the front end (gzipped), with no extra requests and no jQuery. On Twenty Twenty-Five, Lamplighter adds about 1 ms per page on the server.
- **Your theme’s palettes.** Pick the palette to switch to in the block’s settings. Until you do, Lamplighter picks one for you: the palette that looks most like your site with the lights turned down.
- **Or a custom palette.** Create one in the block’s settings, starting from one of your theme’s palettes or from a dark version of your colors that Lamplighter works out for you, and change any of its colors.
- **Follows the visitor’s system setting.** Visitors whose device is set to dark mode get the dark palette until they use the toggle. You can turn this off.
- **Remembers the choice.** A visitor’s choice is kept in their browser, so it follows them across pages and visits.
- **No flash of the wrong colors.** The right palette is set before the page is drawn, and switching happens without a reload.
- **Works with page caches.** Every visitor gets the same cached page; the choice is applied in their browser.
- **Form controls and scrollbars follow.** The browser is told which palette is dark, so its own controls match.

It works with block themes. Lamplighter switches to one of the theme’s color variations (under Styles › Colors in the Site Editor), or one of its full style variations, in which case it takes only their colors. It can also switch to the theme’s own colors: once you’ve changed your site’s colors under Styles, the colors the theme came with become a palette to switch to. If none of these fits, or the theme has none, create a custom palette. Child themes work too, and so do variations you save with the Create Block Theme plugin. Classic themes don’t have palettes in this form, so they aren’t supported.

## The palettes

![The palette picker in the Site Editor: dark palettes, then light ones, then Create custom palette](.wordpress-org/screenshot-3.png)

The Palettes panel in the block’s settings applies to the whole site. Only administrators see it, and it’s saved with the editor’s Save button, under Site.

- **Site palette** shows the colors your site uses now, with a link to them under Styles in the Site Editor.
- **Palette to switch to** lists your theme’s palettes, dark ones and light ones in separate groups, with the side opposite your site’s colors first, then your custom palette.
- **Follow the visitor’s light or dark mode system setting** is on by default.

### The custom palette

Choose **Create custom palette** at the end of the palette list. It starts as a copy of the palette chosen at the time, or, if there isn’t one, as a dark version of your site’s colors (a light one, if your site is dark), worked out in OKLCH: grays swap light and dark, and accents keep their hue at a lightness that reads on the new background. Your palette’s colors are then listed under Colors, in the same order as under Styles › Colors, each showing the color it replaces and opening a color picker, and Preview shows the result on the page as you go.

- A warning lists what would be hard to read with the custom palette, going by what your theme’s styles use: text and links on the background, headings, and button text on the button background.
- **Reset colors** puts the colors back to where the custom palette started.
- The custom palette changes palette colors only. Colors set to fixed values under Styles stay the same, and the panel lists them (background, text, links, buttons, headings, captions, citations) so you can change them to palette colors.
- Each theme keeps its own custom palette. Lamplighter never picks it by itself.

### How the automatic pick works

If your theme’s own colors are on the other side of light and dark from your site’s current colors, those come first. Otherwise, among the palettes that are clearly darker (or lighter, on a dark site), it picks the least colorful one that’s closest to your colors swapped around.

Light and dark are worked out from the palettes’ background colors, so a theme that’s dark by default gets a toggle to a light palette, with a sun icon.

## The block

![The toggle selected in the Site Editor, with its settings in the sidebar](.wordpress-org/screenshot-4.png)

- Show an icon, text, or both, with the text before or after the icon.
- Pick an icon set: a sun and moon, or a half-filled circle.
- Give the toggle a different text for each state, such as “Dark mode” and “Light mode”.
- Two styles: a plain button, and Button, which uses your theme’s button styles.
- Set its typography, text color, spacing and border like any other block.
- Place it in your header, footer or inside the Navigation block.
- Preview the other palette in the editor with the Preview button in the block’s toolbar.

You can use more than one toggle, for example one in the header and one in the mobile menu. They switch the same two palettes and stay in step with each other, while each has its own display, icon and text.

The toggle is a real `<button>`. It tells screen readers whether dark mode is on with `aria-pressed`, works with a keyboard, shows a focus outline, and follows right-to-left languages. The icon-only toggle has a clickable area of at least 44 × 44 pixels.

## For theme authors

Give your theme a dark style variation, and your users get a dark mode toggle with one block. There’s nothing to build into the theme, and the dark version looks exactly as you designed it.

With the Button style, the toggle uses your theme’s `elements.button` styles, hover included. For the plain style, a theme can add its own styles in `theme.json`:

```json
{
	"styles": {
		"blocks": {
			"lamplighter/dark-mode-toggle": {
				"css": "& .wp-block-lamplighter-dark-mode-toggle__button:hover { text-decoration: underline; }"
			}
		}
	}
}
```

The `<html>` element gets `data-lamplighter="light"` or `data-lamplighter="dark"`, for any other CSS that should follow the toggle:

```css
:root[data-lamplighter="dark"] .site-logo {
	filter: invert(1);
}
```

The palettes themselves are your theme’s, so the best way to improve how dark mode looks is to improve the dark palette in the theme.

## For developers

### JavaScript

| Code | What it does |
| --- | --- |
| `window.lamplighter.get()` | Returns `light` or `dark`. |
| `window.lamplighter.set( 'dark' )` | Switches to that palette and remembers the choice. |
| `window.lamplighter.toggle()` | Switches to the other palette. |

A `lamplighter` event is fired on `document` whenever the palette changes, with the new value as `event.detail`:

```js
document.addEventListener( 'lamplighter', ( event ) => {
	console.log( event.detail ); // 'light' or 'dark'
} );
```

### Palettes

Themes and plugins can add, change or remove the palettes Lamplighter switches between with the `lamplighter_palettes` filter. Each palette is keyed by slug and has a title and its colors as theme.json data, `settings.color.palette` and optionally `styles.color`. Palettes without colors are left out, and the slugs `current` and `own` are reserved.

```php
add_filter( 'lamplighter_palettes', function ( $palettes ) {
	$palettes['midnight'] = array(
		'title' => 'Midnight',
		'data'  => array(
			'version'  => 3,
			'settings' => array(
				'color' => array(
					'palette' => array(
						array( 'slug' => 'base', 'name' => 'Base', 'color' => '#14161a' ),
						array( 'slug' => 'contrast', 'name' => 'Contrast', 'color' => '#e8e6e3' ),
					),
				),
			),
		),
	);
	return $palettes;
} );
```

Use the same slugs as the theme’s own palette, so its blocks pick up the new colors.

### Icons

The toggle’s icon sets come from the `lamplighter_icons` filter, which can change or remove the built-in sets (`sun-moon` and `contrast`) or add new ones. Each set is keyed by id and has a `label` and two SVGs: `light`, shown on the light colors, and `dark`, shown on the dark colors. The icons are drawn as masks in the toggle’s text color, so only their shapes count, not the colors inside them.

```php
add_filter( 'lamplighter_icons', function ( $icons ) {
	$icons['lamp'] = array(
		'label' => 'Lamp',
		'light' => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16">…</svg>',
		'dark'  => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16">…</svg>',
	);
	return $icons;
} );
```

New sets show up under Icon in the block’s settings: as buttons with up to three sets, as a menu with more. Sets missing a label or an icon are left out, and with none left, the built-in sets are used. A toggle whose set is gone shows `sun-moon`, or the first set left.

### Caching

When the palettes are changed, Lamplighter clears the page caches of common caching plugins and hosts: WP Super Cache, W3 Total Cache, WP Rocket, LiteSpeed Cache, WP Fastest Cache, WP-Optimize, Autoptimize, Cache Enabler, Breeze, Hummingbird, SpeedyCache, Jetpack Boost, Nginx Helper, SiteGround, WP Engine, Kinsta, GoDaddy, Bluehost, Pantheon and WordPress.com.

Hosts and other caches can clear theirs on the `lamplighter_clear_caches` action:

```php
add_action( 'lamplighter_clear_caches', function () {
	my_host_purge_page_cache();
} );
```

With caches that have no hook, such as Cloudflare’s Automatic Platform Optimization, clear the cache by hand after changing the palettes.

## What it stores

- **On your site:** one option, `lamplighter`, with the palette to switch to, whether to follow the visitor’s system setting, and the colors of your custom palettes, keyed by theme. Also a transient, `lamplighter_palettes`, with the theme’s palettes for a day, so the style variations aren’t read on every page. It’s rebuilt when the theme, its version, WordPress or the language changes, and skipped when `WP_DEVELOPMENT_MODE` is `theme` or `all`, as core skips its own theme.json caches. Both are removed when the plugin is deleted.
- **In the visitor’s browser:** their choice of light or dark, in local storage under `lamplighter`. It’s only kept when it differs from their system setting, so a visitor who switches back follows their system again.

No cookies are set, and nothing is sent anywhere.

Visitors with JavaScript turned off still get the palette that matches their system setting, if the toggle follows it. The toggle itself needs JavaScript, so it isn’t shown to them.

## Requirements

- WordPress 6.6 or later
- PHP 7.4 or later
- A block theme

## Installation

Install Lamplighter from the [WordPress.org plugin directory](https://wordpress.org/plugins/lamplighter/), or from your own site: go to Plugins › Add Plugin, search for “Lamplighter”, then install and activate it.

Then open the Site Editor and add the Dark Mode Toggle block to your header. Optionally, pick the palette to switch to in the block’s settings, under Palettes, or create a custom palette there.

### From source

The built files are part of the repository, so a clone works as it is. The release on WordPress.org has only the built plugin; the source in `src/`, the build tools and the tests are here. Clone it into `wp-content/plugins/` and activate the plugin:

```sh
git clone https://github.com/andersnoren/lamplighter.git
```

## Development

Install the tools once:

```sh
npm install
```

| Command | What it does |
| --- | --- |
| `npm run build` | Builds the block from `src/` into `build/`, and minifies the head script |
| `npm start` | Rebuilds the block on every change |
| `npm run build:head` | Minifies `assets/head.js` into `assets/head.min.js` |
| `npm run lint:js` | Checks the JavaScript: the block, the head script and the tests |
| `npm run lint:style` | Checks the styles |
| `npm test` | Runs the unit tests for the color math and the palette guess |

The PHP follows the WordPress coding standards, as set up in `phpcs.xml.dist`. With [Composer](https://getcomposer.org/):

```sh
composer install
composer lint
```

The code is organized like this:

- `lamplighter.php` is the main plugin file.
- `inc/palettes.php` reads the theme’s palettes and the custom palette, and picks the one to switch to.
- `inc/colors.php` holds the color math: reading color values, luminance and OKLab.
- `inc/output.php` prints the CSS that switches the colors, the theme-color tags and the head script.
- `inc/settings.php` registers the site-wide settings and clears page caches when they change.
- `inc/editor.php` gives the block editor the palettes, the site’s colors and the icon sets.
- `inc/icons.php` holds the icon sets and the `lamplighter_icons` filter.
- `assets/head.js` is the small script that sets the palette before the page is drawn. It’s printed inline in the `<head>`, minified, from `assets/head.min.js`.
- `src/` holds the block’s source, and `build/` the built block. The custom palette’s settings are in `src/own-colors.js`, and the dark (or light) version it starts from is worked out in `src/guess.js`. Both use the color math in `src/color.js`.
- `tests/js/` holds the unit tests.
- Two blueprints set up the WordPress Playground demo: Ipsum, with the toggle in its header and a few pages to try it on. `.wordpress-org/blueprints/blueprint.json`, for the Live Preview button on WordPress.org, installs Lamplighter from the plugin directory; `blueprints/blueprint-github.json`, for the badge above, installs it from this repository. Change the demo content in both.

## Support

- **Questions and help with your site** go in the [Lamplighter support forum](https://wordpress.org/support/plugin/lamplighter/) on WordPress.org.
- **Bugs and feature requests** go in [GitHub Issues](https://github.com/andersnoren/lamplighter/issues). Include the theme and the palettes you switch between, and the steps that show the problem.

## Credits

- The banner uses “Lantaarnopsteker” (The Lamplighter), a woodcut by Dirck de Bray from between 1635 and 1694. The original is in the Rijksmuseum, object RP-P-OB-30.866, and is in the public domain (CC0).
- The banner is set in Inter by Rasmus Andersson and Young Serif by Bastien Sozeau, both under the SIL Open Font License 1.1.
- The contrast icon is the “styles” icon from WordPress’s `@wordpress/icons` package, licensed GPLv2 or later.
- All other icons, including the plugin icon, the block icon and the sun and moon, were made for Lamplighter and are in the public domain.

## License

Lamplighter is free software, released under the [GNU General Public License, version 2 or later](https://www.gnu.org/licenses/gpl-2.0.html).
