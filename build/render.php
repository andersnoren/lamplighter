<?php
/**
 * Renders the toggle.
 *
 * @package Lamplighter
 */

defined( 'ABSPATH' ) || exit;

if ( lamplighter_enqueue( $attributes ) ) {
	$lamplighter_position = $attributes['labelPosition'];
	$lamplighter_label    = 'none' === $lamplighter_position ? '' : trim( $attributes['label'] );
	$lamplighter_text     = $lamplighter_label ? '<span class="wp-block-lamplighter-dark-mode-toggle__label">' . esc_html( $lamplighter_label ) . '</span>' : '';
	printf(
		'<div %s><button type="button" class="wp-block-lamplighter-dark-mode-toggle__button" aria-pressed="false"%s>%s<span class="wp-block-lamplighter-dark-mode-toggle__icon" aria-hidden="true"></span>%s</button></div>',
		get_block_wrapper_attributes(), // phpcs:ignore WordPress.Security.EscapeOutput
		$lamplighter_label ? '' : ' aria-label="' . esc_attr__( 'Dark colors', 'lamplighter' ) . '"',
		'before' === $lamplighter_position ? $lamplighter_text : '', // phpcs:ignore WordPress.Security.EscapeOutput
		'after' === $lamplighter_position ? $lamplighter_text : '' // phpcs:ignore WordPress.Security.EscapeOutput
	);
}
