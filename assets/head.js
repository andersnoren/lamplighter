/**
 * Lamplighter's pre-paint script, printed inline in <head>.
 *
 * Sets data-lamplighter="light" or "dark" on <html> before the page is drawn:
 * the visitor's stored choice, or the system setting when the block follows
 * it, or the site's default. The CSS is scoped to that attribute, so nothing
 * else has to happen to switch the colors, apart from the theme-color tags,
 * which take the chosen palette's background.
 *
 * window.lamplighter (get, set, toggle) is what the block's button calls. The
 * button's click handler and its aria-pressed are here too, so the toggle
 * works as soon as it's drawn and needs no script file of its own.
 * The choice is kept in localStorage, not a cookie, so cached pages are the
 * same for everyone.
 *
 * This file is one function expression: lamplighter_print_head() prints its
 * minified copy (assets/head.min.js) followed by the call, with the settings.
 *
 * @param {Object}      config         Settings from PHP.
 * @param {string}      config.default The site's own colors: 'light' or 'dark'.
 * @param {boolean}     config.system  Whether to follow the system setting.
 * @param {Object|null} config.colors  The two backgrounds, by 'light' and 'dark'.
 */
// eslint-disable-next-line no-unused-expressions -- Called by the PHP that prints it.
( function ( config ) {
	const root = document.documentElement;
	const key = 'lamplighter';
	const query = window.matchMedia( '(prefers-color-scheme: dark)' );
	const button = '.wp-block-lamplighter-dark-mode-toggle__button';

	function stored() {
		try {
			const value = window.localStorage.getItem( key );
			return value === 'light' || value === 'dark' ? value : null;
		} catch {
			// Storage can be blocked; the choice then lasts for the page.
			return null;
		}
	}

	// Every toggle's aria-pressed follows the colors. Toggles with a text for
	// each state have no aria-pressed; their name changes instead.
	function pressed() {
		const dark = root.getAttribute( 'data-lamplighter' ) === 'dark';
		document
			.querySelectorAll( button + '[aria-pressed]' )
			.forEach( ( toggle ) => {
				toggle.setAttribute( 'aria-pressed', dark ? 'true' : 'false' );
			} );
	}

	function apply( scheme ) {
		root.setAttribute( 'data-lamplighter', scheme );
		pressed();
		// The theme-color tags printed just before this script.
		if ( config.colors ) {
			document
				.querySelectorAll( 'meta[name="theme-color"]' )
				.forEach( ( meta ) => {
					meta.setAttribute( 'content', config.colors[ scheme ] );
				} );
		}
		document.dispatchEvent(
			new CustomEvent( 'lamplighter', { detail: scheme } )
		);
	}

	function system() {
		return query.matches ? 'dark' : 'light';
	}

	function initial() {
		return stored() || ( config.system ? system() : config.default );
	}

	apply( initial() );

	// Follow the system while the visitor hasn't chosen.
	query.addEventListener( 'change', () => apply( initial() ) );

	// Keep other tabs in step.
	window.addEventListener( 'storage', ( event ) => {
		if ( event.key === key ) {
			apply( initial() );
		}
	} );

	// The toggles are drawn after this script runs.
	document.addEventListener( 'DOMContentLoaded', pressed );

	document.addEventListener( 'click', ( event ) => {
		if ( event.target.closest?.( button ) ) {
			window.lamplighter.toggle();
		}
	} );

	window.lamplighter = {
		get() {
			return root.getAttribute( 'data-lamplighter' );
		},
		set( scheme ) {
			// A choice that matches the system setting isn't kept, so the
			// site goes back to following the system.
			try {
				if ( config.system && scheme === system() ) {
					window.localStorage.removeItem( key );
				} else {
					window.localStorage.setItem( key, scheme );
				}
			} catch {
				// Storage can be blocked; the colors still switch.
			}
			apply( scheme );
		},
		// Not through `this`, so the function also works when it's passed
		// around on its own (as an event handler, say).
		toggle() {
			window.lamplighter.set(
				window.lamplighter.get() === 'dark' ? 'light' : 'dark'
			);
		},
	};
} );
