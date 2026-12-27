// HBIN v1 binary loader for SQ-Palma
import { BinaryReader } from "rive/binary_reader";
import { BlobAsset } from "rive/blob_asset";

export class HandClipMeta {
    clipId: u8 = 0;
    loop: bool = true;
    frameCount: u16 = 0;
    durationSec: f32 = 1.0;
    dataOffset: u32 = 0;
}

export class HandAssetData {
    valid: bool = false;
    rawBytes: ArrayBuffer = new ArrayBuffer(0);
    vertexCount: u32 = 0;
    indexCount: u32 = 0;
    boneCount: u16 = 0;
    clipCount: u16 = 0;
    sampleRateHz: u16 = 30;
    meshOffset: u32 = 0;
    meshByteLength: u32 = 0;
    indexOffset: u32 = 0;
    indexByteLength: u32 = 0;

    parentIndices: Int16Array = new Int16Array(0);
    restTrans: Float32Array = new Float32Array(0);
    restRot: Float32Array = new Float32Array(0);
    invBindMats: Float32Array = new Float32Array(0);

    clips: Array<HandClipMeta> = [];
    // Packed animation frame storage:
    // For each clip: frameCount frames of [rootTx, rootTy, rootTz (3 f32), boneCount * 4 f32 quats]
    // Decoded once on init for ultra-fast runtime sampling.
    animFloats: Float32Array = new Float32Array(0);
    clipFloatOffsets: Int32Array = new Int32Array(0);
    frameFloatStride: i32 = 0;
}

export function loadHandAsset(blob: BlobAsset): HandAssetData {
    let data = new HandAssetData();
    let bytes = blob.toArrayBuffer();
    if (bytes.byteLength < 40) {
        return data;
    }

    let r = new BinaryReader(bytes);
    let m0 = r.readByte();
    let m1 = r.readByte();
    let m2 = r.readByte();
    let m3 = r.readByte();
    // "HBIN"
    if (m0 != 0x48 || m1 != 0x42 || m2 != 0x49 || m3 != 0x4e) {
        return data;
    }

    let version = r.readUint16();
    let _flags = r.readUint16();
    if (version != 1) {
        return data;
    }

    let vertexCount = r.readUint32();
    let indexCount = r.readUint32();
    let boneCount = r.readUint16();
    let clipCount = r.readUint16();
    let sampleRateHz = r.readUint16();
    let _reserved = r.readUint16();
    let meshOffset = r.readUint32();
    let indexOffset = r.readUint32();
    let skelOffset = r.readUint32();
    let animOffset = r.readUint32();

    if (r.didOverflow || vertexCount == 0 || indexCount == 0 || boneCount == 0 || boneCount > 24) {
        return data;
    }

    data.rawBytes = bytes;
    data.vertexCount = vertexCount;
    data.indexCount = indexCount;
    data.boneCount = boneCount;
    data.clipCount = clipCount;
    data.sampleRateHz = sampleRateHz;
    data.meshOffset = meshOffset;
    data.meshByteLength = vertexCount * 36;
    data.indexOffset = indexOffset;
    data.indexByteLength = ((indexCount * 2 + 3) / 4) * 4;

    // Parse skeleton section
    r.position = skelOffset;
    let bc = <i32>boneCount;
    let parents = new Int16Array(bc);
    for (let i = 0; i < bc; i++) {
        parents[i] = r.read<i16>();
    }
    // 4-byte align after int16 array
    if ((bc & 1) == 1) {
        r.skip(2);
    }

    let restTrans = new Float32Array(bc * 3);
    for (let i = 0; i < bc * 3; i++) {
        restTrans[i] = r.readFloat32();
    }
    let restRot = new Float32Array(bc * 4);
    for (let i = 0; i < bc * 4; i++) {
        restRot[i] = r.readFloat32();
    }
    let invBind = new Float32Array(bc * 16);
    for (let i = 0; i < bc * 16; i++) {
        invBind[i] = r.readFloat32();
    }

    data.parentIndices = parents;
    data.restTrans = restTrans;
    data.restRot = restRot;
    data.invBindMats = invBind;

    // Parse clip table & decode quantized animation frames once
    r.position = animOffset;
    let cc = <i32>clipCount;
    let clips = new Array<HandClipMeta>(cc);
    let totalFrames: i32 = 0;
    for (let i = 0; i < cc; i++) {
        let meta = new HandClipMeta();
        meta.clipId = r.readByte();
        meta.loop = r.readByte() != 0;
        meta.frameCount = r.readUint16();
        meta.durationSec = r.readFloat32();
        meta.dataOffset = animOffset + r.readUint32();
        clips[i] = meta;
        totalFrames += <i32>meta.frameCount;
    }

    let stride = 3 + bc * 4;
    let animFloats = new Float32Array(totalFrames * stride);
    let clipOffsets = new Int32Array(cc);
    let writeFloat: i32 = 0;
    const invScale: f32 = 1.0 / 32767.0;

    for (let c = 0; c < cc; c++) {
        clipOffsets[c] = writeFloat;
        let meta = clips[c];
        r.position = meta.dataOffset;
        let fc = <i32>meta.frameCount;
        for (let f = 0; f < fc; f++) {
            animFloats[writeFloat + 0] = r.readFloat32();
            animFloats[writeFloat + 1] = r.readFloat32();
            animFloats[writeFloat + 2] = r.readFloat32();
            writeFloat += 3;
            for (let b = 0; b < bc; b++) {
                let qx = <f32>r.read<i16>() * invScale;
                let qy = <f32>r.read<i16>() * invScale;
                let qz = <f32>r.read<i16>() * invScale;
                let qw = <f32>r.read<i16>() * invScale;
                let len = Mathf.sqrt(Mathf.max(qx * qx + qy * qy + qz * qz + qw * qw, 0.000001));
                animFloats[writeFloat + 0] = qx / len;
                animFloats[writeFloat + 1] = qy / len;
                animFloats[writeFloat + 2] = qz / len;
                animFloats[writeFloat + 3] = qw / len;
                writeFloat += 4;
            }
        }
    }

    if (r.didOverflow) {
        return data;
    }

    data.clips = clips;
    data.animFloats = animFloats;
    data.clipFloatOffsets = clipOffsets;
    data.frameFloatStride = stride;
    data.valid = true;
    return data;
}
