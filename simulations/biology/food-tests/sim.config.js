// Config for the Food tests sim. shell.js reads it through window.SKUU_CONFIG.
// The id must match the folder name (the slug).
window.SKUU_CONFIG = {
    id: 'food-tests',
    title: {
        en: 'Food tests',
        fr: 'Tests alimentaires'
    },
    subject: {
        en: 'Biology',
        fr: 'Biologie'
    },
    description: {
        en: 'Test two foods for starch, reducing sugar, protein and fat, as in a GCE O Level practical.',
        fr: 'Recherchez l’amidon, les sucres réducteurs, les protéines et les lipides dans deux aliments, comme à l’épreuve pratique du GCE O Level.'
    },
    version: '1.0.0',
    // The sim's code, by job, in parts/. The build joins them, in this order, with sim.js last.
    parts: ['state.js', 'words.js', 'layout.js', 'actions.js', 'flow.js', 'drawing.js',
        'pointer.js', 'panel.js', 'results.js'],
    // The build includes only these (plus everything in core)
    components: [
        'materials/water',
        'materials/food-reagents',
        'glassware/beaker',
        'glassware/dropper',
        'glassware/reagent-bottle',
        'glassware/test-tube',
        'fittings/test-tube-rack',
        'fittings/water-bath'
    ]
};
