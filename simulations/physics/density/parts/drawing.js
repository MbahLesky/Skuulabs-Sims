// DRAWING: paints the scene from the state and the layout.
// Part of the Density sim. The build joins every file listed in sim.config.js (parts) into
// ONE function, in that order, so they share their variables: state, model, LIM, api ...
// (see parts/state.js). Nothing here leaks into the page.

// ---------- Drawing ----------

function drawBench(ctx, L, w, h) {
    var t = tokens.apparatus;
    var top = L.benchY;
    ctx.save();
    ctx.fillStyle = t.benchTop;
    ctx.fillRect(0, top, w, L.benchTop);
    ctx.fillStyle = t.benchFront;
    ctx.fillRect(0, top + L.benchTop, w, h - top - L.benchTop);
    ctx.strokeStyle = t.glassOutline;
    ctx.lineWidth = parseFloat(t.outlineWidth);
    ctx.beginPath();
    ctx.moveTo(0, top);
    ctx.lineTo(w, top);
    ctx.moveTo(0, top + L.benchTop);
    ctx.lineTo(w, top + L.benchTop);
    ctx.stroke();
    ctx.restore();
}

// A dashed outline around the place the object would land if it were dropped now
function drawDropTarget(ctx, L, target) {
    var lab = window.SKUU_LAB;
    var box = null;
    if (target === model.POSITIONS.balance) {
        box = { x: L.bal.pan.x - 8, y: L.bal.panTop - L.objH - 10, w: L.bal.pan.w + 16, h: L.objH + 14 };
    } else if (target === model.POSITIONS.cylinder) {
        var c = L.cylLay;
        box = { x: c.lipLeft - 6, y: c.tubeTop - 6, w: c.lipRight - c.lipLeft + 12, h: c.baseTop - c.tubeTop + 6 };
    }
    if (!box) return;
    ctx.save();
    ctx.strokeStyle = tokens.interface.accent;
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    lab.shapes.roundedRect(ctx, box.x, box.y, box.w, box.h, 8);
    ctx.stroke();
    ctx.restore();
}

// What the cylinder shows: the water level and where the object is inside it
function cylinderView(L, frame) {
    var lay = L.cylLay;
    function inTube(yb, level) {
        return {
            level: level,
            object: { material: state.material, volume: state.volume, lift: Math.max(0, lay.innerBottom - yb) }
        };
    }
    if (drag) {
        var yb = drag.cy + L.objH / 2;                    // carried by hand: the water follows the object at once
        return drag.inTube ? inTube(yb, Math.min(L.brim, levelForBottom(L, yb))) : { level: state.startLevel };
    }
    if (frame) return frame.mode === 'tube' ? inTube(frame.yb, frame.level) : { level: state.startLevel };
    if (state.position === POS.cylinder) {
        return { level: waterLevel(), object: { material: state.material, volume: state.volume, lift: 0 } };
    }
    return { level: state.startLevel };
}

function draw(ctx, w, h, t) {
    var lab = window.SKUU_LAB;
    var L = sceneLayout(w, h);
    lastLayout = L;
    var a = activeAnim();
    var frame = a ? animFrame(a, L) : null;
    var pos = currentPosition();

    drawBench(ctx, L, w, h);

    lab.massBalance.draw(ctx, L.balBox, {
        mass: model.balanceReading(pos, objectMass()),
        decimals: 0
    });

    var view = cylinderView(L, frame);
    var lay = L.cylLay;
    var surfaceY = lab.graduatedCylinder.yForVolume(lay, view.level, model.LIMITS.capacity);
    var open = state.flow / LIM.flow.max;

    // The catch beaker's back and water, then the tap's stream, so the cylinder's glass and
    // water are drawn over the part of the stream inside the tube
    var caughtNow = frame && frame.caught !== undefined ? frame.caught : state.caught;
    var catchProps = { volume: caughtNow, capacity: LIM.catchCapacity };
    waterSounds(L, view.level, frame, open, caughtNow);
    lab.beaker.drawBack(ctx, L.catchBox, catchProps);
    lab.tap.drawStream(ctx, L.tapLay, open, surfaceY);

    lab.graduatedCylinder.draw(ctx, L.cylBox, {
        volume: view.level,
        capacity: model.LIMITS.capacity,
        object: view.object
    });

    // The overflow runs over the lip and down the outside of the glass into the catch beaker
    if (overflowing && state.flow > 0) drawOverflow(ctx, L, open, caughtNow);
    else if (frame && frame.spilling) drawOverflow(ctx, L, 0.6, caughtNow);
    lab.beaker.drawFront(ctx, L.catchBox, catchProps);

    lab.tap.drawTap(ctx, L.tapLay, open);

    // At rest on the bench or the balance
    if (pos === model.POSITIONS.bench || pos === model.POSITIONS.balance) {
        var r = looseObjectRect(L);
        if (pos === model.POSITIONS.bench) {
            lab.shapes.softShadow(ctx, r.x + r.w / 2, L.benchY, r.w * 0.6, Math.min(L.benchTop * 0.8, r.w * 0.15));
        }
        lab.solidObject.draw(ctx, r, { material: state.material });
    }

    // In the hand: being carried (outside the tube), or gliding to its place
    var hand = null;
    if (drag && !drag.inTube) hand = { cx: drag.cx, cy: drag.cy };
    else if (!drag && frame && frame.mode === 'hand') hand = { cx: frame.cx, cy: frame.cy };
    if (drag) drawDropTarget(ctx, L, drag.over);
    if (hand) {
        lab.solidObject.draw(ctx, { x: hand.cx - L.objW / 2, y: hand.cy - L.objH / 2, w: L.objW, h: L.objH },
            { material: state.material });
    }

    // The lens last, so nothing covers it. A dashed ring on the cylinder shows what it magnifies.
    if (state.zoom) {
        ctx.save();
        ctx.strokeStyle = tokens.interface.accent;
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.ellipse(lay.cx, surfaceY, lay.tubeW * 0.7, lay.tubeW * 0.32, 0, 0, 2 * Math.PI);
        ctx.stroke();
        ctx.restore();
        lab.meniscusLens.draw(ctx, L.lensBox, { level: view.level, max: LIM.capacity });
    }
}

// The overflow: water spills over the left side of the lip and arcs down into the catch
// beaker beside the cylinder. Its width follows the flow.
function drawOverflow(ctx, L, open, caught) {
    var lay = L.cylLay;
    var cl = L.catchLay;
    var t = tokens.apparatus;
    var lw = Math.max(1.5, L.tapLay.mouth.w * 0.6 * Math.sqrt(open));
    var x0 = lay.lipLeft + lw / 2;
    var y0 = lay.lipTop + lw / 2;
    var x1 = cl.cx + cl.w * 0.1;                        // lands a little right of the middle
    var y1 = cl.surfaceY(caught, LIM.catchCapacity);
    ctx.save();
    ctx.strokeStyle = t.waterDeep;
    ctx.globalAlpha = 0.85;
    ctx.lineCap = 'round';
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    // Leaves the lip sideways, then falls: the control point sits level with the lip,
    // straight above where the water lands
    ctx.quadraticCurveTo(x1, y0, x1, y1);
    ctx.stroke();
    ctx.restore();
}
