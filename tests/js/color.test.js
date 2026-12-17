/**
 * Tests for the shared color math.
 */
import { describe, expect, it } from 'vitest';

import {
	contrast,
	contrastOn,
	luminance,
	luminanceOf,
	parse,
} from '../../src/color';

describe( 'parse', () => {
	it( 'reads three, four, six and eight digits', () => {
		expect( parse( '#fff' ).srgb ).toEqual( [ 1, 1, 1 ] );
		expect( parse( '#0008' ).alpha ).toBe( '88' );
		expect( parse( '#FF0000' ).srgb ).toEqual( [ 1, 0, 0 ] );
		expect( parse( '#00000080' ).alpha ).toBe( '80' );
	} );

	it( 'rejects anything else', () => {
		[
			'#12',
			'#12345',
			'#1234567',
			'red',
			'rgb(0,0,0)',
			'',
			undefined,
		].forEach( ( value ) => expect( parse( value ) ).toBeNull() );
	} );
} );

describe( 'luminance and contrast', () => {
	it( 'gives black 0 and white 1', () => {
		expect( luminance( parse( '#000' ).rgb ) ).toBe( 0 );
		expect( luminance( parse( '#fff' ).rgb ) ).toBeCloseTo( 1 );
	} );

	it( 'gives black on white 21:1, in either order', () => {
		const black = parse( '#000' ).rgb;
		const white = parse( '#fff' ).rgb;
		expect( contrast( black, white ) ).toBeCloseTo( 21 );
		expect( contrast( white, black ) ).toBeCloseTo( 21 );
	} );

	it( 'matches a known WCAG pair', () => {
		// #767676 on white is the lightest gray that passes AA (4.54:1).
		expect( contrastOn( '#767676', '#ffffff' ) ).toBeCloseTo( 4.54, 2 );
	} );

	it( 'blends a translucent color onto the background first', () => {
		// Black at half strength on white is the gray #7f7f7f.
		expect( contrastOn( '#00000080', '#ffffff' ) ).toBeCloseTo(
			contrastOn( '#7f7f7f', '#ffffff' ),
			5
		);
	} );

	it( 'returns null for colors it cannot read', () => {
		expect( luminanceOf( 'rgb(0,0,0)' ) ).toBeNull();
		expect( contrastOn( '#fff', 'white' ) ).toBeNull();
	} );
} );
