// TEMPORARY test material. Delete once the real water exists.
window.SKUU_LAB = window.SKUU_LAB || {};
window.SKUU_LAB.testMaterial = {
  title: 'Test material',
  category: 'materials',
  description: 'Temporary material to test the Materials section. Draws a circle.',

  draw: function (ctx, box, props) {
    var t = window.SKUU_TOKENS.apparatus;
    var r = Math.min(box.w, box.h) / 2;
    ctx.fillStyle = t[props.colour];
    ctx.beginPath();
    ctx.arc(box.x + box.w / 2, box.y + box.h / 2, r, 0, Math.PI * 2);
    ctx.fill();
  },

  specimens: [{ label: 'Solid face', props: { colour: 'solidFace' } }]
};