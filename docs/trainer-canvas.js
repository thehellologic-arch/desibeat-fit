// Dual-Trainer Beat-Synced Kinematic Studio Renderer
// Styled after a clean, bright living-room TV guided cardio studio:
// Soft architectural studio backdrop, crisp dark workout mats,
// vibrant marigold/mustard activewear tops + charcoal leggings,
// and real-time beat-locked animation for both Full Energy & Low-Impact trainers.

class TrainerStudioCanvas {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.moveId = 'sideSquatTap';
    this.viewMode = 'dual'; // 'dual' | 'high' | 'low'
    this.beatPhase = 0;
    this.totalBeats = 0;
    this.isPlaying = false;
    this.pulseEnergy = 0;

    // Smooth pose interpolation state for both trainers
    this.prevPoseHigh = null;
    this.prevPoseLow = null;

    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(320, Math.floor(rect.width));
    const h = Math.max(240, Math.floor(rect.height));
    if (this.canvas.width !== Math.floor(w * dpr) || this.canvas.height !== Math.floor(h * dpr)) {
      this.canvas.width = Math.floor(w * dpr);
      this.canvas.height = Math.floor(h * dpr);
    }
    this.width = w;
    this.height = h;
    this.dpr = dpr;
  }

  setMove(moveId) {
    this.moveId = moveId || 'sideSquatTap';
  }

  setViewMode(mode) {
    this.viewMode = mode || 'dual';
  }

  triggerBeatPulse() {
    this.pulseEnergy = 1;
  }

  render(beatState, isPlaying) {
    this.isPlaying = isPlaying;
    this.beatPhase = beatState.phase;
    this.totalBeats = beatState.totalBeats;
    this.pulseEnergy *= 0.88;

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    const W = this.width;
    const H = this.height;

    this._drawStudioEnvironment(ctx, W, H);

    // Determine responsive full-screen trainer layout with guaranteed top safe-zone
    const isPortrait = H > W * 1.05;
    const topSafe = isPortrait ? Math.max(92, H * 0.13) : Math.max(82, H * 0.15);
    const bottomSafe = isPortrait ? Math.max(64, H * 0.11) : Math.max(52, H * 0.1);
    const usableH = Math.max(220, H - topSafe - bottomSafe);

    // Trainer total anatomical height from feet (0) to top of raised hands/head is ~235 units
    const maxScaleByH = usableH / 235;
    let trainerScale;
    if (this.viewMode === 'dual') {
      const maxScaleByW = isPortrait ? (W * 0.46) / 132 : (W * 0.42) / 162;
      trainerScale = Math.min(maxScaleByH, maxScaleByW);
    } else {
      const maxScaleByW = isPortrait ? (W * 0.86) / 145 : (W * 0.72) / 155;
      trainerScale = Math.min(maxScaleByH, maxScaleByW);
    }
    trainerScale = Math.max(0.8, Math.min(2.85, trainerScale));

    // Vertically center the trainer figure cleanly within the usable studio zone
    const figureHeightPx = 225 * trainerScale;
    const extraVert = Math.max(0, usableH - figureHeightPx);
    const floorY = topSafe + extraVert * 0.55 + figureHeightPx;

    // Animation cycle (2 beats = 1 full left-right groove cycle)
    const t = isPlaying ? this.totalBeats * Math.PI : Math.sin(performance.now() * 0.0018) * 0.25;

    if (this.viewMode === 'dual') {
      const leftX = isPortrait ? W * 0.27 : W * 0.31;
      const rightX = isPortrait ? W * 0.73 : W * 0.69;
      const matW = isPortrait ? Math.min(W * 0.42, 180 * trainerScale) : Math.min(W * 0.34, 220 * trainerScale);
      const matH = 22 * Math.min(trainerScale, 1.5);

      this._drawMat(ctx, leftX, floorY, matW, matH, '#1F242D', this.pulseEnergy);
      this._drawMat(ctx, rightX, floorY, matW, matH, '#1F242D', this.pulseEnergy * 0.6);

      const poseHigh = this._computePose(this.moveId, t, false, isPlaying);
      const poseLow = this._computePose(this.moveId, t, true, isPlaying);

      this.prevPoseHigh = this._lerpPose(this.prevPoseHigh, poseHigh, 0.22);
      this.prevPoseLow = this._lerpPose(this.prevPoseLow, poseLow, 0.22);

      this._drawTrainer(ctx, leftX, floorY, trainerScale, this.prevPoseHigh, {
        topColor: '#F5B82E',
        topShade: '#DF9B12',
        leggingColor: '#232832',
        shoeColor: '#C8F135',
        skin: '#D69A73',
        skinShade: '#BC7E58',
        hair: '#221C1B',
        ponytailSide: -1
      });

      this._drawTrainer(ctx, rightX, floorY, trainerScale, this.prevPoseLow, {
        topColor: '#F5B82E',
        topShade: '#DF9B12',
        leggingColor: '#2B313D',
        shoeColor: '#F4F6F8',
        skin: '#CE916B',
        skinShade: '#B47651',
        hair: '#1D1817',
        ponytailSide: 1
      });

      const leftTag = isPortrait ? 'HIGH' : 'FULL ENERGY';
      const rightTag = isPortrait ? 'NO-JUMP' : 'LOW IMPACT • NO-JUMP';
      this._drawMatTag(ctx, leftX, floorY + Math.max(22, 22 * Math.min(trainerScale, 1.4)), leftTag, '#1E242E', '#FFFFFF');
      this._drawMatTag(ctx, rightX, floorY + Math.max(22, 22 * Math.min(trainerScale, 1.4)), rightTag, '#FFFFFF', '#2D3748', true);
    } else {
      const isLow = this.viewMode === 'low';
      const centerX = W * 0.5;
      const matW = isPortrait ? Math.min(W * 0.74, 240 * trainerScale) : Math.min(W * 0.44, 280 * trainerScale);
      this._drawMat(ctx, centerX, floorY, matW, 24 * Math.min(trainerScale, 1.5), '#1F242D', this.pulseEnergy);

      const targetPose = this._computePose(this.moveId, t, isLow, isPlaying);
      if (isLow) {
        this.prevPoseLow = this._lerpPose(this.prevPoseLow, targetPose, 0.22);
      } else {
        this.prevPoseHigh = this._lerpPose(this.prevPoseHigh, targetPose, 0.22);
      }

      this._drawTrainer(ctx, centerX, floorY, trainerScale, isLow ? this.prevPoseLow : this.prevPoseHigh, {
        topColor: '#F5B82E',
        topShade: '#DF9B12',
        leggingColor: '#232832',
        shoeColor: isLow ? '#F4F6F8' : '#C8F135',
        skin: '#D49870',
        skinShade: '#BA7C56',
        hair: '#201A19',
        ponytailSide: 1
      });

      this._drawMatTag(
        ctx,
        centerX,
        floorY + Math.max(24, 24 * Math.min(trainerScale, 1.4)),
        isLow ? 'LOW IMPACT • NO-JUMP' : 'FULL ENERGY',
        isLow ? '#FFFFFF' : '#1E242E',
        isLow ? '#2D3748' : '#FFFFFF',
        isLow
      );
    }

    ctx.restore();
  }

  _drawStudioEnvironment(ctx, W, H) {
    const horizonY = H * 0.72;

    // Bright daylight fitness studio wall
    const wallGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
    wallGrad.addColorStop(0, '#EDF1F5');
    wallGrad.addColorStop(1, '#E1E7EE');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, W, horizonY);

    // Subtle soft studio spotlight glow behind trainers
    const spotGrad = ctx.createRadialGradient(W * 0.5, H * 0.42, 20, W * 0.5, H * 0.45, W * 0.52);
    spotGrad.addColorStop(0, `rgba(255, 250, 235, ${0.72 + this.pulseEnergy * 0.18})`);
    spotGrad.addColorStop(1, 'rgba(237, 241, 245, 0)');
    ctx.fillStyle = spotGrad;
    ctx.fillRect(0, 0, W, horizonY);

    // Subtle studio floor with clean horizon line
    const floorGrad = ctx.createLinearGradient(0, horizonY, 0, H);
    floorGrad.addColorStop(0, '#D4DCE4');
    floorGrad.addColorStop(0.25, '#DFE5EC');
    floorGrad.addColorStop(1, '#CFD8E1');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, horizonY, W, H - horizonY);

    // Crisp subtle baseboard seam
    ctx.strokeStyle = 'rgba(130, 145, 165, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    ctx.lineTo(W, horizonY);
    ctx.stroke();
  }

  _drawMat(ctx, cx, cy, w, h, color, pulse) {
    ctx.save();
    // Soft mat drop shadow
    ctx.fillStyle = 'rgba(25, 32, 44, 0.14)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + h * 0.35, w * 0.53, h * 0.58, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle rhythmic marigold aura on beat
    if (pulse > 0.04) {
      ctx.strokeStyle = `rgba(245, 184, 46, ${pulse * 0.55})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(cx, cy, w * (0.52 + (1 - pulse) * 0.05), h * (0.58 + (1 - pulse) * 0.16), 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Perspective trapezoid yoga mat (just like screenshot)
    const topW = w * 0.86;
    const botW = w;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(cx - topW / 2, cy - h * 0.42);
    ctx.lineTo(cx + topW / 2, cy - h * 0.42);
    ctx.lineTo(cx + botW / 2, cy + h * 0.48);
    ctx.lineTo(cx - botW / 2, cy + h * 0.48);
    ctx.closePath();
    ctx.fill();

    // Mat top subtle sheen
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.beginPath();
    ctx.moveTo(cx - topW / 2 + 6, cy - h * 0.34);
    ctx.lineTo(cx + topW / 2 - 6, cy - h * 0.34);
    ctx.lineTo(cx + botW / 2 - 12, cy - h * 0.05);
    ctx.lineTo(cx - botW / 2 + 12, cy - h * 0.05);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  _drawMatTag(ctx, cx, cy, label, bg, fg, bordered = false) {
    ctx.save();
    ctx.font = '600 11.5px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif';
    const padX = 12;
    const textW = ctx.measureText(label).width;
    const w = textW + padX * 2;
    const h = 24;
    const x = cx - w / 2;
    const y = cy - h / 2;

    ctx.fillStyle = bg;
    this._roundRect(ctx, x, y, w, h, 999);
    ctx.fill();

    if (bordered) {
      ctx.strokeStyle = 'rgba(30, 36, 46, 0.16)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, cx, cy + 0.5);
    ctx.restore();
  }

  // Returns normalized skeleton coordinates relative to mat center (0, 0), +Y is DOWN, feet around y=0
  _computePose(moveId, t, isLowImpact, isPlaying) {
    const s = Math.sin(t);         // -1..1 (1 full left-right cycle every 2 beats)
    const c = Math.cos(t);
    const b2 = Math.abs(Math.sin(t)); // 0..1 on every single beat
    const fast = Math.sin(t * 2);  // every beat oscillation
    const amp = isLowImpact ? 0.58 : 1.0;

    // Default athletic standing pose
    const pose = {
      hipX: 0,
      hipY: -102,
      torsoLean: 0,
      shoulderYOffset: 0,
      headTilt: 0,
      ponytailSwing: 0,
      // Feet relative to mat center
      lFootX: -20, lFootY: 0,
      rFootX: 20,  rFootY: 0,
      // Knee hints (outward bend)
      lKneeOut: -8, rKneeOut: 8,
      // Hands relative to shoulder center (shoulderX, shoulderY)
      lHandX: -34, lHandY: 44,
      rHandX: 34,  rHandY: 44,
      // Elbow hints
      lElbowX: -28, lElbowY: 22,
      rElbowX: 28,  rElbowY: 22
    };

    if (!isPlaying) {
      // Gentle breathing idle stance
      pose.hipY = -102 + Math.sin(t * 2) * 1.5;
      pose.lHandX = -32; pose.lHandY = 48;
      pose.rHandX = 32;  pose.rHandY = 48;
      return pose;
    }

    switch (moveId) {
      case 'sideSquatTap': {
        // Exact iconic move from user's screenshot! Side-to-side athletic squat groove
        const squatDepth = (isLowImpact ? 14 : 26) * b2;
        pose.hipX = s * (isLowImpact ? 24 : 36);
        pose.hipY = -98 + squatDepth;
        pose.torsoLean = s * 0.08;
        pose.lFootX = pose.hipX - (26 + b2 * 14 * amp);
        pose.rFootX = pose.hipX + (26 + b2 * 14 * amp);
        pose.lKneeOut = -18 * amp;
        pose.rKneeOut = 18 * amp;
        // Hands resting/pumping near knees/thighs just like the screenshot!
        pose.lHandX = -30 - b2 * 6;
        pose.lHandY = 42 + squatDepth * 0.35;
        pose.rHandX = 30 + b2 * 6;
        pose.rHandY = 42 + squatDepth * 0.35;
        pose.lElbowX = -34; pose.lElbowY = 18;
        pose.rElbowX = 34;  pose.rElbowY = 18;
        pose.ponytailSwing = -s * 14;
        break;
      }

      case 'desiMarch': {
        const liftL = Math.max(0, s);
        const liftR = Math.max(0, -s);
        pose.hipY = -102 - b2 * (isLowImpact ? 2 : 5);
        pose.lFootX = -18;
        pose.rFootX = 18;
        pose.lFootY = -liftL * (isLowImpact ? 18 : 34);
        pose.rFootY = -liftR * (isLowImpact ? 18 : 34);
        pose.lHandX = -30; pose.lHandY = 30 - liftR * 26;
        pose.rHandX = 30;  pose.rHandY = 30 - liftL * 26;
        pose.lElbowX = -30; pose.lElbowY = 18;
        pose.rElbowX = 30;  pose.rElbowY = 18;
        pose.ponytailSwing = s * 6;
        break;
      }

      case 'kajalShoulderPop': {
        // Side step touch + catchy Haryanvi shoulder pops & graceful hands
        pose.hipX = s * (isLowImpact ? 24 : 38);
        pose.hipY = -100 + b2 * 8;
        pose.torsoLean = -s * 0.09;
        pose.headTilt = s * 0.12;
        pose.lFootX = pose.hipX - (16 + Math.max(0, -s) * 20);
        pose.rFootX = pose.hipX + (16 + Math.max(0, s) * 20);
        pose.lFootY = s > 0.3 ? -6 * amp : 0;
        pose.rFootY = s < -0.3 ? -6 * amp : 0;
        // One hand pops up near eye/shoulder ("Aankhya Ka Kajal"), other swings
        pose.lHandX = -36 + s * 10;
        pose.lHandY = -6 + fast * 16 * amp;
        pose.rHandX = 36 + s * 10;
        pose.rHandY = -6 - fast * 16 * amp;
        pose.lElbowX = -44; pose.lElbowY = 16;
        pose.rElbowX = 44;  pose.rElbowY = 16;
        pose.ponytailSwing = -s * 16;
        break;
      }

      case 'desiThumkaSway': {
        // Classic Desi Thumka waist sway + arms raised gracefully
        pose.hipX = s * (isLowImpact ? 18 : 28);
        pose.hipY = -98 + b2 * 10 * amp;
        pose.torsoLean = -s * 0.14;
        pose.headTilt = s * 0.15;
        pose.lFootX = -24;
        pose.rFootX = 24;
        pose.lFootY = s > 0.2 ? -8 * amp : 0;
        pose.rFootY = s < -0.2 ? -8 * amp : 0;
        pose.lHandX = -32 + s * 18;
        pose.lHandY = -44 + b2 * 10;
        pose.rHandX = 32 + s * 18;
        pose.rHandY = -44 + b2 * 10;
        pose.lElbowX = -46 + s * 8; pose.lElbowY = -10;
        pose.rElbowX = 46 + s * 8;  pose.rElbowY = -10;
        pose.ponytailSwing = -s * 20;
        break;
      }

      case 'armJacks': {
        if (isLowImpact) {
          // Zero-jump step-out star jacks
          const outL = Math.max(0, s);
          const outR = Math.max(0, -s);
          const armUp = b2;
          pose.hipX = s * 12;
          pose.hipY = -100 + armUp * 5;
          pose.lFootX = -18 - outL * 28;
          pose.rFootX = 18 + outR * 28;
          pose.lHandX = -26 - (1 - armUp) * 18;
          pose.lHandY = 38 - armUp * 90;
          pose.rHandX = 26 + (1 - armUp) * 18;
          pose.rHandY = 38 - armUp * 90;
          pose.lElbowX = -44; pose.lElbowY = 12 - armUp * 40;
          pose.rElbowX = 44;  pose.rElbowY = 12 - armUp * 40;
        } else {
          // Energetic full jumping jack synced to beat
          const open = b2;
          const jump = Math.sin(open * Math.PI) * 14;
          pose.hipY = -102 - jump;
          pose.lFootX = -14 - open * 28;
          pose.rFootX = 14 + open * 28;
          pose.lFootY = -jump;
          pose.rFootY = -jump;
          pose.lHandX = -14 - (1 - open) * 24;
          pose.lHandY = 44 - open * 104;
          pose.rHandX = 14 + (1 - open) * 24;
          pose.rHandY = 44 - open * 104;
          pose.lElbowX = -44; pose.lElbowY = 10 - open * 46;
          pose.rElbowX = 44;  pose.rElbowY = 10 - open * 46;
          pose.ponytailSwing = open * 10;
        }
        break;
      }

      case 'highKneeClap': {
        const liftL = Math.max(0, s);
        const liftR = Math.max(0, -s);
        const hop = isLowImpact ? 0 : Math.max(0, Math.sin(t * 2)) * 8;
        pose.hipY = -102 - hop;
        pose.torsoLean = (liftL - liftR) * -0.06;
        pose.lFootX = -16;
        pose.rFootX = 16;
        pose.lFootY = -liftL * (isLowImpact ? 32 : 52);
        pose.rFootY = -liftR * (isLowImpact ? 32 : 52);
        pose.lKneeOut = -16 * liftL;
        pose.rKneeOut = 16 * liftR;
        // Clap hands together under lifted knee / overhead rhythm
        const clap = Math.max(liftL, liftR);
        pose.lHandX = -44 + clap * 38;
        pose.rHandX = 44 - clap * 38;
        pose.lHandY = -12 + clap * 46;
        pose.rHandY = -12 + clap * 46;
        pose.lElbowX = -44; pose.lElbowY = 12;
        pose.rElbowX = 44;  pose.rElbowY = 12;
        pose.ponytailSwing = (liftR - liftL) * 10;
        break;
      }

      case 'bhangraBounce': {
        const bounce = b2 * (isLowImpact ? 6 : 16);
        pose.hipX = s * (isLowImpact ? 14 : 22);
        pose.hipY = -100 - bounce * 0.5 + (1 - b2) * 8;
        pose.torsoLean = s * 0.1;
        pose.lFootX = -22 + s * 10;
        pose.rFootX = 22 + s * 10;
        pose.lFootY = s > 0 ? -Math.abs(s) * (isLowImpact ? 10 : 24) : 0;
        pose.rFootY = s < 0 ? -Math.abs(s) * (isLowImpact ? 10 : 24) : 0;
        // Iconic raised Bhangra / Desi celebration arms pumping on beat
        pose.lHandX = -42 + fast * 6;
        pose.lHandY = -48 - bounce * 0.9;
        pose.rHandX = 42 - fast * 6;
        pose.rHandY = -48 - bounce * 0.9;
        pose.lElbowX = -48; pose.lElbowY = -14 - bounce * 0.5;
        pose.rElbowX = 48;  pose.rElbowY = -14 - bounce * 0.5;
        pose.ponytailSwing = -s * 16;
        break;
      }

      case 'heelTapKicks': {
        const kickL = Math.max(0, s);
        const kickR = Math.max(0, -s);
        pose.hipX = s * 16;
        pose.hipY = -100 + b2 * (isLowImpact ? 4 : 9);
        pose.lFootX = -20 - kickL * 14;
        pose.rFootX = 20 + kickR * 14;
        pose.lFootY = -kickL * (isLowImpact ? 24 : 44);
        pose.rFootY = -kickR * (isLowImpact ? 24 : 44);
        // Arm pull-back row synced to heel kicks
        const pull = b2;
        pose.lHandX = -24 - pull * 18;
        pose.rHandX = 24 + pull * 18;
        pose.lHandY = 24 - pull * 8;
        pose.rHandY = 24 - pull * 8;
        pose.lElbowX = -42; pose.lElbowY = 26;
        pose.rElbowX = 42;  pose.rElbowY = 26;
        pose.ponytailSwing = -s * 10;
        break;
      }

      case 'diagonalPunch': {
        const punchL = Math.max(0, s);
        const punchR = Math.max(0, -s);
        pose.hipX = -s * 12;
        pose.hipY = -98 + b2 * 10 * amp;
        pose.torsoLean = -s * 0.14;
        pose.lFootX = -28;
        pose.rFootX = 28;
        pose.lKneeOut = -10;
        pose.rKneeOut = 10;
        // Cross diagonal punches
        pose.lHandX = -22 + punchL * 68 * amp;
        pose.lHandY = 14 - punchL * 24;
        pose.rHandX = 22 - punchR * 68 * amp;
        pose.rHandY = 14 - punchR * 24;
        pose.lElbowX = -32 + punchL * 32; pose.lElbowY = 18;
        pose.rElbowX = 32 - punchR * 32;  pose.rElbowY = 18;
        pose.ponytailSwing = s * 14;
        break;
      }

      case 'sumoSquatPulse': {
        const pulse = b2;
        const depth = (isLowImpact ? 14 : 26) + pulse * (isLowImpact ? 8 : 14);
        pose.hipY = -100 + depth;
        pose.lFootX = -42;
        pose.rFootX = 42;
        pose.lKneeOut = -26;
        pose.rKneeOut = 26;
        // Hands clasped/pumping at chest
        pose.lHandX = -10;
        pose.rHandX = 10;
        pose.lHandY = 12 - pulse * 8;
        pose.rHandY = 12 - pulse * 8;
        pose.lElbowX = -36; pose.lElbowY = 18;
        pose.rElbowX = 36;  pose.rElbowY = 18;
        pose.ponytailSwing = pulse * 6;
        break;
      }

      case 'sideCrunch': {
        const crunchL = Math.max(0, s);
        const crunchR = Math.max(0, -s);
        pose.hipY = -102;
        pose.torsoLean = (crunchR - crunchL) * 0.22 * amp;
        pose.lFootX = -22 - crunchL * 14;
        pose.rFootX = 22 + crunchR * 14;
        pose.lFootY = -crunchL * (isLowImpact ? 24 : 44);
        pose.rFootY = -crunchR * (isLowImpact ? 24 : 44);
        pose.lKneeOut = -28 * crunchL;
        pose.rKneeOut = 28 * crunchR;
        // Hands behind/near head, elbow dips toward knee
        pose.lHandX = -24; pose.lHandY = -26 + crunchL * 18;
        pose.rHandX = 24;  pose.rHandY = -26 + crunchR * 18;
        pose.lElbowX = -46; pose.lElbowY = -10 + crunchL * 26;
        pose.rElbowX = 46;  pose.rElbowY = -10 + crunchR * 26;
        pose.ponytailSwing = (crunchR - crunchL) * 14;
        break;
      }

      case 'coolDownSway': {
        const slowS = Math.sin(t * 0.5);
        const breath = (Math.sin(t * 0.5 - Math.PI / 2) + 1) * 0.5;
        pose.hipX = slowS * 16;
        pose.hipY = -102 + (1 - breath) * 4;
        pose.torsoLean = slowS * 0.06;
        pose.lFootX = -24;
        pose.rFootX = 24;
        pose.lHandX = -46 + breath * 20;
        pose.rHandX = 46 - breath * 20;
        pose.lHandY = 30 - breath * 82;
        pose.rHandY = 30 - breath * 82;
        pose.lElbowX = -48; pose.lElbowY = 4 - breath * 36;
        pose.rElbowX = 48;  pose.rElbowY = 4 - breath * 36;
        pose.ponytailSwing = -slowS * 8;
        break;
      }
    }

    return pose;
  }

  _lerpPose(prev, next, alpha) {
    if (!prev) return { ...next };
    const out = {};
    for (const k of Object.keys(next)) {
      out[k] = prev[k] + (next[k] - prev[k]) * alpha;
    }
    return out;
  }

  _drawTrainer(ctx, cx, floorY, scale, p, palette) {
    ctx.save();
    ctx.translate(cx, floorY);
    ctx.scale(scale, scale);

    // Compute key anatomical joints
    const hipX = p.hipX;
    const hipY = p.hipY;

    const torsoLen = 62;
    const shX = hipX + Math.sin(p.torsoLean) * torsoLen;
    const shY = hipY - Math.cos(p.torsoLean) * torsoLen;

    const lHipX = hipX - 11;
    const rHipX = hipX + 11;
    const lShX = shX - 18;
    const rShX = shX + 18;

    // Knees (midpoints pushed outward/forward cleanly)
    const lKneeX = (lHipX + p.lFootX) * 0.5 + p.lKneeOut;
    const lKneeY = (hipY + p.lFootY) * 0.5 - 4;
    const rKneeX = (rHipX + p.rFootX) * 0.5 + p.rKneeOut;
    const rKneeY = (hipY + p.rFootY) * 0.5 - 4;

    // Elbows & hands
    const lElbX = shX + p.lElbowX;
    const lElbY = shY + p.lElbowY;
    const rElbX = shX + p.rElbowX;
    const rElbY = shY + p.rElbowY;

    const lHandX = shX + p.lHandX;
    const lHandY = shY + p.lHandY;
    const rHandX = shX + p.rHandX;
    const rHandY = shY + p.rHandY;

    // Head center
    const headX = shX + Math.sin(p.torsoLean + p.headTilt) * 26;
    const headY = shY - Math.cos(p.torsoLean + p.headTilt) * 26;

    // Ground foot contact shadows
    this._drawFootShadow(ctx, p.lFootX, p.lFootY);
    this._drawFootShadow(ctx, p.rFootX, p.rFootY);

    // Ponytail (behind head, bounces dynamically with beat!)
    ctx.save();
    ctx.fillStyle = palette.hair;
    const ptBaseX = headX + palette.ponytailSide * 10;
    const ptBaseY = headY - 8;
    const ptTipX = ptBaseX + palette.ponytailSide * 18 + p.ponytailSwing * 0.7;
    const ptTipY = ptBaseY + 26 + Math.abs(p.ponytailSwing) * 0.25;
    ctx.beginPath();
    ctx.moveTo(ptBaseX, ptBaseY);
    ctx.quadraticCurveTo(ptBaseX + palette.ponytailSide * 22 + p.ponytailSwing * 0.3, ptBaseY + 8, ptTipX, ptTipY);
    ctx.quadraticCurveTo(ptBaseX + palette.ponytailSide * 8, ptBaseY + 18, ptBaseX - palette.ponytailSide * 3, ptBaseY + 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // LEGS (Charcoal athletic leggings)
    this._drawLimb(ctx, lHipX, hipY, lKneeX, lKneeY, 15, 11.5, palette.leggingColor);
    this._drawLimb(ctx, lKneeX, lKneeY, p.lFootX, p.lFootY - 6, 11, 8.5, palette.leggingColor);

    this._drawLimb(ctx, rHipX, hipY, rKneeX, rKneeY, 15, 11.5, palette.leggingColor);
    this._drawLimb(ctx, rKneeX, rKneeY, p.rFootX, p.rFootY - 6, 11, 8.5, palette.leggingColor);

    // SNEAKERS
    this._drawSneaker(ctx, p.lFootX, p.lFootY, -1, palette.shoeColor);
    this._drawSneaker(ctx, p.rFootX, p.rFootY, 1, palette.shoeColor);

    // PELVIS / HIGH-WAIST LEGGING BAND
    ctx.fillStyle = palette.leggingColor;
    ctx.beginPath();
    ctx.ellipse(hipX, hipY - 2, 18.5, 13, p.torsoLean * 0.4, 0, Math.PI * 2);
    ctx.fill();

    // ARMS (Back portion / Upper & Forearm)
    this._drawLimb(ctx, lShX, shY + 4, lElbX, lElbY, 10.5, 8.5, palette.skin);
    this._drawLimb(ctx, lElbX, lElbY, lHandX, lHandY, 8.2, 6.4, palette.skin);
    this._drawHand(ctx, lHandX, lHandY, palette.skin);

    this._drawLimb(ctx, rShX, shY + 4, rElbX, rElbY, 10.5, 8.5, palette.skin);
    this._drawLimb(ctx, rElbX, rElbY, rHandX, rHandY, 8.2, 6.4, palette.skin);
    this._drawHand(ctx, rHandX, rHandY, palette.skin);

    // TORSO (Marigold/Yellow Studio Activewear Top — matching the user's screenshot!)
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(lShX - 3, shY + 2);
    ctx.quadraticCurveTo(shX, shY - 5, rShX + 3, shY + 2);
    ctx.lineTo(rHipX + 6, hipY - 5);
    ctx.quadraticCurveTo(hipX, hipY + 2, lHipX - 6, hipY - 5);
    ctx.closePath();
    const topGrad = ctx.createLinearGradient(lShX, shY, rShX, hipY);
    topGrad.addColorStop(0, palette.topColor);
    topGrad.addColorStop(1, palette.topShade);
    ctx.fillStyle = topGrad;
    ctx.fill();

    // Short athletic sleeves
    this._drawLimb(ctx, lShX + 1, shY + 4, (lShX + lElbX) * 0.55 + lShX * 0.0, (shY + 4 + lElbY) * 0.5, 12.5, 11, palette.topColor);
    this._drawLimb(ctx, rShX - 1, shY + 4, (rShX + rElbX) * 0.55, (shY + 4 + rElbY) * 0.5, 12.5, 11, palette.topShade);

    // Neckline scoop
    ctx.fillStyle = palette.skin;
    ctx.beginPath();
    ctx.ellipse(shX, shY + 1, 7.5, 4.5, p.torsoLean, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // NECK
    this._drawLimb(ctx, shX, shY, headX, headY + 12, 7.5, 7, palette.skinShade);

    // HEAD & EXPRESSIVE FACE
    ctx.save();
    ctx.translate(headX, headY);
    ctx.rotate(p.torsoLean + p.headTilt);

    // Head circle
    ctx.fillStyle = palette.skin;
    ctx.beginPath();
    ctx.ellipse(0, 0, 14.5, 16.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Hair crown
    ctx.fillStyle = palette.hair;
    ctx.beginPath();
    ctx.arc(0, -3.5, 15, Math.PI * 1.04, Math.PI * 1.96);
    ctx.quadraticCurveTo(10, -8, 0, -9);
    ctx.quadraticCurveTo(-10, -8, -14.8, -3.5);
    ctx.closePath();
    ctx.fill();

    // Hairband accent (matches activewear)
    ctx.strokeStyle = palette.topColor;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, -3.5, 14.4, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();

    // Friendly eyes
    ctx.fillStyle = '#1E1A18';
    ctx.beginPath();
    ctx.arc(-5, 0, 1.5, 0, Math.PI * 2);
    ctx.arc(5, 0, 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Joyful workout smile
    ctx.strokeStyle = '#7A4132';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 4, 4.2, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();

    ctx.restore();
    ctx.restore();
  }

  _drawLimb(ctx, x1, y1, x2, y2, r1, r2, color) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const hr1 = r1 / 2;
    const hr2 = r2 / 2;

    ctx.fillStyle = color;
    // Solid tapered limb body
    ctx.beginPath();
    ctx.moveTo(x1 + nx * hr1, y1 + ny * hr1);
    ctx.lineTo(x2 + nx * hr2, y2 + ny * hr2);
    ctx.lineTo(x2 - nx * hr2, y2 - ny * hr2);
    ctx.lineTo(x1 - nx * hr1, y1 - ny * hr1);
    ctx.closePath();
    ctx.fill();

    // Smooth round caps at both joints (eliminates any knee/elbow gaps)
    ctx.beginPath();
    ctx.arc(x1, y1, hr1, 0, Math.PI * 2);
    ctx.arc(x2, y2, hr2, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawHand(ctx, x, y, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawSneaker(ctx, x, y, dir, color) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x + dir * 4, y - 3, 11.5, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();
    // Crisp white sole
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x + dir * 4 - 10, y - 1, 20, 2.5);
    ctx.restore();
  }

  _drawFootShadow(ctx, x, footY) {
    const lift = Math.max(0, -footY);
    const alpha = Math.max(0.05, 0.22 - lift * 0.003);
    const radX = Math.max(8, 16 - lift * 0.12);
    ctx.fillStyle = `rgba(12, 16, 24, ${alpha})`;
    ctx.beginPath();
    ctx.ellipse(x, 2, radX, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  _roundRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, h / 2, w / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }
}

window.TrainerStudioCanvas = TrainerStudioCanvas;
