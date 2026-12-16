/**
 * Registers the block and lets it be placed inside the Navigation block.
 */
import { registerBlockType } from '@wordpress/blocks';
import { addFilter } from '@wordpress/hooks';

import metadata from './block.json';
import Edit from './edit';
import icon from './icon';
import './style.scss';
import './editor.scss';

registerBlockType( metadata.name, {
	icon,
	edit: Edit,
	save: () => null,
} );

function allowInNavigation( settings, name ) {
	if ( name !== 'core/navigation' ) {
		return settings;
	}
	return {
		...settings,
		allowedBlocks: [ ...( settings.allowedBlocks || [] ), metadata.name ],
	};
}

addFilter(
	'blocks.registerBlockType',
	'lamplighter/navigation',
	allowInNavigation
);
