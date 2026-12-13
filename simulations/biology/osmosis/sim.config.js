// Config for the Osmosis sim. shell.js reads it through window.SKUU_CONFIG.
// The id must match the folder name (the slug).
window.SKUU_CONFIG = {
    id: 'osmosis',
    title: {
        en: 'Osmosis in potato strips',
        fr: 'L’osmose dans des frites de pomme de terre'
    },
    subject: {
        en: 'Biology',
        fr: 'Biologie'
    },
    description: {
        en: 'Weigh strips of potato before and after soaking them in sucrose solutions, plot the percentage change in mass against the concentration and find where it crosses zero.',
        fr: 'Pesez des frites de pomme de terre avant et après les avoir laissées dans des solutions de saccharose, tracez la variation de masse en pourcentage en fonction de la concentration et trouvez où elle s’annule.'
    },
    version: '1.0.0',
    // The sim's code, by job, in parts/. The build joins them, in this order, with sim.js last.
    parts: ['state.js', 'words.js', 'layout.js', 'actions.js', 'flow.js', 'drawing.js',
        'pointer.js', 'sounds.js', 'graph.js', 'panel.js', 'results.js'],
    // The build includes only these (plus everything in core)
    components: [
        'materials/water',
        'materials/glass',
        'materials/potato-strip',
        'glassware/test-tube',
        'glassware/beaker',
        'fittings/test-tube-rack',
        'fittings/white-tile',
        'fittings/paper-towel',
        'measurement/mass-balance',
        'measurement/stopwatch'
    ]
};
