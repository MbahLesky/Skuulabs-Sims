// Single source of truth for the look and feel of every sim.
// Change a value here, rebuild, and every sim updates.
// Interface colours follow the Skuulabs brand kit: palette 4, Lab blue (chosen Dec 2026).

module.exports = {
  apparatus: {
    glass:          '#D6EFFF',
    glassHighlight: '#FFFFFF',
    glassOutline:   '#3B4A5A',
    water:          '#A5DAFF',
    waterDeep:      '#5FADED',
    solidFace:      '#B8C2CC',
    solidSide:      '#8D99A5',
    shadow:         'rgba(15, 23, 42, 0.18)',
    outlineWidth:   '2px',
    shadowFade:         'rgba(15, 23, 42, 0)',       // same colour as shadow, fully transparent
    glassHighlightFade: 'rgba(255, 255, 255, 0)',    // same colour as glassHighlight, fully transparent
    solidAluminiumFace: '#D5DCE4',
    solidAluminiumSide: '#A9B4C0',
    solidIronFace:      '#556270',
    solidIronSide:      '#37424F',
    solidCopperFace:    '#D9823B',
    solidCopperSide:    '#A85C23',
    solidGlassFace:     '#B7E0DC',
    solidGlassSide:     '#8CC6C0',
    balanceBody:     '#CBD3DC',
    balanceBodySide: '#9CA8B6',
    balancePan:      '#B4BECA',
    balanceScreen:   '#1B2430',
    balanceDigits:   '#7CF2B8',
    benchTop:   '#E6D8BF',
    benchFront: '#CDB992',
    tapMetal:     '#DCE2E8',
    tapMetalSide: '#9AA6B3',
    tapHandle:    '#1E5FA8',
    // Indicators: the colour each one gives, and its colour half-way through the change
    indicatorPink:   'rgba(226, 64, 150, 0.55)',    // phenolphthalein in alkali
    indicatorYellow: 'rgba(240, 190, 30, 0.55)',    // methyl orange in alkali
    indicatorOrange: 'rgba(238, 128, 32, 0.6)',     // methyl orange at the end point
    indicatorRed:    'rgba(214, 52, 52, 0.55)',     // methyl orange in acid
    whiteTile:      '#FBFBF8',
    whiteTileEdge:  '#D9DCD6',
    rubber:         '#B23A3A',                      // pipette filler
    rubberSide:     '#7E2626',
    labelPaper:     '#FFF8E6',
    // Food tests: the colour each test gives (packages/lab-components/materials/food-reagents.js)
    foodSample:      'rgba(236, 222, 190, 0.35)',   // a food solution: faintly cloudy
    iodineBrown:     'rgba(176, 108, 34, 0.6)',     // iodine solution: yellow-brown
    iodineBlueBlack: 'rgba(22, 26, 64, 0.88)',      // iodine with starch: blue-black
    benedictBlue:    'rgba(38, 110, 214, 0.55)',    // Benedict's solution as it is
    benedictGreen:   'rgba(70, 150, 70, 0.62)',     // a little reducing sugar
    benedictYellow:  'rgba(226, 192, 40, 0.7)',
    benedictOrange:  'rgba(224, 118, 30, 0.75)',
    benedictBrick:   'rgba(166, 50, 28, 0.85)',     // a lot: a brick-red precipitate
    biuretBlue:      'rgba(70, 130, 222, 0.45)',    // biuret solution as it is
    biuretViolet:    'rgba(128, 58, 172, 0.62)',    // with protein: violet (purple)
    emulsionWhite:   'rgba(250, 250, 244, 0.92)',   // fat with ethanol and water: milky white
    rackWood:        '#C9A36B',                     // test-tube rack
    rackWoodSide:    '#9C7A48',
    hotPlate:        '#5B6573',                     // water bath heater
    hotPlateSide:    '#3F4752',
    hotPlateLamp:    '#E4572E',                     // the heater is on
    steam:           'rgba(150, 165, 180, 0.6)',     // steam over the hot water bath
    // Simple pendulum
    thread:          '#4A4036',                     // the pendulum's cotton thread
    bobBrass:        '#D4A93C',                     // the brass bob
    bobBrassSide:    '#9C7622',
    cork:            '#C68B59',                     // the split cork that grips the thread
    corkSide:        '#8F5E35',
    ruleWood:        '#F1E3B8',                     // the metre rule
    ruleInk:         '#2B2B2B',                     // its marks and numbers
    stopwatchBody:   '#2F3A47',                     // the stopwatch case
    stopwatchBodySide: '#1C242E',
    stopwatchButton: '#C9D1DA',                     // its start/stop button
    // Rates of reaction
    sulfurCloud:     'rgba(242, 236, 200, 1)',      // the sulfur that forms: a pale yellow cloud (drawn see-through)
    thermometerLiquid: '#C8323E',                   // the red alcohol in a thermometer
    crossPaper:      '#FCFCF7',                     // the paper the flask stands on
    crossInk:        '#1B1B1B',                     // the cross drawn on it
    // Osmosis
    potatoFlesh:     '#F0DE9C',                     // a strip of potato
    potatoFleshSide: '#D6BE6E',                     // its shaded underside
    potatoCut:       '#F8EDC2',                     // its paler cut ends
    potatoOutline:   '#8A7434',
    wetShine:        'rgba(255, 255, 255, 0.85)',   // liquid on a wet surface: shine and drops
    paperTowel:      '#F8F8F3',                     // a paper towel for blotting
    paperTowelEdge:  '#DCDDD3',                     // its folded edge and embossed dots
    paperTowelDamp:  'rgba(140, 160, 176, 0.32)',   // a damp patch on it
    // Computer assembly (packages/lab-components/computing)
    caseMetal:       '#3A4250',                     // the computer case's frame
    caseMetalSide:   '#262C36',
    caseInside:      '#59626F',                     // the case's inside back panel
    pcb:             '#2E6B48',                     // a circuit board (motherboard, RAM, SSD)
    pcbDark:         '#1F4D33',                     // its shaded edge and tracks
    chip:            '#1B1F24',                     // black chips and slots
    chipText:        '#8A93A0',                     // the faint print on a chip
    gold:            '#D9AE3E',                     // gold contacts and the CPU's triangle mark
    socketPlastic:   '#E7DCC2',                     // the CPU socket and the power connector
    heatsink:        '#C3CBD4',                     // aluminium fins of the CPU cooler
    heatsinkSide:    '#8E99A6',
    fanBlade:        '#2B3038',                     // fan blades
    psuBody:         '#30353D',                     // the power supply's box
    cableBlack:      '#15181C',                     // cables and plugs
    thermalPaste:    '#B9BEC4',                     // thermal paste (grey)
    strapBand:       '#2C62B8',                     // the antistatic wrist strap
    ledGreen:        '#3BE07A',                     // a power light that is on
    ledOff:          '#4B5360',                     // a power light that is off
    screenBezel:     '#20252C',                     // the monitor's frame
    screenOff:       '#0E1115',                     // a monitor with no picture
    screenBios:      '#12306B',                     // the start-up (BIOS) screen
    screenDesktop:   '#2B7A9E',                     // the operating system's desktop
    screenText:      '#E8EEF5',                     // text on the screen
    screenWarn:      '#FFB23E',                     // a warning on the screen
    antistaticMat:   '#7C8794',                     // the antistatic mat the parts lie on
    antistaticMatEdge: '#5E6874',
    // Probability (packages/lab-components/maths)
    dieBody:         '#FBFAF5',                     // a white die
    dieSide:         '#DAD5C7',                     // its shaded sides
    diePip:          '#1E2228',                     // the black dots (pips)
    trayRim:         '#7A5534',                     // the wooden rim of the dice tray
    trayRimDark:     '#5A3D24',
    trayFelt:        '#2F6B4F',                     // the green felt the dice land on
    trayFeltDark:    '#245640',
    cupBody:         '#8A3B2E',                     // the leather dice cup
    cupBodyDark:     '#662A20',
    cupRim:          '#B5594A',
    spinnerBoard:    '#F4F1E8',                     // the spinner's card
    spinnerEdge:     '#3A3F47',                     // its edge and sector lines
    spinnerRed:      '#D9483B',                     // its sectors
    spinnerBlue:     '#3C74C9',
    spinnerYellow:   '#F2C230',
    spinnerGreen:    '#3E9B57',
    spinnerArrow:    '#22272E',                     // the arrow and its pin
  },

  interface: {
    text:       '#1F2937',
    textMuted:  '#5B6573',
    surface:    '#FFFFFF',
    background: '#F4F6F8',
    border:     '#D5DCE3',
    accent:     '#2B4A8B',                      // Skuulabs Lab blue (brand primary)
    good:       '#15803D',                      // a right answer
    bad:        '#B91C1C',                      // a wrong answer
    onAccent:   '#FFFFFF',
    focus:      '#1D4ED8',
    radius:     '8px',
    fontStack:  'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
    fontMono: 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace',
  },

  motion: {
    fast:   '120ms',
    normal: '240ms'
  }
};