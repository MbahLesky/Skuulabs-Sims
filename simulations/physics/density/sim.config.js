// Config for the Density sim. shell.js reads it through window.SKUU_CONFIG.
// The id must match the folder name (the slug).
window.SKUU_CONFIG = {
    id: 'density',
    title: {
        en: 'Density',
        fr: 'Masse volumique'
    },
    subject: {
        en: 'Physics',
        fr: 'Physique'
    },
    description: {
        en: 'Explore density by measuring the mass and volume of different objects.',
        fr: 'Explorez la masse volumique en mesurant la masse et le volume de différents objets.'
    },
    version: '1.1.0',
    // The sim's code, by job, in parts/. The build joins them, in this order, with sim.js last.
    parts: ['state.js', 'words.js', 'layout.js', 'animation.js', 'sounds.js', 'drawing.js',
        'tap.js', 'actions.js', 'dragging.js', 'panel.js'],
    // The build includes only these (plus everything in core). Water and the solid object are
    // listed because the cylinder and the balance call them.
    components: [
        'glassware/graduated-cylinder',
        'materials/water',
        'materials/solid-object',
        'measurement/mass-balance',
        'fittings/tap',
        'glassware/beaker',
        'measurement/meniscus-lens'
    ]
};