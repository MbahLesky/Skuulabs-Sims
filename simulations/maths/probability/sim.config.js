// Config for the Probability sim. shell.js reads it through window.SKUU_CONFIG.
// The id must match the folder name (the slug).
window.SKUU_CONFIG = {
    id: 'probability',
    title: {
        en: 'Probability: dice and spinners',
        fr: 'Probabilités : dés et roulettes'
    },
    subject: {
        en: 'Mathematics',
        fr: 'Mathématiques'
    },
    description: {
        en: 'Throw a die and spin a spinner, tally the results and watch the relative frequency settle towards the probability as the number of trials grows.',
        fr: 'Lancez un dé et faites tourner une roulette, dépouillez les résultats et voyez la fréquence se rapprocher de la probabilité quand le nombre d’essais augmente.'
    },
    version: '1.0.0',
    // The sim's code, by job, in parts/. The build joins them, in this order, with sim.js last.
    parts: ['state.js', 'words.js', 'layout.js', 'actions.js', 'flow.js', 'drawing.js',
        'pointer.js', 'sounds.js', 'panel.js', 'results.js', 'graph.js'],
    // The build includes only these (plus everything in core)
    components: [
        'maths/die',
        'maths/dice-cup',
        'maths/dice-tray',
        'maths/spinner'
    ]
};
