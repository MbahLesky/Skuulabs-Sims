// Config for the Rates of reaction sim. shell.js reads it through window.SKUU_CONFIG.
// The id must match the folder name (the slug).
window.SKUU_CONFIG = {
    id: 'rates-of-reaction',
    title: {
        en: 'Rates of reaction: temperature',
        fr: 'Vitesse de réaction : la température'
    },
    subject: {
        en: 'Chemistry',
        fr: 'Chimie'
    },
    description: {
        en: 'Time how long the cross takes to disappear as sodium thiosulfate reacts with hydrochloric acid at several temperatures, and see how temperature changes the rate.',
        fr: 'Mesurez le temps de disparition de la croix quand le thiosulfate de sodium réagit avec l’acide chlorhydrique à plusieurs températures, et voyez comment la température change la vitesse.'
    },
    version: '1.0.0',
    // The sim's code, by job, in parts/. The build joins them, in this order, with sim.js last.
    parts: ['state.js', 'words.js', 'layout.js', 'actions.js', 'flow.js', 'drawing.js',
        'pointer.js', 'sounds.js', 'graph.js', 'panel.js', 'results.js'],
    // The build includes only these (plus everything in core)
    components: [
        'materials/water',
        'materials/glass',
        'glassware/reagent-bottle',
        'glassware/graduated-cylinder',
        'glassware/conical-flask',
        'glassware/beaker',
        'fittings/water-bath',
        'fittings/cross-paper',
        'measurement/meniscus-lens',
        'measurement/thermometer',
        'measurement/stopwatch'
    ]
};
