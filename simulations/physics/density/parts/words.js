// WORDS: every text the sim shows, in English and French, and number formatting.
// Part of the Density sim. The build joins every file listed in sim.config.js (parts) into
// ONE function, in that order, so they share their variables: state, model, LIM, api ...
// (see parts/state.js). Nothing here leaks into the page.

// ---------- Words ----------

var STRINGS = {
    en: {
        material: 'Material',
        materialTip: 'Material: {name}',
        volume: 'Object volume',
        volumeTip: 'Change the volume of the object',
        mass: 'Object mass',
        massTip: 'Set the mass of a Custom object. For the other materials the mass follows from the material and the volume.',
        startLevel: 'Water in the cylinder',
        startLevelTip: 'Set how much water is in the cylinder straight away',
        flow: 'Tap flow',
        flowTip: 'Open the tap: how many cm³ of water flow into the cylinder each second',
        emptyWater: 'Empty water',
        emptyTip: 'Pour away the water in the cylinder and in the catch beaker',
        zoom: 'Zoom on the water level',
        zoomTip: 'Show the water surface up close. Read the level at the bottom of the curve (the meniscus).',
        overflowing: 'The cylinder is full: the extra water is overflowing into the catch beaker.',
        catchFull: 'The catch beaker is full, so the tap has been closed. Use Empty water to start again.',
        notCovered: 'The water does not cover the object yet, so the rise is less than its volume. Add water.',
        caughtReading: 'Catch beaker: {v} cm³.',
        position: 'Object position',
        posBench: 'Bench',
        posBalance: 'Balance',
        posCylinder: 'Cylinder',
        posBenchTip: 'Put the object on the bench',
        posBalanceTip: 'Put the object on the balance to read its mass',
        posCylinderTip: 'Drop the object into the cylinder',
        dragHint: 'Drag the object onto the balance or into the cylinder, or use the buttons. Turn the tap’s blue handle to let water flow.',
        showCalc: 'Show calculation',
        showCalcTip: 'Show or hide the calculation of mass, volume and density',
        spilled: 'The cylinder was too full: the water the object pushed up ran over into the catch beaker.',
        lockedNote: 'Your experiment has chosen the object and the water level.',
        whereBench: 'The object is on the bench.',
        whereBalance: 'The object is on the balance.',
        whereCylinder: 'The object is in the cylinder.',
        readings: 'Balance: {mass} g. Water level: {level} cm³.'
    },
    fr: {
        material: 'Matériau',
        materialTip: 'Matériau : {name}',
        volume: 'Volume de l’objet',
        volumeTip: 'Modifier le volume de l’objet',
        mass: 'Masse de l’objet',
        massTip: 'Régler la masse d’un objet personnalisé. Pour les autres matériaux, la masse découle du matériau et du volume.',
        startLevel: 'Eau dans l’éprouvette',
        startLevelTip: 'Régler directement la quantité d’eau dans l’éprouvette',
        flow: 'Débit du robinet',
        flowTip: 'Ouvrir le robinet : combien de cm³ d’eau coulent dans l’éprouvette chaque seconde',
        emptyWater: 'Vider l’eau',
        emptyTip: 'Vider l’eau de l’éprouvette et du bécher de récupération',
        zoom: 'Zoom sur le niveau d’eau',
        zoomTip: 'Voir la surface de l’eau de près. Lire le niveau au bas de la courbe (le ménisque).',
        overflowing: 'L’éprouvette est pleine : l’eau en trop déborde dans le bécher de récupération.',
        catchFull: 'Le bécher de récupération est plein, le robinet a été fermé. Utilisez Vider l’eau pour recommencer.',
        notCovered: 'L’eau ne recouvre pas encore l’objet, donc la hausse est inférieure à son volume. Ajoutez de l’eau.',
        caughtReading: 'Bécher de récupération : {v} cm³.',
        position: 'Position de l’objet',
        posBench: 'Paillasse',
        posBalance: 'Balance',
        posCylinder: 'Éprouvette',
        posBenchTip: 'Poser l’objet sur la paillasse',
        posBalanceTip: 'Poser l’objet sur la balance pour lire sa masse',
        posCylinderTip: 'Plonger l’objet dans l’éprouvette',
        dragHint: 'Faites glisser l’objet sur la balance ou dans l’éprouvette, ou utilisez les boutons. Tournez la poignée bleue du robinet pour faire couler l’eau.',
        showCalc: 'Afficher le calcul',
        showCalcTip: 'Afficher ou masquer le calcul de la masse, du volume et de la masse volumique',
        spilled: 'L’éprouvette était trop pleine : l’eau poussée par l’objet a débordé dans le bécher.',
        lockedNote: 'Votre expérience a choisi l’objet et le niveau d’eau.',
        whereBench: 'L’objet est sur la paillasse.',
        whereBalance: 'L’objet est sur la balance.',
        whereCylinder: 'L’objet est dans l’éprouvette.',
        readings: 'Balance : {mass} g. Niveau d’eau : {level} cm³.'
    }
};

// Numbers: a decimal point in English, a comma in French
function fmt(value, decimals) {
    var text = Number(value).toFixed(decimals);
    return lang === 'fr' ? text.replace('.', ',') : text;
}
