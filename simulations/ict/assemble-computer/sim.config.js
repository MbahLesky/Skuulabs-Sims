// Config for the Assemble a computer sim. shell.js reads it through window.SKUU_CONFIG.
// The id must match the folder name (the slug).
window.SKUU_CONFIG = {
    id: 'assemble-computer',
    title: {
        en: 'Assemble a computer',
        fr: 'Assembler un ordinateur'
    },
    subject: {
        en: 'ICT',
        fr: 'Informatique'
    },
    description: {
        en: 'Fit the processor, its cooler, the memory, the storage and the power supply to a motherboard, switch on to test it, and learn what each part does.',
        fr: 'Montez le processeur, son ventirad, la mémoire, le stockage et l’alimentation sur une carte mère, allumez pour tester, et découvrez le rôle de chaque composant.'
    },
    version: '1.0.0',
    // The sim's code, by job, in parts/. The build joins them, in this order, with sim.js last.
    parts: ['state.js', 'words.js', 'layout.js', 'actions.js', 'flow.js', 'drawing.js',
        'pointer.js', 'sounds.js', 'panel.js', 'results.js'],
    // The build includes only these (plus everything in core)
    components: [
        'computing/pc-part',
        'computing/pc-case',
        'computing/monitor'
    ]
};
