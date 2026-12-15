<?php
/**
 * Renders the toggle. The wrapper takes the layout, margin, typography and
 * text color; the button takes the border, padding and block gap.
 *
 * @package Lamplighter
 */

defined( 'ABSPATH' ) || exit;

if ( lamplighter_enqueue( $attributes ) ) {
	$lamplighter_style    = $attributes['style'] ?? array();
	$lamplighter_position = $attributes['labelPosition'];
	$lamplighter_label    = 'none' === $lamplighter_position ? '' : trim( $attributes['label'] );
	$lamplighter_text     = $lamplighter_label ? '<span class="wp-block-lamplighter-dark-mode-toggle__label">' . esc_html( $lamplighter_label ) . '</span>' : '';
	$lamplighter_button   = wp_style_engine_get_styles(
		array(
			'border'  => ( $lamplighter_style['border'] ?? array() ) + ( empty( $attributes['borderColor'] ) ? array() : array( 'color' => 'var:preset|color|' . $attributes['borderColor'] ) ),
			'spacing' => array( 'padding' => $lamplighter_style['spacing']['padding'] ?? null ),
		)
	);
	// Block spacing sets the gap between the icon and the text.
	$lamplighter_gap = $lamplighter_style['spacing']['blockGap'] ?? '';
	if ( is_string( $lamplighter_gap ) && $lamplighter_gap ) {
		$lamplighter_button['css'] = ( $lamplighter_button['css'] ?? '' ) . 'gap:' . preg_replace( '/^var:preset\|([\w-]+)\|([\w-]+)$/', 'var(--wp--preset--$1--$2)', $lamplighter_gap ) . ';';
	}
	printf(
		'<div %s><button type="button" class="%s"%s aria-pressed="false"%s>%s<span class="wp-block-lamplighter-dark-mode-toggle__icon" aria-hidden="true"></span>%s</button></div>',
		get_block_wrapper_attributes(), // phpcs:ignore WordPress.Security.EscapeOutput
		esc_attr( trim( 'wp-block-lamplighter-dark-mode-toggle__button ' . ( $lamplighter_button['classnames'] ?? '' ) ) ),
		empty( $lamplighter_button['css'] ) ? '' : ' style="' . esc_attr( $lamplighter_button['css'] ) . '"',
		$lamplighter_label ? '' : ' aria-label="' . esc_attr__( 'Dark colors', 'lamplighter' ) . '"',
		'before' === $lamplighter_position ? $lamplighter_text : '', // phpcs:ignore WordPress.Security.EscapeOutput
		'after' === $lamplighter_position ? $lamplighter_text : '' // phpcs:ignore WordPress.Security.EscapeOutput
	);
}
