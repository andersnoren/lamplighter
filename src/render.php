<?php
/**
 * Renders the toggle. The wrapper takes the layout, margin, typography and
 * text color; the button takes the border, padding and block gap.
 *
 * @package Lamplighter
 */

defined( 'ABSPATH' ) || exit;

$lamplighter_default = lamplighter_enqueue();
if ( $lamplighter_default ) {
	$lamplighter_style    = $attributes['style'] ?? array();
	$lamplighter_position = $attributes['labelPosition'];
	$lamplighter_label    = 'none' === $lamplighter_position ? '' : trim( $attributes['label'] );
	$lamplighter_other    = $lamplighter_label ? trim( $attributes['alternateLabel'] ) : '';
	$lamplighter_text     = $lamplighter_label ? '<span class="wp-block-lamplighter-dark-mode-toggle__label">' . esc_html( $lamplighter_label ) . '</span>' : '';
	// A second text for the palette switched to: CSS shows the one that
	// matches the colors, and the changing name replaces aria-pressed.
	$lamplighter_swap = $lamplighter_other && $lamplighter_other !== $lamplighter_label;
	if ( $lamplighter_swap ) {
		$lamplighter_text = sprintf(
			'<span class="wp-block-lamplighter-dark-mode-toggle__label" data-scheme="%s">%s</span><span class="wp-block-lamplighter-dark-mode-toggle__label" data-scheme="%s">%s</span>',
			esc_attr( $lamplighter_default ),
			esc_html( $lamplighter_label ),
			'dark' === $lamplighter_default ? 'light' : 'dark',
			esc_html( $lamplighter_other )
		);
	}
	$lamplighter_button = wp_style_engine_get_styles(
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
		'<div %s><button type="button" class="%s"%s%s%s>%s<span class="wp-block-lamplighter-dark-mode-toggle__icon" aria-hidden="true"></span>%s</button></div>',
		get_block_wrapper_attributes(), // phpcs:ignore WordPress.Security.EscapeOutput
		esc_attr( trim( 'wp-block-lamplighter-dark-mode-toggle__button ' . ( $lamplighter_button['classnames'] ?? '' ) . ( str_contains( $attributes['className'] ?? '', 'is-style-button' ) ? ' wp-element-button' : '' ) ) ),
		empty( $lamplighter_button['css'] ) ? '' : ' style="' . esc_attr( $lamplighter_button['css'] ) . '"',
		$lamplighter_swap ? '' : ' aria-pressed="false"',
		$lamplighter_label ? '' : ' aria-label="' . esc_attr__( 'Dark colors', 'lamplighter' ) . '"',
		'before' === $lamplighter_position ? $lamplighter_text : '', // phpcs:ignore WordPress.Security.EscapeOutput
		'after' === $lamplighter_position ? $lamplighter_text : '' // phpcs:ignore WordPress.Security.EscapeOutput
	);
}
