=== Lamplighter – Dark Mode Toggle for Block Themes ===
Contributors: Anlino
Tags: dark mode, night mode, block, color scheme, block themes
Requires at least: 6.6
Tested up to: 7.2
Requires PHP: 7.4
Stable tag: 1.0.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Lets visitors switch between your block theme’s own light and dark color palettes.

== Description ==

Dark mode that looks like your theme, because it is your theme.

Most dark mode plugins make a dark version of your site by inverting it with filters or by painting it in colors of their own. Lamplighter switches to a dark palette your block theme already comes with, such as one of its style variations, so dark mode looks the way the theme’s designer meant it to: the theme’s own colors, just after dark. Only the colors change. Your fonts, spacing and layout stay as they are, and every block, pattern and template follows along.

Add the Dark Mode Toggle block to your header and you’re done, with no CSS to write and nothing to set up. It works with any block theme, and if yours has no dark palette, or none you like, you can make your own in the block’s settings.

The lamplighters lit the street lamps at dusk and put them out again at dawn. This plugin does the same for your site’s colors.

= How it works =

* **Your theme’s palettes.** Pick the palette to switch to in the block’s settings. Until you do, Lamplighter picks one for you: the palette that looks most like your site with the lights turned down.
* **Or a custom palette.** Create one in the block’s settings, starting from one of your theme’s palettes or from a dark version of your colors that Lamplighter works out for you, and change any of its colors.
* **Light and fast.** About 2.5 KB on the front end (gzipped), with no extra requests and no jQuery. On Twenty Twenty-Five, Lamplighter adds about 1 ms per page on the server.
* **Follows the visitor’s system setting.** Visitors whose device is set to dark mode get the dark palette until they use the toggle. You can turn this off.
* **Remembers the choice.** A visitor’s choice is kept in their browser, so it follows them across pages and visits.
* **No flash of the wrong colors.** The right palette is set before the page is drawn, and switching happens without a reload.
* **Works with page caches.** Every visitor gets the same cached page; the choice is applied in their browser.
* **Form controls and scrollbars follow.** The browser is told which palette is dark, so its own controls match.

= The block =

* Show an icon, text, or both, with the text before or after the icon.
* Pick an icon set: a sun and moon, or a half-filled circle.
* Give the toggle a different text for each state, such as “Dark mode” and “Light mode”.
* Two styles: a plain button, and Button, which uses your theme’s button styles.
* Set its typography, text color, spacing and border like any other block.
* Place it in your header, footer or inside the Navigation block.
* Preview the other palette in the editor with the Preview button in the block’s toolbar.

= Accessible =

The toggle is a real button. It tells screen readers whether dark mode is on, works with a keyboard, shows a focus outline, and follows right-to-left languages.

= For theme authors =

Give your theme a dark style variation, and your users get a dark mode toggle with one block. There’s nothing to build into the theme, and the dark version looks exactly as you designed it.

== Installation ==

1. Install the plugin from Plugins › Add Plugin, or upload it to `/wp-content/plugins/`, and activate it.
2. Open the Site Editor and add the Dark Mode Toggle block to your header.
3. Optionally, pick the palette to switch to in the block’s settings, under Palettes, or create a custom palette there.

== Frequently Asked Questions ==

= How is it different from other dark mode plugins? =

Most dark mode plugins bring their own colors: they invert your site with filters, apply color schemes of their own, or ask you to write CSS for the dark version. Lamplighter uses the palettes your theme already has, so dark mode looks the way your theme’s designer made it look.

= Which themes does it work with? =

Block themes. Lamplighter switches to one of the theme’s color variations (under Styles › Colors in the Site Editor), or one of its full style variations, in which case it takes only their colors. It can also switch to the theme’s own colors: once you’ve changed your site’s colors under Styles, the colors the theme came with become a palette to switch to. If none of these fits, or the theme has none, create a custom palette. Child themes work too, and so do variations you save with the Create Block Theme plugin.

It doesn’t work with classic themes, which don’t have palettes in this form.

= Can I make my own dark colors? =

Yes. In the block’s settings, under Palettes, open Palette to switch to and choose Create custom palette. It starts as a copy of the palette chosen at the time, or, if there isn’t one, as a dark version of your site’s colors (a light one, if your site is dark). Change any of your palette’s colors with the color picker, and Preview shows the result on the page as you go. A warning shows when text, links, headings or buttons would be hard to read.

The custom palette changes your palette’s colors. Colors set to fixed values under Styles, instead of palette colors, stay the same, and the block’s settings list them so you can change them to palette colors. Each theme keeps its own custom palette, so switching themes and back doesn’t lose it.

= Why don’t some colors switch? =

Lamplighter switches the colors in your theme’s palette. A color set to a fixed value instead of a palette color stays the same in both modes, whether it’s set under Styles, in a template or pattern, or as a custom color on a block. Choose a palette color there instead, and it will switch. When you make a custom palette, the block’s settings list the fixed colors under Styles.

= How does it pick the palette to switch to? =

If your theme’s own colors are on the other side of light and dark from your site’s current colors, those come first. Otherwise, among the palettes that are clearly darker (or lighter, on a dark site), it picks the least colorful one that’s closest to your colors swapped around. You can always pick another one in the block’s settings.

Light and dark are worked out from the palettes’ background colors, so a theme that’s dark by default gets a toggle to a light palette, with a sun icon.

= Can I use more than one toggle? =

Yes, for example one in the header and one in the mobile menu. They all switch the same two palettes and stay in step with each other. The palettes and the system setting apply to the whole site, while each toggle has its own display, icon and text.

= Who can change the palettes? =

Administrators. The Palettes panel in the block’s settings, custom palette included, applies to the whole site and is saved with the editor’s Save button, under Site. Other users can still add the toggle and change how it looks.

= Does it work with caching plugins? =

Yes. The visitor’s choice is kept in their browser, so the cached page is the same for everyone.

When you change the palettes, Lamplighter clears the page caches of common caching plugins and hosts: WP Super Cache, W3 Total Cache, WP Rocket, LiteSpeed Cache, WP Fastest Cache, WP-Optimize, Autoptimize, Cache Enabler, Breeze, Hummingbird, SpeedyCache, Jetpack Boost, Nginx Helper, SiteGround, WP Engine, Kinsta, GoDaddy, Bluehost, Pantheon and WordPress.com. On WordPress.com, a page can still show the old palettes for up to five minutes.

With other caches, such as Cloudflare’s Automatic Platform Optimization, clear the cache yourself after changing the palettes. Hosts can hook into the `lamplighter_clear_caches` action to clear theirs.

= What does the plugin store? =

On your site, one setting: the palette to switch to, whether to follow the visitor’s system setting, and the colors of your custom palettes, one for each theme you’ve made one for. It also keeps a copy of your theme’s palettes for a day, so it doesn’t read every style variation on each page.

In the visitor’s browser, their choice of light or dark, in local storage. It’s only kept when it differs from their system setting, so a visitor who switches back follows their system again. No cookies are set and nothing is sent anywhere.

= What happens when I delete the plugin? =

Its setting and its copy of your theme’s palettes are removed. Visitors’ choices stay in their browsers, where they do nothing without the plugin.

= What if a visitor has JavaScript turned off? =

They still get the palette that matches their system setting, if the toggle follows it. The toggle itself needs JavaScript, so it isn’t shown to them.

= Can my theme style the toggle? =

Yes. With the Button style, the toggle uses your theme’s `elements.button` styles, hover included. For the plain style, a theme can add hover styles in `theme.json`:

    {
        "styles": {
            "blocks": {
                "lamplighter/dark-mode-toggle": {
                    "css": "& .wp-block-lamplighter-dark-mode-toggle__button:hover { text-decoration: underline; }"
                }
            }
        }
    }

The `<html>` element gets `data-lamplighter="light"` or `data-lamplighter="dark"`, for any other CSS that should follow the toggle.

= Can developers extend it? =

Yes. The `lamplighter_palettes` filter adds, changes or removes the palettes Lamplighter switches between, and the `lamplighter_icons` filter does the same for the toggle’s icon sets.

In JavaScript, `window.lamplighter` gets, sets and toggles the palette, and a `lamplighter` event is fired on `document` whenever it changes. The [README on GitHub](https://github.com/andersnoren/lamplighter#for-developers) has code examples for all three.

= Where is the source code? =

On GitHub, at [github.com/andersnoren/lamplighter](https://github.com/andersnoren/lamplighter). The block’s editor script and the small script in the page’s head are built from the files there, and the README explains how to build them.

== Screenshots ==

1. Lamplighter adds a toggle that switches your site to your theme’s own dark palette.
2. The same page with the theme’s Evening palette.
3. Pick which of your theme’s palettes to switch to, or create a custom palette.
4. Show an icon, text or both, choose between two icons, and use your theme’s button style.

== Changelog ==

= 1.0.0 =
* First release.
