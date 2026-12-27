// Zero-allocation 3D math utilities for SQ-Palma (AnimaScript / Wasm)

export function mat4Identity(out: Float32Array, offset: i32): void {
    for (let i = 0; i < 16; i++) {
        unchecked(out[offset + i] = 0.0);
    }
    unchecked(out[offset + 0] = 1.0);
    unchecked(out[offset + 5] = 1.0);
    unchecked(out[offset + 10] = 1.0);
    unchecked(out[offset + 15] = 1.0);
}

// Column-major C = A * B
export function mat4Multiply(
    out: Float32Array,
    outOff: i32,
    a: Float32Array,
    aOff: i32,
    b: Float32Array,
    bOff: i32,
): void {
    for (let col = 0; col < 4; col++) {
        let b0 = unchecked(b[bOff + col * 4 + 0]);
        let b1 = unchecked(b[bOff + col * 4 + 1]);
        let b2 = unchecked(b[bOff + col * 4 + 2]);
        let b3 = unchecked(b[bOff + col * 4 + 3]);

        for (let row = 0; row < 4; row++) {
            let v =
                unchecked(a[aOff + 0 + row]) * b0 +
                unchecked(a[aOff + 4 + row]) * b1 +
                unchecked(a[aOff + 8 + row]) * b2 +
                unchecked(a[aOff + 12 + row]) * b3;
            unchecked(out[outOff + col * 4 + row] = v);
        }
    }
}

// Column-major TRS matrix from translation (tx, ty, tz) and unit quaternion (qx, qy, qz, qw)
export function mat4FromTR(
    out: Float32Array,
    offset: i32,
    tx: f32,
    ty: f32,
    tz: f32,
    qx: f32,
    qy: f32,
    qz: f32,
    qw: f32,
): void {
    let x2 = qx + qx;
    let y2 = qy + qy;
    let z2 = qz + qz;

    let xx = qx * x2;
    let xy = qx * y2;
    let xz = qx * z2;
    let yy = qy * y2;
    let yz = qy * z2;
    let zz = qz * z2;
    let wx = qw * x2;
    let wy = qw * y2;
    let wz = qw * z2;

    unchecked(out[offset + 0] = 1.0 - (yy + zz));
    unchecked(out[offset + 1] = xy + wz);
    unchecked(out[offset + 2] = xz - wy);
    unchecked(out[offset + 3] = 0.0);

    unchecked(out[offset + 4] = xy - wz);
    unchecked(out[offset + 5] = 1.0 - (xx + zz));
    unchecked(out[offset + 6] = yz + wx);
    unchecked(out[offset + 7] = 0.0);

    unchecked(out[offset + 8] = xz + wy);
    unchecked(out[offset + 9] = yz - wx);
    unchecked(out[offset + 10] = 1.0 - (xx + yy));
    unchecked(out[offset + 11] = 0.0);

    unchecked(out[offset + 12] = tx);
    unchecked(out[offset + 13] = ty);
    unchecked(out[offset + 14] = tz);
    unchecked(out[offset + 15] = 1.0);
}

export function mat4FromRotationYX(out: Float32Array, offset: i32, yaw: f32, pitch: f32): void {
    let cy = Mathf.cos(yaw);
    let sy = Mathf.sin(yaw);
    let cx = Mathf.cos(pitch);
    let sx = Mathf.sin(pitch);

    // R = Ry(yaw) * Rx(pitch)
    unchecked(out[offset + 0] = cy);
    unchecked(out[offset + 1] = 0.0);
    unchecked(out[offset + 2] = -sy);
    unchecked(out[offset + 3] = 0.0);

    unchecked(out[offset + 4] = sy * sx);
    unchecked(out[offset + 5] = cx);
    unchecked(out[offset + 6] = cy * sx);
    unchecked(out[offset + 7] = 0.0);

    unchecked(out[offset + 8] = sy * cx);
    unchecked(out[offset + 9] = -sx);
    unchecked(out[offset + 10] = cy * cx);
    unchecked(out[offset + 11] = 0.0);

    unchecked(out[offset + 12] = 0.0);
    unchecked(out[offset + 13] = 0.0);
    unchecked(out[offset + 14] = 0.0);
    unchecked(out[offset + 15] = 1.0);
}

// Right-handed perspective matrix with z in [0, 1] (WebGPU / Metal / Rive GPUCanvas convention)
export function mat4PerspectiveZO(
    out: Float32Array,
    offset: i32,
    fovYRad: f32,
    aspect: f32,
    near: f32,
    far: f32,
): void {
    let f: f32 = 1.0 / Mathf.tan(fovYRad * 0.5);
    let nf: f32 = 1.0 / (near - far);

    for (let i = 0; i < 16; i++) {
        unchecked(out[offset + i] = 0.0);
    }
    unchecked(out[offset + 0] = f / aspect);
    unchecked(out[offset + 5] = f);
    unchecked(out[offset + 10] = far * nf);
    unchecked(out[offset + 11] = -1.0);
    unchecked(out[offset + 14] = far * near * nf);
}

export function mat4LookAt(
    out: Float32Array,
    offset: i32,
    ex: f32,
    ey: f32,
    ez: f32,
    tx: f32,
    ty: f32,
    tz: f32,
): void {
    let fx = ex - tx;
    let fy = ey - ty;
    let fz = ez - tz;
    let fLen = Mathf.sqrt(fx * fx + fy * fy + fz * fz);
    if (fLen > 0.00001) {
        fx /= fLen;
        fy /= fLen;
        fz /= fLen;
    }

    // up = (0, 1, 0), right = normalize(up x f)
    let rx = fz;
    let ry: f32 = 0.0;
    let rz = -fx;
    let rLen = Mathf.sqrt(rx * rx + rz * rz);
    if (rLen > 0.00001) {
        rx /= rLen;
        rz /= rLen;
    } else {
        rx = 1.0;
        rz = 0.0;
    }

    // trueUp = f x right
    let ux = fy * rz - fz * ry;
    let uy = fz * rx - fx * rz;
    let uz = fx * ry - fy * rx;

    unchecked(out[offset + 0] = rx);
    unchecked(out[offset + 1] = ux);
    unchecked(out[offset + 2] = fx);
    unchecked(out[offset + 3] = 0.0);

    unchecked(out[offset + 4] = ry);
    unchecked(out[offset + 5] = uy);
    unchecked(out[offset + 6] = fy);
    unchecked(out[offset + 7] = 0.0);

    unchecked(out[offset + 8] = rz);
    unchecked(out[offset + 9] = uz);
    unchecked(out[offset + 10] = fz);
    unchecked(out[offset + 11] = 0.0);

    unchecked(out[offset + 12] = -(rx * ex + ry * ey + rz * ez));
    unchecked(out[offset + 13] = -(ux * ex + uy * ey + uz * ez));
    unchecked(out[offset + 14] = -(fx * ex + fy * ey + fz * ez));
    unchecked(out[offset + 15] = 1.0);
}

// Fast shortest-arc quaternion slerp / nlerp
export function quatSlerpInto(
    out: Float32Array,
    outOff: i32,
    ax: f32,
    ay: f32,
    az: f32,
    aw: f32,
    bx: f32,
    by: f32,
    bz: f32,
    bw: f32,
    t: f32,
): void {
    let dot = ax * bx + ay * by + az * bz + aw * bw;
    if (dot < 0.0) {
        dot = -dot;
        bx = -bx;
        by = -by;
        bz = -bz;
        bw = -bw;
    }
    let rx: f32;
    let ry: f32;
    let rz: f32;
    let rw: f32;

    if (dot > 0.9995) {
        rx = ax + (bx - ax) * t;
        ry = ay + (by - ay) * t;
        rz = az + (bz - az) * t;
        rw = aw + (bw - aw) * t;
    } else {
        let theta0 = Mathf.acos(Mathf.min(dot, 1.0));
        let theta = theta0 * t;
        let sinTheta = Mathf.sin(theta);
        let sinTheta0 = Mathf.sin(theta0);
        let s0 = Mathf.cos(theta) - dot * (sinTheta / sinTheta0);
        let s1 = sinTheta / sinTheta0;
        rx = ax * s0 + bx * s1;
        ry = ay * s0 + by * s1;
        rz = az * s0 + bz * s1;
        rw = aw * s0 + bw * s1;
    }
    let invLen = 1.0 / Mathf.sqrt(Mathf.max(rx * rx + ry * ry + rz * rz + rw * rw, 0.000001));
    unchecked(out[outOff + 0] = rx * invLen);
    unchecked(out[outOff + 1] = ry * invLen);
    unchecked(out[outOff + 2] = rz * invLen);
    unchecked(out[outOff + 3] = rw * invLen);
}
