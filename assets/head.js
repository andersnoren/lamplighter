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
 */
( function ( config ) {
	var root  = document.documentElement;
	var key   = 'lamplighter';
	var query = window.matchMedia( '(prefers-color-scheme: dark)' );
	var button = '.wp-block-lamplighter-dark-mode-toggle__button';

	function stored() {
		try {
			var value = localStorage.getItem( key );
			return value === 'light' || value === 'dark' ? value : null;
		} catch ( e ) {
			return null;
		}
	}

	// Every toggle's aria-pressed follows the colors. Toggles with a text for
	// each state have no aria-pressed; their name changes instead.
	function pressed() {
		var buttons = document.querySelectorAll( button + '[aria-pressed]' );
		for ( var i = 0; i < buttons.length; i++ ) {
			buttons[ i ].setAttribute( 'aria-pressed', root.getAttribute( 'data-lamplighter' ) === 'dark' ? 'true' : 'false' );
		}
	}

	function apply( scheme ) {
		root.setAttribute( 'data-lamplighter', scheme );
		pressed();
		// The theme-color tags printed just before this script.
		if ( config.colors ) {
			[].forEach.call( document.querySelectorAll( 'meta[name="theme-color"]' ), function ( meta ) {
				meta.setAttribute( 'content', config.colors[ scheme ] );
			} );
		}
		document.dispatchEvent( new CustomEvent( 'lamplighter', { detail: scheme } ) );
	}

	function initial() {
		if ( stored() ) {
			return stored();
		}
		if ( config.system ) {
			return query.matches ? 'dark' : 'light';
		}
		return config.default;
	}

	apply( initial() );

	// Follow the system while the visitor hasn't chosen.
	query.addEventListener(
		'change',
		function () {
			apply( initial() );
		}
	);

	// Keep other tabs in step.
	window.addEventListener(
		'storage',
		function ( event ) {
			if ( event.key === key ) {
				apply( initial() );
			}
		}
	);

	// The toggles are drawn after this script runs.
	document.addEventListener( 'DOMContentLoaded', pressed );

	document.addEventListener(
		'click',
		function ( event ) {
			if ( event.target.closest && event.target.closest( button ) ) {
				window.lamplighter.toggle();
			}
		}
	);

	window.lamplighter = {
		get: function () {
			return root.getAttribute( 'data-lamplighter' );
		},
		set: function ( scheme ) {
			// A choice that matches the system setting isn't kept, so the
			// site goes back to following the system.
			try {
				if ( config.system && scheme === ( query.matches ? 'dark' : 'light' ) ) {
					localStorage.removeItem( key );
				} else {
					localStorage.setItem( key, scheme );
				}
			} catch ( e ) {
			}
			apply( scheme );
		},
		// Not through `this`, so the function also works when it's passed
		// around on its own (as an event handler, say).
		toggle: function () {
			window.lamplighter.set( window.lamplighter.get() === 'dark' ? 'light' : 'dark' );
		},
	};
} )
