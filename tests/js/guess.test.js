/**
 * Tests for the first guess at a palette for the other side.
 */
import { describe, expect, it } from 'vitest';

import guess from '../../src/guess';
import { contrast, luminance, parse } from '../../src/color';

const ratio = ( a, b ) => contrast( parse( a ).rgb, parse( b ).rgb );
const lightness = ( color ) => luminance( parse( color ).rgb );

describe( 'guess', () => {
	const light = {
		background: '#ffffff',
		foreground: '#111111',
		accent: '#3858e9',
	};
	const dark = guess( light, light.background, light.foreground );

	it( 'turns a light palette dark', () => {
		expect( dark ).toEqual( {
			background: '#141414',
			foreground: '#e8e8e8',
			accent: '#7698fd',
		} );
	} );

	it( 'keeps text and accents readable on the new background', () => {
		expect( ratio( dark.foreground, dark.background ) ).toBeGreaterThan(
			7
		);
		expect( ratio( dark.accent, dark.background ) ).toBeGreaterThanOrEqual(
			4.5
		);
	} );

	it( 'turns a dark palette light', () => {
		const colors = {
			base: '#101010',
			contrast: '#f5f5f5',
			accent: '#ffd400',
		};
		const result = guess( colors, colors.base, colors.contrast );
		expect( lightness( result.base ) ).toBeGreaterThan( 0.9 );
		expect( lightness( result.contrast ) ).toBeLessThan( 0.1 );
		expect( ratio( result.accent, result.base ) ).toBeGreaterThanOrEqual(
			4.5
		);
	} );

	it( 'keeps alpha and leaves other formats alone', () => {
		const colors = {
			base: '#ffffff',
			contrast: '#000000',
			overlay: '#00000080',
			named: 'rgb(1, 2, 3)',
		};
		const result = guess( colors, colors.base, colors.contrast );
		expect( result.overlay ).toMatch( /^#[0-9a-f]{6}80$/ );
		expect( result.named ).toBe( 'rgb(1, 2, 3)' );
	} );

	it( 'gives every color back, by the same slugs', () => {
		expect( Object.keys( dark ) ).toEqual( Object.keys( light ) );
	} );
} );
