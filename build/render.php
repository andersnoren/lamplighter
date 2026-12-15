<?php
/**
 * Renders the toggle: the button is the block's wrapper, so the block
 * supports (typography, border, spacing) style the button itself.
 *
 * @package Lamplighter
 */

defined( 'ABSPATH' ) || exit;

if ( lamplighter_enqueue( $attributes ) ) {
	$lamplighter_position = $attributes['labelPosition'];
	$lamplighter_label    = 'none' === $lamplighter_position ? '' : trim( $attributes['label'] );
	$lamplighter_text     = $lamplighter_label ? '<span class="wp-block-lamplighter-dark-mode-toggle__label">' . esc_html( $lamplighter_label ) . '</span>' : '';
	// Block spacing sets the gap between the icon and the text.
	$lamplighter_gap = $attributes['style']['spacing']['blockGap'] ?? '';
	printf(
		'<button type="button" %s aria-pressed="false"%s>%s<span class="wp-block-lamplighter-dark-mode-toggle__icon" aria-hidden="true"></span>%s</button>',
		get_block_wrapper_attributes( // phpcs:ignore WordPress.Security.EscapeOutput
			is_string( $lamplighter_gap ) && $lamplighter_gap ? array( 'style' => 'gap:' . preg_replace( '/^var:preset\|([\w-]+)\|([\w-]+)$/', 'var(--wp--preset--$1--$2)', $lamplighter_gap ) ) : array()
		),
		$lamplighter_label ? '' : ' aria-label="' . esc_attr__( 'Dark colors', 'lamplighter' ) . '"',
		'before' === $lamplighter_position ? $lamplighter_text : '', // phpcs:ignore WordPress.Security.EscapeOutput
		'after' === $lamplighter_position ? $lamplighter_text : '' // phpcs:ignore WordPress.Security.EscapeOutput
	);
}
