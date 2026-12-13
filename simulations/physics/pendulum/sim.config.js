// Config for the Simple pendulum sim. shell.js reads it through window.SKUU_CONFIG.
// The id must match the folder name (the slug).
window.SKUU_CONFIG = {
    id: 'pendulum',
    title: {
        en: 'Simple pendulum',
        fr: 'Pendule simple'
    },
    subject: {
        en: 'Physics',
        fr: 'Physique'
    },
    description: {
        en: 'Time a simple pendulum at several lengths, plot T² against l and find g, as in a GCE O Level practical.',
        fr: 'Chronométrez un pendule simple pour plusieurs longueurs, tracez T² en fonction de l et déterminez g, comme à l’épreuve pratique du GCE O Level.'
    },
    version: '1.0.0',
    // The sim's code, by job, in parts/. The build joins them, in this order, with sim.js last.
    parts: ['state.js', 'words.js', 'layout.js', 'actions.js', 'flow.js', 'drawing.js',
        'pointer.js', 'graph.js', 'panel.js', 'results.js'],
    // The build includes only these (plus everything in core)
    components: [
        'fittings/retort-stand',
        'fittings/pendulum',
        'measurement/metre-rule',
        'measurement/stopwatch'
    ]
};
