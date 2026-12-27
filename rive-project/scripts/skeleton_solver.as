// Skeletal animation sampler + quaternion slerp crossfade + FK skin matrix builder
import { HandAssetData } from "./hbin_loader";
import { mat4FromTR, mat4Identity, mat4Multiply, quatSlerpInto } from "./math3d";

export class SkeletonSolver {
    asset: HandAssetData;
    boneCount: i32;

    // Active clip & live-pose snapshot for silky uninterrupted crossfades
    currentClip: i32 = 0;
    currentTime: f32 = 0.0;
    fadeElapsed: f32 = 0.0;
    fadeDuration: f32 = 0.48;
    hasPose: bool = false;
    isFading: bool = false;

    // Scratch buffers (zero per-frame heap allocations)
    curRoot: Float32Array = new Float32Array(3);
    fromRoot: Float32Array = new Float32Array(3);
    blendedRoot: Float32Array = new Float32Array(3);
    curQuats: Float32Array;
    fromQuats: Float32Array;
    blendedQuats: Float32Array;
    localMats: Float32Array;
    worldMats: Float32Array;
    skinMats: Float32Array;

    constructor(asset: HandAssetData) {
        this.asset = asset;
        let bc = <i32>asset.boneCount;
        this.boneCount = bc;
        this.curQuats = new Float32Array(bc * 4);
        this.fromQuats = new Float32Array(bc * 4);
        this.blendedQuats = new Float32Array(bc * 4);
        this.localMats = new Float32Array(bc * 16);
        this.worldMats = new Float32Array(bc * 16);
        this.skinMats = new Float32Array(24 * 16);
        for (let i = 0; i < 24; i++) {
            mat4Identity(this.skinMats, i * 16);
        }
    }

    setState(clipIdx: i32, fadeSec: f32 = 0.48): void {
        let maxClip = this.asset.clips.length - 1;
        let target = clipIdx < 0 ? 0 : clipIdx > maxClip ? maxClip : clipIdx;
        if (target == this.currentClip) {
            return;
        }
        // Snapshot the exact live rendered pose so rapid A->B->C switches never snap/flash!
        if (this.hasPose) {
            this.fromRoot[0] = this.blendedRoot[0];
            this.fromRoot[1] = this.blendedRoot[1];
            this.fromRoot[2] = this.blendedRoot[2];
            let bc = this.boneCount;
            for (let i = 0; i < bc * 4; i++) {
                this.fromQuats[i] = this.blendedQuats[i];
            }
            this.isFading = true;
        } else {
            this.isFading = false;
        }
        this.currentClip = target;
        this.currentTime = 0.0;
        this.fadeElapsed = 0.0;
        this.fadeDuration = fadeSec > 0.01 ? fadeSec : 0.01;
    }

    private sampleClip(clipIdx: i32, timeSec: f32, outRoot: Float32Array, outQuats: Float32Array): void {
        let meta = this.asset.clips[clipIdx];
        let fc = <i32>meta.frameCount;
        let dur = meta.durationSec > 0.001 ? meta.durationSec : 1.0;

        let tNorm: f32;
        if (meta.loop) {
            tNorm = (timeSec % dur) / dur;
            if (tNorm < 0.0) tNorm += 1.0;
        } else {
            tNorm = Mathf.min(Mathf.max(timeSec / dur, 0.0), 1.0);
        }

        let fPos = tNorm * <f32>(meta.loop ? fc : fc - 1);
        let f0 = <i32>Mathf.floor(fPos);
        let frac = fPos - <f32>f0;
        let f1: i32;
        if (meta.loop) {
            f0 = f0 % fc;
            f1 = (f0 + 1) % fc;
        } else {
            if (f0 >= fc - 1) {
                f0 = fc - 1;
                f1 = fc - 1;
                frac = 0.0;
            } else {
                f1 = f0 + 1;
            }
        }

        let stride = this.asset.frameFloatStride;
        let base = this.asset.clipFloatOffsets[clipIdx];
        let off0 = base + f0 * stride;
        let off1 = base + f1 * stride;
        let src = this.asset.animFloats;

        outRoot[0] = src[off0 + 0] + (src[off1 + 0] - src[off0 + 0]) * frac;
        outRoot[1] = src[off0 + 1] + (src[off1 + 1] - src[off0 + 1]) * frac;
        outRoot[2] = src[off0 + 2] + (src[off1 + 2] - src[off0 + 2]) * frac;

        let bc = this.boneCount;
        for (let b = 0; b < bc; b++) {
            let q0 = off0 + 3 + b * 4;
            let q1 = off1 + 3 + b * 4;
            quatSlerpInto(
                outQuats,
                b * 4,
                src[q0 + 0], src[q0 + 1], src[q0 + 2], src[q0 + 3],
                src[q1 + 0], src[q1 + 1], src[q1 + 2], src[q1 + 3],
                frac,
            );
        }
    }

    advance(dt: f32, speedScale: f32, loopOneShot: bool): f32 {
        if (this.asset.clips.length == 0) {
            return 0.0;
        }
        let step = dt * speedScale;
        this.currentTime += step;

        let meta = this.asset.clips[this.currentClip];
        if (!meta.loop && !loopOneShot && this.currentTime >= meta.durationSec) {
            // Auto return to idle (clip 0) gently after one-shot completes
            if (this.currentClip != 0) {
                this.setState(0, 0.55);
            }
        }

        let blendAlpha: f32 = 1.0;
        if (this.isFading) {
            this.fadeElapsed += dt;
            let u = Mathf.min(this.fadeElapsed / this.fadeDuration, 1.0);
            // C2 Quintic Smootherstep: silky gentle departure AND gentle cushioned arrival
            blendAlpha = u * u * u * (u * (u * 6.0 - 15.0) + 10.0);
            if (u >= 1.0) {
                this.isFading = false;
                blendAlpha = 1.0;
            }
        }

        this.sampleClip(this.currentClip, this.currentTime, this.curRoot, this.curQuats);

        let rx = this.curRoot[0];
        let ry = this.curRoot[1];
        let rz = this.curRoot[2];

        let bc = this.boneCount;
        if (this.isFading) {
            rx = this.fromRoot[0] + (rx - this.fromRoot[0]) * blendAlpha;
            ry = this.fromRoot[1] + (ry - this.fromRoot[1]) * blendAlpha;
            rz = this.fromRoot[2] + (rz - this.fromRoot[2]) * blendAlpha;
            for (let b = 0; b < bc; b++) {
                let o = b * 4;
                quatSlerpInto(
                    this.blendedQuats,
                    o,
                    this.fromQuats[o + 0], this.fromQuats[o + 1], this.fromQuats[o + 2], this.fromQuats[o + 3],
                    this.curQuats[o + 0], this.curQuats[o + 1], this.curQuats[o + 2], this.curQuats[o + 3],
                    blendAlpha,
                );
            }
        } else {
            for (let i = 0; i < bc * 4; i++) {
                this.blendedQuats[i] = this.curQuats[i];
            }
        }
        this.blendedRoot[0] = rx;
        this.blendedRoot[1] = ry;
        this.blendedRoot[2] = rz;
        this.hasPose = true;

        // Build local & world FK matrices + final skinning matrices (world * invBind)
        let parents = this.asset.parentIndices;
        let restT = this.asset.restTrans;
        let invBind = this.asset.invBindMats;

        for (let b = 0; b < bc; b++) {
            let tx = b == 0 ? rx : restT[b * 3 + 0];
            let ty = b == 0 ? ry : restT[b * 3 + 1];
            let tz = b == 0 ? rz : restT[b * 3 + 2];
            let qo = b * 4;
            mat4FromTR(
                this.localMats,
                b * 16,
                tx, ty, tz,
                this.blendedQuats[qo + 0],
                this.blendedQuats[qo + 1],
                this.blendedQuats[qo + 2],
                this.blendedQuats[qo + 3],
            );

            let p = <i32>parents[b];
            if (p < 0) {
                for (let k = 0; k < 16; k++) {
                    this.worldMats[b * 16 + k] = this.localMats[b * 16 + k];
                }
            } else {
                mat4Multiply(this.worldMats, b * 16, this.worldMats, p * 16, this.localMats, b * 16);
            }
            mat4Multiply(this.skinMats, b * 16, this.worldMats, b * 16, invBind, b * 16);
        }

        let curDur = this.asset.clips[this.currentClip].durationSec;
        return curDur > 0.001 ? (this.currentTime % curDur) / curDur : 0.0;
    }
}
