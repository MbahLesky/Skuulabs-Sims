// Config for the Titration sim. shell.js reads it through window.SKUU_CONFIG.
// The id must match the folder name (the slug).
window.SKUU_CONFIG = {
    id: 'titration',
    title: {
        en: 'Acid–base titration',
        fr: 'Dosage acido-basique'
    },
    subject: {
        en: 'Chemistry',
        fr: 'Chimie'
    },
    description: {
        en: 'Find the concentration of an acid by titration, as in a GCE O Level practical.',
        fr: 'Déterminez la concentration d’un acide par un dosage, comme à l’épreuve pratique du GCE O Level.'
    },
    version: '1.1.0',
    // The sim's code, by job, in parts/. The build joins them, in this order, with sim.js last.
    parts: ['state.js', 'words.js', 'layout.js', 'actions.js', 'flow.js', 'drawing.js',
        'pointer.js', 'panel.js', 'results.js'],
    // The build includes only these (plus everything in core)
    components: [
        'materials/water',
        'materials/indicators',
        'glassware/beaker',
        'glassware/burette',
        'glassware/conical-flask',
        'glassware/pipette',
        'glassware/dropper',
        'glassware/reagent-bottle',
        'fittings/funnel',
        'fittings/retort-stand',
        'fittings/white-tile',
        'measurement/meniscus-lens',
        'measurement/eye-level'
    ]
};
