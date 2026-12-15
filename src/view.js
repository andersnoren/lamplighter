/**
 * The toggle on the front end: flips the colors through window.lamplighter
 * (from the pre-paint script) and keeps every toggle's aria-pressed in step.
 * Toggles with a text for each state have no aria-pressed; their name changes.
 */
const selector = '.wp-block-lamplighter-dark-mode-toggle__button';

function update() {
	const dark = window.lamplighter?.get() === 'dark';
	document
		.querySelectorAll( `${ selector }[aria-pressed]` )
		.forEach( ( button ) => {
			button.setAttribute( 'aria-pressed', dark ? 'true' : 'false' );
		} );
}

document.addEventListener( 'click', ( event ) => {
	if ( event.target.closest( selector ) ) {
		window.lamplighter?.toggle();
	}
} );

document.addEventListener( 'lamplighter', update );
update();
